import { Module } from "@nestjs/common";
import { AdminAssetsController } from "./assets.admin.controller";
import { AssetsService } from "./assets.service";

@Module({
  controllers: [AdminAssetsController],
  providers: [AssetsService],
  exports: [AssetsService],
})
export class AssetsModule {}
