import { disconnectPrisma, prisma } from "@designkardo/db";
import {
  ASSET_JOB_NAMES,
  QUEUE_NAMES,
  type VerifyAndProcessAssetJobPayload,
} from "@designkardo/shared-types";
import { validateEnv } from "@designkardo/validation";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { processAssetJob } from "./processors/asset.processor.js";
import { createWorkerStorageClient } from "./services/worker-storage.js";

function logJson(
  level: "info" | "warn" | "error",
  message: string,
  meta?: Record<string, unknown>,
) {
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    service: "designkardo-worker",
    message,
    ...meta,
  });
  if (level === "error") {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
}

async function bootstrap() {
  const env = validateEnv(process.env);
  const storage = createWorkerStorageClient(env);

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
  });

  const worker = new Worker<VerifyAndProcessAssetJobPayload>(
    QUEUE_NAMES.ASSET_PROCESSING,
    async (job) => {
      if (job.name !== ASSET_JOB_NAMES.VERIFY_AND_PROCESS_ASSET) {
        logJson("warn", `Ignoring unknown job name: ${job.name}`, {
          jobId: job.id,
        });
        return;
      }

      logJson("info", "Processing asset job", {
        jobId: job.id,
        assetId: job.data.assetId,
        attempt: job.attemptsMade + 1,
      });

      return processAssetJob(job.data, { db: prisma, storage });
    },
    {
      connection,
      concurrency: 4,
    },
  );

  worker.on("completed", (job) => {
    logJson("info", "Asset job completed", {
      jobId: job.id,
      assetId: job.data.assetId,
    });
  });

  worker.on("failed", (job, err) => {
    logJson("error", "Asset job failed", {
      jobId: job?.id,
      assetId: job?.data?.assetId,
      attemptsMade: job?.attemptsMade,
      error: err.message,
    });
  });

  const shutdown = async (signal: string) => {
    logJson("info", `Received ${signal}, shutting down worker gracefully`);
    await worker.close();
    await connection.quit();
    await disconnectPrisma();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  logJson("info", "DesignKardo worker started", {
    queue: QUEUE_NAMES.ASSET_PROCESSING,
  });
}

void bootstrap();
