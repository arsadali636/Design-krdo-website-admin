import { HttpStatus } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "@designkardo/validation";
import { Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.module";
import { HealthController } from "./health.controller";

describe("HealthController", () => {
  it("returns ok for liveness check", () => {
    const controller = new HealthController(
      {} as PrismaService,
      {} as ConfigService<AppEnv, true>,
    );
    const res = controller.getHealth();
    expect(res.status).toBe("ok");
    expect(res.service).toBe("designkardo-api");
  });

  it("returns 503 degraded when DB or Redis is unreachable", async () => {
    const prismaMock = {
      ping: vi.fn().mockRejectedValue(new Error("DB down")),
    } as unknown as PrismaService;

    const configMock = {
      get: (key: string) => {
        if (key === "REDIS_URL") return "redis://127.0.0.1:6399"; // unused port
        if (key === "STORAGE_ENDPOINT") return "http://localhost:9000";
        if (key === "STORAGE_PUBLIC_BUCKET") return "designkardo-public";
        if (key === "STORAGE_PRIVATE_BUCKET") return "designkardo-private";
        return "";
      },
    } as unknown as ConfigService<AppEnv, true>;

    const statusMock = vi.fn().mockReturnThis();
    const jsonMock = vi.fn();
    const resMock = { status: statusMock, json: jsonMock } as unknown as Response;

    const controller = new HealthController(prismaMock, configMock);
    await controller.getReadiness(resMock);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "degraded",
        checks: expect.objectContaining({
          database: expect.objectContaining({ status: "down" }),
          storage: expect.objectContaining({ status: "up" }),
        }),
      }),
    );
  });
});
