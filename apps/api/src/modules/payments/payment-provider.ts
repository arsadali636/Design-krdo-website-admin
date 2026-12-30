import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type {
  CreatePaymentOrderInput,
  CreatePaymentOrderResult,
  PaymentProvider,
  ProviderPaymentDetails,
  VerifyCheckoutSignatureInput,
} from "@designkardo/shared-types";

export const PAYMENT_PROVIDER = Symbol("PAYMENT_PROVIDER");

/**
 * Fallback PaymentProvider used when Razorpay credentials are not configured.
 */
@Injectable()
export class UnavailablePaymentProvider implements PaymentProvider {
  readonly providerName = "RAZORPAY" as const;

  async createPaymentOrder(
    _input: CreatePaymentOrderInput,
  ): Promise<CreatePaymentOrderResult> {
    throw new ServiceUnavailableException(
      "Payment gateway integration is not configured",
    );
  }

  verifyWebhookSignature(_rawBody: string, _signature: string): boolean {
    return false;
  }

  verifyCheckoutSignature(_input: VerifyCheckoutSignatureInput): boolean {
    return false;
  }

  async fetchPayment(_paymentId: string): Promise<ProviderPaymentDetails> {
    throw new ServiceUnavailableException(
      "Payment gateway integration is not configured",
    );
  }
}
