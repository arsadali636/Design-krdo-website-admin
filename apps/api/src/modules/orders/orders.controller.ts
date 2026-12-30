import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { type AuthenticatedUser, PERMISSIONS } from "@designkardo/shared-types";
import {
  CurrentUser,
  RequirePermissions,
} from "../auth/decorators/auth.decorators";
import { RateLimitBucket } from "../security/rate-limit.decorators";
import { CreateOrderDto } from "./dto/orders.dto";
import { OrdersService } from "./orders.service";

@ApiTags("orders")
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post("orders")
  @RateLimitBucket("sensitive")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({
    summary: "Create a customer order with server-verified pricing (no fake payment)",
  })
  createOrder(
    @Body() dto: CreateOrderDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.ordersService.createOrder(dto, actor);
  }

  @Get("orders")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({ summary: "List current customer's orders" })
  listMyOrders(@CurrentUser() actor: AuthenticatedUser) {
    return this.ordersService.listCustomerOrders(actor.userId);
  }

  @Get("orders/:orderId")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({ summary: "Get customer order by ID" })
  getMyOrder(
    @Param("orderId", ParseUUIDPipe) orderId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.ordersService.getCustomerOrderById(orderId, actor.userId);
  }

  @Get("admin/orders")
  @RequirePermissions(PERMISSIONS.ORDERS_READ)
  @ApiOperation({ summary: "List platform orders and payment attempts (Admin)" })
  listAdminOrders() {
    return this.ordersService.listAdminOrders();
  }
}
