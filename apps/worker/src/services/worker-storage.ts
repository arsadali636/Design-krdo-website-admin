import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { StorageBucketType } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";

export interface WorkerStorageClient {
  getObjectBuffer(bucketType: StorageBucketType, key: string): Promise<Buffer>;
  uploadObject(params: {
    bucketType: StorageBucketType;
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<void>;
}

export function createWorkerStorageClient(env: AppEnv): WorkerStorageClient {
  const s3 = new S3Client({
    region: env.STORAGE_REGION,
    endpoint: env.STORAGE_ENDPOINT,
    forcePathStyle: env.STORAGE_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: env.STORAGE_ACCESS_KEY_ID,
      secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
    },
  });

  const resolveBucket = (bucketType: StorageBucketType) =>
    bucketType === "public"
      ? env.STORAGE_PUBLIC_BUCKET
      : env.STORAGE_PRIVATE_BUCKET;

  return {
    async getObjectBuffer(bucketType, key) {
      const res = await s3.send(
        new GetObjectCommand({
          Bucket: resolveBucket(bucketType),
          Key: key,
        }),
      );
      if (!res.Body) {
        throw new Error(`Empty object body for ${bucketType}:${key}`);
      }
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    },

    async uploadObject({ bucketType, key, body, contentType }) {
      await s3.send(
        new PutObjectCommand({
          Bucket: resolveBucket(bucketType),
          Key: key,
          Body: body,
          ContentType: contentType,
          CacheControl:
            bucketType === "private"
              ? "no-store"
              : "public, max-age=31536000, immutable",
        }),
      );
    },
  };
}
