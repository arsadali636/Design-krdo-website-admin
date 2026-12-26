import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EntitlementGrantSource,
  EntitlementStatus,
  grantEntitlementTx,
  Prisma,
  revokeEntitlementTx,
  UserRole,
} from "@designkardo/db";
import type { AuthenticatedUser } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { PrismaService } from "../prisma/prisma.module";
import type {
  GrantDevEntitlementDto,
  RevokeEntitlementDto,
} from "./dto/entitlements.dto";

@Injectable()
export class EntitlementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {}

  async getActiveEntitlement(userId: string, productId: string) {
    const now = new Date();
    return this.prisma.client.entitlement.findFirst({
      where: {
        userId,
        productId,
        status: EntitlementStatus.ACTIVE,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    });
  }

  /**
   * Development-only QA entitlement grant.
   * Strictly blocked in production or when ENABLE_DEV_ENTITLEMENT_BYPASS is false.
   */
  async grantDevEntitlement(
    dto: GrantDevEntitlementDto,
    actor: AuthenticatedUser,
  ) {
    const nodeEnv = this.configService.get("NODE_ENV", { infer: true });
    const bypassEnabled = this.configService.get(
      "ENABLE_DEV_ENTITLEMENT_BYPASS",
      { infer: true },
    );

    if (nodeEnv === "production" || !bypassEnabled) {
      throw new ForbiddenException(
        "Development entitlement grant is disabled in this environment",
      );
    }

    const [user, product] = await Promise.all([
      this.prisma.client.user.findUnique({
        where: { id: dto.userId },
        select: { id: true, isActive: true },
      }),
      this.prisma.client.product.findUnique({
        where: { id: dto.productId },
        select: { id: true },
      }),
    ]);

    if (!user || !user.isActive) {
      throw new NotFoundException("Target user not found or inactive");
    }
    if (!product) {
      throw new NotFoundException("Target product not found");
    }

    try {
      return await this.prisma.client.$transaction((tx) =>
        grantEntitlementTx(tx, {
          userId: dto.userId,
          productId: dto.productId,
          orderId: null,
          grantSource: EntitlementGrantSource.DEV_TEST_GRANT,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
          actorUserId: actor.userId,
          actorRole: actor.role as UserRole,
        }),
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "An active entitlement already exists for this user and product",
        );
      }
      if (
        error instanceof Error &&
        error.message.includes("Active entitlement already exists")
      ) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  async revokeEntitlementAdmin(
    dto: RevokeEntitlementDto,
    actor: AuthenticatedUser,
  ) {
    const revoked = await this.prisma.client.$transaction((tx) =>
      revokeEntitlementTx(tx, {
        userId: dto.userId,
        productId: dto.productId,
        reason: dto.reason,
        actorUserId: actor.userId,
        actorRole: actor.role as UserRole,
      }),
    );

    if (!revoked) {
      throw new NotFoundException(
        "No active entitlement found for this user and product",
      );
    }

    return revoked;
  }
}
