import {
  BadRequestException,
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
  OrderStatus,
  Prisma,
  ProductStatus,
  revokeEntitlementTx,
  TestAccessRequestStatus,
  UserRole,
} from "@designkardo/db";
import type {
  AdminTestAccessOverviewDto,
  AdminTestAccessRequestDto,
  AuthenticatedUser,
  CustomerTestAccessRequestDto,
  TestAccessAuditHistoryItemDto,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { PrismaService } from "../prisma/prisma.module";
import type {
  ApproveTestAccessRequestDto,
  CreateTestAccessRequestDto,
  RejectTestAccessRequestDto,
  RevokeTestAccessRequestDto,
} from "./dto/test-access.dto";

@Injectable()
export class TestAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {}

  private assertTestAccessEnabled(): void {
    const nodeEnv = this.configService.get("NODE_ENV", { infer: true });
    const bypassEnabled = this.configService.get(
      "ENABLE_DEV_ENTITLEMENT_BYPASS",
      { infer: true },
    );

    if (nodeEnv === "production" || !bypassEnabled) {
      throw new ForbiddenException(
        "Test access workflow is disabled in this environment",
      );
    }
  }

  private toCustomerDto(row: {
    id: string;
    orderId: string;
    productId: string;
    status: TestAccessRequestStatus;
    customerNote: string | null;
    decisionReason: string | null;
    createdAt: Date;
    reviewedAt: Date | null;
    order: { orderNumber: string; status: OrderStatus };
    product: { slug: string; title: string };
    entitlement: {
      status: EntitlementStatus;
      grantSource: EntitlementGrantSource;
    } | null;
  }): CustomerTestAccessRequestDto {
    return {
      id: row.id,
      orderId: row.orderId,
      orderNumber: row.order.orderNumber,
      orderStatus: row.order.status,
      paymentStatus: row.order.status === OrderStatus.PAID ? "PAID" : "UNPAID",
      productId: row.productId,
      productSlug: row.product.slug,
      productTitle: row.product.title,
      status: row.status,
      customerNote: row.customerNote,
      decisionReason: row.decisionReason,
      entitlementStatus: row.entitlement?.status ?? null,
      grantSource: row.entitlement?.grantSource ?? null,
      createdAt: row.createdAt.toISOString(),
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    };
  }

  async createRequest(
    dto: CreateTestAccessRequestDto,
    actor: AuthenticatedUser,
  ): Promise<CustomerTestAccessRequestDto> {
    this.assertTestAccessEnabled();

    try {
      const created = await this.prisma.client.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: dto.orderId },
          include: { items: true },
        });

        if (!order || order.userId !== actor.userId) {
          throw new NotFoundException("Order not found for current customer");
        }

        if (
          order.status !== OrderStatus.CREATED &&
          order.status !== OrderStatus.PENDING_PAYMENT
        ) {
          throw new BadRequestException(
            `Test access cannot be requested for an order in status ${order.status}`,
          );
        }

        const hasProduct = order.items.some(
          (item) => item.productId === dto.productId,
        );
        if (!hasProduct) {
          throw new BadRequestException(
            "Product is not part of the specified order",
          );
        }

        const product = await tx.product.findUnique({
          where: { id: dto.productId },
          select: { id: true, status: true },
        });
        if (!product || product.status !== ProductStatus.PUBLISHED) {
          throw new NotFoundException("Published product not found");
        }

        const now = new Date();
        const activeEntitlement = await tx.entitlement.findFirst({
          where: {
            userId: actor.userId,
            productId: dto.productId,
            status: EntitlementStatus.ACTIVE,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
        });
        if (activeEntitlement) {
          throw new ConflictException(
            "You already have an active entitlement for this product",
          );
        }

        const existingPending = await tx.testAccessRequest.findFirst({
          where: {
            userId: actor.userId,
            productId: dto.productId,
            status: TestAccessRequestStatus.PENDING,
          },
        });
        if (existingPending) {
          throw new ConflictException(
            "A pending test access request already exists for this product",
          );
        }

        const reqRow = await tx.testAccessRequest.create({
          data: {
            userId: actor.userId,
            productId: dto.productId,
            orderId: order.id,
            status: TestAccessRequestStatus.PENDING,
            customerNote: dto.customerNote?.trim() || null,
          },
          include: {
            order: { select: { orderNumber: true, status: true } },
            product: { select: { slug: true, title: true } },
            entitlement: { select: { status: true, grantSource: true } },
          },
        });

        await tx.auditLog.create({
          data: {
            actorUserId: actor.userId,
            actorRole: actor.role as UserRole,
            action: "TEST_ACCESS_REQUESTED",
            targetType: "TestAccessRequest",
            targetId: reqRow.id,
            metadataJson: {
              orderId: order.id,
              orderNumber: order.orderNumber,
              productId: dto.productId,
            },
          },
        });

        return reqRow;
      });

      return this.toCustomerDto(created);
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "A pending test access request already exists for this product",
        );
      }
      throw error;
    }
  }

  async listCustomerRequests(
    userId: string,
  ): Promise<CustomerTestAccessRequestDto[]> {
    const rows = await this.prisma.client.testAccessRequest.findMany({
      where: { userId },
      include: {
        order: { select: { orderNumber: true, status: true } },
        product: { select: { slug: true, title: true } },
        entitlement: { select: { status: true, grantSource: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((row) => this.toCustomerDto(row));
  }

  async listAdminOverview(): Promise<AdminTestAccessOverviewDto> {
    const [rows, auditRows] = await Promise.all([
      this.prisma.client.testAccessRequest.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
          order: { select: { orderNumber: true, status: true } },
          product: { select: { slug: true, title: true } },
          reviewedBy: { select: { email: true } },
          entitlement: { select: { id: true, status: true, grantSource: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.prisma.client.auditLog.findMany({
        where: {
          action: {
            in: [
              "TEST_ACCESS_REQUESTED",
              "TEST_ACCESS_APPROVED",
              "TEST_ACCESS_REJECTED",
              "TEST_ACCESS_REVOKED",
              "ENTITLEMENT_GRANTED",
              "ENTITLEMENT_REVOKED",
            ],
          },
        },
        include: {
          actor: { select: { email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    const requests: AdminTestAccessRequestDto[] = rows.map((row) => ({
      ...this.toCustomerDto(row),
      userId: row.user.id,
      customerName: row.user.name,
      customerEmail: row.user.email,
      entitlementId: row.entitlement?.id ?? row.entitlementId ?? null,
      reviewedByEmail: row.reviewedBy?.email ?? null,
    }));

    const history: TestAccessAuditHistoryItemDto[] = auditRows.map((log) => ({
      id: log.id,
      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      actorEmail: log.actor?.email ?? null,
      metadataJson: log.metadataJson,
      createdAt: log.createdAt.toISOString(),
    }));

    return { requests, history };
  }

  async approveRequest(
    requestId: string,
    dto: ApproveTestAccessRequestDto,
    actor: AuthenticatedUser,
  ): Promise<AdminTestAccessRequestDto> {
    this.assertTestAccessEnabled();

    try {
      const updated = await this.prisma.client.$transaction(async (tx) => {
        const request = await tx.testAccessRequest.findUnique({
          where: { id: requestId },
          include: {
            order: true,
          },
        });

        if (!request) {
          throw new NotFoundException("Test access request not found");
        }

        if (request.status !== TestAccessRequestStatus.PENDING) {
          throw new ConflictException(
            `Cannot approve request in status ${request.status}`,
          );
        }

        if (
          request.order.status !== OrderStatus.CREATED &&
          request.order.status !== OrderStatus.PENDING_PAYMENT
        ) {
          throw new BadRequestException(
            `Linked order is in status ${request.order.status} and cannot receive test access`,
          );
        }

        const entitlement = await grantEntitlementTx(tx, {
          userId: request.userId,
          productId: request.productId,
          orderId: request.orderId,
          grantSource: EntitlementGrantSource.TEST_ACCESS,
          expiresAt: null,
          actorUserId: actor.userId,
          actorRole: actor.role as UserRole,
        });

        const row = await tx.testAccessRequest.update({
          where: { id: request.id },
          data: {
            status: TestAccessRequestStatus.APPROVED,
            reviewedByUserId: actor.userId,
            reviewedAt: new Date(),
            decisionReason: dto.reason?.trim() || "Approved for testing",
            entitlementId: entitlement.id,
          },
          include: {
            user: { select: { id: true, name: true, email: true } },
            order: { select: { orderNumber: true, status: true } },
            product: { select: { slug: true, title: true } },
            reviewedBy: { select: { email: true } },
            entitlement: {
              select: { id: true, status: true, grantSource: true },
            },
          },
        });

        await tx.auditLog.create({
          data: {
            actorUserId: actor.userId,
            actorRole: actor.role as UserRole,
            action: "TEST_ACCESS_APPROVED",
            targetType: "TestAccessRequest",
            targetId: row.id,
            metadataJson: {
              userId: request.userId,
              productId: request.productId,
              orderId: request.orderId,
              entitlementId: entitlement.id,
              grantSource: EntitlementGrantSource.TEST_ACCESS,
              reason: dto.reason?.trim() || null,
            },
          },
        });

        return row;
      });

      return {
        ...this.toCustomerDto(updated),
        userId: updated.user.id,
        customerName: updated.user.name,
        customerEmail: updated.user.email,
        entitlementId: updated.entitlement?.id ?? updated.entitlementId ?? null,
        reviewedByEmail: updated.reviewedBy?.email ?? null,
      };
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

  async rejectRequest(
    requestId: string,
    dto: RejectTestAccessRequestDto,
    actor: AuthenticatedUser,
  ): Promise<AdminTestAccessRequestDto> {
    this.assertTestAccessEnabled();

    const updated = await this.prisma.client.$transaction(async (tx) => {
      const request = await tx.testAccessRequest.findUnique({
        where: { id: requestId },
      });
      if (!request) {
        throw new NotFoundException("Test access request not found");
      }
      if (request.status !== TestAccessRequestStatus.PENDING) {
        throw new ConflictException(
          `Cannot reject request in status ${request.status}`,
        );
      }

      const row = await tx.testAccessRequest.update({
        where: { id: request.id },
        data: {
          status: TestAccessRequestStatus.REJECTED,
          reviewedByUserId: actor.userId,
          reviewedAt: new Date(),
          decisionReason: dto.reason.trim(),
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          order: { select: { orderNumber: true, status: true } },
          product: { select: { slug: true, title: true } },
          reviewedBy: { select: { email: true } },
          entitlement: {
            select: { id: true, status: true, grantSource: true },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          actorRole: actor.role as UserRole,
          action: "TEST_ACCESS_REJECTED",
          targetType: "TestAccessRequest",
          targetId: row.id,
          metadataJson: {
            userId: request.userId,
            productId: request.productId,
            orderId: request.orderId,
            reason: dto.reason.trim(),
          },
        },
      });

      return row;
    });

    return {
      ...this.toCustomerDto(updated),
      userId: updated.user.id,
      customerName: updated.user.name,
      customerEmail: updated.user.email,
      entitlementId: updated.entitlement?.id ?? updated.entitlementId ?? null,
      reviewedByEmail: updated.reviewedBy?.email ?? null,
    };
  }

  async revokeRequest(
    requestId: string,
    dto: RevokeTestAccessRequestDto,
    actor: AuthenticatedUser,
  ): Promise<AdminTestAccessRequestDto> {
    const updated = await this.prisma.client.$transaction(async (tx) => {
      const request = await tx.testAccessRequest.findUnique({
        where: { id: requestId },
      });
      if (!request) {
        throw new NotFoundException("Test access request not found");
      }

      if (request.status !== TestAccessRequestStatus.APPROVED) {
        throw new ConflictException(
          `Only APPROVED test access requests can be revoked (current: ${request.status})`,
        );
      }

      await revokeEntitlementTx(tx, {
        userId: request.userId,
        productId: request.productId,
        reason: dto.reason.trim(),
        actorUserId: actor.userId,
        actorRole: actor.role as UserRole,
      });

      const row = await tx.testAccessRequest.update({
        where: { id: request.id },
        data: {
          status: TestAccessRequestStatus.REVOKED,
          reviewedByUserId: actor.userId,
          reviewedAt: new Date(),
          decisionReason: dto.reason.trim(),
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          order: { select: { orderNumber: true, status: true } },
          product: { select: { slug: true, title: true } },
          reviewedBy: { select: { email: true } },
          entitlement: {
            select: { id: true, status: true, grantSource: true },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          actorRole: actor.role as UserRole,
          action: "TEST_ACCESS_REVOKED",
          targetType: "TestAccessRequest",
          targetId: row.id,
          metadataJson: {
            userId: request.userId,
            productId: request.productId,
            orderId: request.orderId,
            reason: dto.reason.trim(),
          },
        },
      });

      return row;
    });

    return {
      ...this.toCustomerDto(updated),
      userId: updated.user.id,
      customerName: updated.user.name,
      customerEmail: updated.user.email,
      entitlementId: updated.entitlement?.id ?? updated.entitlementId ?? null,
      reviewedByEmail: updated.reviewedBy?.email ?? null,
    };
  }
}
