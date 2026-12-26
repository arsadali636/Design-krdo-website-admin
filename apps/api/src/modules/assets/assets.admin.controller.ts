import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { type AuthenticatedUser, PERMISSIONS } from "@designkardo/shared-types";
import {
  CurrentUser,
  RequirePermissions,
  RequireRoles,
} from "../auth/decorators/auth.decorators";
import { AssetsService } from "./assets.service";
import {
  CompleteAssetUploadDto,
  InitiateAssetUploadDto,
  RejectAssetDto,
  ReorderAssetsDto,
  UpdateAssetDto,
} from "./dto/assets.dto";

@ApiTags("admin-assets")
@RequireRoles("ADMIN")
@Controller("admin/products/:productId/assets")
export class AdminAssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ADMIN_CATALOG_READ)
  @ApiOperation({ summary: "List all product assets (Admin)" })
  listAssets(@Param("productId", ParseUUIDPipe) productId: string) {
    return this.assetsService.listAssets(productId);
  }

  @Post("initiate-upload")
  @RequirePermissions(PERMISSIONS.ASSETS_UPLOAD)
  @ApiOperation({ summary: "Initiate private asset upload and get presigned PUT URL" })
  initiateUpload(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Body() dto: InitiateAssetUploadDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.initiateUpload(productId, dto, actor);
  }

  @Post(":assetId/complete")
  @RequirePermissions(PERMISSIONS.ASSETS_UPLOAD)
  @ApiOperation({ summary: "Finalize upload, verify object existence, and enqueue processing" })
  completeUpload(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @Body() dto: CompleteAssetUploadDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.completeUpload(productId, assetId, dto, actor);
  }

  @Patch("reorder")
  @RequirePermissions(PERMISSIONS.ASSETS_MANAGE)
  @ApiOperation({ summary: "Reorder product assets" })
  reorderAssets(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Body() dto: ReorderAssetsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.reorderAssets(productId, dto, actor);
  }

  @Patch(":assetId")
  @RequirePermissions(PERMISSIONS.ASSETS_MANAGE)
  @ApiOperation({ summary: "Update asset metadata, category, or visibility policy" })
  updateAsset(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @Body() dto: UpdateAssetDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.updateAsset(productId, assetId, dto, actor);
  }

  @Post(":assetId/approve-public")
  @RequirePermissions(PERMISSIONS.ASSETS_APPROVE_PUBLIC)
  @ApiOperation({ summary: "Explicitly approve READY asset for public preview" })
  approvePublic(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.approvePublicPreview(productId, assetId, actor);
  }

  @Post(":assetId/reject")
  @RequirePermissions(PERMISSIONS.ASSETS_MANAGE)
  @ApiOperation({ summary: "Reject asset and revoke any public preview flags" })
  rejectAsset(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @Body() dto: RejectAssetDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.rejectAsset(productId, assetId, dto, actor);
  }

  @Post(":assetId/set-primary-elevation")
  @RequirePermissions(PERMISSIONS.ASSETS_MANAGE)
  @ApiOperation({ summary: "Select READY EXTERIOR_3D asset as primary elevation" })
  setPrimaryElevation(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.setPrimaryElevation(productId, assetId, actor);
  }

  @Delete(":assetId")
  @RequirePermissions(PERMISSIONS.ASSETS_MANAGE)
  @ApiOperation({ summary: "Delete asset from storage and database" })
  deleteAsset(
    @Param("productId", ParseUUIDPipe) productId: string,
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.assetsService.deleteAsset(productId, assetId, actor);
  }
}
