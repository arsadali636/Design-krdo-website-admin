import {
  Controller,
  Get,
  HttpStatus,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import type {
  DependencyCheckStatus,
  HealthCheckResponse,
  ReadinessCheckResponse,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { Response } from "express";
import Redis from "ioredis";
import { PrismaService } from "../prisma/prisma.module";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../auth/decorators/auth.decorators";

@ApiTags("health")
@Public()
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {}

  @Get("health")
  @ApiOperation({ summary: "Liveness check" })
  @ApiResponse({ status: 200, description: "API process is alive" })
  getHealth(): HealthCheckResponse {
    return {
      status: "ok",
      service: "designkardo-api",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  @Get("ready")
  @ApiOperation({ summary: "Readiness check for DB, Redis, and Storage config" })
  @ApiResponse({ status: 200, description: "All dependencies are ready" })
  @ApiResponse({ status: 503, description: "One or more dependencies are degraded" })
  async getReadiness(@Res() res: Response): Promise<void> {
    const dbCheck = await this.checkDatabase();
    const redisCheck = await this.checkRedis();
    const storageCheck = this.checkStorageConfig();

    const allUp =
      dbCheck.status === "up" &&
      redisCheck.status === "up" &&
      storageCheck.status === "up";

    const payload: ReadinessCheckResponse = {
      status: allUp ? "ready" : "degraded",
      service: "designkardo-api",
      timestamp: new Date().toISOString(),
      checks: {
        database: dbCheck,
        redis: redisCheck,
        storage: storageCheck,
      },
    };

    res
      .status(allUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
      .json(payload);
  }

  private async checkDatabase(): Promise<DependencyCheckStatus> {
    try {
      const latencyMs = await this.prisma.ping();
      return { status: "up", latencyMs };
    } catch (error) {
      return {
        status: "down",
        message: error instanceof Error ? error.message : "Database unreachable",
      };
    }
  }

  private async checkRedis(): Promise<DependencyCheckStatus> {
    const redisUrl = this.configService.get("REDIS_URL", { infer: true });
    const client = new Redis(redisUrl, {
      lazyConnect: true,
      connectTimeout: 1500,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });
    client.on("error", () => {
      // Handled via try/catch below
    });

    const start = Date.now();
    try {
      await client.connect();
      await client.ping();
      return { status: "up", latencyMs: Date.now() - start };
    } catch (error) {
      return {
        status: "down",
        message: error instanceof Error ? error.message : "Redis unreachable",
      };
    } finally {
      client.disconnect();
    }
  }

  private checkStorageConfig(): DependencyCheckStatus {
    const endpoint = this.configService.get("STORAGE_ENDPOINT", { infer: true });
    const publicBucket = this.configService.get("STORAGE_PUBLIC_BUCKET", {
      infer: true,
    });
    const privateBucket = this.configService.get("STORAGE_PRIVATE_BUCKET", {
      infer: true,
    });

    if (!endpoint || !publicBucket || !privateBucket) {
      return { status: "unconfigured", message: "Missing storage configuration" };
    }
    if (publicBucket === privateBucket) {
      return {
        status: "down",
        message: "Public and private storage buckets must be separate",
      };
    }
    return { status: "up" };
  }
}
