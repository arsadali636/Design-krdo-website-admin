import "reflect-metadata";
import { ForbiddenException, ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { REQUIRED_ROLES_KEY } from "../auth/decorators/auth.decorators";
import { TestAccessController } from "./test-access.controller";
import { TestAccessService } from "./test-access.service";

describe("TestAccessModule security & workflow", () => {
  it("blocks customer request and admin approval in production", async () => {
    const mockConfig = {
      get: vi.fn((key: string) => {
        if (key === "NODE_ENV") return "production";
        if (key === "ENABLE_DEV_ENTITLEMENT_BYPASS") return true;
        return undefined;
      }),
    };
    const service = new TestAccessService(
      { client: {} } as never,
      mockConfig as never,
    );

    await expect(
      service.createRequest(
        { orderId: "00000000-0000-0000-0000-000000000001", productId: "00000000-0000-0000-0000-000000000002" },
        { userId: "u1", email: "c@test.local", name: "Cust", role: "CUSTOMER", permissions: [], sessionId: "s1" },
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.approveRequest(
        "00000000-0000-0000-0000-000000000003",
        {},
        { userId: "a1", email: "a@test.local", name: "Admin", role: "ADMIN", permissions: [], sessionId: "s2" },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it("blocks test access when ENABLE_DEV_ENTITLEMENT_BYPASS is false", async () => {
    const mockConfig = {
      get: vi.fn((key: string) => {
        if (key === "NODE_ENV") return "development";
        if (key === "ENABLE_DEV_ENTITLEMENT_BYPASS") return false;
        return undefined;
      }),
    };
    const service = new TestAccessService(
      { client: {} } as never,
      mockConfig as never,
    );

    await expect(
      service.createRequest(
        { orderId: "00000000-0000-0000-0000-000000000001", productId: "00000000-0000-0000-0000-000000000002" },
        { userId: "u1", email: "c@test.local", name: "Cust", role: "CUSTOMER", permissions: [], sessionId: "s1" },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it("approves pending test access with grantSource=TEST_ACCESS and leaves order unpaid", async () => {
    const mockConfig = {
      get: vi.fn((key: string) => {
        if (key === "NODE_ENV") return "development";
        if (key === "ENABLE_DEV_ENTITLEMENT_BYPASS") return true;
        return undefined;
      }),
    };

    const tx = {
      testAccessRequest: {
        findUnique: vi.fn().mockResolvedValue({
          id: "req-1",
          userId: "cust-1",
          productId: "prod-1",
          orderId: "ord-1",
          status: "PENDING",
          order: { id: "ord-1", status: "CREATED" },
        }),
        update: vi.fn().mockResolvedValue({
          id: "req-1",
          userId: "cust-1",
          productId: "prod-1",
          orderId: "ord-1",
          status: "APPROVED",
          customerNote: null,
          decisionReason: "Approved for testing",
          entitlementId: "ent-1",
          createdAt: new Date("2026-12-26T00:00:00Z"),
          reviewedAt: new Date("2026-12-26T00:05:00Z"),
          user: { id: "cust-1", name: "Cust", email: "c@test.local" },
          order: { orderNumber: "DK-20261226-ABC123", status: "CREATED" },
          product: { slug: "villa-1", title: "Villa 1" },
          reviewedBy: { email: "admin@test.local" },
          entitlement: { id: "ent-1", status: "ACTIVE", grantSource: "TEST_ACCESS" },
        }),
      },
      entitlement: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: "ent-1",
          userId: "cust-1",
          productId: "prod-1",
          orderId: "ord-1",
          grantSource: "TEST_ACCESS",
          status: "ACTIVE",
        }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit-1" }),
      },
    };

    const mockPrisma = {
      client: {
        $transaction: vi.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
      },
    };

    const service = new TestAccessService(
      mockPrisma as never,
      mockConfig as never,
    );

    const res = await service.approveRequest(
      "req-1",
      {},
      {
        userId: "admin-1",
        email: "admin@test.local",
        name: "Admin",
        role: "ADMIN",
        permissions: [],
        sessionId: "s-admin",
      },
    );

    expect(res.status).toBe("APPROVED");
    expect(res.orderStatus).toBe("CREATED");
    expect(res.paymentStatus).toBe("UNPAID");
    expect(res.grantSource).toBe("TEST_ACCESS");
    expect(tx.entitlement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          grantSource: "TEST_ACCESS",
          orderId: "ord-1",
        }),
      }),
    );
  });

  it("rejects duplicate approval on non-pending requests", async () => {
    const mockConfig = {
      get: vi.fn((key: string) => {
        if (key === "NODE_ENV") return "development";
        if (key === "ENABLE_DEV_ENTITLEMENT_BYPASS") return true;
        return undefined;
      }),
    };
    const tx = {
      testAccessRequest: {
        findUnique: vi.fn().mockResolvedValue({
          id: "req-1",
          status: "APPROVED",
          order: { status: "CREATED" },
        }),
      },
    };
    const service = new TestAccessService(
      { client: { $transaction: vi.fn((cb: (t: typeof tx) => unknown) => cb(tx)) } } as never,
      mockConfig as never,
    );

    await expect(
      service.approveRequest(
        "req-1",
        {},
        { userId: "admin-1", email: "a@test.local", name: "Admin", role: "ADMIN", permissions: [], sessionId: "s" },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it("enforces ADMIN role metadata on admin controller endpoints", () => {
    const approveRoles = Reflect.getMetadata(
      REQUIRED_ROLES_KEY,
      TestAccessController.prototype.approveRequest,
    );
    const listRoles = Reflect.getMetadata(
      REQUIRED_ROLES_KEY,
      TestAccessController.prototype.listAdminOverview,
    );
    const revokeRoles = Reflect.getMetadata(
      REQUIRED_ROLES_KEY,
      TestAccessController.prototype.revokeRequest,
    );
    expect(approveRoles).toEqual(["ADMIN"]);
    expect(listRoles).toEqual(["ADMIN"]);
    expect(revokeRoles).toEqual(["ADMIN"]);
  });
});
