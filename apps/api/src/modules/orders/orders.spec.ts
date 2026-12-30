import {
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EntitlementStatus, OrderStatus, ProductStatus } from "@designkardo/db";
import type { AuthenticatedUser } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import type { Request } from "express";
import { describe, expect, it, vi } from "vitest";
import { AuditService } from "../audit/audit.service";
import { UnavailablePaymentProvider } from "../payments/payment-provider";
import { PaymentsController } from "../payments/payments.controller";
import { PaymentsService } from "../payments/payments.service";
import { PrismaService } from "../prisma/prisma.module";
import { OrdersService } from "./orders.service";

const CUSTOMER_ACTOR: AuthenticatedUser = {
  userId: "cust-1",
  email: "cust@example.com",
  name: "Customer",
  role: "CUSTOMER",
  permissions: ["orders:create", "purchases:read", "downloads:execute"],
  sessionId: "sess-1",
};

describe("OrdersService & Payment Abstraction", () => {
  it("fetches price from DB, creates CREATED order (never PAID), and blocks if already owned", async () => {
    const createOrderMock = vi.fn(async ({ data }) => ({
      id: "ord-1",
      orderNumber: data.orderNumber,
      status: data.status,
      subtotalPaise: data.subtotalPaise,
      taxPaise: data.taxPaise,
      totalPaise: data.totalPaise,
      currency: data.currency,
      createdAt: new Date(),
      items: [
        {
          id: "item-1",
          productId: "prod-1",
          productTitleSnapshot: "30x40 Modern Villa",
          unitPricePaise: 499900,
          quantity: 1,
        },
      ],
    }));

    const prismaMock = {
      client: {
        $transaction: vi.fn(async (cb) =>
          cb({
            product: {
              findUnique: vi.fn().mockResolvedValue({
                id: "prod-1",
                title: "30x40 Modern Villa",
                pricePaise: 499900,
                currency: "INR",
                status: ProductStatus.PUBLISHED,
                inventoryCount: null,
              }),
            },
            entitlement: {
              findFirst: vi.fn().mockResolvedValue(null), // no active entitlement
            },
            order: {
              findFirst: vi.fn().mockResolvedValue(null),
              create: createOrderMock,
            },
          }),
        ),
      },
    } as unknown as PrismaService;

    const service = new OrdersService(prismaMock, {
      record: vi.fn(),
    } as unknown as AuditService);

    const order = await service.createOrder(
      { productId: "prod-1" },
      CUSTOMER_ACTOR,
    );

    expect(order.status).toBe(OrderStatus.CREATED);
    expect(order.totalPaise).toBe(499900);
    expect(order.items[0]?.unitPricePaise).toBe(499900);
  });

  it("allows repeat purchase after entitlement revocation (no active entitlement)", async () => {
    const prismaMock = {
      client: {
        $transaction: vi.fn(async (cb) =>
          cb({
            product: {
              findUnique: vi.fn().mockResolvedValue({
                id: "prod-1",
                title: "30x40 Modern Villa",
                pricePaise: 499900,
                currency: "INR",
                status: ProductStatus.PUBLISHED,
                inventoryCount: null,
              }),
            },
            // Query filters status = ACTIVE, so REVOKED returns null -> repeat purchase allowed
            entitlement: { findFirst: vi.fn().mockResolvedValue(null) },
            order: {
              findFirst: vi.fn().mockResolvedValue(null),
              create: vi.fn(async ({ data }) => ({
                id: "ord-2",
                orderNumber: data.orderNumber,
                status: OrderStatus.CREATED,
                subtotalPaise: data.subtotalPaise,
                taxPaise: 0,
                totalPaise: data.totalPaise,
                currency: "INR",
                createdAt: new Date(),
                items: [],
              })),
            },
          }),
        ),
      },
    } as unknown as PrismaService;

    const service = new OrdersService(prismaMock, {
      record: vi.fn(),
    } as unknown as AuditService);

    const repeatOrder = await service.createOrder(
      { productId: "prod-1" },
      CUSTOMER_ACTOR,
    );
    expect(repeatOrder.id).toBe("ord-2");
    expect(repeatOrder.status).toBe(OrderStatus.CREATED);
  });

  it("blocks order creation if customer already has an ACTIVE entitlement", async () => {
    const prismaMock = {
      client: {
        $transaction: vi.fn(async (cb) =>
          cb({
            product: {
              findUnique: vi.fn().mockResolvedValue({
                id: "prod-1",
                title: "Villa",
                pricePaise: 499900,
                currency: "INR",
                status: ProductStatus.PUBLISHED,
                inventoryCount: null,
              }),
            },
            entitlement: {
              findFirst: vi.fn().mockResolvedValue({
                id: "ent-1",
                status: EntitlementStatus.ACTIVE,
              }),
            },
          }),
        ),
      },
    } as unknown as PrismaService;

    const service = new OrdersService(prismaMock, {
      record: vi.fn(),
    } as unknown as AuditService);

    await expect(
      service.createOrder({ productId: "prod-1" }, CUSTOMER_ACTOR),
    ).rejects.toThrow(ConflictException);
  });

  it("payment initiation and webhooks explicitly report unavailability when Razorpay is unconfigured", async () => {
    const attemptUpdate = vi.fn().mockResolvedValue({});
    const orderUpdate = vi.fn().mockResolvedValue({});
    const tx = {
      order: {
        findFirst: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-1",
          status: OrderStatus.CREATED,
          totalPaise: 499900,
          currency: "INR",
          items: [{ productId: "prod-1" }],
          paymentAttempts: [],
        }),
        update: orderUpdate,
      },
      entitlement: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      paymentAttempt: {
        create: vi.fn().mockResolvedValue({
          id: "att-1",
          orderId: "ord-1",
          status: "INITIATED",
          amountPaise: 499900,
          currency: "INR",
          providerOrderId: null,
          createdAt: new Date(),
        }),
        update: attemptUpdate,
      },
    };
    const prismaMock = {
      client: {
        $transaction: vi.fn(async (cb) => cb(tx)),
        paymentWebhookEvent: {
          create: vi.fn().mockResolvedValue({ id: "wh-1" }),
        },
      },
    } as unknown as PrismaService;

    const configMock = {
      get: vi.fn().mockReturnValue(undefined),
    } as unknown as ConfigService<AppEnv, true>;

    const paymentsService = new PaymentsService(
      new UnavailablePaymentProvider(),
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      configMock,
    );
    const controller = new PaymentsController(paymentsService);

    await expect(
      controller.initiatePayment("ord-1", CUSTOMER_ACTOR),
    ).rejects.toThrow(ServiceUnavailableException);

    await expect(
      controller.handleWebhook(
        "razorpay",
        {
          rawBody: Buffer.from("{}"),
          body: {},
        } as unknown as Request,
        "invalid-sig",
      ),
    ).rejects.toThrow(UnauthorizedException);
  });
});
