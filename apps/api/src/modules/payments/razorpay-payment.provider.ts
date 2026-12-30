import { BadRequestException, Injectable } from "@nestjs/common";
import type {
  CreatePaymentOrderInput,
  CreatePaymentOrderResult,
  PaymentProvider,
  ProviderPaymentDetails,
  VerifyCheckoutSignatureInput,
} from "@designkardo/shared-types";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";

export interface RazorpayProviderConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export interface RazorpayClientLike {
  orders: {
    create(params: {
      amount: number;
      currency: string;
      receipt: string;
      notes?: Record<string, string>;
    }): Promise<{
      id: string;
      amount: number | string;
      currency: string;
    }>;
  };
  payments: {
    fetch(paymentId: string): Promise<{
      id: string;
      order_id?: string | null;
      amount: number | string;
      currency: string;
      status: string;
      method?: string | null;
      error_description?: string | null;
    }>;
  };
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  if (!expectedHex || !actualHex) return false;
  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const actualBuf = Buffer.from(actualHex.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

@Injectable()
export class RazorpayPaymentProvider implements PaymentProvider {
  readonly providerName = "RAZORPAY" as const;
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;
  private readonly client: RazorpayClientLike;

  constructor(
    config: RazorpayProviderConfig,
    client?: RazorpayClientLike,
  ) {
    if (!config.keyId || !config.keySecret || !config.webhookSecret) {
      throw new Error(
        "RazorpayPaymentProvider requires keyId, keySecret, and webhookSecret",
      );
    }
    this.keyId = config.keyId;
    this.keySecret = config.keySecret;
    this.webhookSecret = config.webhookSecret;
    this.client =
      client ??
      (new Razorpay({
        key_id: config.keyId,
        key_secret: config.keySecret,
      }) as unknown as RazorpayClientLike);
  }

  async createPaymentOrder(
    input: CreatePaymentOrderInput,
  ): Promise<CreatePaymentOrderResult> {
    if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
      throw new BadRequestException("Invalid payment amount");
    }
    if (input.currency !== "INR") {
      throw new BadRequestException("Only INR currency is supported");
    }

    const rzpOrder = await this.client.orders.create({
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.orderNumber,
      notes: {
        orderId: input.orderId,
        orderNumber: input.orderNumber,
      },
    });

    return {
      provider: "RAZORPAY",
      providerOrderId: rzpOrder.id,
      amountPaise: Number(rzpOrder.amount),
      currency: rzpOrder.currency,
      keyId: this.keyId,
    };
  }

  verifyCheckoutSignature(input: VerifyCheckoutSignatureInput): boolean {
    if (
      !input.razorpayOrderId ||
      !input.razorpayPaymentId ||
      !input.razorpaySignature
    ) {
      return false;
    }
    const payload = `${input.razorpayOrderId}|${input.razorpayPaymentId}`;
    const expected = createHmac("sha256", this.keySecret)
      .update(payload)
      .digest("hex");
    return timingSafeHexEqual(expected, input.razorpaySignature);
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!rawBody || !signature) {
      return false;
    }
    const expected = createHmac("sha256", this.webhookSecret)
      .update(rawBody)
      .digest("hex");
    return timingSafeHexEqual(expected, signature);
  }

  async fetchPayment(paymentId: string): Promise<ProviderPaymentDetails> {
    const payment = await this.client.payments.fetch(paymentId);
    return {
      id: payment.id,
      orderId: payment.order_id ?? null,
      amountPaise: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
      method: payment.method ?? null,
      errorDescription: payment.error_description ?? null,
    };
  }
}
