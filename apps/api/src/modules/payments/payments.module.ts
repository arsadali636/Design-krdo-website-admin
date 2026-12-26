import { Module } from "@nestjs/common";
import {
  PAYMENT_PROVIDER,
  UnavailablePaymentProvider,
} from "./payment-provider";
import { PaymentsController } from "./payments.controller";

@Module({
  controllers: [PaymentsController],
  providers: [
    {
      provide: PAYMENT_PROVIDER,
      useClass: UnavailablePaymentProvider,
    },
  ],
  exports: [PAYMENT_PROVIDER],
})
export class PaymentsModule {}
