import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from "@nestjs/common";
import type { RawBodyRequest } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { type AuthenticatedUser, PERMISSIONS } from "@designkardo/shared-types";
import type { Request } from "express";
import { SkipThrottle } from "@nestjs/throttler";
import {
  CurrentUser,
  Public,
  RequirePermissions,
  SkipCsrfToken,
  SkipOriginCheck,
} from "../auth/decorators/auth.decorators";
import { RateLimitBucket } from "../security/rate-limit.decorators";
import { VerifyPaymentDto } from "./dto/payments.dto";
import { PaymentsService } from "./payments.service";

@ApiTags("payments")
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post("payments/orders/:orderId/initiate")
  @RateLimitBucket("payment")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({
    summary: "Initiate or resume Razorpay payment for a customer order",
  })
  initiatePayment(
    @Param("orderId", ParseUUIDPipe) orderId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.paymentsService.initiatePayment(orderId, actor);
  }

  @Post("payments/orders/:orderId/verify")
  @RateLimitBucket("payment")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({
    summary: "Verify Razorpay Checkout payment signature and settle order",
  })
  verifyPayment(
    @Param("orderId", ParseUUIDPipe) orderId: string,
    @Body() dto: VerifyPaymentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.paymentsService.verifyCheckoutPayment(orderId, dto, actor);
  }

  @Public()
  @SkipThrottle()
  @SkipCsrfToken()
  @SkipOriginCheck()
  @HttpCode(HttpStatus.OK)
  @Post("webhooks/payments/:provider")
  @ApiOperation({
    summary: "Signature-verified payment provider webhook receiver",
  })
  handleWebhook(
    @Param("provider") provider: string,
    @Req() req: RawBodyRequest<Request>,
    @Headers("x-razorpay-signature") signature?: string,
    @Headers("x-razorpay-event-id") eventIdHeader?: string,
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString("utf8") : undefined;
    return this.paymentsService.handleWebhook({
      provider,
      rawBody,
      signature,
      payload: (req.body ?? {}) as Record<string, unknown>,
      eventIdHeader,
    });
  }
}
