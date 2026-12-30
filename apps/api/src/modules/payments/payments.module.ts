import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "@designkardo/validation";
import {
  PAYMENT_PROVIDER,
  UnavailablePaymentProvider,
} from "./payment-provider";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";
import { RazorpayPaymentProvider } from "./razorpay-payment.provider";

@Module({
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    {
      provide: PAYMENT_PROVIDER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnv, true>) => {
        const keyId = configService.get("RAZORPAY_KEY_ID", { infer: true });
        const keySecret = configService.get("RAZORPAY_KEY_SECRET", {
          infer: true,
        });
        const webhookSecret = configService.get("RAZORPAY_WEBHOOK_SECRET", {
          infer: true,
        });

        if (keyId && keySecret && webhookSecret) {
          return new RazorpayPaymentProvider({
            keyId,
            keySecret,
            webhookSecret,
          });
        }

        return new UnavailablePaymentProvider();
      },
    },
  ],
  exports: [PAYMENT_PROVIDER, PaymentsService],
})
export class PaymentsModule {}
