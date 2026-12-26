import { Module } from "@nestjs/common";
import { DownloadRateLimiterService } from "./download-rate-limiter.service";
import { DownloadsController } from "./downloads.controller";
import { DownloadsService } from "./downloads.service";

@Module({
  controllers: [DownloadsController],
  providers: [DownloadRateLimiterService, DownloadsService],
  exports: [DownloadsService],
})
export class DownloadsModule {}
