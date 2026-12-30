import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  EntitlementStatus,
  OrderStatus,
  ProductStatus,
} from "@designkardo/db";
import type {
  AuthenticatedUser,
  OrderSummaryDto,
} from "@designkardo/shared-types";
import { randomBytes } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import type { CreateOrderDto } from "./dto/orders.dto";

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private generateOrderNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randPart = randomBytes(3).toString("hex").toUpperCase();
    return `DK-${datePart}-${randPart}`;
  }

  private toSummaryDto(order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    subtotalPaise: number;
    taxPaise: number;
    totalPaise: number;
    currency: string;
    createdAt: Date;
    paymentAttempts?: Array<{
      status: string;
      refundedAmountPaise?: number;
    }>;
    items: Array<{
      id: string;
      productId: string;
      productTitleSnapshot: string;
      unitPricePaise: number;
      quantity: number;
    }>;
  }): OrderSummaryDto {
    const latestAttempt = order.paymentAttempts?.[0];
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      subtotalPaise: order.subtotalPaise,
      taxPaise: order.taxPaise,
      totalPaise: order.totalPaise,
      currency: order.currency,
      createdAt: order.createdAt.toISOString(),
      latestPaymentStatus:
        (latestAttempt?.status as OrderSummaryDto["latestPaymentStatus"]) ??
        null,
      refundedAmountPaise: latestAttempt?.refundedAmountPaise ?? 0,
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productTitleSnapshot: item.productTitleSnapshot,
        unitPricePaise: item.unitPricePaise,
        quantity: item.quantity,
      })),
    };
  }

  async createOrder(
    dto: CreateOrderDto,
    actor: AuthenticatedUser,
  ): Promise<OrderSummaryDto> {
    const order = await this.prisma.client.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product || product.status !== ProductStatus.PUBLISHED) {
        throw new NotFoundException("Published product not found");
      }

      if (product.pricePaise <= 0) {
        throw new BadRequestException("Product price is invalid");
      }

      if (product.inventoryCount !== null && product.inventoryCount <= 0) {
        throw new ConflictException("Product is currently out of stock");
      }

      const now = new Date();
      const activeEntitlement = await tx.entitlement.findFirst({
        where: {
          userId: actor.userId,
          productId: product.id,
          status: EntitlementStatus.ACTIVE,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });
      if (activeEntitlement) {
        throw new ConflictException(
          "You already have an active entitlement for this product",
        );
      }

      // Prevent duplicate open orders for the same product
      const existingOpenOrder = await tx.order.findFirst({
        where: {
          userId: actor.userId,
          status: { in: [OrderStatus.CREATED, OrderStatus.PENDING_PAYMENT] },
          items: { some: { productId: product.id } },
        },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      });

      if (existingOpenOrder) {
        if (existingOpenOrder.status === OrderStatus.PENDING_PAYMENT) {
          throw new ConflictException(
            "A payment attempt is already in progress for this product",
          );
        }
        if (existingOpenOrder.totalPaise === product.pricePaise) {
          return existingOpenOrder;
        }
        await tx.order.update({
          where: { id: existingOpenOrder.id },
          data: { status: OrderStatus.EXPIRED },
        });
      }

      return tx.order.create({
        data: {
          orderNumber: this.generateOrderNumber(),
          userId: actor.userId,
          status: OrderStatus.CREATED,
          subtotalPaise: product.pricePaise,
          taxPaise: 0,
          totalPaise: product.pricePaise,
          currency: product.currency,
          items: {
            create: {
              productId: product.id,
              productTitleSnapshot: product.title,
              unitPricePaise: product.pricePaise,
              quantity: 1,
            },
          },
        },
        include: { items: true },
      });
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ORDER_CREATED",
      targetType: "Order",
      targetId: order.id,
      metadata: {
        orderNumber: order.orderNumber,
        productId: dto.productId,
        totalPaise: order.totalPaise,
      },
    });

    return this.toSummaryDto(order);
  }

  async listCustomerOrders(userId: string): Promise<OrderSummaryDto[]> {
    const orders = await this.prisma.client.order.findMany({
      where: { userId },
      include: {
        items: true,
        paymentAttempts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true, refundedAmountPaise: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return orders.map((o) => this.toSummaryDto(o));
  }

  async getCustomerOrderById(
    orderId: string,
    userId: string,
  ): Promise<OrderSummaryDto> {
    const order = await this.prisma.client.order.findFirst({
      where: { id: orderId, userId },
      include: {
        items: true,
        paymentAttempts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true, refundedAmountPaise: true },
        },
      },
    });
    if (!order) {
      throw new NotFoundException("Order not found");
    }
    return this.toSummaryDto(order);
  }

  async listAdminOrders() {
    return this.prisma.client.order.findMany({
      include: {
        user: { select: { id: true, email: true, name: true } },
        items: true,
        paymentAttempts: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }
}
