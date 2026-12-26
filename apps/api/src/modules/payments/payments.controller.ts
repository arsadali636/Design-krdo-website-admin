import {
  Controller,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  type AuthenticatedUser,
  type PaymentProvider,
  PERMISSIONS,
} from "@designkardo/shared-types";
import {
  CurrentUser,
  Public,
  RequirePermissions,
  SkipCsrfToken,
} from "../auth/decorators/auth.decorators";
import { PrismaService } from "../prisma/prisma.module";
import { PAYMENT_PROVIDER } from "./payment-provider";

@ApiTags("payments")
@Controller()
export class PaymentsController {
  constructor(
    @Inject(PAYMENT_PROVIDER) private readonly paymentProvider: PaymentProvider,
    private readonly prisma: PrismaService,
  ) {}

  @Post("payments/orders/:orderId/initiate")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({
    summary: "Initiate payment for an order (Deferred to Phase B / Razorpay)",
  })
  async initiatePayment(
    @Param("orderId", ParseUUIDPipe) orderId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const order = await this.prisma.client.order.findFirst({
      where: { id: orderId, userId: actor.userId },
    });
    if (!order) {
      throw new NotFoundException("Order not found");
    }

    return this.paymentProvider.createPaymentOrder({
      orderId: order.id,
      orderNumber: order.orderNumber,
      amountPaise: order.totalPaise,
      currency: order.currency,
      customerEmail: actor.email,
      customerName: actor.name,
    });
  }

  @Public()
  @SkipCsrfToken()
  @Post("webhooks/payments/:provider")
  @ApiOperation({
    summary: "Payment provider webhook receiver (Deferred to Phase B)",
  })
  handleWebhook(@Param("provider") _provider: string) {
    throw new ServiceUnavailableException(
      "Payment webhook processing is deferred to Phase B",
    );
  }
}
