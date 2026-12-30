import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EntitlementGrantSource,
  EntitlementStatus,
  grantEntitlementTx,
  OrderStatus,
  PaymentAttemptStatus,
  PaymentProviderType,
  PaymentRefundStatus,
  Prisma,
  revokeEntitlementTx,
  UserRole,
  WebhookEventStatus,
} from "@designkardo/db";
import type {
  AuthenticatedUser,
  InitiatePaymentResponseDto,
  PaymentProvider,
  VerifyPaymentResponseDto,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import type { VerifyPaymentDto } from "./dto/payments.dto";
import { PAYMENT_PROVIDER } from "./payment-provider";

const IN_FLIGHT_LOCK_WINDOW_MS = 30_000;

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string | null;
        amount?: number;
        amount_refunded?: number;
        refund_status?: string | null;
        currency?: string;
        status?: string;
        error_description?: string | null;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
        amount?: number;
        amount_paid?: number;
        currency?: string;
        status?: string;
      };
    };
  };
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PAYMENT_PROVIDER) private readonly paymentProvider: PaymentProvider,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {}

  private isP2002(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    );
  }

  async initiatePayment(
    orderId: string,
    actor: AuthenticatedUser,
  ): Promise<InitiatePaymentResponseDto> {
    const prep = await this.prisma.client.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, userId: actor.userId },
        include: {
          items: true,
          paymentAttempts: {
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!order) {
        throw new NotFoundException("Order not found");
      }

      if (order.status === OrderStatus.PAID) {
        throw new ConflictException("Order is already paid");
      }

      if (
        order.status === OrderStatus.CANCELLED ||
        order.status === OrderStatus.EXPIRED ||
        order.status === OrderStatus.REFUNDED ||
        order.status === OrderStatus.REFUND_REQUESTED
      ) {
        throw new BadRequestException(
          `Order cannot be paid in status ${order.status}`,
        );
      }

      if (order.totalPaise <= 0 || order.currency !== "INR") {
        throw new BadRequestException(
          "Order amount or currency is invalid for Razorpay",
        );
      }

      const productIds = order.items.map((item) => item.productId);
      if (productIds.length > 0) {
        const now = new Date();
        const activeEntitlement = await tx.entitlement.findFirst({
          where: {
            userId: actor.userId,
            productId: { in: productIds },
            status: EntitlementStatus.ACTIVE,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
        });
        if (activeEntitlement) {
          throw new ConflictException(
            "You already have an active entitlement for this product",
          );
        }
      }

      const capturedAttempt = order.paymentAttempts.find(
        (a) => a.status === PaymentAttemptStatus.CAPTURED,
      );
      if (capturedAttempt) {
        throw new ConflictException("Order payment is already captured");
      }

      const reusableAttempt = order.paymentAttempts.find(
        (a) =>
          a.provider === PaymentProviderType.RAZORPAY &&
          a.status === PaymentAttemptStatus.INITIATED &&
          Boolean(a.providerOrderId) &&
          a.amountPaise === order.totalPaise &&
          a.currency === order.currency,
      );

      if (reusableAttempt && reusableAttempt.providerOrderId) {
        if (order.status === OrderStatus.CREATED) {
          await tx.order.update({
            where: { id: order.id },
            data: { status: OrderStatus.PENDING_PAYMENT },
          });
        }
        return {
          reused: true as const,
          order,
          attempt: reusableAttempt,
          previousOrderStatus: order.status,
        };
      }

      const nowMs = Date.now();
      const inFlightAttempt = order.paymentAttempts.find(
        (a) =>
          a.status === PaymentAttemptStatus.INITIATED &&
          !a.providerOrderId &&
          nowMs - a.createdAt.getTime() < IN_FLIGHT_LOCK_WINDOW_MS,
      );
      if (inFlightAttempt) {
        throw new ConflictException(
          "Payment initiation is already in progress for this order",
        );
      }

      const attempt = await tx.paymentAttempt.create({
        data: {
          orderId: order.id,
          provider: PaymentProviderType.RAZORPAY,
          status: PaymentAttemptStatus.INITIATED,
          amountPaise: order.totalPaise,
          currency: order.currency,
          idempotencyKey: `dk_${order.id}_${randomUUID()}`,
        },
      });

      const previousOrderStatus = order.status;
      if (order.status === OrderStatus.CREATED) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: OrderStatus.PENDING_PAYMENT },
        });
      }

      return {
        reused: false as const,
        order,
        attempt,
        previousOrderStatus,
      };
    });

    if (prep.reused && prep.attempt.providerOrderId) {
      const keyId =
        this.configService.get("RAZORPAY_KEY_ID", { infer: true }) ?? "";
      return {
        orderId: prep.order.id,
        orderNumber: prep.order.orderNumber,
        paymentAttemptId: prep.attempt.id,
        provider: "RAZORPAY",
        providerOrderId: prep.attempt.providerOrderId,
        amountPaise: prep.attempt.amountPaise,
        currency: prep.attempt.currency,
        keyId,
        customerName: actor.name,
        customerEmail: actor.email,
      };
    }

    try {
      const providerOrder = await this.paymentProvider.createPaymentOrder({
        orderId: prep.order.id,
        orderNumber: prep.order.orderNumber,
        amountPaise: prep.order.totalPaise,
        currency: prep.order.currency,
        customerEmail: actor.email,
        customerName: actor.name,
      });

      await this.prisma.client.paymentAttempt.update({
        where: { id: prep.attempt.id },
        data: { providerOrderId: providerOrder.providerOrderId },
      });

      await this.audit.record({
        actorUserId: actor.userId,
        actorRole: actor.role,
        action: "PAYMENT_INITIATED",
        targetType: "PaymentAttempt",
        targetId: prep.attempt.id,
        metadata: {
          orderId: prep.order.id,
          orderNumber: prep.order.orderNumber,
          provider: "RAZORPAY",
          providerOrderId: providerOrder.providerOrderId,
          amountPaise: prep.order.totalPaise,
        },
      });

      return {
        orderId: prep.order.id,
        orderNumber: prep.order.orderNumber,
        paymentAttemptId: prep.attempt.id,
        provider: providerOrder.provider,
        providerOrderId: providerOrder.providerOrderId,
        amountPaise: providerOrder.amountPaise,
        currency: providerOrder.currency,
        keyId: providerOrder.keyId,
        customerName: actor.name,
        customerEmail: actor.email,
      };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message.slice(0, 500) : "Initiation failed";
      await this.prisma.client.$transaction(async (tx) => {
        await tx.paymentAttempt.update({
          where: { id: prep.attempt.id },
          data: {
            status: PaymentAttemptStatus.FAILED,
            failureReason: message,
          },
        });
        if (prep.previousOrderStatus === OrderStatus.CREATED) {
          await tx.order.update({
            where: { id: prep.order.id },
            data: { status: OrderStatus.CREATED },
          });
        }
      });
      throw error;
    }
  }

  private async settleCapturedPayment(params: {
    orderId: string;
    attemptId: string;
    providerPaymentId: string;
    actorUserId?: string | null;
    actorRole?: UserRole | null;
    source: "CHECKOUT_CALLBACK" | "WEBHOOK";
  }): Promise<void> {
    try {
      await this.prisma.client.$transaction(async (tx) => {
        if (typeof tx.$executeRaw === "function") {
          await tx.$executeRaw`SELECT id FROM payment_attempts WHERE id = ${params.attemptId}::uuid FOR UPDATE`;
        }
        const order = await tx.order.findUnique({
          where: { id: params.orderId },
          include: { items: true },
        });
        if (!order) {
          throw new NotFoundException("Order not found during settlement");
        }

        const attempt = await tx.paymentAttempt.findUnique({
          where: { id: params.attemptId },
        });
        if (!attempt) {
          throw new NotFoundException("PaymentAttempt not found");
        }

        // Never overwrite a refunded order/attempt back to PAID/CAPTURED
        if (
          order.status === OrderStatus.REFUNDED ||
          attempt.status === PaymentAttemptStatus.REFUNDED
        ) {
          return;
        }

        if (attempt.status !== PaymentAttemptStatus.CAPTURED) {
          await tx.paymentAttempt.update({
            where: { id: attempt.id },
            data: {
              status: PaymentAttemptStatus.CAPTURED,
              providerPaymentId: params.providerPaymentId,
              verifiedAt: new Date(),
              failureReason: null,
            },
          });
        }

        if (order.status !== OrderStatus.PAID) {
          await tx.order.update({
            where: { id: order.id },
            data: { status: OrderStatus.PAID },
          });
        }

        for (const item of order.items) {
          await grantEntitlementTx(tx, {
            userId: order.userId,
            productId: item.productId,
            orderId: order.id,
            grantSource: EntitlementGrantSource.PAYMENT_VERIFIED,
            actorUserId: params.actorUserId ?? null,
            actorRole: params.actorRole ?? null,
          });
        }

        await tx.auditLog.create({
          data: {
            actorUserId: params.actorUserId ?? null,
            actorRole: params.actorRole ?? null,
            action: "PAYMENT_CAPTURED",
            targetType: "Order",
            targetId: order.id,
            metadataJson: {
              orderNumber: order.orderNumber,
              paymentAttemptId: attempt.id,
              providerPaymentId: params.providerPaymentId,
              source: params.source,
            },
          },
        });
      });
    } catch (error: unknown) {
      if (this.isP2002(error)) {
        // Concurrent settlement hit partial unique index; verify if order is now PAID
        const settledOrder = await this.prisma.client.order.findUnique({
          where: { id: params.orderId },
          select: { status: true },
        });
        if (settledOrder?.status === OrderStatus.PAID) {
          return;
        }
      }
      throw error;
    }
  }

  async verifyCheckoutPayment(
    orderId: string,
    dto: VerifyPaymentDto,
    actor: AuthenticatedUser,
  ): Promise<VerifyPaymentResponseDto> {
    const signatureValid = this.paymentProvider.verifyCheckoutSignature({
      razorpayOrderId: dto.razorpayOrderId,
      razorpayPaymentId: dto.razorpayPaymentId,
      razorpaySignature: dto.razorpaySignature,
    });

    if (!signatureValid) {
      await this.audit.record({
        actorUserId: actor.userId,
        actorRole: actor.role,
        action: "PAYMENT_SIGNATURE_INVALID",
        targetType: "Order",
        targetId: orderId,
        metadata: {
          razorpayOrderId: dto.razorpayOrderId,
          razorpayPaymentId: dto.razorpayPaymentId,
        },
      });
      throw new BadRequestException("Invalid Razorpay payment signature");
    }

    const order = await this.prisma.client.order.findFirst({
      where: { id: orderId, userId: actor.userId },
      include: {
        items: true,
        paymentAttempts: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!order) {
      throw new NotFoundException("Order not found");
    }

    const attempt = order.paymentAttempts.find(
      (a) =>
        a.provider === PaymentProviderType.RAZORPAY &&
        a.providerOrderId === dto.razorpayOrderId,
    );

    if (!attempt) {
      throw new BadRequestException(
        "Payment attempt does not match this order",
      );
    }

    if (
      order.status === OrderStatus.PAID &&
      attempt.status === PaymentAttemptStatus.CAPTURED
    ) {
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.status,
        paymentAttemptId: attempt.id,
        paymentStatus: attempt.status,
        entitlementGranted: true,
      };
    }

    const payment = await this.paymentProvider.fetchPayment(
      dto.razorpayPaymentId,
    );

    if (payment.orderId && payment.orderId !== dto.razorpayOrderId) {
      throw new BadRequestException(
        "Razorpay payment does not belong to the specified order",
      );
    }

    if (
      payment.amountPaise !== order.totalPaise ||
      payment.currency !== order.currency
    ) {
      await this.audit.record({
        actorUserId: actor.userId,
        actorRole: actor.role,
        action: "PAYMENT_AMOUNT_OR_CURRENCY_MISMATCH",
        targetType: "Order",
        targetId: order.id,
        metadata: {
          expectedAmountPaise: order.totalPaise,
          actualAmountPaise: payment.amountPaise,
          expectedCurrency: order.currency,
          actualCurrency: payment.currency,
        },
      });
      throw new BadRequestException(
        "Payment amount or currency does not match order total",
      );
    }

    if (payment.status === "failed") {
      await this.prisma.client.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: PaymentAttemptStatus.FAILED,
          providerPaymentId: payment.id,
          failureReason: payment.errorDescription ?? "Payment failed",
        },
      });
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.status,
        paymentAttemptId: attempt.id,
        paymentStatus: "FAILED",
        entitlementGranted: false,
      };
    }

    if (payment.status === "authorized") {
      await this.prisma.client.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: PaymentAttemptStatus.AUTHORIZED,
          providerPaymentId: payment.id,
        },
      });
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.status,
        paymentAttemptId: attempt.id,
        paymentStatus: "AUTHORIZED",
        entitlementGranted: false,
      };
    }

    if (payment.status !== "captured") {
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.status,
        paymentAttemptId: attempt.id,
        paymentStatus: attempt.status,
        entitlementGranted: false,
      };
    }

    await this.settleCapturedPayment({
      orderId: order.id,
      attemptId: attempt.id,
      providerPaymentId: payment.id,
      actorUserId: actor.userId,
      actorRole: actor.role as UserRole,
      source: "CHECKOUT_CALLBACK",
    });

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      orderStatus: OrderStatus.PAID,
      paymentAttemptId: attempt.id,
      paymentStatus: PaymentAttemptStatus.CAPTURED,
      entitlementGranted: true,
    };
  }

  async handleWebhook(params: {
    provider: string;
    rawBody: string | undefined;
    signature: string | undefined;
    payload: RazorpayWebhookPayload;
    eventIdHeader?: string;
  }): Promise<{ received: boolean; duplicate?: boolean; status: string }> {
    if (params.provider.toLowerCase() !== "razorpay") {
      throw new BadRequestException("Unsupported payment provider");
    }

    if (!params.rawBody || !params.signature) {
      throw new UnauthorizedException(
        "Missing webhook signature or raw request body",
      );
    }

    const signatureValid = this.paymentProvider.verifyWebhookSignature(
      params.rawBody,
      params.signature,
    );
    const eventType = params.payload?.event ?? "unknown";
    const headerEventId = params.eventIdHeader?.trim();

    if (!signatureValid) {
      if (headerEventId) {
        try {
          await this.prisma.client.paymentWebhookEvent.create({
            data: {
              provider: PaymentProviderType.RAZORPAY,
              eventId: headerEventId,
              eventType,
              payloadJson: (params.payload ?? {}) as Prisma.InputJsonValue,
              signatureValid: false,
              status: WebhookEventStatus.FAILED,
              errorMessage: "Invalid webhook signature",
            },
          });
        } catch (error: unknown) {
          if (!this.isP2002(error)) throw error;
        }
      }

      await this.audit.record({
        action: "PAYMENT_WEBHOOK_INVALID_SIGNATURE",
        targetType: "PaymentWebhookEvent",
        targetId: headerEventId ?? "missing-event-id",
        metadata: { eventType },
      });

      throw new UnauthorizedException("Invalid webhook signature");
    }

    if (!headerEventId) {
      await this.audit.record({
        action: "PAYMENT_WEBHOOK_MISSING_EVENT_ID",
        targetType: "PaymentWebhookEvent",
        targetId: "missing-event-id",
        metadata: { eventType },
      });
      throw new BadRequestException("Missing x-razorpay-event-id header");
    }

    const eventId = headerEventId;
    const leaseSeconds =
      this.configService.get("RAZORPAY_WEBHOOK_LEASE_SECONDS", {
        infer: true,
      }) ?? 120;
    const now = new Date();
    const leaseExpiresAt = new Date(now.getTime() + leaseSeconds * 1000);

    let webhookRowId: string;
    try {
      const created = await this.prisma.client.paymentWebhookEvent.create({
        data: {
          provider: PaymentProviderType.RAZORPAY,
          eventId,
          eventType,
          payloadJson: (params.payload ?? {}) as Prisma.InputJsonValue,
          signatureValid: true,
          status: WebhookEventStatus.RECEIVED,
          processingStartedAt: now,
          leaseExpiresAt,
        },
      });
      webhookRowId = created.id;
    } catch (error: unknown) {
      if (!this.isP2002(error)) {
        throw error;
      }

      const existing = await this.prisma.client.paymentWebhookEvent.findUnique({
        where: {
          provider_eventId: {
            provider: PaymentProviderType.RAZORPAY,
            eventId,
          },
        },
      });

      if (!existing) {
        throw new ServiceUnavailableException(
          "Webhook event state unavailable; please retry",
        );
      }

      if (
        existing.status === WebhookEventStatus.PROCESSED ||
        existing.status === WebhookEventStatus.IGNORED
      ) {
        return { received: true, duplicate: true, status: "DUPLICATE_IGNORED" };
      }

      if (
        existing.status === WebhookEventStatus.RECEIVED &&
        existing.leaseExpiresAt &&
        existing.leaseExpiresAt > now
      ) {
        throw new ServiceUnavailableException(
          "Webhook event is currently being processed",
        );
      }

      // existing.status === FAILED or stale/expired RECEIVED -> atomically claim lease
      const claimed = await this.prisma.client.paymentWebhookEvent.updateMany({
        where: {
          id: existing.id,
          OR: [
            { status: WebhookEventStatus.FAILED },
            {
              status: WebhookEventStatus.RECEIVED,
              leaseExpiresAt: { lte: now },
            },
            {
              status: WebhookEventStatus.RECEIVED,
              leaseExpiresAt: null,
            },
          ],
        },
        data: {
          status: WebhookEventStatus.RECEIVED,
          processingStartedAt: now,
          leaseExpiresAt,
          errorMessage: null,
          processedAt: null,
          signatureValid: true,
          payloadJson: (params.payload ?? {}) as Prisma.InputJsonValue,
        },
      });

      if (claimed.count === 0) {
        const latest = await this.prisma.client.paymentWebhookEvent.findUnique({
          where: { id: existing.id },
          select: { status: true },
        });
        if (
          latest?.status === WebhookEventStatus.PROCESSED ||
          latest?.status === WebhookEventStatus.IGNORED
        ) {
          return {
            received: true,
            duplicate: true,
            status: "DUPLICATE_IGNORED",
          };
        }
        throw new ServiceUnavailableException(
          "Webhook event is currently being processed",
        );
      }

      webhookRowId = existing.id;
    }

    try {
      if (eventType === "payment.captured" || eventType === "order.paid") {
        const paymentEntity = params.payload?.payload?.payment?.entity;
        const orderEntity = params.payload?.payload?.order?.entity;
        const providerOrderId = paymentEntity?.order_id ?? orderEntity?.id;
        const providerPaymentId = paymentEntity?.id ?? "";
        const amountPaise =
          paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount;
        const currency = paymentEntity?.currency ?? orderEntity?.currency;

        if (!providerOrderId || !providerPaymentId) {
          await this.prisma.client.paymentWebhookEvent.update({
            where: { id: webhookRowId },
            data: {
              status: WebhookEventStatus.IGNORED,
              errorMessage: "Missing providerOrderId or providerPaymentId",
              leaseExpiresAt: null,
              processedAt: new Date(),
            },
          });
          return { received: true, status: "IGNORED" };
        }

        const attempt = await this.prisma.client.paymentAttempt.findFirst({
          where: {
            provider: PaymentProviderType.RAZORPAY,
            providerOrderId,
          },
          include: { order: true },
        });

        if (!attempt) {
          await this.prisma.client.paymentWebhookEvent.update({
            where: { id: webhookRowId },
            data: {
              status: WebhookEventStatus.IGNORED,
              errorMessage: "No matching PaymentAttempt found",
              leaseExpiresAt: null,
              processedAt: new Date(),
            },
          });
          return { received: true, status: "IGNORED" };
        }

        if (
          amountPaise !== attempt.order.totalPaise ||
          currency !== attempt.order.currency
        ) {
          await this.prisma.client.paymentWebhookEvent.update({
            where: { id: webhookRowId },
            data: {
              status: WebhookEventStatus.FAILED,
              errorMessage: "Webhook amount or currency mismatch",
              leaseExpiresAt: null,
              processedAt: new Date(),
            },
          });
          await this.audit.record({
            action: "PAYMENT_WEBHOOK_AMOUNT_MISMATCH",
            targetType: "Order",
            targetId: attempt.orderId,
            metadata: {
              expectedAmountPaise: attempt.order.totalPaise,
              actualAmountPaise: amountPaise,
              expectedCurrency: attempt.order.currency,
              actualCurrency: currency,
            },
          });
          return { received: true, status: "FAILED" };
        }

        await this.settleCapturedPayment({
          orderId: attempt.orderId,
          attemptId: attempt.id,
          providerPaymentId,
          source: "WEBHOOK",
        });

        await this.prisma.client.paymentWebhookEvent.update({
          where: { id: webhookRowId },
          data: {
            status: WebhookEventStatus.PROCESSED,
            processedAt: new Date(),
          },
        });
        return { received: true, status: "PROCESSED" };
      }

      if (eventType === "payment.failed") {
        const paymentEntity = params.payload?.payload?.payment?.entity;
        const providerOrderId = paymentEntity?.order_id;
        if (providerOrderId) {
          const attempt = await this.prisma.client.paymentAttempt.findFirst({
            where: {
              provider: PaymentProviderType.RAZORPAY,
              providerOrderId,
            },
          });
          if (attempt && attempt.status !== PaymentAttemptStatus.CAPTURED) {
            await this.prisma.client.paymentAttempt.update({
              where: { id: attempt.id },
              data: {
                status: PaymentAttemptStatus.FAILED,
                providerPaymentId: paymentEntity?.id ?? attempt.providerPaymentId,
                failureReason:
                  paymentEntity?.error_description ?? "Payment failed",
              },
            });
            await this.audit.record({
              action: "PAYMENT_FAILED",
              targetType: "PaymentAttempt",
              targetId: attempt.id,
              metadata: {
                orderId: attempt.orderId,
                providerOrderId,
                providerPaymentId: paymentEntity?.id ?? null,
              },
            });
          }
        }

        await this.prisma.client.paymentWebhookEvent.update({
          where: { id: webhookRowId },
          data: {
            status: WebhookEventStatus.PROCESSED,
            processedAt: new Date(),
          },
        });
        return { received: true, status: "PROCESSED" };
      }

      if (eventType === "refund.processed") {
        const paymentEntity = params.payload?.payload?.payment?.entity;
        const refundEntity = params.payload?.payload?.refund?.entity;
        const refundId = refundEntity?.id?.trim() ?? null;
        const providerPaymentId = refundEntity?.payment_id?.trim() ?? null;
        const providerOrderId = paymentEntity?.order_id?.trim() ?? null;
        const refundCurrency = refundEntity?.currency?.trim() ?? null;
        const refundAmountPaise = refundEntity?.amount ?? null;
        const refundStatus = refundEntity?.status ?? null;

        if (!refundId || !providerPaymentId || refundStatus !== "processed") {
          await this.prisma.client.paymentWebhookEvent.update({
            where: { id: webhookRowId },
            data: {
              status: WebhookEventStatus.IGNORED,
              errorMessage:
                "Missing refund entity fields or non-processed refund status",
              leaseExpiresAt: null,
              processedAt: new Date(),
            },
          });
          return { received: true, status: "IGNORED" };
        }

        const attempt = await this.prisma.client.paymentAttempt.findFirst({
          where: {
            provider: PaymentProviderType.RAZORPAY,
            providerPaymentId,
          },
          include: { order: true },
        });

        if (
          !attempt ||
          (paymentEntity?.id && paymentEntity.id !== providerPaymentId) ||
          (providerOrderId &&
            attempt.providerOrderId &&
            attempt.providerOrderId !== providerOrderId)
        ) {
          await this.prisma.client.paymentWebhookEvent.update({
            where: { id: webhookRowId },
            data: {
              status: WebhookEventStatus.IGNORED,
              errorMessage: "No matching PaymentAttempt found for refund",
              leaseExpiresAt: null,
              processedAt: new Date(),
            },
          });
          return { received: true, status: "IGNORED" };
        }

        if (
          !refundCurrency ||
          refundCurrency !== attempt.currency ||
          typeof refundAmountPaise !== "number" ||
          !Number.isInteger(refundAmountPaise) ||
          refundAmountPaise <= 0 ||
          refundAmountPaise > attempt.amountPaise
        ) {
          await this.prisma.client.paymentWebhookEvent.update({
            where: { id: webhookRowId },
            data: {
              status: WebhookEventStatus.FAILED,
              errorMessage: "Refund amount or currency mismatch",
              leaseExpiresAt: null,
              processedAt: new Date(),
            },
          });
          await this.audit.record({
            action: "PAYMENT_REFUND_MISMATCH",
            targetType: "Order",
            targetId: attempt.orderId,
            metadata: {
              paymentAttemptId: attempt.id,
              refundId,
              expectedAmountPaise: attempt.amountPaise,
              refundAmountPaise,
              expectedCurrency: attempt.currency,
              refundCurrency,
            },
          });
          return { received: true, status: "FAILED" };
        }

        await this.prisma.client.$transaction(async (tx) => {
          if (typeof tx.$executeRaw === "function") {
            await tx.$executeRaw`SELECT id FROM payment_attempts WHERE id = ${attempt.id}::uuid FOR UPDATE`;
          }
          const freshAttempt = await tx.paymentAttempt.findUnique({
            where: { id: attempt.id },
          });
          const freshOrder = await tx.order.findUnique({
            where: { id: attempt.orderId },
            include: { items: true },
          });
          if (!freshAttempt || !freshOrder) {
            throw new NotFoundException("Order or PaymentAttempt not found");
          }

          // Deduplicate by unique (provider, providerRefundId) so replays / out-of-order events never double-count
          const existingRefund = await tx.paymentRefund.findUnique({
            where: {
              provider_providerRefundId: {
                provider: PaymentProviderType.RAZORPAY,
                providerRefundId: refundId,
              },
            },
          });
          if (existingRefund) {
            return;
          }

          if (
            freshAttempt.refundedAmountPaise + refundAmountPaise >
            freshAttempt.amountPaise
          ) {
            throw new BadRequestException(
              "Cumulative refund amount exceeds captured payment amount",
            );
          }

          await tx.paymentRefund.create({
            data: {
              paymentAttemptId: freshAttempt.id,
              provider: PaymentProviderType.RAZORPAY,
              providerRefundId: refundId,
              providerPaymentId,
              amountPaise: refundAmountPaise,
              currency: refundCurrency,
              status: PaymentRefundStatus.PROCESSED,
            },
          });

          const agg = await tx.paymentRefund.aggregate({
            where: {
              paymentAttemptId: freshAttempt.id,
              status: PaymentRefundStatus.PROCESSED,
            },
            _sum: { amountPaise: true },
          });
          const cumulativeRefundedPaise =
            agg._sum.amountPaise ??
            freshAttempt.refundedAmountPaise + refundAmountPaise;

          const isFullRefund =
            cumulativeRefundedPaise === freshAttempt.amountPaise;

          await tx.paymentAttempt.update({
            where: { id: freshAttempt.id },
            data: {
              refundedAmountPaise: cumulativeRefundedPaise,
              ...(isFullRefund
                ? { status: PaymentAttemptStatus.REFUNDED }
                : {}),
            },
          });

          if (isFullRefund) {
            if (freshOrder.status !== OrderStatus.REFUNDED) {
              await tx.order.update({
                where: { id: freshOrder.id },
                data: { status: OrderStatus.REFUNDED },
              });
            }

            for (const item of freshOrder.items) {
              await revokeEntitlementTx(tx, {
                userId: freshOrder.userId,
                productId: item.productId,
                reason: "Payment refunded",
                actorUserId: null,
                actorRole: null,
              });
            }

            await tx.auditLog.create({
              data: {
                actorUserId: null,
                actorRole: null,
                action: "PAYMENT_FULL_REFUND_PROCESSED",
                targetType: "Order",
                targetId: freshOrder.id,
                metadataJson: {
                  orderNumber: freshOrder.orderNumber,
                  paymentAttemptId: freshAttempt.id,
                  providerPaymentId,
                  refundId,
                  refundAmountPaise,
                  cumulativeRefundedPaise,
                  currency: refundCurrency,
                },
              },
            });
          } else {
            await tx.auditLog.create({
              data: {
                actorUserId: null,
                actorRole: null,
                action: "PAYMENT_PARTIAL_REFUND_PROCESSED",
                targetType: "Order",
                targetId: freshOrder.id,
                metadataJson: {
                  orderNumber: freshOrder.orderNumber,
                  paymentAttemptId: freshAttempt.id,
                  providerPaymentId,
                  refundId,
                  refundAmountPaise,
                  cumulativeRefundedPaise,
                  remainingPaise:
                    freshAttempt.amountPaise - cumulativeRefundedPaise,
                  currency: refundCurrency,
                  status: "PARTIAL_REFUND",
                },
              },
            });
          }
        });

        await this.prisma.client.paymentWebhookEvent.update({
          where: { id: webhookRowId },
          data: {
            status: WebhookEventStatus.PROCESSED,
            leaseExpiresAt: null,
            processedAt: new Date(),
          },
        });
        return { received: true, status: "PROCESSED" };
      }

      await this.prisma.client.paymentWebhookEvent.update({
        where: { id: webhookRowId },
        data: {
          status: WebhookEventStatus.IGNORED,
          leaseExpiresAt: null,
          processedAt: new Date(),
        },
      });
      return { received: true, status: "IGNORED" };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message.slice(0, 500) : "Webhook error";
      await this.prisma.client.paymentWebhookEvent.update({
        where: { id: webhookRowId },
        data: {
          status: WebhookEventStatus.FAILED,
          errorMessage: message,
          leaseExpiresAt: null,
          processedAt: new Date(),
        },
      });
      throw error;
    }
  }
}
