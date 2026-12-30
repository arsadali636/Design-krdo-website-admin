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
  RequireRoles,
} from "../auth/decorators/auth.decorators";
import { RateLimitBucket } from "../security/rate-limit.decorators";
import {
  ApproveTestAccessRequestDto,
  CreateTestAccessRequestDto,
  RejectTestAccessRequestDto,
  RevokeTestAccessRequestDto,
} from "./dto/test-access.dto";
import { TestAccessService } from "./test-access.service";

@ApiTags("test-access")
@Controller()
export class TestAccessController {
  constructor(private readonly testAccessService: TestAccessService) {}

  @Post("test-access/requests")
  @RateLimitBucket("sensitive")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({
    summary:
      "Customer requests non-production test access for an unpaid order (disabled in prod)",
  })
  createRequest(
    @Body() dto: CreateTestAccessRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.testAccessService.createRequest(dto, actor);
  }

  @Get("me/test-access-requests")
  @RequirePermissions(PERMISSIONS.ORDERS_CREATE)
  @ApiOperation({
    summary: "List current customer's test access requests and statuses",
  })
  listMyRequests(@CurrentUser() actor: AuthenticatedUser) {
    return this.testAccessService.listCustomerRequests(actor.userId);
  }

  @Get("admin/test-access-requests")
  @RequireRoles("ADMIN")
  @RequirePermissions(PERMISSIONS.ORDERS_READ)
  @ApiOperation({
    summary:
      "List test access requests and grant/revocation audit history (Admin)",
  })
  listAdminOverview() {
    return this.testAccessService.listAdminOverview();
  }

  @Post("admin/test-access-requests/:requestId/approve")
  @RequireRoles("ADMIN")
  @RequirePermissions(PERMISSIONS.DEV_ENTITLEMENT_GRANT)
  @ApiOperation({
    summary:
      "Approve a pending test access request and grant a TEST_ACCESS entitlement (non-prod only)",
  })
  approveRequest(
    @Param("requestId", ParseUUIDPipe) requestId: string,
    @Body() dto: ApproveTestAccessRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.testAccessService.approveRequest(requestId, dto, actor);
  }

  @Post("admin/test-access-requests/:requestId/reject")
  @RequireRoles("ADMIN")
  @RequirePermissions(PERMISSIONS.DEV_ENTITLEMENT_GRANT)
  @ApiOperation({
    summary: "Reject a pending test access request (Admin)",
  })
  rejectRequest(
    @Param("requestId", ParseUUIDPipe) requestId: string,
    @Body() dto: RejectTestAccessRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.testAccessService.rejectRequest(requestId, dto, actor);
  }

  @Post("admin/test-access-requests/:requestId/revoke")
  @RequireRoles("ADMIN")
  @RequirePermissions(PERMISSIONS.ENTITLEMENTS_REVOKE)
  @ApiOperation({
    summary: "Revoke an approved test access entitlement (Admin)",
  })
  revokeRequest(
    @Param("requestId", ParseUUIDPipe) requestId: string,
    @Body() dto: RevokeTestAccessRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.testAccessService.revokeRequest(requestId, dto, actor);
  }
}
