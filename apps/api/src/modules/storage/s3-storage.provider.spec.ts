import { S3Client } from "@aws-sdk/client-s3";
import { BadRequestException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "@designkardo/validation";
import { describe, expect, it, vi } from "vitest";
import { S3CompatibleStorageProvider } from "./s3-storage.provider";

function createConfigMock(): ConfigService<AppEnv, true> {
  const values: Record<string, unknown> = {
    STORAGE_PUBLIC_BUCKET: "designkardo-public",
    STORAGE_PRIVATE_BUCKET: "designkardo-private",
    STORAGE_SIGNED_URL_TTL_SECONDS: 60,
    STORAGE_REGION: "auto",
    STORAGE_ENDPOINT: "http://localhost:9000",
    STORAGE_FORCE_PATH_STYLE: true,
    STORAGE_ACCESS_KEY_ID: "minioadmin",
    STORAGE_SECRET_ACCESS_KEY: "minioadmin_dev_password",
  };
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService<AppEnv, true>;
}

describe("S3CompatibleStorageProvider", () => {
  it("routes public and private uploads to separate buckets", async () => {
    const sendMock = vi.fn().mockResolvedValue({});
    const mockClient = { send: sendMock } as unknown as S3Client;
    const provider = new S3CompatibleStorageProvider(
      createConfigMock(),
      mockClient,
    );

    await provider.uploadObject({
      bucketType: "private",
      key: "products/1/plan.pdf",
      body: Buffer.from("%PDF-1.4"),
      contentType: "application/pdf",
    });

    await provider.uploadObject({
      bucketType: "public",
      key: "products/1/elevation.webp",
      body: Buffer.from("webp"),
      contentType: "image/webp",
    });

    expect(sendMock).toHaveBeenCalledTimes(2);
    expect(sendMock.mock.calls[0]?.[0].input.Bucket).toBe("designkardo-private");
    expect(sendMock.mock.calls[0]?.[0].input.CacheControl).toBe("no-store");
    expect(sendMock.mock.calls[1]?.[0].input.Bucket).toBe("designkardo-public");
  });

  it("rejects presigned upload URLs targeting the public bucket", async () => {
    const mockClient = { send: vi.fn() } as unknown as S3Client;
    const provider = new S3CompatibleStorageProvider(
      createConfigMock(),
      mockClient,
    );

    await expect(
      provider.getPresignedUploadUrl({
        bucketType: "public" as unknown as "private",
        key: "products/1/elevation.png",
        contentType: "image/png",
        contentLength: 1024,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects disallowed file extensions before issuing signed upload URLs", async () => {
    const mockClient = { send: vi.fn() } as unknown as S3Client;
    const provider = new S3CompatibleStorageProvider(
      createConfigMock(),
      mockClient,
    );

    await expect(
      provider.getPresignedUploadUrl({
        bucketType: "private",
        key: "products/1/malware.exe",
        contentType: "application/octet-stream",
        contentLength: 1024,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("generates short-lived signed download URLs for private assets only", async () => {
    const mockClient = {
      send: vi.fn(),
      config: {
        region: async () => "auto",
        credentials: async () => ({
          accessKeyId: "minioadmin",
          secretAccessKey: "minioadmin_dev_password",
        }),
        endpoint: async () => new URL("http://localhost:9000"),
      },
    } as unknown as S3Client;

    const provider = new S3CompatibleStorageProvider(
      createConfigMock(),
      mockClient,
    );

    await expect(
      provider.getPresignedDownloadUrl({
        bucketType: "public" as unknown as "private",
        key: "products/1/plan.pdf",
        downloadFileName: "plan.pdf",
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      provider.getPresignedDownloadUrl({
        bucketType: "private",
        key: "products/1/plan.pdf",
        downloadFileName: "plan.pdf",
        expiresInSeconds: 9999,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("signs download and upload URLs with STORAGE_PUBLIC_ENDPOINT when configured", async () => {
    const values: Record<string, unknown> = {
      STORAGE_PUBLIC_BUCKET: "designkardo-public",
      STORAGE_PRIVATE_BUCKET: "designkardo-private",
      STORAGE_SIGNED_URL_TTL_SECONDS: 60,
      STORAGE_REGION: "auto",
      STORAGE_ENDPOINT: "http://minio:9000",
      STORAGE_PUBLIC_ENDPOINT: "http://localhost:9000",
      STORAGE_FORCE_PATH_STYLE: true,
      STORAGE_ACCESS_KEY_ID: "minioadmin",
      STORAGE_SECRET_ACCESS_KEY: "minioadmin_dev_password",
    };
    const config = {
      get: (key: string) => values[key],
    } as unknown as ConfigService<AppEnv, true>;

    const provider = new S3CompatibleStorageProvider(config);

    const download = await provider.getPresignedDownloadUrl({
      bucketType: "private",
      key: "products/1/plan.pdf",
      downloadFileName: "Floor Plan.pdf",
    });
    const downloadUrl = new URL(download.url);
    expect(downloadUrl.origin).toBe("http://localhost:9000");
    expect(downloadUrl.pathname).toBe("/designkardo-private/products/1/plan.pdf");
    expect(downloadUrl.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
    expect(downloadUrl.searchParams.get("X-Amz-Expires")).toBe("60");
    expect(downloadUrl.searchParams.get("response-content-disposition")).toContain(
      'attachment; filename="Floor Plan.pdf"',
    );

    const upload = await provider.getPresignedUploadUrl({
      bucketType: "private",
      key: "products/1/working-drawing.pdf",
      contentType: "application/pdf",
      contentLength: 4096,
    });
    const uploadUrl = new URL(upload.url);
    expect(uploadUrl.origin).toBe("http://localhost:9000");
    expect(uploadUrl.pathname).toBe(
      "/designkardo-private/products/1/working-drawing.pdf",
    );
    expect(uploadUrl.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
  });

  it("uses STORAGE_ENDPOINT for presigned URLs when STORAGE_PUBLIC_ENDPOINT is omitted", async () => {
    const values: Record<string, unknown> = {
      STORAGE_PUBLIC_BUCKET: "designkardo-public",
      STORAGE_PRIVATE_BUCKET: "designkardo-private",
      STORAGE_SIGNED_URL_TTL_SECONDS: 60,
      STORAGE_REGION: "auto",
      STORAGE_ENDPOINT: "https://r2.example.cloudflarestorage.com",
      STORAGE_PUBLIC_ENDPOINT: undefined,
      STORAGE_FORCE_PATH_STYLE: true,
      STORAGE_ACCESS_KEY_ID: "r2key",
      STORAGE_SECRET_ACCESS_KEY: "r2secret",
    };
    const config = {
      get: (key: string) => values[key],
    } as unknown as ConfigService<AppEnv, true>;

    const provider = new S3CompatibleStorageProvider(config);

    const download = await provider.getPresignedDownloadUrl({
      bucketType: "private",
      key: "products/1/plan.pdf",
      downloadFileName: "plan.pdf",
    });
    expect(new URL(download.url).origin).toBe(
      "https://r2.example.cloudflarestorage.com",
    );
  });
});
