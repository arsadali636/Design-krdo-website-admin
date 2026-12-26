import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AssetCategory,
  AssetUploadStatus,
  AssetVisibilityPolicy,
  EntitlementStatus,
} from "@designkardo/db";
import type {
  AssetCategoryType,
  DownloadHistoryItemDto,
  PurchasedAssetDto,
  PurchasedDeliverableCategoryGroupDto,
  PurchasedProductLibraryDto,
  PurchasedProductSummaryDto,
  SignedDownloadResponseDto,
  StorageProvider,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { EntitlementsService } from "../entitlements/entitlements.service";
import { PrismaService } from "../prisma/prisma.module";
import { STORAGE_PROVIDER } from "../storage/storage.constants";
import { DownloadRateLimiterService } from "./download-rate-limiter.service";

const DOWNLOAD_URL_TTL_SECONDS = 60;

@Injectable()
export class DownloadsService {
  private readonly publicCdnBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    private readonly rateLimiter: DownloadRateLimiterService,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {
    this.publicCdnBaseUrl = this.configService.get("STORAGE_PUBLIC_CDN_URL", {
      infer: true,
    });
  }

  private buildPublicUrl(key: string | null): string | null {
    if (!key) return null;
    return `${this.publicCdnBaseUrl.replace(/\/+$/, "")}/${key.replace(/^\/+/, "")}`;
  }

  async listMyPurchases(userId: string): Promise<PurchasedProductSummaryDto[]> {
    const now = new Date();
    const entitlements = await this.prisma.client.entitlement.findMany({
      where: {
        userId,
        status: EntitlementStatus.ACTIVE,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: {
        product: {
          include: {
            assets: {
              where: {
                isPrimaryElevation: true,
                uploadStatus: AssetUploadStatus.READY,
                visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
                isApprovedForPublic: true,
              },
              take: 1,
            },
          },
        },
      },
      orderBy: { grantedAt: "desc" },
    });

    return entitlements.map((ent) => {
      const primary = ent.product.assets[0];
      return {
        entitlementId: ent.id,
        productId: ent.product.id,
        productSlug: ent.product.slug,
        productTitle: ent.product.title,
        shortSummary: ent.product.shortSummary,
        primaryElevationUrl: primary
          ? this.buildPublicUrl(primary.publicPreviewKey)
          : null,
        grantSource: ent.grantSource,
        grantedAt: ent.grantedAt.toISOString(),
        expiresAt: ent.expiresAt ? ent.expiresAt.toISOString() : null,
        orderId: ent.orderId,
      };
    });
  }

  async getPurchasedProductLibrary(
    userId: string,
    productId: string,
  ): Promise<PurchasedProductLibraryDto> {
    const entitlement = await this.entitlements.getActiveEntitlement(
      userId,
      productId,
    );
    if (!entitlement) {
      throw new ForbiddenException(
        "Active entitlement required to access this product library",
      );
    }

    const product = await this.prisma.client.product.findUnique({
      where: { id: productId },
      include: {
        assets: {
          where: { uploadStatus: AssetUploadStatus.READY },
          orderBy: { displayOrder: "asc" },
        },
      },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }

    const grouped = new Map<AssetCategory, PurchasedAssetDto[]>();
    for (const asset of product.assets) {
      const dto: PurchasedAssetDto = {
        id: asset.id,
        category: asset.category as AssetCategoryType,
        title: asset.title,
        description: asset.description,
        displayOrder: asset.displayOrder,
        originalFileName: asset.originalFileName,
        fileExtension: asset.fileExtension,
        mimeType: asset.mimeType,
        fileSizeBytes: asset.fileSizeBytes.toString(),
        downloadAvailable: asset.uploadStatus === AssetUploadStatus.READY,
      };
      const list = grouped.get(asset.category) ?? [];
      list.push(dto);
      grouped.set(asset.category, list);
    }

    const deliverableCategories: PurchasedDeliverableCategoryGroupDto[] =
      Array.from(grouped.entries()).map(([category, assets]) => ({
        category: category as AssetCategoryType,
        assets,
      }));

    return {
      entitlementId: entitlement.id,
      productId: product.id,
      productSlug: product.slug,
      productTitle: product.title,
      shortSummary: product.shortSummary,
      grantedAt: entitlement.grantedAt.toISOString(),
      expiresAt: entitlement.expiresAt
        ? entitlement.expiresAt.toISOString()
        : null,
      deliverableCategories,
    };
  }

  async generateAuthorizedDownload(
    userId: string,
    productId: string,
    assetId: string,
    meta: { ipAddress?: string | null; userAgent?: string | null },
  ): Promise<SignedDownloadResponseDto> {
    await this.rateLimiter.assertWithinLimit(userId);

    const entitlement = await this.entitlements.getActiveEntitlement(
      userId,
      productId,
    );
    if (!entitlement) {
      throw new ForbiddenException(
        "Active entitlement required to download deliverables",
      );
    }

    // Enforce asset belongs to requested productId
    const asset = await this.prisma.client.productAsset.findFirst({
      where: { id: assetId, productId },
    });
    if (!asset) {
      throw new NotFoundException("Deliverable asset not found for this product");
    }

    if (asset.uploadStatus !== AssetUploadStatus.READY) {
      throw new BadRequestException("Deliverable asset is not ready for download");
    }

    const signed = await this.storage.getPresignedDownloadUrl({
      bucketType: "private",
      key: asset.privateStorageKey,
      downloadFileName: asset.originalFileName,
      expiresInSeconds: DOWNLOAD_URL_TTL_SECONDS,
    });

    // Record DownloadLog BEFORE returning signed URL
    await this.prisma.client.downloadLog.create({
      data: {
        userId,
        entitlementId: entitlement.id,
        productId,
        assetId: asset.id,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent?.slice(0, 512) ?? null,
        signedUrlExpiresAt: new Date(signed.expiresAt),
      },
    });

    return {
      assetId: asset.id,
      fileName: asset.originalFileName,
      downloadUrl: signed.url,
      expiresAt: signed.expiresAt,
    };
  }

  async listMyDownloads(userId: string): Promise<DownloadHistoryItemDto[]> {
    const logs = await this.prisma.client.downloadLog.findMany({
      where: { userId },
      include: {
        product: { select: { title: true } },
        asset: {
          select: {
            title: true,
            originalFileName: true,
            fileExtension: true,
          },
        },
      },
      orderBy: { downloadedAt: "desc" },
      take: 100,
    });

    return logs.map((log) => ({
      id: log.id,
      productId: log.productId,
      productTitle: log.product.title,
      assetId: log.assetId,
      assetTitle: log.asset.title,
      originalFileName: log.asset.originalFileName,
      fileExtension: log.asset.fileExtension,
      downloadedAt: log.downloadedAt.toISOString(),
      signedUrlExpiresAt: log.signedUrlExpiresAt.toISOString(),
    }));
  }

  async listAdminDownloadAudit() {
    return this.prisma.client.downloadLog.findMany({
      include: {
        user: { select: { id: true, email: true, name: true } },
        product: { select: { id: true, slug: true, title: true } },
        asset: { select: { id: true, title: true, originalFileName: true } },
      },
      orderBy: { downloadedAt: "desc" },
      take: 200,
    });
  }
}
