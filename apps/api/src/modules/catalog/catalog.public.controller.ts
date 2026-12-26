import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "../auth/decorators/auth.decorators";
import { CatalogService } from "./catalog.service";
import { ListProductsQueryDto } from "./dto/catalog.dto";

@ApiTags("catalog")
@Public()
@Controller()
export class PublicCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get("categories")
  @ApiOperation({ summary: "List active product categories" })
  listCategories() {
    return this.catalogService.listPublicCategories();
  }

  @Get("products")
  @ApiOperation({ summary: "List and filter published architectural products" })
  listPublished(@Query() query: ListProductsQueryDto) {
    return this.catalogService.listPublishedProducts(query);
  }

  @Get("products/:slug")
  @ApiOperation({ summary: "Get published architectural product by slug" })
  getBySlug(@Param("slug") slug: string) {
    return this.catalogService.getPublishedProductBySlug(slug);
  }
}
