import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  Optional,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ThrottlerStorage } from "@nestjs/throttler";
import type { ThrottlerStorageRecord } from "@nestjs/throttler/dist/throttler-storage-record.interface";
import type { AppEnv } from "@designkardo/validation";
import Redis from "ioredis";
import { AUTH_REDIS_CLIENT } from "../auth/session.store";

const INCR_WITH_TTL_LUA = `
local hits = redis.call("INCR", KEYS[1])
if hits == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local pttl = redis.call("PTTL", KEYS[1])
if pttl < 0 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
  pttl = tonumber(ARGV[1])
end
return { hits, pttl }
`;

/**
 * Distributed Redis-backed ThrottlerStorage using atomic Lua INCR + PEXPIRE.
 * Falls back to process-local memory only if Redis is unreachable (logged as a warning).
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage, OnModuleDestroy {
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private readonly redis: Redis;
  private readonly ownsRedis: boolean;
  private readonly fallbackHits = new Map<string, { hits: number; expiresAt: number }>();

  constructor(
    private readonly configService: ConfigService<AppEnv, true>,
    @Optional() @Inject(AUTH_REDIS_CLIENT) customRedis?: Redis,
  ) {
    if (customRedis) {
      this.redis = customRedis;
      this.ownsRedis = false;
    } else {
      this.redis = new Redis(
        this.configService.get("REDIS_URL", { infer: true }),
        {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
        },
      );
      this.redis.on("error", () => {});
      this.ownsRedis = true;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.ownsRedis) {
      this.redis.disconnect();
    }
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const namespacedKey = `dk:throttle:${throttlerName}:${key}`;
    try {
      const result = (await this.redis.eval(
        INCR_WITH_TTL_LUA,
        1,
        namespacedKey,
        String(ttl),
      )) as [number, number];

      const totalHits = Number(result[0]);
      const timeToExpire = Math.max(0, Math.ceil(Number(result[1]) / 1000));
      const isBlocked = totalHits > limit;
      return {
        totalHits,
        timeToExpire,
        isBlocked,
        timeToBlockExpire: isBlocked && blockDuration > 0 ? Math.ceil(blockDuration / 1000) : timeToExpire,
      };
    } catch (error) {
      this.logger.warn(
        `Redis throttler unavailable, using process-local fallback: ${error instanceof Error ? error.message : String(error)}`,
      );
      return this.incrementFallback(namespacedKey, ttl, limit);
    }
  }

  private incrementFallback(
    key: string,
    ttlMs: number,
    limit: number,
  ): ThrottlerStorageRecord {
    const now = Date.now();
    const existing = this.fallbackHits.get(key);
    if (!existing || existing.expiresAt <= now) {
      const expiresAt = now + ttlMs;
      this.fallbackHits.set(key, { hits: 1, expiresAt });
      return {
        totalHits: 1,
        timeToExpire: Math.ceil(ttlMs / 1000),
        isBlocked: 1 > limit,
        timeToBlockExpire: 1 > limit ? Math.ceil(ttlMs / 1000) : 0,
      };
    }

    existing.hits += 1;
    const remainingSec = Math.max(0, Math.ceil((existing.expiresAt - now) / 1000));
    const isBlocked = existing.hits > limit;
    return {
      totalHits: existing.hits,
      timeToExpire: remainingSec,
      isBlocked,
      timeToBlockExpire: isBlocked ? remainingSec : 0,
    };
  }
}
