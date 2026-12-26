import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest, setUnauthorizedHandler } from "./api-client";

describe("admin api-client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(document, "cookie", {
      writable: true,
      value: "dk_csrf=test-csrf-token-123",
    });
  });

  it("sends credentials: include on GET and X-CSRF-Token on POST mutations", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/admin/products");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/products"),
      expect.objectContaining({
        method: "GET",
        credentials: "include",
      }),
    );

    await apiRequest("/admin/products", {
      method: "POST",
      body: JSON.stringify({ title: "Villa" }),
    });
    const postInit = fetchMock.mock.calls[1]?.[1] as RequestInit;
    const headers = postInit.headers as Headers;
    expect(postInit.credentials).toBe("include");
    expect(headers.get("X-CSRF-Token")).toBe("test-csrf-token-123");
  });

  it("throws structured ApiError on non-2xx responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({ message: "Insufficient permissions" }),
      }),
    );

    await expect(apiRequest("/admin/orders")).rejects.toThrow(ApiError);
    await expect(apiRequest("/admin/orders")).rejects.toThrow(
      "Insufficient permissions",
    );
  });

  it("invokes unauthorizedHandler on 401 session expiry", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: "Session expired" }),
      }),
    );

    await expect(apiRequest("/admin/products")).rejects.toThrow(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    setUnauthorizedHandler(null);
  });
});
