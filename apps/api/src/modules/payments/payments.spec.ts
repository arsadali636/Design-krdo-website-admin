import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EntitlementGrantSource,
  EntitlementStatus,
  OrderStatus,
  PaymentAttemptStatus,
  PaymentProviderType,
  Prisma,
  WebhookEventStatus,
} from "@designkardo/db";
import type { AuthenticatedUser } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import { PaymentsService } from "./payments.service";
import {
  RazorpayPaymentProvider,
  type RazorpayClientLike,
} from "./razorpay-payment.provider";

const KEY_ID = "rzp_test_dummyKey123";
const KEY_SECRET = "dummy_key_secret_for_tests_only";
const WEBHOOK_SECRET = "dummy_webhook_secret_for_tests_only";

const CUSTOMER_ACTOR: AuthenticatedUser = {
  userId: "cust-1",
  email: "cust@example.com",
  name: "Customer One",
  role: "CUSTOMER",
  permissions: ["orders:create", "purchases:read", "downloads:execute"],
  sessionId: "sess-1",
};

function signCheckout(orderId: string, paymentId: string, secret = KEY_SECRET) {
  return createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

function signWebhook(rawBody: string, secret = WEBHOOK_SECRET) {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

function makeConfigMock() {
  return {
    get: vi.fn((key: string) => {
      if (key === "RAZORPAY_KEY_ID") return KEY_ID;
      if (key === "RAZORPAY_KEY_SECRET") return KEY_SECRET;
      if (key === "RAZORPAY_WEBHOOK_SECRET") return WEBHOOK_SECRET;
      return undefined;
    }),
  } as unknown as ConfigService<AppEnv, true>;
}

function makeRazorpayClientMock(
  overrides?: Partial<RazorpayClientLike>,
): RazorpayClientLike {
  return {
    orders: {
      create: vi.fn().mockResolvedValue({
        id: "order_rzp_123",
        amount: 499900,
        currency: "INR",
      }),
      ...overrides?.orders,
    },
    payments: {
      fetch: vi.fn().mockResolvedValue({
        id: "pay_rzp_123",
        order_id: "order_rzp_123",
        amount: 499900,
        currency: "INR",
        status: "captured",
        method: "upi",
      }),
      ...overrides?.payments,
    },
  };
}

describe("RazorpayPaymentProvider & PaymentsService", () => {
  it("1. creates a valid Razorpay order in INR paise with receipt and notes", async () => {
    const client = makeRazorpayClientMock();
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      client,
    );

    const result = await provider.createPaymentOrder({
      orderId: "ord-1",
      orderNumber: "DK-20261229-ABC123",
      amountPaise: 499900,
      currency: "INR",
      customerEmail: CUSTOMER_ACTOR.email,
      customerName: CUSTOMER_ACTOR.name,
    });

    expect(client.orders.create).toHaveBeenCalledWith({
      amount: 499900,
      currency: "INR",
      receipt: "DK-20261229-ABC123",
      notes: {
        orderId: "ord-1",
        orderNumber: "DK-20261229-ABC123",
      },
    });
    expect(result).toEqual({
      provider: "RAZORPAY",
      providerOrderId: "order_rzp_123",
      amountPaise: 499900,
      currency: "INR",
      keyId: KEY_ID,
    });
  });

  it("2. rejects missing/invalid Razorpay credentials in provider constructor", () => {
    expect(
      () =>
        new RazorpayPaymentProvider({
          keyId: "",
          keySecret: KEY_SECRET,
          webhookSecret: WEBHOOK_SECRET,
        }),
    ).toThrow(/requires keyId, keySecret, and webhookSecret/);
  });

  it("3. reuses existing INITIATED PaymentAttempt without creating duplicate Razorpay order", async () => {
    const client = makeRazorpayClientMock();
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      client,
    );

    const tx = {
      order: {
        findFirst: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-20261229-ABC123",
          userId: "cust-1",
          status: OrderStatus.PENDING_PAYMENT,
          totalPaise: 499900,
          currency: "INR",
          items: [{ productId: "prod-1" }],
          paymentAttempts: [
            {
              id: "att-existing",
              provider: PaymentProviderType.RAZORPAY,
              status: PaymentAttemptStatus.INITIATED,
              providerOrderId: "order_rzp_existing",
              amountPaise: 499900,
              currency: "INR",
              createdAt: new Date(),
            },
          ],
        }),
        update: vi.fn(),
      },
      entitlement: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };

    const prismaMock = {
      client: {
        $transaction: vi.fn(async (cb) => cb(tx)),
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.initiatePayment("ord-1", CUSTOMER_ACTOR);
    expect(res.providerOrderId).toBe("order_rzp_existing");
    expect(res.paymentAttemptId).toBe("att-existing");
    expect(res.keyId).toBe(KEY_ID);
    expect(client.orders.create).not.toHaveBeenCalled();
  });

  it("3b. blocks concurrent in-flight payment initiation", async () => {
    const client = makeRazorpayClientMock();
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      client,
    );

    const tx = {
      order: {
        findFirst: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-20261229-ABC123",
          userId: "cust-1",
          status: OrderStatus.PENDING_PAYMENT,
          totalPaise: 499900,
          currency: "INR",
          items: [{ productId: "prod-1" }],
          paymentAttempts: [
            {
              id: "att-inflight",
              provider: PaymentProviderType.RAZORPAY,
              status: PaymentAttemptStatus.INITIATED,
              providerOrderId: null,
              amountPaise: 499900,
              currency: "INR",
              createdAt: new Date(),
            },
          ],
        }),
      },
      entitlement: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };

    const service = new PaymentsService(
      provider,
      { client: { $transaction: vi.fn(async (cb) => cb(tx)) } } as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    await expect(service.initiatePayment("ord-1", CUSTOMER_ACTOR)).rejects.toThrow(
      ConflictException,
    );
  });

  it("4. rejects payment initiation for wrong order ownership", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );

    const tx = {
      order: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    const service = new PaymentsService(
      provider,
      { client: { $transaction: vi.fn(async (cb) => cb(tx)) } } as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    await expect(
      service.initiatePayment("ord-other-user", CUSTOMER_ACTOR),
    ).rejects.toThrow(NotFoundException);
  });

  it("5 & 6. rejects invalid and tampered callback signatures", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const auditMock = { record: vi.fn() } as unknown as AuditService;
    const service = new PaymentsService(
      provider,
      { client: {} } as unknown as PrismaService,
      auditMock,
      makeConfigMock(),
    );

    // Invalid signature
    await expect(
      service.verifyCheckoutPayment(
        "ord-1",
        {
          razorpayOrderId: "order_rzp_123",
          razorpayPaymentId: "pay_rzp_123",
          razorpaySignature: "invalid_sig",
        },
        CUSTOMER_ACTOR,
      ),
    ).rejects.toThrow(BadRequestException);

    // Tampered payload (signature was for pay_rzp_123, payload has pay_rzp_tampered)
    const validSigForOriginal = signCheckout("order_rzp_123", "pay_rzp_123");
    await expect(
      service.verifyCheckoutPayment(
        "ord-1",
        {
          razorpayOrderId: "order_rzp_123",
          razorpayPaymentId: "pay_rzp_tampered",
          razorpaySignature: validSigForOriginal,
        },
        CUSTOMER_ACTOR,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("7. rejects wrong payment amount during callback verification", async () => {
    const client = makeRazorpayClientMock({
      payments: {
        fetch: vi.fn().mockResolvedValue({
          id: "pay_rzp_123",
          order_id: "order_rzp_123",
          amount: 100, // tampered / wrong amount
          currency: "INR",
          status: "captured",
        }),
      },
    });
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      client,
    );

    const prismaMock = {
      client: {
        order: {
          findFirst: vi.fn().mockResolvedValue({
            id: "ord-1",
            orderNumber: "DK-1",
            userId: "cust-1",
            status: OrderStatus.PENDING_PAYMENT,
            totalPaise: 499900,
            currency: "INR",
            items: [{ productId: "prod-1" }],
            paymentAttempts: [
              {
                id: "att-1",
                provider: PaymentProviderType.RAZORPAY,
                providerOrderId: "order_rzp_123",
                status: PaymentAttemptStatus.INITIATED,
              },
            ],
          }),
        },
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    await expect(
      service.verifyCheckoutPayment(
        "ord-1",
        {
          razorpayOrderId: "order_rzp_123",
          razorpayPaymentId: "pay_rzp_123",
          razorpaySignature: signCheckout("order_rzp_123", "pay_rzp_123"),
        },
        CUSTOMER_ACTOR,
      ),
    ).rejects.toThrow(/amount or currency/);
  });

  it("8. rejects wrong currency during callback verification", async () => {
    const client = makeRazorpayClientMock({
      payments: {
        fetch: vi.fn().mockResolvedValue({
          id: "pay_rzp_123",
          order_id: "order_rzp_123",
          amount: 499900,
          currency: "USD",
          status: "captured",
        }),
      },
    });
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      client,
    );

    const prismaMock = {
      client: {
        order: {
          findFirst: vi.fn().mockResolvedValue({
            id: "ord-1",
            orderNumber: "DK-1",
            userId: "cust-1",
            status: OrderStatus.PENDING_PAYMENT,
            totalPaise: 499900,
            currency: "INR",
            items: [{ productId: "prod-1" }],
            paymentAttempts: [
              {
                id: "att-1",
                provider: PaymentProviderType.RAZORPAY,
                providerOrderId: "order_rzp_123",
                status: PaymentAttemptStatus.INITIATED,
              },
            ],
          }),
        },
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    await expect(
      service.verifyCheckoutPayment(
        "ord-1",
        {
          razorpayOrderId: "order_rzp_123",
          razorpayPaymentId: "pay_rzp_123",
          razorpaySignature: signCheckout("order_rzp_123", "pay_rzp_123"),
        },
        CUSTOMER_ACTOR,
      ),
    ).rejects.toThrow(/amount or currency/);
  });

  it("9. does NOT grant entitlement or mark PAID when payment is only AUTHORIZED", async () => {
    const client = makeRazorpayClientMock({
      payments: {
        fetch: vi.fn().mockResolvedValue({
          id: "pay_rzp_auth",
          order_id: "order_rzp_123",
          amount: 499900,
          currency: "INR",
          status: "authorized",
        }),
      },
    });
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      client,
    );

    const attemptUpdate = vi.fn().mockResolvedValue({});
    const entitlementCreate = vi.fn();
    const prismaMock = {
      client: {
        order: {
          findFirst: vi.fn().mockResolvedValue({
            id: "ord-1",
            orderNumber: "DK-1",
            userId: "cust-1",
            status: OrderStatus.PENDING_PAYMENT,
            totalPaise: 499900,
            currency: "INR",
            items: [{ productId: "prod-1" }],
            paymentAttempts: [
              {
                id: "att-1",
                provider: PaymentProviderType.RAZORPAY,
                providerOrderId: "order_rzp_123",
                status: PaymentAttemptStatus.INITIATED,
              },
            ],
          }),
        },
        paymentAttempt: { update: attemptUpdate },
        entitlement: { create: entitlementCreate },
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.verifyCheckoutPayment(
      "ord-1",
      {
        razorpayOrderId: "order_rzp_123",
        razorpayPaymentId: "pay_rzp_auth",
        razorpaySignature: signCheckout("order_rzp_123", "pay_rzp_auth"),
      },
      CUSTOMER_ACTOR,
    );

    expect(res.paymentStatus).toBe("AUTHORIZED");
    expect(res.orderStatus).toBe(OrderStatus.PENDING_PAYMENT);
    expect(res.entitlementGranted).toBe(false);
    expect(entitlementCreate).not.toHaveBeenCalled();
    expect(attemptUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: PaymentAttemptStatus.AUTHORIZED,
        }),
      }),
    );
  });

  it("10. settles captured payment, marks Order PAID, and grants PAYMENT_VERIFIED entitlement", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );

    const tx = {
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-1",
          userId: "cust-1",
          status: OrderStatus.PENDING_PAYMENT,
          items: [{ productId: "prod-1" }],
        }),
        update: vi.fn().mockResolvedValue({ status: OrderStatus.PAID }),
      },
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          status: PaymentAttemptStatus.INITIATED,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      entitlement: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "ent-1" }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({}),
      },
    };

    const prismaMock = {
      client: {
        order: {
          findFirst: vi.fn().mockResolvedValue({
            id: "ord-1",
            orderNumber: "DK-1",
            userId: "cust-1",
            status: OrderStatus.PENDING_PAYMENT,
            totalPaise: 499900,
            currency: "INR",
            items: [{ productId: "prod-1" }],
            paymentAttempts: [
              {
                id: "att-1",
                provider: PaymentProviderType.RAZORPAY,
                providerOrderId: "order_rzp_123",
                status: PaymentAttemptStatus.INITIATED,
              },
            ],
          }),
        },
        $transaction: vi.fn(async (cb) => cb(tx)),
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.verifyCheckoutPayment(
      "ord-1",
      {
        razorpayOrderId: "order_rzp_123",
        razorpayPaymentId: "pay_rzp_123",
        razorpaySignature: signCheckout("order_rzp_123", "pay_rzp_123"),
      },
      CUSTOMER_ACTOR,
    );

    expect(res.orderStatus).toBe(OrderStatus.PAID);
    expect(res.paymentStatus).toBe(PaymentAttemptStatus.CAPTURED);
    expect(res.entitlementGranted).toBe(true);
    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: "ord-1" },
      data: { status: OrderStatus.PAID },
    });
    expect(tx.entitlement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "cust-1",
        productId: "prod-1",
        orderId: "ord-1",
        grantSource: EntitlementGrantSource.PAYMENT_VERIFIED,
        status: EntitlementStatus.ACTIVE,
      }),
    });
  });

  it("11. handles duplicate webhook event IDs idempotently", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );

    const payload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_123",
            order_id: "order_rzp_123",
            amount: 499900,
            currency: "INR",
            status: "captured",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);

    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "6.19.3",
    });

    const prismaMock = {
      client: {
        paymentWebhookEvent: {
          create: vi.fn().mockRejectedValue(p2002),
          findUnique: vi.fn().mockResolvedValue({
            id: "wh-1",
            status: WebhookEventStatus.PROCESSED,
          }),
        },
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_dup_1",
    });

    expect(res).toEqual({
      received: true,
      duplicate: true,
      status: "DUPLICATE_IGNORED",
    });
  });

  it("12. rejects invalid webhook signature and logs failed webhook event", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const webhookCreate = vi.fn().mockResolvedValue({ id: "wh-1" });
    const auditRecord = vi.fn();

    const service = new PaymentsService(
      provider,
      {
        client: {
          paymentWebhookEvent: { create: webhookCreate },
        },
      } as unknown as PrismaService,
      { record: auditRecord } as unknown as AuditService,
      makeConfigMock(),
    );

    await expect(
      service.handleWebhook({
        provider: "razorpay",
        rawBody: JSON.stringify({ event: "payment.captured" }),
        signature: "bad_signature",
        payload: { event: "payment.captured" },
        eventIdHeader: "evt_bad_1",
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(webhookCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        signatureValid: false,
        status: WebhookEventStatus.FAILED,
      }),
    });
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "PAYMENT_WEBHOOK_INVALID_SIGNATURE",
      }),
    );
  });

  it("13. handles concurrent webhook & callback P2002 on entitlement without failing", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );

    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "6.19.3",
    });

    const prismaMock = {
      client: {
        order: {
          findFirst: vi.fn().mockResolvedValue({
            id: "ord-1",
            orderNumber: "DK-1",
            userId: "cust-1",
            status: OrderStatus.PENDING_PAYMENT,
            totalPaise: 499900,
            currency: "INR",
            items: [{ productId: "prod-1" }],
            paymentAttempts: [
              {
                id: "att-1",
                provider: PaymentProviderType.RAZORPAY,
                providerOrderId: "order_rzp_123",
                status: PaymentAttemptStatus.INITIATED,
              },
            ],
          }),
          // After P2002, re-check sees order is now PAID from concurrent webhook
          findUnique: vi.fn().mockResolvedValue({ status: OrderStatus.PAID }),
        },
        $transaction: vi.fn().mockRejectedValue(p2002),
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.verifyCheckoutPayment(
      "ord-1",
      {
        razorpayOrderId: "order_rzp_123",
        razorpayPaymentId: "pay_rzp_123",
        razorpaySignature: signCheckout("order_rzp_123", "pay_rzp_123"),
      },
      CUSTOMER_ACTOR,
    );

    expect(res.orderStatus).toBe(OrderStatus.PAID);
    expect(res.entitlementGranted).toBe(true);
  });

  it("14. handles payment.failed webhook without granting entitlement", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );

    const payload = {
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_fail",
            order_id: "order_rzp_123",
            amount: 499900,
            currency: "INR",
            status: "failed",
            error_description: "Insufficient funds",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);

    const attemptUpdate = vi.fn().mockResolvedValue({});
    const webhookUpdate = vi.fn().mockResolvedValue({});
    const entitlementCreate = vi.fn();

    const prismaMock = {
      client: {
        paymentWebhookEvent: {
          create: vi.fn().mockResolvedValue({ id: "wh-fail-1" }),
          update: webhookUpdate,
        },
        paymentAttempt: {
          findFirst: vi.fn().mockResolvedValue({
            id: "att-1",
            orderId: "ord-1",
            status: PaymentAttemptStatus.INITIATED,
            providerPaymentId: null,
          }),
          update: attemptUpdate,
        },
        entitlement: { create: entitlementCreate },
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_fail_1",
    });

    expect(res).toEqual({ received: true, status: "PROCESSED" });
    expect(attemptUpdate).toHaveBeenCalledWith({
      where: { id: "att-1" },
      data: {
        status: PaymentAttemptStatus.FAILED,
        providerPaymentId: "pay_rzp_fail",
        failureReason: "Insufficient funds",
      },
    });
    expect(entitlementCreate).not.toHaveBeenCalled();
  });

  it("15. retries FAILED webhook event atomically without creating duplicate entitlement", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_rzp_123",
            order_id: "order_rzp_123",
            amount: 499900,
            currency: "INR",
            status: "captured",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);
    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "6.19.3",
    });

    const tx = {
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-1",
          userId: "cust-1",
          status: OrderStatus.PENDING_PAYMENT,
          items: [{ productId: "prod-1" }],
        }),
        update: vi.fn().mockResolvedValue({ status: OrderStatus.PAID }),
      },
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          status: PaymentAttemptStatus.INITIATED,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      entitlement: {
        // Already exists for same orderId -> grantEntitlementTx returns existing without creating duplicate
        findFirst: vi.fn().mockResolvedValue({
          id: "ent-1",
          orderId: "ord-1",
          status: EntitlementStatus.ACTIVE,
        }),
        create: vi.fn(),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    const webhookUpdate = vi.fn().mockResolvedValue({});
    const prismaMock = {
      client: {
        paymentWebhookEvent: {
          create: vi.fn().mockRejectedValue(p2002),
          findUnique: vi.fn().mockResolvedValue({
            id: "wh-failed-1",
            status: WebhookEventStatus.FAILED,
          }),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          update: webhookUpdate,
        },
        paymentAttempt: {
          findFirst: vi.fn().mockResolvedValue({
            id: "att-1",
            orderId: "ord-1",
            order: {
              id: "ord-1",
              totalPaise: 499900,
              currency: "INR",
            },
          }),
        },
        $transaction: vi.fn(async (cb) => cb(tx)),
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_retry_1",
    });

    expect(res).toEqual({ received: true, status: "PROCESSED" });
    expect(tx.entitlement.create).not.toHaveBeenCalled();
    expect(webhookUpdate).toHaveBeenCalledWith({
      where: { id: "wh-failed-1" },
      data: expect.objectContaining({ status: WebhookEventStatus.PROCESSED }),
    });
  });

  it("16. rejects active RECEIVED lease with 503 so Razorpay can retry", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = { event: "payment.captured" };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);
    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "6.19.3",
    });

    const prismaMock = {
      client: {
        paymentWebhookEvent: {
          create: vi.fn().mockRejectedValue(p2002),
          findUnique: vi.fn().mockResolvedValue({
            id: "wh-inflight-1",
            status: WebhookEventStatus.RECEIVED,
            leaseExpiresAt: new Date(Date.now() + 60_000),
          }),
        },
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    await expect(
      service.handleWebhook({
        provider: "razorpay",
        rawBody,
        signature: sig,
        payload,
        eventIdHeader: "evt_inflight_1",
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it("17. handles concurrent FAILED retry claim race safely", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = { event: "payment.captured" };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);
    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "6.19.3",
    });

    const prismaMock = {
      client: {
        paymentWebhookEvent: {
          create: vi.fn().mockRejectedValue(p2002),
          findUnique: vi
            .fn()
            .mockResolvedValueOnce({
              id: "wh-race-1",
              status: WebhookEventStatus.FAILED,
            })
            .mockResolvedValueOnce({
              status: WebhookEventStatus.PROCESSED,
            }),
          // Another worker won the atomic claim and already finished
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_race_1",
    });

    expect(res).toEqual({
      received: true,
      duplicate: true,
      status: "DUPLICATE_IGNORED",
    });
  });

  it("18. processes full refund.processed webhook, marks Order & PaymentAttempt REFUNDED, and revokes entitlement", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = {
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_full_1",
            payment_id: "pay_rzp_123",
            amount: 499900,
            currency: "INR",
            status: "processed",
          },
        },
        payment: {
          entity: {
            id: "pay_rzp_123",
            order_id: "order_rzp_123",
            amount: 499900,
            amount_refunded: 499900,
            refund_status: "full",
            currency: "INR",
            status: "refunded",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);

    const tx = {
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          status: PaymentAttemptStatus.CAPTURED,
          amountPaise: 499900,
          refundedAmountPaise: 0,
          providerPaymentId: "pay_rzp_123",
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      paymentRefund: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "ref-1" }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amountPaise: 499900 } }),
      },
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-1",
          userId: "cust-1",
          status: OrderStatus.PAID,
          items: [{ productId: "prod-1" }],
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      entitlement: {
        findFirst: vi.fn().mockResolvedValue({
          id: "ent-1",
          status: EntitlementStatus.ACTIVE,
        }),
        update: vi.fn().mockResolvedValue({ id: "ent-1" }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    const prismaMock = {
      client: {
        paymentWebhookEvent: {
          create: vi.fn().mockResolvedValue({ id: "wh-rfnd-1" }),
          update: vi.fn().mockResolvedValue({}),
        },
        paymentAttempt: {
          findFirst: vi.fn().mockResolvedValue({
            id: "att-1",
            orderId: "ord-1",
            providerOrderId: "order_rzp_123",
            providerPaymentId: "pay_rzp_123",
            amountPaise: 499900,
            refundedAmountPaise: 0,
            currency: "INR",
            order: { id: "ord-1", totalPaise: 499900, currency: "INR" },
          }),
        },
        $transaction: vi.fn(async (cb) => cb(tx)),
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_rfnd_full_1",
    });

    expect(res).toEqual({ received: true, status: "PROCESSED" });
    expect(tx.paymentRefund.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        providerRefundId: "rfnd_full_1",
        amountPaise: 499900,
      }),
    });
    expect(tx.paymentAttempt.update).toHaveBeenCalledWith({
      where: { id: "att-1" },
      data: expect.objectContaining({
        refundedAmountPaise: 499900,
        status: PaymentAttemptStatus.REFUNDED,
      }),
    });
    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: "ord-1" },
      data: { status: OrderStatus.REFUNDED },
    });
    expect(tx.entitlement.update).toHaveBeenCalledWith({
      where: { id: "ent-1" },
      data: expect.objectContaining({
        status: EntitlementStatus.REVOKED,
        revokedReason: "Payment refunded",
      }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "PAYMENT_FULL_REFUND_PROCESSED",
      }),
    });
  });

  it("19. processes partial refund without revoking active entitlement", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = {
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_part_1",
            payment_id: "pay_rzp_123",
            amount: 100000,
            currency: "INR",
            status: "processed",
          },
        },
        payment: {
          entity: {
            id: "pay_rzp_123",
            order_id: "order_rzp_123",
            amount: 499900,
            amount_refunded: 100000,
            refund_status: "partial",
            currency: "INR",
            status: "captured",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);

    const tx = {
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          status: PaymentAttemptStatus.CAPTURED,
          amountPaise: 499900,
          refundedAmountPaise: 0,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      paymentRefund: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "ref-part-1" }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amountPaise: 100000 } }),
      },
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-1",
          userId: "cust-1",
          status: OrderStatus.PAID,
          items: [{ productId: "prod-1" }],
        }),
        update: vi.fn(),
      },
      entitlement: { update: vi.fn() },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    const prismaMock = {
      client: {
        paymentWebhookEvent: {
          create: vi.fn().mockResolvedValue({ id: "wh-rfnd-part-1" }),
          update: vi.fn().mockResolvedValue({}),
        },
        paymentAttempt: {
          findFirst: vi.fn().mockResolvedValue({
            id: "att-1",
            orderId: "ord-1",
            providerOrderId: "order_rzp_123",
            providerPaymentId: "pay_rzp_123",
            amountPaise: 499900,
            refundedAmountPaise: 0,
            currency: "INR",
            order: { id: "ord-1", totalPaise: 499900, currency: "INR" },
          }),
        },
        $transaction: vi.fn(async (cb) => cb(tx)),
      },
    } as unknown as PrismaService;

    const service = new PaymentsService(
      provider,
      prismaMock,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_rfnd_part_1",
    });

    expect(res).toEqual({ received: true, status: "PROCESSED" });
    expect(tx.paymentAttempt.update).toHaveBeenCalledWith({
      where: { id: "att-1" },
      data: { refundedAmountPaise: 100000 },
    });
    expect(tx.order.update).not.toHaveBeenCalled();
    expect(tx.entitlement.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "PAYMENT_PARTIAL_REFUND_PROCESSED",
        metadataJson: expect.objectContaining({
          refundAmountPaise: 100000,
          cumulativeRefundedPaise: 100000,
          remainingPaise: 399900,
          status: "PARTIAL_REFUND",
        }),
      }),
    });
  });

  it("20. rejects webhook missing x-razorpay-event-id header after signature verification", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = { event: "payment.captured" };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);
    const auditRecord = vi.fn();

    const service = new PaymentsService(
      provider,
      { client: {} } as unknown as PrismaService,
      { record: auditRecord } as unknown as AuditService,
      makeConfigMock(),
    );

    await expect(
      service.handleWebhook({
        provider: "razorpay",
        rawBody,
        signature: sig,
        payload,
        eventIdHeader: undefined,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ action: "PAYMENT_WEBHOOK_MISSING_EVENT_ID" }),
    );
  });

  it("21. reclaims expired RECEIVED lease atomically after simulated process crash", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = { event: "unknown.ignored" };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);
    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "6.19.3",
    });

    const webhookUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const webhookUpdate = vi.fn().mockResolvedValue({});

    const service = new PaymentsService(
      provider,
      {
        client: {
          paymentWebhookEvent: {
            create: vi.fn().mockRejectedValue(p2002),
            findUnique: vi.fn().mockResolvedValue({
              id: "wh-stale-1",
              status: WebhookEventStatus.RECEIVED,
              leaseExpiresAt: new Date(Date.now() - 10_000),
            }),
            updateMany: webhookUpdateMany,
            update: webhookUpdate,
          },
        },
      } as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_stale_1",
    });

    expect(res).toEqual({ received: true, status: "IGNORED" });
    expect(webhookUpdateMany).toHaveBeenCalledTimes(1);
    expect(webhookUpdate).toHaveBeenCalledWith({
      where: { id: "wh-stale-1" },
      data: expect.objectContaining({
        status: WebhookEventStatus.IGNORED,
        leaseExpiresAt: null,
      }),
    });
  });

  it("22. handles second partial refund bringing cumulative total to full amount and revokes entitlement once", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = {
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_part_2",
            payment_id: "pay_rzp_123",
            amount: 399900,
            currency: "INR",
            status: "processed",
          },
        },
        payment: {
          entity: {
            id: "pay_rzp_123",
            order_id: "order_rzp_123",
            amount: 499900,
            amount_refunded: 499900,
            refund_status: "full",
            currency: "INR",
            status: "refunded",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);

    const tx = {
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          status: PaymentAttemptStatus.CAPTURED,
          amountPaise: 499900,
          refundedAmountPaise: 100000,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      paymentRefund: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "ref-part-2" }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amountPaise: 499900 } }),
      },
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-1",
          userId: "cust-1",
          status: OrderStatus.PAID,
          items: [{ productId: "prod-1" }],
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      entitlement: {
        findFirst: vi.fn().mockResolvedValue({
          id: "ent-1",
          status: EntitlementStatus.ACTIVE,
        }),
        update: vi.fn().mockResolvedValue({ id: "ent-1" }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    const service = new PaymentsService(
      provider,
      {
        client: {
          paymentWebhookEvent: {
            create: vi.fn().mockResolvedValue({ id: "wh-rfnd-part-2" }),
            update: vi.fn().mockResolvedValue({}),
          },
          paymentAttempt: {
            findFirst: vi.fn().mockResolvedValue({
              id: "att-1",
              orderId: "ord-1",
              providerOrderId: "order_rzp_123",
              providerPaymentId: "pay_rzp_123",
              amountPaise: 499900,
              refundedAmountPaise: 100000,
              currency: "INR",
              order: { id: "ord-1", totalPaise: 499900, currency: "INR" },
            }),
          },
          $transaction: vi.fn(async (cb) => cb(tx)),
        },
      } as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_rfnd_part_2",
    });

    expect(res).toEqual({ received: true, status: "PROCESSED" });
    expect(tx.paymentAttempt.update).toHaveBeenCalledWith({
      where: { id: "att-1" },
      data: expect.objectContaining({
        refundedAmountPaise: 499900,
        status: PaymentAttemptStatus.REFUNDED,
      }),
    });
    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: "ord-1" },
      data: { status: OrderStatus.REFUNDED },
    });
    expect(tx.entitlement.update).toHaveBeenCalledTimes(1);
  });

  it("23. deduplicates same refund ID even if replayed with a new x-razorpay-event-id", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = {
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_part_1",
            payment_id: "pay_rzp_123",
            amount: 100000,
            currency: "INR",
            status: "processed",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);

    const tx = {
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          status: PaymentAttemptStatus.CAPTURED,
          amountPaise: 499900,
          refundedAmountPaise: 100000,
        }),
        update: vi.fn(),
      },
      paymentRefund: {
        findUnique: vi.fn().mockResolvedValue({ id: "ref-part-1" }),
        create: vi.fn(),
      },
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "ord-1",
          orderNumber: "DK-1",
          userId: "cust-1",
          status: OrderStatus.PAID,
          items: [{ productId: "prod-1" }],
        }),
      },
    };

    const service = new PaymentsService(
      provider,
      {
        client: {
          paymentWebhookEvent: {
            create: vi.fn().mockResolvedValue({ id: "wh-replay-1" }),
            update: vi.fn().mockResolvedValue({}),
          },
          paymentAttempt: {
            findFirst: vi.fn().mockResolvedValue({
              id: "att-1",
              orderId: "ord-1",
              providerOrderId: "order_rzp_123",
              providerPaymentId: "pay_rzp_123",
              amountPaise: 499900,
              refundedAmountPaise: 100000,
              currency: "INR",
              order: { id: "ord-1", totalPaise: 499900, currency: "INR" },
            }),
          },
          $transaction: vi.fn(async (cb) => cb(tx)),
        },
      } as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_replay_new_header",
    });

    expect(res).toEqual({ received: true, status: "PROCESSED" });
    expect(tx.paymentRefund.create).not.toHaveBeenCalled();
    expect(tx.paymentAttempt.update).not.toHaveBeenCalled();
  });

  it("24. ignores unsupported payment.refunded event safely", async () => {
    const provider = new RazorpayPaymentProvider(
      { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET },
      makeRazorpayClientMock(),
    );
    const payload = { event: "payment.refunded" };
    const rawBody = JSON.stringify(payload);
    const sig = signWebhook(rawBody);

    const service = new PaymentsService(
      provider,
      {
        client: {
          paymentWebhookEvent: {
            create: vi.fn().mockResolvedValue({ id: "wh-unsupported-1" }),
            update: vi.fn().mockResolvedValue({}),
          },
        },
      } as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditService,
      makeConfigMock(),
    );

    const res = await service.handleWebhook({
      provider: "razorpay",
      rawBody,
      signature: sig,
      payload,
      eventIdHeader: "evt_unsupported_1",
    });

    expect(res).toEqual({ received: true, status: "IGNORED" });
  });
});
