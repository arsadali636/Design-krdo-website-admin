import { Inject, Injectable, OnModuleDestroy, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { UserRole } from "@designkardo/db";
import {
  type Permission,
  ROLE_DEFAULT_PERMISSIONS,
  type UserRoleType,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import * as crypto from "node:crypto";
import Redis from "ioredis";
import { PrismaService } from "../prisma/prisma.module";

export const AUTH_REDIS_CLIENT = Symbol("AUTH_REDIS_CLIENT");

export interface SessionRecord {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  role: UserRoleType;
  permissions: Permission[];
  createdAtMs: number;
  lastActiveAtMs: number;
  expiresAtMs: number;
}

export interface CreateSessionInput {
  userId: string;
  email: string;
  name: string;
  role: UserRoleType;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class SessionStore implements OnModuleDestroy {
  private readonly redis: Redis;
  private readonly ownsRedis: boolean;
  private readonly sessionSecret: string;
  private readonly customerTtlSeconds: number;
  private readonly adminIdleTtlSeconds: number;

  constructor(
    private readonly configService: ConfigService<AppEnv, true>,
    private readonly prisma: PrismaService,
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
      this.redis.on("error", () => {
        // Logged on command failure / readiness check
      });
      this.ownsRedis = true;
    }

    this.sessionSecret = this.configService.get("SESSION_SECRET", {
      infer: true,
    });
    this.customerTtlSeconds = this.configService.get(
      "AUTH_SESSION_TTL_SECONDS",
      { infer: true },
    );
    this.adminIdleTtlSeconds = this.configService.get(
      "ADMIN_SESSION_IDLE_TTL_SECONDS",
      { infer: true },
    );
  }

  async onModuleDestroy() {
    if (this.ownsRedis) {
      this.redis.disconnect();
    }
  }

  hashToken(rawToken: string): string {
    return crypto
      .createHmac("sha256", this.sessionSecret)
      .update(rawToken)
      .digest("hex");
  }

  private sessionKey(tokenHash: string): string {
    return `dk:sess:${tokenHash}`;
  }

  private userSessionsKey(userId: string): string {
    return `dk:user_sessions:${userId}`;
  }

  private getTtlSeconds(role: UserRoleType): number {
    return role === "ADMIN"
      ? this.adminIdleTtlSeconds
      : this.customerTtlSeconds;
  }

  async resolvePermissions(role: UserRoleType): Promise<Permission[]> {
    const rows = await this.prisma.client.rolePermission.findMany({
      where: { role: role as UserRole },
      select: { permission: true },
    });
    if (rows.length > 0) {
      return rows.map((r) => r.permission as Permission);
    }
    return [...ROLE_DEFAULT_PERMISSIONS[role]];
  }

  async createSession(
    input: CreateSessionInput,
  ): Promise<{ rawToken: string; session: SessionRecord }> {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = this.hashToken(rawToken);
    const nowMs = Date.now();
    const ttlSeconds = this.getTtlSeconds(input.role);
    const expiresAtMs = nowMs + ttlSeconds * 1000;
    const permissions = await this.resolvePermissions(input.role);

    const dbSession = await this.prisma.client.session.create({
      data: {
        userId: input.userId,
        tokenHash,
        role: input.role as UserRole,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent?.slice(0, 512) ?? null,
        expiresAt: new Date(expiresAtMs),
      },
    });

    const record: SessionRecord = {
      sessionId: dbSession.id,
      userId: input.userId,
      email: input.email,
      name: input.name,
      role: input.role,
      permissions,
      createdAtMs: nowMs,
      lastActiveAtMs: nowMs,
      expiresAtMs,
    };

    await this.redis.set(
      this.sessionKey(tokenHash),
      JSON.stringify(record),
      "EX",
      ttlSeconds,
    );
    await this.redis.sadd(this.userSessionsKey(input.userId), tokenHash);
    await this.redis.expire(
      this.userSessionsKey(input.userId),
      this.customerTtlSeconds,
    );

    return { rawToken, session: record };
  }

  async getValidSession(rawToken: string): Promise<SessionRecord | null> {
    const tokenHash = this.hashToken(rawToken);
    const raw = await this.redis.get(this.sessionKey(tokenHash));
    if (!raw) {
      return null;
    }

    const record = JSON.parse(raw) as SessionRecord;
    const nowMs = Date.now();

    if (nowMs >= record.expiresAtMs) {
      await this.revokeByTokenHash(tokenHash, record.userId);
      return null;
    }

    // Enforce stricter idle timeout for ADMIN
    if (record.role === "ADMIN") {
      const idleElapsedMs = nowMs - record.lastActiveAtMs;
      if (idleElapsedMs > this.adminIdleTtlSeconds * 1000) {
        await this.revokeByTokenHash(tokenHash, record.userId);
        return null;
      }
      record.lastActiveAtMs = nowMs;
      await this.redis.set(
        this.sessionKey(tokenHash),
        JSON.stringify(record),
        "EX",
        this.adminIdleTtlSeconds,
      );
    }

    return record;
  }

  async rotateSession(
    oldRawToken: string,
    input: CreateSessionInput,
  ): Promise<{ rawToken: string; session: SessionRecord }> {
    await this.revokeSession(oldRawToken);
    return this.createSession(input);
  }

  async revokeSession(rawToken: string): Promise<void> {
    const tokenHash = this.hashToken(rawToken);
    const raw = await this.redis.get(this.sessionKey(tokenHash));
    const userId = raw ? (JSON.parse(raw) as SessionRecord).userId : undefined;
    await this.revokeByTokenHash(tokenHash, userId);
  }

  private async revokeByTokenHash(
    tokenHash: string,
    userId?: string,
  ): Promise<void> {
    await this.redis.del(this.sessionKey(tokenHash));
    if (userId) {
      await this.redis.srem(this.userSessionsKey(userId), tokenHash);
    }
    await this.prisma.client.session.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<number> {
    const setKey = this.userSessionsKey(userId);
    const hashes = await this.redis.smembers(setKey);
    if (hashes.length > 0) {
      const keys = hashes.map((h) => this.sessionKey(h));
      await this.redis.del(...keys);
    }
    await this.redis.del(setKey);

    const res = await this.prisma.client.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return Math.max(hashes.length, res.count);
  }

  // Password reset tokens stored in Redis (15 min single-use)
  async createPasswordResetToken(userId: string): Promise<string> {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = this.hashToken(rawToken);
    await this.redis.set(`dk:pwd_reset:${tokenHash}`, userId, "EX", 900);
    return rawToken;
  }

  async consumePasswordResetToken(rawToken: string): Promise<string | null> {
    const tokenHash = this.hashToken(rawToken);
    const key = `dk:pwd_reset:${tokenHash}`;
    const userId = await this.redis.get(key);
    if (!userId) return null;
    await this.redis.del(key);
    return userId;
  }
}
