import { describe, expect, it, vi } from "vitest";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { ThrottlerException } from "@nestjs/throttler";
import { validateEnv, type AppEnv } from "@designkardo/validation";
import { configureSecurityMiddleware } from "../../config/security.config";
import { AuthController } from "../auth/auth.controller";
import { HealthController } from "../health/health.controller";
import { OrdersController } from "../orders/orders.controller";
import { PaymentsController } from "../payments/payments.controller";
import { ApiThrottlerGuard } from "./api-throttler.guard";
import { RATE_LIMIT_BUCKET_KEY } from "./rate-limit.decorators";
import { RedisThrottlerStorage } from "./redis-throttler.storage";

function makeConfig(overrides: Record<string, string> = {}): ConfigService<AppEnv, true> {
  const env = validateEnv({
    DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/designkardo",
    ...overrides,
  });
  return new ConfigService<AppEnv, true>(env);
}

function makeExecutionContext(
  handler: Function,
  cls: Function,
  ip = "203.0.113.10",
) {
  const headers: Record<string, string | number> = {};
  const req = { ip, headers: {}, socket: { remoteAddress: ip } };
  const res = {
    header: (name: string, val: string | number) => {
      headers[name] = val;
    },
  };
  return {
    ctx: {
      getHandler: () => handler,
      getClass: () => cls,
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => res,
      }),
    } as any,
    headers,
  };
}

describe("Phase H1: Security Hardening (Helmet + Rate Limiting)", () => {
  it("configures Helmet headers and trust proxy in production and non-production", () => {
    const prodConfig = makeConfig({
      NODE_ENV: "production",
      SESSION_SECRET: "a-very-long-production-session-secret-123456",
      AUTH_COOKIE_SECURE: "true",
      TRUST_PROXY_HOPS: "2",
    });

    let registeredMiddleware: any;
    const setMock = vi.fn();
    const fakeApp: any = {
      getHttpAdapter: () => ({ getInstance: () => ({ set: setMock }) }),
      use: (mw: any) => {
        registeredMiddleware = mw;
      },
    };

    configureSecurityMiddleware(fakeApp, prodConfig);
    expect(setMock).toHaveBeenCalledWith("trust proxy", 2);
    expect(typeof registeredMiddleware).toBe("function");

    const responseHeaders: Record<string, string> = {};
    const fakeRes: any = {
      setHeader: (k: string, v: string) => {
        responseHeaders[k.toLowerCase()] = v;
      },
      removeHeader: vi.fn(),
    };
    registeredMiddleware({ headers: {} }, fakeRes, () => {});

    expect(responseHeaders["x-content-type-options"]).toBe("nosniff");
    expect(responseHeaders["x-frame-options"]).toBe("DENY");
    expect(responseHeaders["referrer-policy"]).toBe("no-referrer");
    expect(responseHeaders["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(responseHeaders["content-security-policy"]).toContain("default-src 'none'");
    expect(responseHeaders["strict-transport-security"]).toContain("max-age=31536000");

    // Non-production keeps Swagger-compatible CSP and omits HSTS
    const devConfig = makeConfig({ NODE_ENV: "development", TRUST_PROXY_HOPS: "0" });
    const devSetMock = vi.fn();
    let devMw: any;
    configureSecurityMiddleware(
      {
        getHttpAdapter: () => ({ getInstance: () => ({ set: devSetMock }) }),
        use: (mw: any) => {
          devMw = mw;
        },
      } as any,
      devConfig,
    );
    expect(devSetMock).toHaveBeenCalledWith("trust proxy", false);
    const devHeaders: Record<string, string> = {};
    devMw(
      { headers: {} },
      {
        setHeader: (k: string, v: string) => {
          devHeaders[k.toLowerCase()] = v;
        },
        removeHeader: vi.fn(),
      },
      () => {},
    );
    expect(devHeaders["content-security-policy"]).toContain("'unsafe-inline'");
    expect(devHeaders["strict-transport-security"]).toBeUndefined();
  });

  it("enforces configurable rate-limit threshold and throws HTTP 429 on auth endpoints", async () => {
    const config = makeConfig({
      RATE_LIMIT_AUTH_LIMIT: "2",
      RATE_LIMIT_AUTH_TTL_MS: "60000",
    });
    const fakeRedis: any = {
      eval: vi
        .fn()
        .mockResolvedValueOnce([1, 60000])
        .mockResolvedValueOnce([2, 59000])
        .mockResolvedValueOnce([3, 58000]),
      on: vi.fn(),
      disconnect: vi.fn(),
    };
    const storage = new RedisThrottlerStorage(config, fakeRedis);
    const guard = new ApiThrottlerGuard(
      { throttlers: [{ name: "default", limit: 120, ttl: 60000 }] },
      storage,
      new Reflector(),
      config,
    );
    await guard.onModuleInit();

    const first = makeExecutionContext(AuthController.prototype.login, AuthController);
    await expect(guard.canActivate(first.ctx)).resolves.toBe(true);
    expect(first.headers["X-RateLimit-Limit"]).toBe(2);
    expect(first.headers["X-RateLimit-Remaining"]).toBe(1);

    const second = makeExecutionContext(AuthController.prototype.login, AuthController);
    await expect(guard.canActivate(second.ctx)).resolves.toBe(true);
    expect(second.headers["X-RateLimit-Remaining"]).toBe(0);

    const third = makeExecutionContext(AuthController.prototype.login, AuthController);
    await expect(guard.canActivate(third.ctx)).rejects.toBeInstanceOf(
      ThrottlerException,
    );
  });

  it("isolates buckets across auth, payment, and sensitive routes and allows legitimate payment retries", async () => {
    const config = makeConfig({
      RATE_LIMIT_AUTH_LIMIT: "1",
      RATE_LIMIT_PAYMENT_LIMIT: "5",
      RATE_LIMIT_SENSITIVE_LIMIT: "3",
    });
    const counters = new Map<string, number>();
    const fakeRedis: any = {
      eval: vi.fn(async (_lua: string, _numKeys: number, key: string) => {
        const next = (counters.get(key) ?? 0) + 1;
        counters.set(key, next);
        return [next, 60000];
      }),
      on: vi.fn(),
      disconnect: vi.fn(),
    };
    const storage = new RedisThrottlerStorage(config, fakeRedis);
    const guard = new ApiThrottlerGuard(
      { throttlers: [{ name: "default", limit: 120, ttl: 60000 }] },
      storage,
      new Reflector(),
      config,
    );
    await guard.onModuleInit();

    // Exhaust auth bucket on register
    const reg1 = makeExecutionContext(AuthController.prototype.register, AuthController);
    await expect(guard.canActivate(reg1.ctx)).resolves.toBe(true);
    const reg2 = makeExecutionContext(AuthController.prototype.register, AuthController);
    await expect(guard.canActivate(reg2.ctx)).rejects.toBeInstanceOf(ThrottlerException);

    // Legitimate payment retries on initiate & verify still succeed independently
    for (let i = 0; i < 4; i++) {
      const payInit = makeExecutionContext(
        PaymentsController.prototype.initiatePayment,
        PaymentsController,
      );
      await expect(guard.canActivate(payInit.ctx)).resolves.toBe(true);
      expect(payInit.headers["X-RateLimit-Limit"]).toBe(5);
    }

    const orderCreate = makeExecutionContext(
      OrdersController.prototype.createOrder,
      OrdersController,
    );
    await expect(guard.canActivate(orderCreate.ctx)).resolves.toBe(true);
    expect(orderCreate.headers["X-RateLimit-Limit"]).toBe(3);
  });

  it("exempts Razorpay webhook and Health endpoints from throttling while protecting auth & payment routes", async () => {
    const config = makeConfig({ RATE_LIMIT_GLOBAL_LIMIT: "10" });
    const fakeRedis: any = {
      eval: vi.fn(async () => [1, 60000]),
      on: vi.fn(),
      disconnect: vi.fn(),
    };
    const storage = new RedisThrottlerStorage(config, fakeRedis);
    const reflector = new Reflector();
    const guard = new ApiThrottlerGuard(
      { throttlers: [{ name: "default", limit: 1, ttl: 60000 }] },
      storage,
      reflector,
      config,
    );
    await guard.onModuleInit();

    const webhookCtx = makeExecutionContext(
      PaymentsController.prototype.handleWebhook,
      PaymentsController,
    ).ctx;
    await expect(guard.canActivate(webhookCtx)).resolves.toBe(true);
    await expect(guard.canActivate(webhookCtx)).resolves.toBe(true);
    expect(fakeRedis.eval).not.toHaveBeenCalled();

    const healthCtx = makeExecutionContext(
      HealthController.prototype.getHealth,
      HealthController,
    ).ctx;
    await expect(guard.canActivate(healthCtx)).resolves.toBe(true);
    expect(fakeRedis.eval).not.toHaveBeenCalled();

    expect(
      reflector.get(RATE_LIMIT_BUCKET_KEY, AuthController.prototype.login),
    ).toBe("auth");
    expect(
      reflector.get(RATE_LIMIT_BUCKET_KEY, AuthController.prototype.forgotPassword),
    ).toBe("auth");
    expect(
      reflector.get(RATE_LIMIT_BUCKET_KEY, AuthController.prototype.resetPassword),
    ).toBe("auth");
    expect(
      reflector.get(RATE_LIMIT_BUCKET_KEY, PaymentsController.prototype.initiatePayment),
    ).toBe("payment");
    expect(
      reflector.get(RATE_LIMIT_BUCKET_KEY, PaymentsController.prototype.verifyPayment),
    ).toBe("payment");
  });
});
