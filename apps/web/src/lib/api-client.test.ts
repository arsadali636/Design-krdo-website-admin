import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  setWebUnauthorizedHandler,
  WebApiError,
  webApiRequest,
} from "./api-client";

describe("web api-client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(document, "cookie", {
      writable: true,
      value: "dk_csrf=web-csrf-token-123",
    });
  });

  it("sends credentials: include and X-CSRF-Token on POST mutations", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: "ord-1" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await webApiRequest("/orders", {
      method: "POST",
      body: JSON.stringify({ productId: "prod-1" }),
    });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Headers;
    expect(init.credentials).toBe("include");
    expect(headers.get("X-CSRF-Token")).toBe("web-csrf-token-123");
  });

  it("invokes unauthorized handler on 401 for protected endpoints", async () => {
    const handler = vi.fn();
    setWebUnauthorizedHandler(handler);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: "Session expired" }),
      }),
    );

    await expect(webApiRequest("/me/purchases")).rejects.toThrow(WebApiError);
    expect(handler).toHaveBeenCalledTimes(1);
    setWebUnauthorizedHandler(null);
  });
});
