import { HttpException, HttpStatus, Inject, Injectable, OnModuleDestroy, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { UserRoleType } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import Redis from "ioredis";
import { AUTH_REDIS_CLIENT } from "./session.store";

@Injectable()
export class LoginThrottleService implements OnModuleDestroy {
  private readonly redis: Redis;
  private readonly ownsRedis: boolean;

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

  async onModuleDestroy() {
    if (this.ownsRedis) {
      this.redis.disconnect();
    }
  }

  private getKey(email: string, ip: string): string {
    return `dk:login_fail:${email.toLowerCase()}:${ip}`;
  }

  private getThreshold(roleHint?: UserRoleType): {
    maxAttempts: number;
    lockSeconds: number;
  } {
    if (roleHint === "ADMIN") {
      return { maxAttempts: 3, lockSeconds: 1800 }; // 30 min lockout for admin
    }
    return { maxAttempts: 5, lockSeconds: 900 }; // 15 min lockout for customer
  }

  async assertNotLocked(
    email: string,
    ip: string,
    roleHint?: UserRoleType,
  ): Promise<void> {
    const key = this.getKey(email, ip);
    const countRaw = await this.redis.get(key);
    const count = countRaw ? Number(countRaw) : 0;
    const { maxAttempts } = this.getThreshold(roleHint);

    if (count >= maxAttempts) {
      throw new HttpException(
        "Too many failed login attempts. Please try again later.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordFailure(
    email: string,
    ip: string,
    roleHint?: UserRoleType,
  ): Promise<{ locked: boolean; attempts: number }> {
    const key = this.getKey(email, ip);
    const { maxAttempts, lockSeconds } = this.getThreshold(roleHint);
    const attempts = await this.redis.incr(key);
    if (attempts === 1) {
      await this.redis.expire(key, lockSeconds);
    } else if (attempts >= maxAttempts) {
      await this.redis.expire(key, lockSeconds);
    }
    return { locked: attempts >= maxAttempts, attempts };
  }

  async clearFailures(email: string, ip: string): Promise<void> {
    await this.redis.del(this.getKey(email, ip));
  }
}
