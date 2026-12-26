import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { type AuthenticatedUser, PERMISSIONS } from "@designkardo/shared-types";
import type { Request } from "express";
import {
  CurrentUser,
  RequirePermissions,
} from "../auth/decorators/auth.decorators";
import { DownloadsService } from "./downloads.service";

@ApiTags("downloads")
@Controller()
export class DownloadsController {
  constructor(private readonly downloadsService: DownloadsService) {}

  @Get("me/purchases")
  @RequirePermissions(PERMISSIONS.PURCHASES_READ)
  @ApiOperation({ summary: "List current customer's active purchased products" })
  listMyPurchases(@CurrentUser() actor: AuthenticatedUser) {
    return this.downloadsService.listMyPurchases(actor.userId);
  }

  @Get("me/purchases/:productId")
  @RequirePermissions(PERMISSIONS.PURCHASES_READ)
  @ApiOperation({
    summary: "Get categorized downloadable project library for a purchased product",
  })
  getPurchasedLibrary(
    @Param("productId", ParseUUIDPipe) productId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.downloadsService.getPurchasedProductLibrary(
      actor.userId,
      productId,
    );
  }

  @Post("me/purchases/:productId/assets/:assetId/download")
  @RequirePermissions(PERMISSIONS.DOWNLOADS_EXECUTE)
  @ApiOperation({
    summary: "Verify active entitlement and issue 60s signed private download URL",
  })
  requestDownload(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.downloadsService.generateAuthorizedDownload(
      actor.userId,
      productId,
      assetId,
      {
        ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
        userAgent: req.headers["user-agent"] ?? null,
      },
    );
  }

  @Get("me/downloads")
  @RequirePermissions(PERMISSIONS.DOWNLOADS_EXECUTE)
  @ApiOperation({ summary: "List current customer's download history" })
  listMyDownloads(@CurrentUser() actor: AuthenticatedUser) {
    return this.downloadsService.listMyDownloads(actor.userId);
  }

  @Get("admin/downloads/audit")
  @RequirePermissions(PERMISSIONS.AUDIT_READ)
  @ApiOperation({ summary: "View platform-wide download audit logs (Admin)" })
  listAdminAudit() {
    return this.downloadsService.listAdminDownloadAudit();
  }
}
