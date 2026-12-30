import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from "@nestjs/throttler";
import type { ThrottlerRequest } from "@nestjs/throttler/dist/throttler.guard.interface";
import type { AppEnv } from "@designkardo/validation";
import {
  RATE_LIMIT_BUCKET_KEY,
  type RateLimitBucket,
} from "./rate-limit.decorators";

@Injectable()
export class ApiThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {
    super(options, storageService, reflector);
  }

  protected override async getTracker(req: Record<string, any>): Promise<string> {
    return req.ip || req.socket?.remoteAddress || "unknown";
  }

  private resolveBucketPolicy(bucket: RateLimitBucket): {
    limit: number;
    ttl: number;
  } {
    switch (bucket) {
      case "auth":
        return {
          limit: this.configService.get("RATE_LIMIT_AUTH_LIMIT", { infer: true }),
          ttl: this.configService.get("RATE_LIMIT_AUTH_TTL_MS", { infer: true }),
        };
      case "payment":
        return {
          limit: this.configService.get("RATE_LIMIT_PAYMENT_LIMIT", { infer: true }),
          ttl: this.configService.get("RATE_LIMIT_PAYMENT_TTL_MS", { infer: true }),
        };
      case "sensitive":
        return {
          limit: this.configService.get("RATE_LIMIT_SENSITIVE_LIMIT", { infer: true }),
          ttl: this.configService.get("RATE_LIMIT_SENSITIVE_TTL_MS", { infer: true }),
        };
      case "global":
      default:
        return {
          limit: this.configService.get("RATE_LIMIT_GLOBAL_LIMIT", { infer: true }),
          ttl: this.configService.get("RATE_LIMIT_GLOBAL_TTL_MS", { infer: true }),
        };
    }
  }

  protected override async handleRequest(requestProps: ThrottlerRequest): Promise<boolean> {
    const bucket =
      this.reflector.getAllAndOverride<RateLimitBucket>(RATE_LIMIT_BUCKET_KEY, [
        requestProps.context.getHandler(),
        requestProps.context.getClass(),
      ]) ?? "global";

    const policy = this.resolveBucketPolicy(bucket);
    const tracker = await this.getTracker(
      this.getRequestResponse(requestProps.context).req,
    );
    const routeKey = `${bucket}:${this.generateKey(requestProps.context, tracker, requestProps.throttler.name ?? "default")}`;

    const { totalHits, timeToExpire, isBlocked, timeToBlockExpire } =
      await this.storageService.increment(
        routeKey,
        policy.ttl,
        policy.limit,
        requestProps.blockDuration,
        bucket,
      );

    const { res } = this.getRequestResponse(requestProps.context);
    if (isBlocked) {
      this.setResponseHeader(res, `${this.headerPrefix}-Reset`, timeToBlockExpire);
      await this.throwThrottlingException(requestProps.context, {
        limit: policy.limit,
        ttl: policy.ttl,
        key: routeKey,
        tracker,
        totalHits,
        timeToExpire,
        isBlocked,
        timeToBlockExpire,
      });
    }

    this.setResponseHeader(res, `${this.headerPrefix}-Limit`, policy.limit);
    this.setResponseHeader(
      res,
      `${this.headerPrefix}-Remaining`,
      Math.max(0, policy.limit - totalHits),
    );
    this.setResponseHeader(res, `${this.headerPrefix}-Reset`, timeToExpire);
    return true;
  }
}
