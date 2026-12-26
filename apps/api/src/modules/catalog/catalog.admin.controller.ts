import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { type AuthenticatedUser, PERMISSIONS } from "@designkardo/shared-types";
import {
  CurrentUser,
  RequirePermissions,
  RequireRoles,
} from "../auth/decorators/auth.decorators";
import { CatalogService } from "./catalog.service";
import {
  CreateCategoryDto,
  CreateProductDto,
  ListProductsQueryDto,
  UpdateCategoryDto,
  UpdateProductDto,
} from "./dto/catalog.dto";

@ApiTags("admin-catalog")
@RequireRoles("ADMIN")
@Controller("admin")
export class AdminCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Post("categories")
  @RequirePermissions(PERMISSIONS.CATALOG_WRITE)
  @ApiOperation({ summary: "Create product category (Admin)" })
  createCategory(
    @Body() dto: CreateCategoryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogService.createCategory(dto, actor);
  }

  @Patch("categories/:id")
  @RequirePermissions(PERMISSIONS.CATALOG_WRITE)
  @ApiOperation({ summary: "Update product category (Admin)" })
  updateCategory(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogService.updateCategory(id, dto, actor);
  }

  @Get("products")
  @RequirePermissions(PERMISSIONS.ADMIN_CATALOG_READ)
  @ApiOperation({ summary: "List all products including drafts (Admin)" })
  listAdminProducts(@Query() query: ListProductsQueryDto) {
    return this.catalogService.listAdminProducts(query);
  }

  @Get("products/:id")
  @RequirePermissions(PERMISSIONS.ADMIN_CATALOG_READ)
  @ApiOperation({ summary: "Get product by ID (Admin)" })
  getAdminProduct(@Param("id", ParseUUIDPipe) id: string) {
    return this.catalogService.getAdminProductById(id);
  }

  @Get("products/:id/preview")
  @RequirePermissions(PERMISSIONS.ADMIN_CATALOG_READ)
  @ApiOperation({
    summary: "Preview sanitized customer-facing product page before publishing",
  })
  getDraftPreview(@Param("id", ParseUUIDPipe) id: string) {
    return this.catalogService.getAdminDraftPreview(id);
  }

  @Post("products")
  @RequirePermissions(PERMISSIONS.CATALOG_WRITE)
  @ApiOperation({ summary: "Create draft architectural product (Admin)" })
  createProduct(
    @Body() dto: CreateProductDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogService.createProduct(dto, actor);
  }

  @Patch("products/:id")
  @RequirePermissions(PERMISSIONS.CATALOG_WRITE)
  @ApiOperation({ summary: "Update product details and FAQs (Admin)" })
  updateProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogService.updateProduct(id, dto, actor);
  }

  @Post("products/:id/publish")
  @RequirePermissions(PERMISSIONS.CATALOG_PUBLISH)
  @ApiOperation({ summary: "Validate and publish product (Admin)" })
  publishProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogService.publishProduct(id, actor);
  }

  @Post("products/:id/unpublish")
  @RequirePermissions(PERMISSIONS.CATALOG_PUBLISH)
  @ApiOperation({ summary: "Unpublish product back to DRAFT (Admin)" })
  unpublishProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogService.unpublishProduct(id, actor);
  }

  @Post("products/:id/archive")
  @RequirePermissions(PERMISSIONS.CATALOG_PUBLISH)
  @ApiOperation({ summary: "Archive product (Admin)" })
  archiveProduct(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogService.archiveProduct(id, actor);
  }
}
