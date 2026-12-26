import { Body, Controller, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { type AuthenticatedUser, PERMISSIONS } from "@designkardo/shared-types";
import {
  CurrentUser,
  RequirePermissions,
} from "../auth/decorators/auth.decorators";
import {
  GrantDevEntitlementDto,
  RevokeEntitlementDto,
} from "./dto/entitlements.dto";
import { EntitlementsService } from "./entitlements.service";

@ApiTags("entitlements")
@Controller()
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  @Post("dev/entitlements/grant")
  @RequirePermissions(PERMISSIONS.DEV_ENTITLEMENT_GRANT)
  @ApiOperation({
    summary:
      "Non-production QA endpoint to grant a DEV_TEST_GRANT entitlement (disabled in prod)",
  })
  grantDevEntitlement(
    @Body() dto: GrantDevEntitlementDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.entitlementsService.grantDevEntitlement(dto, actor);
  }

  @Post("admin/entitlements/revoke")
  @RequirePermissions(PERMISSIONS.ENTITLEMENTS_REVOKE)
  @ApiOperation({
    summary: "Transactionally revoke an active entitlement (Admin)",
  })
  revokeEntitlement(
    @Body() dto: RevokeEntitlementDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.entitlementsService.revokeEntitlementAdmin(dto, actor);
  }
}
