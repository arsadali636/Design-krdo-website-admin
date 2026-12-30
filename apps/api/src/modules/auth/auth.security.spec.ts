import {
  ExecutionContext,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { PERMISSIONS } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import type { Request, Response } from "express";
import type Redis from "ioredis";
import { describe, expect, it, vi } from "vitest";
import { AuditService } from "../audit/audit.service";
import { PaymentsController } from "../payments/payments.controller";
import { PrismaService } from "../prisma/prisma.module";
import {
  IS_PUBLIC_KEY,
  SKIP_CSRF_TOKEN_KEY,
  SKIP_ORIGIN_CHECK_KEY,
} from "./decorators/auth.decorators";
import { AuthService } from "./auth.service";
import { CsrfService } from "./csrf.service";
import { CsrfGuard } from "./guards/csrf.guard";
import { PermissionsGuard } from "./guards/permissions.guard";
import { SessionAuthGuard } from "./guards/session-auth.guard";
import { LoginThrottleService } from "./login-throttle.service";
import { PasswordService } from "./password.service";
import { SessionStore } from "./session.store";

function createConfigMock() {
  const map: Record<string, unknown> = {
    CORS_ALLOWED_ORIGINS: "http://localhost:3000,http://localhost:3001",
    ADMIN_ORIGIN: "http://localhost:3001",
    CSRF_COOKIE_NAME: "dk_csrf",
    AUTH_COOKIE_NAME: "dk_session",
    AUTH_COOKIE_DOMAIN: "",
    AUTH_COOKIE_SECURE: false,
    AUTH_COOKIE_SAME_SITE: "lax",
    SESSION_SECRET: "test-session-secret-32-chars-minimum!!",
    AUTH_SESSION_TTL_SECONDS: 604800,
    ADMIN_SESSION_IDLE_TTL_SECONDS: 3600,
  };
  return { get: (k: string) => map[k] } as unknown as ConfigService<AppEnv, true>;
}

describe("Auth Security: RBAC, CSRF, Origin, Throttling, Audit", () => {
  it("validates Origin and CSRF token on mutating requests", () => {
    const csrfService = new CsrfService(createConfigMock());
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const guard = new CsrfGuard(reflector, csrfService);

    const makeCtx = (req: Partial<Request>) =>
      ({
        switchToHttp: () => ({ getRequest: () => req }),
        getHandler: () => ({}),
        getClass: () => ({}),
      }) as unknown as ExecutionContext;

    // Missing origin -> Forbidden
    expect(() =>
      guard.canActivate(makeCtx({ method: "POST", headers: {}, cookies: {} })),
    ).toThrow(ForbiddenException);

    // Disallowed origin -> Forbidden
    expect(() =>
      guard.canActivate(
        makeCtx({
          method: "POST",
          headers: { origin: "https://evil.example.com" },
          cookies: {},
        }),
      ),
    ).toThrow(ForbiddenException);

    // Valid origin but mismatched CSRF -> Forbidden
    expect(() =>
      guard.canActivate(
        makeCtx({
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            "x-csrf-token": "wrong",
          },
          cookies: { dk_csrf: "valid-token" },
        }),
      ),
    ).toThrow(ForbiddenException);

    // Valid origin + matching CSRF -> Allowed
    expect(
      guard.canActivate(
        makeCtx({
          method: "POST",
          originalUrl: "/api/v1/auth/logout",
          headers: {
            origin: "http://localhost:3000",
            "x-csrf-token": "valid-token",
          },
          cookies: { dk_csrf: "valid-token" },
        }),
      ),
    ).toBe(true);

    // Customer origin on /api/v1/admin/* -> Forbidden (admin origin isolation)
    expect(() =>
      guard.canActivate(
        makeCtx({
          method: "POST",
          originalUrl: "/api/v1/admin/products",
          headers: {
            origin: "http://localhost:3000",
            "x-csrf-token": "valid-token",
          },
          cookies: { dk_csrf: "valid-token" },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it("rejects unauthenticated requests in SessionAuthGuard", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const guard = new SessionAuthGuard(
      reflector,
      {} as SessionStore,
      new CsrfService(createConfigMock()),
      {} as PrismaService,
    );

    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ cookies: {} }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it("prevents CUSTOMER from accessing ADMIN permissions", () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockImplementation((key: string) =>
          key === "requiredPermissions" ? [PERMISSIONS.CATALOG_PUBLISH] : false,
        ),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const makeCtx = (permissions: string[]) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: "u1", role: "CUSTOMER", permissions },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      }) as unknown as ExecutionContext;

    expect(() =>
      guard.canActivate(makeCtx([PERMISSIONS.CATALOG_READ, PERMISSIONS.PURCHASES_READ])),
    ).toThrow(ForbiddenException);

    expect(guard.canActivate(makeCtx([PERMISSIONS.CATALOG_PUBLISH]))).toBe(true);
  });

  it("enforces stricter rate limiting for ADMIN logins", async () => {
    const counts = new Map<string, number>();
    const redisMock = {
      get: vi.fn(async (k: string) => (counts.has(k) ? String(counts.get(k)) : null)),
      incr: vi.fn(async (k: string) => {
        const next = (counts.get(k) ?? 0) + 1;
        counts.set(k, next);
        return next;
      }),
      expire: vi.fn(async () => 1),
      del: vi.fn(async (k: string) => (counts.delete(k) ? 1 : 0)),
    } as unknown as Redis;

    const throttle = new LoginThrottleService(createConfigMock(), redisMock);

    // 3 failed admin attempts -> locked
    await throttle.recordFailure("admin@designkardo.com", "1.2.3.4", "ADMIN");
    await throttle.recordFailure("admin@designkardo.com", "1.2.3.4", "ADMIN");
    const third = await throttle.recordFailure("admin@designkardo.com", "1.2.3.4", "ADMIN");
    expect(third.locked).toBe(true);

    await expect(
      throttle.assertNotLocked("admin@designkardo.com", "1.2.3.4", "ADMIN"),
    ).rejects.toThrow(HttpException);
  });

  it("redacts sensitive fields in AuditService", async () => {
    const createMock = vi.fn().mockResolvedValue({});
    const prismaMock = {
      client: { auditLog: { create: createMock } },
    } as unknown as PrismaService;
    const audit = new AuditService(prismaMock);

    await audit.record({
      action: "LOGIN_FAILED",
      targetType: "User",
      targetId: "u1",
      metadata: {
        password: "secret",
        sessionId: "raw-sess",
        csrfToken: "raw-csrf",
        reason: "INVALID_PASSWORD",
      },
    });

    expect(createMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadataJson: {
          password: "[REDACTED]",
          sessionId: "[REDACTED]",
          csrfToken: "[REDACTED]",
          reason: "INVALID_PASSWORD",
        },
      }),
    });
  });

  it("registers only CUSTOMER accounts and logs audit event", async () => {
    const userCreateMock = vi.fn(async ({ data }) => ({
      id: "cust-1",
      email: data.email,
      name: data.name,
      role: data.role,
    }));
    const prismaMock = {
      client: {
        user: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: userCreateMock,
        },
      },
    } as unknown as PrismaService;
    const sessionStoreMock = {
      createSession: vi.fn(async (input) => ({
        rawToken: "raw-tok",
        session: {
          sessionId: "s1",
          userId: input.userId,
          email: input.email,
          name: input.name,
          role: input.role,
          permissions: ["catalog:read"],
          createdAtMs: Date.now(),
          lastActiveAtMs: Date.now(),
          expiresAtMs: Date.now() + 60000,
        },
      })),
    } as unknown as SessionStore;
    const auditMock = { record: vi.fn() } as unknown as AuditService;

    const authService = new AuthService(
      prismaMock,
      new PasswordService(),
      sessionStoreMock,
      {} as LoginThrottleService,
      auditMock,
    );

    const res = await authService.registerCustomer(
      { email: "NewUser@Example.com", name: "New User", password: "Password123!" },
      { ipAddress: "127.0.0.1" },
    );

    expect(userCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "newuser@example.com",
          role: "CUSTOMER",
        }),
      }),
    );
    expect(res.session.role).toBe("CUSTOMER");
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "USER_REGISTERED" }),
    );
  });

  it("allows webhook route with SkipOriginCheck + SkipCsrfToken while keeping normal endpoints protected", () => {
    const csrfService = new CsrfService(createConfigMock());
    const reflector = {
      getAllAndOverride: vi.fn().mockImplementation((key: string) => {
        if (key === SKIP_ORIGIN_CHECK_KEY || key === SKIP_CSRF_TOKEN_KEY) {
          return true;
        }
        return false;
      }),
    } as unknown as Reflector;
    const guard = new CsrfGuard(reflector, csrfService);

    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: "POST",
          originalUrl: "/api/v1/webhooks/payments/razorpay",
          headers: {},
          cookies: {},
        }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    expect(guard.canActivate(ctx)).toBe(true);

    // Verify metadata is applied only to handleWebhook, not initiatePayment
    expect(
      Reflect.getMetadata(
        SKIP_ORIGIN_CHECK_KEY,
        PaymentsController.prototype.handleWebhook,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        SKIP_CSRF_TOKEN_KEY,
        PaymentsController.prototype.handleWebhook,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        PaymentsController.prototype.handleWebhook,
      ),
    ).toBe(true);

    expect(
      Reflect.getMetadata(
        SKIP_ORIGIN_CHECK_KEY,
        PaymentsController.prototype.initiatePayment,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        SKIP_CSRF_TOKEN_KEY,
        PaymentsController.prototype.initiatePayment,
      ),
    ).toBeUndefined();
  });
});
