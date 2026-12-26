import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "@designkardo/validation";
import type Redis from "ioredis";
import { describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.module";
import { SessionStore } from "./session.store";

function createInMemoryRedisMock() {
  const kv = new Map<string, string>();
  const sets = new Map<string, Set<string>>();

  return {
    get: vi.fn(async (k: string) => kv.get(k) ?? null),
    set: vi.fn(async (k: string, v: string) => {
      kv.set(k, v);
      return "OK";
    }),
    del: vi.fn(async (...keys: string[]) => {
      let count = 0;
      for (const k of keys) {
        if (kv.delete(k)) count++;
        if (sets.delete(k)) count++;
      }
      return count;
    }),
    sadd: vi.fn(async (k: string, member: string) => {
      const s = sets.get(k) ?? new Set<string>();
      s.add(member);
      sets.set(k, s);
      return 1;
    }),
    srem: vi.fn(async (k: string, member: string) => {
      const s = sets.get(k);
      if (!s) return 0;
      return s.delete(member) ? 1 : 0;
    }),
    smembers: vi.fn(async (k: string) => Array.from(sets.get(k) ?? [])),
    expire: vi.fn(async () => 1),
  } as unknown as Redis;
}

function createConfigMock() {
  const map: Record<string, unknown> = {
    SESSION_SECRET: "test-session-secret-32-chars-minimum!!",
    AUTH_SESSION_TTL_SECONDS: 604800,
    ADMIN_SESSION_IDLE_TTL_SECONDS: 3600,
  };
  return { get: (k: string) => map[k] } as unknown as ConfigService<AppEnv, true>;
}

function createPrismaMock() {
  let seq = 1;
  return {
    client: {
      rolePermission: { findMany: vi.fn().mockResolvedValue([]) },
      session: {
        create: vi.fn(async () => ({ id: `sess-${seq++}` })),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    },
  } as unknown as PrismaService;
}

describe("SessionStore", () => {
  it("creates, rotates, and revokes sessions while isolating accounts", async () => {
    const redis = createInMemoryRedisMock();
    const store = new SessionStore(createConfigMock(), createPrismaMock(), redis);

    const userA = await store.createSession({
      userId: "user-a",
      email: "a@example.com",
      name: "User A",
      role: "CUSTOMER",
    });
    const userB = await store.createSession({
      userId: "user-b",
      email: "b@example.com",
      name: "User B",
      role: "CUSTOMER",
    });

    expect((await store.getValidSession(userA.rawToken))?.userId).toBe("user-a");
    expect((await store.getValidSession(userB.rawToken))?.userId).toBe("user-b");

    // Rotate User A session -> old token invalidated, User B unaffected
    const rotatedA = await store.rotateSession(userA.rawToken, {
      userId: "user-a",
      email: "a@example.com",
      name: "User A",
      role: "CUSTOMER",
    });
    expect(await store.getValidSession(userA.rawToken)).toBeNull();
    expect((await store.getValidSession(rotatedA.rawToken))?.userId).toBe("user-a");
    expect((await store.getValidSession(userB.rawToken))?.userId).toBe("user-b");

    // Logout all devices for User A -> User B still valid
    await store.revokeAllUserSessions("user-a");
    expect(await store.getValidSession(rotatedA.rawToken)).toBeNull();
    expect((await store.getValidSession(userB.rawToken))?.userId).toBe("user-b");
  });

  it("rejects expired sessions", async () => {
    const redis = createInMemoryRedisMock();
    const store = new SessionStore(createConfigMock(), createPrismaMock(), redis);

    const created = await store.createSession({
      userId: "user-exp",
      email: "exp@example.com",
      name: "Expired",
      role: "CUSTOMER",
    });

    // Force expiration in stored record
    const tokenHash = store.hashToken(created.rawToken);
    const key = `dk:sess:${tokenHash}`;
    const raw = await (redis.get as unknown as (k: string) => Promise<string>)(key);
    const parsed = JSON.parse(raw);
    parsed.expiresAtMs = Date.now() - 1000;
    await (redis.set as unknown as (k: string, v: string) => Promise<string>)(
      key,
      JSON.stringify(parsed),
    );

    expect(await store.getValidSession(created.rawToken)).toBeNull();
  });
});
