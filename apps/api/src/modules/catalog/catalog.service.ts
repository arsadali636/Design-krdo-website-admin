import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AssetUploadStatus,
  AssetVisibilityPolicy,
  Prisma,
  ProductStatus,
} from "@designkardo/db";
import type {
  AuthenticatedUser,
  PaginatedResponse,
  PublicProductDetailDto,
  PublicProductSummaryDto,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import { CatalogSanitizer, type ProductWithRelations } from "./catalog.sanitizer";
import type {
  CreateCategoryDto,
  CreateProductDto,
  ListProductsQueryDto,
  UpdateCategoryDto,
  UpdateProductDto,
} from "./dto/catalog.dto";

@Injectable()
export class CatalogService {
  private readonly publicCdnBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppEnv, true>,
    private readonly audit: AuditService,
  ) {
    this.publicCdnBaseUrl = this.configService.get("STORAGE_PUBLIC_CDN_URL", {
      infer: true,
    });
  }

  private buildWhereFromQuery(
    query: ListProductsQueryDto,
    statusFilter?: ProductStatus,
  ): Prisma.ProductWhereInput {
    const where: Prisma.ProductWhereInput = {};
    if (statusFilter) {
      where.status = statusFilter;
    }

    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: "insensitive" } },
        { shortSummary: { contains: query.q, mode: "insensitive" } },
        { architecturalStyle: { contains: query.q, mode: "insensitive" } },
      ];
    }

    if (query.categorySlug) {
      where.category = { slug: query.categorySlug };
    }

    if (query.minPlotArea !== undefined || query.maxPlotArea !== undefined) {
      where.plotAreaSqFt = {
        ...(query.minPlotArea !== undefined ? { gte: query.minPlotArea } : {}),
        ...(query.maxPlotArea !== undefined ? { lte: query.maxPlotArea } : {}),
      };
    }

    if (query.minPricePaise !== undefined || query.maxPricePaise !== undefined) {
      where.pricePaise = {
        ...(query.minPricePaise !== undefined ? { gte: query.minPricePaise } : {}),
        ...(query.maxPricePaise !== undefined ? { lte: query.maxPricePaise } : {}),
      };
    }

    if (query.floors !== undefined) where.floors = query.floors;
    if (query.bedrooms !== undefined) where.bedrooms = query.bedrooms;
    if (query.facing) where.facing = { equals: query.facing, mode: "insensitive" };
    if (query.vastuCompliant !== undefined) {
      where.vastuCompliant = query.vastuCompliant;
    }

    return where;
  }

  async listPublicCategories() {
    return this.prisma.client.productCategory.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        displayOrder: true,
      },
    });
  }

  async createCategory(dto: CreateCategoryDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.client.productCategory.findUnique({
      where: { slug: dto.slug },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(`Category slug "${dto.slug}" already exists`);
    }

    const created = await this.prisma.client.productCategory.create({
      data: {
        slug: dto.slug,
        name: dto.name,
        description: dto.description ?? null,
        displayOrder: dto.displayOrder ?? 0,
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "CATEGORY_CREATED",
      targetType: "ProductCategory",
      targetId: created.id,
      metadata: { slug: created.slug },
    });

    return created;
  }

  async updateCategory(
    id: string,
    dto: UpdateCategoryDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.client.productCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Category not found");
    }

    const updated = await this.prisma.client.productCategory.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "CATEGORY_UPDATED",
      targetType: "ProductCategory",
      targetId: updated.id,
    });

    return updated;
  }

  async listPublishedProducts(
    query: ListProductsQueryDto,
  ): Promise<PaginatedResponse<PublicProductSummaryDto>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const where = this.buildWhereFromQuery(query, ProductStatus.PUBLISHED);

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      query.sort === "price_asc"
        ? { pricePaise: "asc" }
        : query.sort === "price_desc"
          ? { pricePaise: "desc" }
          : query.sort === "area_desc"
            ? { plotAreaSqFt: "desc" }
            : { publishedAt: "desc" };

    const [items, total] = await Promise.all([
      this.prisma.client.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          category: { select: { id: true, slug: true, name: true } },
          assets: true,
        },
      }),
      this.prisma.client.product.count({ where }),
    ]);

    return {
      items: items.map((p) =>
        CatalogSanitizer.toPublicSummary(p as ProductWithRelations, this.publicCdnBaseUrl),
      ),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private async findRelatedPublishedProducts(
    product: ProductWithRelations,
  ): Promise<ProductWithRelations[]> {
    const related = await this.prisma.client.product.findMany({
      where: {
        id: { not: product.id },
        status: ProductStatus.PUBLISHED,
        ...(product.categoryId ? { categoryId: product.categoryId } : {}),
      },
      take: 4,
      orderBy: { publishedAt: "desc" },
      include: {
        category: { select: { id: true, slug: true, name: true } },
        assets: true,
      },
    });
    return related as ProductWithRelations[];
  }

  async getPublishedProductBySlug(slug: string): Promise<PublicProductDetailDto> {
    const product = await this.prisma.client.product.findFirst({
      where: { slug, status: ProductStatus.PUBLISHED },
      include: {
        category: { select: { id: true, slug: true, name: true } },
        assets: { orderBy: { displayOrder: "asc" } },
        faqs: { orderBy: { displayOrder: "asc" } },
      },
    });

    if (!product) {
      throw new NotFoundException("Product not found");
    }

    const related = await this.findRelatedPublishedProducts(
      product as ProductWithRelations,
    );

    return CatalogSanitizer.toPublicDetail(
      product as ProductWithRelations,
      related,
      this.publicCdnBaseUrl,
    );
  }

  async listAdminProducts(query: ListProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = this.buildWhereFromQuery(query);

    const [items, total] = await Promise.all([
      this.prisma.client.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { updatedAt: "desc" },
        include: {
          category: { select: { id: true, slug: true, name: true } },
          _count: { select: { assets: true, faqs: true } },
        },
      }),
      this.prisma.client.product.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getAdminProductById(id: string) {
    const product = await this.prisma.client.product.findUnique({
      where: { id },
      include: {
        category: true,
        faqs: { orderBy: { displayOrder: "asc" } },
        assets: { orderBy: { displayOrder: "asc" } },
      },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    return {
      ...product,
      assets: product.assets.map((a) => ({
        id: a.id,
        productId: a.productId,
        category: a.category,
        title: a.title,
        description: a.description,
        displayOrder: a.displayOrder,
        visibilityPolicy: a.visibilityPolicy,
        uploadStatus: a.uploadStatus,
        isApprovedForPublic: a.isApprovedForPublic,
        isPrimaryElevation: a.isPrimaryElevation,
        originalFileName: a.originalFileName,
        mimeType: a.mimeType,
        fileExtension: a.fileExtension,
        fileSizeBytes: a.fileSizeBytes.toString(),
        checksumSha256: a.checksumSha256,
        publicPreviewKey: a.publicPreviewKey,
        lockedThumbnailKey: a.lockedThumbnailKey,
        rejectionReason: a.rejectionReason,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
      })),
    };
  }

  /**
   * Returns the exact sanitized customer-facing DTO for a DRAFT/unpublished product.
   * Never leaks privateStorageKey or unready assets.
   */
  async getAdminDraftPreview(id: string): Promise<PublicProductDetailDto> {
    const product = await this.prisma.client.product.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, slug: true, name: true } },
        assets: { orderBy: { displayOrder: "asc" } },
        faqs: { orderBy: { displayOrder: "asc" } },
      },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }

    const related = await this.findRelatedPublishedProducts(
      product as ProductWithRelations,
    );

    return CatalogSanitizer.toPublicDetail(
      product as ProductWithRelations,
      related,
      this.publicCdnBaseUrl,
    );
  }

  async createProduct(dto: CreateProductDto, actor: AuthenticatedUser) {
    const existingSlug = await this.prisma.client.product.findUnique({
      where: { slug: dto.slug },
      select: { id: true },
    });
    if (existingSlug) {
      throw new ConflictException(`Product slug "${dto.slug}" already exists`);
    }

    if (dto.categoryId) {
      const cat = await this.prisma.client.productCategory.findUnique({
        where: { id: dto.categoryId },
        select: { id: true },
      });
      if (!cat) {
        throw new BadRequestException("Invalid categoryId");
      }
    }

    const created = await this.prisma.client.product.create({
      data: {
        categoryId: dto.categoryId ?? null,
        slug: dto.slug,
        title: dto.title,
        shortSummary: dto.shortSummary,
        description: dto.description,
        pricePaise: dto.pricePaise,
        currency: "INR",
        status: ProductStatus.DRAFT,
        plotWidthFt: dto.plotWidthFt ?? null,
        plotLengthFt: dto.plotLengthFt ?? null,
        plotAreaSqFt: dto.plotAreaSqFt ?? null,
        builtUpAreaSqFt: dto.builtUpAreaSqFt ?? null,
        floors: dto.floors ?? null,
        bedrooms: dto.bedrooms ?? null,
        bathrooms: dto.bathrooms ?? null,
        facing: dto.facing ?? null,
        vastuCompliant: dto.vastuCompliant ?? false,
        architecturalStyle: dto.architecturalStyle ?? null,
        inventoryCount: dto.inventoryCount ?? null,
        ...(dto.faqs?.length
          ? {
              faqs: {
                create: dto.faqs.map((f, idx) => ({
                  question: f.question,
                  answer: f.answer,
                  displayOrder: f.displayOrder ?? idx,
                })),
              },
            }
          : {}),
      },
      include: {
        category: true,
        faqs: { orderBy: { displayOrder: "asc" } },
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "PRODUCT_CREATED",
      targetType: "Product",
      targetId: created.id,
      metadata: { slug: created.slug, pricePaise: created.pricePaise },
    });

    return created;
  }

  async updateProduct(
    id: string,
    dto: UpdateProductDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.client.product.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Product not found");
    }

    if (dto.slug && dto.slug !== existing.slug) {
      const conflict = await this.prisma.client.product.findUnique({
        where: { slug: dto.slug },
        select: { id: true },
      });
      if (conflict) {
        throw new ConflictException(`Product slug "${dto.slug}" already exists`);
      }
    }

    const updated = await this.prisma.client.$transaction(async (tx) => {
      if (dto.faqs) {
        await tx.productFaq.deleteMany({ where: { productId: id } });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.shortSummary !== undefined ? { shortSummary: dto.shortSummary } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.pricePaise !== undefined ? { pricePaise: dto.pricePaise } : {}),
          ...(dto.plotWidthFt !== undefined ? { plotWidthFt: dto.plotWidthFt } : {}),
          ...(dto.plotLengthFt !== undefined ? { plotLengthFt: dto.plotLengthFt } : {}),
          ...(dto.plotAreaSqFt !== undefined ? { plotAreaSqFt: dto.plotAreaSqFt } : {}),
          ...(dto.builtUpAreaSqFt !== undefined
            ? { builtUpAreaSqFt: dto.builtUpAreaSqFt }
            : {}),
          ...(dto.floors !== undefined ? { floors: dto.floors } : {}),
          ...(dto.bedrooms !== undefined ? { bedrooms: dto.bedrooms } : {}),
          ...(dto.bathrooms !== undefined ? { bathrooms: dto.bathrooms } : {}),
          ...(dto.facing !== undefined ? { facing: dto.facing } : {}),
          ...(dto.vastuCompliant !== undefined
            ? { vastuCompliant: dto.vastuCompliant }
            : {}),
          ...(dto.architecturalStyle !== undefined
            ? { architecturalStyle: dto.architecturalStyle }
            : {}),
          ...(dto.inventoryCount !== undefined
            ? { inventoryCount: dto.inventoryCount }
            : {}),
          ...(dto.faqs
            ? {
                faqs: {
                  create: dto.faqs.map((f, idx) => ({
                    question: f.question,
                    answer: f.answer,
                    displayOrder: f.displayOrder ?? idx,
                  })),
                },
              }
            : {}),
        },
        include: {
          category: true,
          faqs: { orderBy: { displayOrder: "asc" } },
        },
      });
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "PRODUCT_UPDATED",
      targetType: "Product",
      targetId: updated.id,
      metadata: { slug: updated.slug },
    });

    return updated;
  }

  async publishProduct(id: string, actor: AuthenticatedUser) {
    const published = await this.prisma.client.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
        include: { assets: true },
      });
      if (!product) {
        throw new NotFoundException("Product not found");
      }

      if (product.pricePaise <= 0) {
        throw new BadRequestException("Product price must be greater than zero");
      }

      const primaryElevation = product.assets.find((a) => a.isPrimaryElevation);
      if (!primaryElevation) {
        throw new BadRequestException(
          "A primary 3D exterior elevation must be selected before publishing",
        );
      }

      if (primaryElevation.uploadStatus !== AssetUploadStatus.READY) {
        throw new BadRequestException(
          "Primary elevation asset must be READY before publishing",
        );
      }

      if (
        primaryElevation.visibilityPolicy !== AssetVisibilityPolicy.PUBLIC_PREVIEW ||
        !primaryElevation.isApprovedForPublic ||
        !primaryElevation.publicPreviewKey
      ) {
        throw new BadRequestException(
          "Primary elevation must be an approved PUBLIC_PREVIEW asset with a generated preview",
        );
      }

      const unapprovedPublicPreviews = product.assets.filter(
        (a) =>
          a.visibilityPolicy === AssetVisibilityPolicy.PUBLIC_PREVIEW &&
          (!a.isApprovedForPublic || a.uploadStatus !== AssetUploadStatus.READY),
      );
      if (unapprovedPublicPreviews.length > 0) {
        throw new BadRequestException(
          "All PUBLIC_PREVIEW assets must be READY and approved before publishing",
        );
      }

      return tx.product.update({
        where: { id },
        data: {
          status: ProductStatus.PUBLISHED,
          publishedAt: product.publishedAt ?? new Date(),
        },
      });
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "PRODUCT_PUBLISHED",
      targetType: "Product",
      targetId: published.id,
      metadata: { slug: published.slug },
    });

    return published;
  }

  async unpublishProduct(id: string, actor: AuthenticatedUser) {
    const product = await this.prisma.client.product.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }

    const updated = await this.prisma.client.product.update({
      where: { id },
      data: { status: ProductStatus.DRAFT },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "PRODUCT_UNPUBLISHED",
      targetType: "Product",
      targetId: updated.id,
    });

    return updated;
  }

  async archiveProduct(id: string, actor: AuthenticatedUser) {
    const product = await this.prisma.client.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }

    const updated = await this.prisma.client.product.update({
      where: { id },
      data: { status: ProductStatus.ARCHIVED },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "PRODUCT_ARCHIVED",
      targetType: "Product",
      targetId: updated.id,
    });

    return updated;
  }
}
