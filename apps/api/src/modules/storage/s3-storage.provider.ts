import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  PresignedDownloadUrlInput,
  PresignedDownloadUrlResult,
  PresignedUploadUrlInput,
  PresignedUploadUrlResult,
  StorageBucketType,
  StorageObjectMetadata,
  StorageProvider,
  StorageUploadInput,
} from "@designkardo/shared-types";
import { type AppEnv, isAllowedAssetFile } from "@designkardo/validation";
import * as path from "node:path";
import { MAX_PRESIGNED_TTL_SECONDS, S3_CLIENT_TOKEN } from "./storage.constants";

@Injectable()
export class S3CompatibleStorageProvider implements StorageProvider {
  private readonly s3Client: S3Client;
  private readonly signingS3Client: S3Client;
  private readonly publicBucket: string;
  private readonly privateBucket: string;
  private readonly defaultTtlSeconds: number;

  constructor(
    private readonly configService: ConfigService<AppEnv, true>,
    @Optional() @Inject(S3_CLIENT_TOKEN) customClient?: S3Client,
  ) {
    this.publicBucket = this.configService.get("STORAGE_PUBLIC_BUCKET", {
      infer: true,
    });
    this.privateBucket = this.configService.get("STORAGE_PRIVATE_BUCKET", {
      infer: true,
    });
    this.defaultTtlSeconds = Math.min(
      this.configService.get("STORAGE_SIGNED_URL_TTL_SECONDS", { infer: true }),
      MAX_PRESIGNED_TTL_SECONDS,
    );

    const region = this.configService.get("STORAGE_REGION", { infer: true });
    const endpoint = this.configService.get("STORAGE_ENDPOINT", {
      infer: true,
    });
    const publicEndpoint = this.configService.get("STORAGE_PUBLIC_ENDPOINT", {
      infer: true,
    });
    const forcePathStyle = this.configService.get("STORAGE_FORCE_PATH_STYLE", {
      infer: true,
    });
    const credentials = {
      accessKeyId: this.configService.get("STORAGE_ACCESS_KEY_ID", {
        infer: true,
      }),
      secretAccessKey: this.configService.get("STORAGE_SECRET_ACCESS_KEY", {
        infer: true,
      }),
    };

    this.s3Client =
      customClient ??
      new S3Client({
        region,
        endpoint,
        forcePathStyle,
        credentials,
      });

    this.signingS3Client =
      customClient ??
      (publicEndpoint && publicEndpoint !== endpoint
        ? new S3Client({
            region,
            endpoint: publicEndpoint,
            forcePathStyle,
            credentials,
          })
        : this.s3Client);
  }

  private resolveBucket(bucketType: StorageBucketType): string {
    return bucketType === "public" ? this.publicBucket : this.privateBucket;
  }

  private normalizeTtl(requested?: number): number {
    const ttl = requested ?? this.defaultTtlSeconds;
    if (ttl < 15 || ttl > MAX_PRESIGNED_TTL_SECONDS) {
      throw new BadRequestException(
        `Presigned URL TTL must be between 15 and ${MAX_PRESIGNED_TTL_SECONDS} seconds`,
      );
    }
    return ttl;
  }

  async uploadObject(input: StorageUploadInput): Promise<void> {
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.resolveBucket(input.bucketType),
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        CacheControl:
          input.cacheControl ??
          (input.bucketType === "private" ? "no-store" : "public, max-age=31536000, immutable"),
        Metadata: input.metadata,
      }),
    );
  }

  async objectExists(
    bucketType: StorageBucketType,
    key: string,
  ): Promise<boolean> {
    const meta = await this.getObjectMetadata(bucketType, key);
    return meta !== null;
  }

  async getObjectMetadata(
    bucketType: StorageBucketType,
    key: string,
  ): Promise<StorageObjectMetadata | null> {
    try {
      const res = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: this.resolveBucket(bucketType),
          Key: key,
        }),
      );
      return {
        key,
        bucketType,
        contentLength: res.ContentLength ?? 0,
        contentType: res.ContentType,
        eTag: res.ETag,
        lastModified: res.LastModified,
      };
    } catch (error: unknown) {
      const err = error as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (
        err?.name === "NotFound" ||
        err?.$metadata?.httpStatusCode === 404
      ) {
        return null;
      }
      throw error;
    }
  }

  async getObjectBuffer(
    bucketType: StorageBucketType,
    key: string,
  ): Promise<Buffer> {
    const res = await this.s3Client.send(
      new GetObjectCommand({
        Bucket: this.resolveBucket(bucketType),
        Key: key,
      }),
    );
    if (!res.Body) {
      throw new Error(`Empty response body for key ${key}`);
    }
    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async deleteObject(
    bucketType: StorageBucketType,
    key: string,
  ): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.resolveBucket(bucketType),
        Key: key,
      }),
    );
  }

  async getPresignedUploadUrl(
    input: PresignedUploadUrlInput,
  ): Promise<PresignedUploadUrlResult> {
    if (input.bucketType !== "private") {
      throw new BadRequestException(
        "Direct uploads are only permitted to the private bucket",
      );
    }

    const ext = path.extname(input.key).replace(/^\./, "");
    const check = isAllowedAssetFile({
      fileExtension: ext,
      mimeType: input.contentType,
      fileSizeBytes: input.contentLength,
    });
    if (!check.valid) {
      throw new BadRequestException(check.reason ?? "Invalid asset file");
    }

    const ttl = this.normalizeTtl(input.expiresInSeconds);
    const command = new PutObjectCommand({
      Bucket: this.privateBucket,
      Key: input.key,
      ContentType: input.contentType,
      ContentLength: input.contentLength,
    });

    const url = await getSignedUrl(this.signingS3Client, command, {
      expiresIn: ttl,
    });
    return {
      url,
      key: input.key,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    };
  }

  async getPresignedDownloadUrl(
    input: PresignedDownloadUrlInput,
  ): Promise<PresignedDownloadUrlResult> {
    if (input.bucketType !== "private") {
      throw new BadRequestException(
        "Signed download URLs are only issued for private assets",
      );
    }

    const ttl = this.normalizeTtl(input.expiresInSeconds);
    const sanitizedFilename = path
      .basename(input.downloadFileName)
      .replace(/["\\/\r\n]/g, "_");

    const command = new GetObjectCommand({
      Bucket: this.privateBucket,
      Key: input.key,
      ResponseContentDisposition: `attachment; filename="${sanitizedFilename}"`,
      ResponseCacheControl: "no-store",
    });

    const url = await getSignedUrl(this.signingS3Client, command, {
      expiresIn: ttl,
    });
    return {
      url,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    };
  }
}
