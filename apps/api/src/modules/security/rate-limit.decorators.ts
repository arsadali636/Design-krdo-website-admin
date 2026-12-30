import { SetMetadata } from "@nestjs/common";

export type RateLimitBucket = "auth" | "payment" | "sensitive" | "global";

export const RATE_LIMIT_BUCKET_KEY = "rateLimitBucket";

/**
 * Assigns a validated environment-configured rate-limit bucket to a controller or route.
 */
export const RateLimitBucket = (bucket: RateLimitBucket) =>
  SetMetadata(RATE_LIMIT_BUCKET_KEY, bucket);
