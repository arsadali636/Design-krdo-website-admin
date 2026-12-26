import { InjectQueue } from "@nestjs/bullmq";
import { Global, Injectable, Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import {
  ASSET_JOB_NAMES,
  QUEUE_NAMES,
  type VerifyAndProcessAssetJobPayload,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { Queue } from "bullmq";

@Injectable()
export class AssetQueueService {
  constructor(
    @InjectQueue(QUEUE_NAMES.ASSET_PROCESSING)
    private readonly assetQueue: Queue<VerifyAndProcessAssetJobPayload>,
  ) {}

  async enqueueVerifyAndProcess(payload: VerifyAndProcessAssetJobPayload) {
    return this.assetQueue.add(
      ASSET_JOB_NAMES.VERIFY_AND_PROCESS_ASSET,
      payload,
      {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    );
  }
}

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => ({
        connection: {
          url: config.get("REDIS_URL", { infer: true }),
          maxRetriesPerRequest: null,
          lazyConnect: true,
        },
      }),
    }),
    BullModule.registerQueue({
      name: QUEUE_NAMES.ASSET_PROCESSING,
    }),
  ],
  providers: [AssetQueueService],
  exports: [AssetQueueService, BullModule],
})
export class QueueModule {}
