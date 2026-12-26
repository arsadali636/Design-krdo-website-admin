export type StorageBucketType = "public" | "private";

export interface StorageUploadInput {
  bucketType: StorageBucketType;
  key: string;
  body: Buffer;
  contentType: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}

export interface StorageObjectMetadata {
  key: string;
  bucketType: StorageBucketType;
  contentLength: number;
  contentType?: string;
  eTag?: string;
  lastModified?: Date;
}

export interface PresignedUploadUrlInput {
  bucketType: "private";
  key: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds?: number;
}

export interface PresignedUploadUrlResult {
  url: string;
  key: string;
  expiresAt: string;
}

export interface PresignedDownloadUrlInput {
  bucketType: "private";
  key: string;
  downloadFileName: string;
  expiresInSeconds?: number;
}

export interface PresignedDownloadUrlResult {
  url: string;
  expiresAt: string;
}

export interface StorageProvider {
  uploadObject(input: StorageUploadInput): Promise<void>;
  objectExists(bucketType: StorageBucketType, key: string): Promise<boolean>;
  getObjectMetadata(
    bucketType: StorageBucketType,
    key: string,
  ): Promise<StorageObjectMetadata | null>;
  getObjectBuffer(bucketType: StorageBucketType, key: string): Promise<Buffer>;
  deleteObject(bucketType: StorageBucketType, key: string): Promise<void>;
  getPresignedUploadUrl(
    input: PresignedUploadUrlInput,
  ): Promise<PresignedUploadUrlResult>;
  getPresignedDownloadUrl(
    input: PresignedDownloadUrlInput,
  ): Promise<PresignedDownloadUrlResult>;
}

export const QUEUE_NAMES = {
  ASSET_PROCESSING: "asset-processing",
} as const;

export const ASSET_JOB_NAMES = {
  VERIFY_AND_PROCESS_ASSET: "verify-and-process-asset",
} as const;

export interface VerifyAndProcessAssetJobPayload {
  assetId: string;
  productId: string;
  privateStorageKey: string;
  expectedChecksumSha256?: string;
}

export interface DependencyCheckStatus {
  status: "up" | "down" | "unconfigured";
  latencyMs?: number;
  message?: string;
}

export interface HealthCheckResponse {
  status: "ok";
  service: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface ReadinessCheckResponse {
  status: "ready" | "degraded";
  service: string;
  timestamp: string;
  checks: {
    database: DependencyCheckStatus;
    redis: DependencyCheckStatus;
    storage: DependencyCheckStatus;
  };
}
