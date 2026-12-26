import { Module } from "@nestjs/common";
import { AdminCatalogController } from "./catalog.admin.controller";
import { PublicCatalogController } from "./catalog.public.controller";
import { CatalogService } from "./catalog.service";

@Module({
  controllers: [PublicCatalogController, AdminCatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
