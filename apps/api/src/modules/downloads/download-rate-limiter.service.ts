import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  OnModuleDestroy,
  Optional,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "@designkardo/validation";
import Redis from "ioredis";
import { AUTH_REDIS_CLIENT } from "../auth/session.store";

const MAX_DOWNLOADS_PER_MINUTE = 30;
const WINDOW_SECONDS = 60;

@Injectable()
export class DownloadRateLimiterService implements OnModuleDestroy {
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

  async assertWithinLimit(userId: string): Promise<void> {
    const key = `dk:dl_rate:${userId}`;
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, WINDOW_SECONDS);
    }
    if (count > MAX_DOWNLOADS_PER_MINUTE) {
      throw new HttpException(
        "Download rate limit exceeded. Please wait a moment before trying again.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
