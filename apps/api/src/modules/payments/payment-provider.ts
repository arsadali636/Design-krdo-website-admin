import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type {
  CreatePaymentOrderInput,
  CreatePaymentOrderResult,
  PaymentProvider,
} from "@designkardo/shared-types";

export const PAYMENT_PROVIDER = Symbol("PAYMENT_PROVIDER");

/**
 * Phase A placeholder PaymentProvider.
 * Payment gateway integration (Razorpay) is deferred to Phase B.
 */
@Injectable()
export class UnavailablePaymentProvider implements PaymentProvider {
  readonly providerName = "RAZORPAY" as const;

  async createPaymentOrder(
    _input: CreatePaymentOrderInput,
  ): Promise<CreatePaymentOrderResult> {
    throw new ServiceUnavailableException(
      "Payment gateway integration is not enabled in Phase A",
    );
  }

  verifyWebhookSignature(_rawBody: string, _signature: string): boolean {
    return false;
  }
}
