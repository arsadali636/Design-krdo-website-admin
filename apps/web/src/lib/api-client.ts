import type {
  AuthMeResponse,
  CustomerTestAccessRequestDto,
  DownloadHistoryItemDto,
  InitiatePaymentResponseDto,
  OrderSummaryDto,
  PaginatedResponse,
  PublicProductCategoryDto,
  PublicProductDetailDto,
  PublicProductSummaryDto,
  PurchasedProductLibraryDto,
  PurchasedProductSummaryDto,
  SignedDownloadResponseDto,
  VerifyCheckoutSignatureInput,
  VerifyPaymentResponseDto,
} from "@designkardo/shared-types";

export const API_BASE_URL =
  typeof window === "undefined"
    ? process.env.INTERNAL_API_URL?.replace(/\/+$/, "") ||
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
      "http://localhost:4000/api/v1"
    : process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
      "http://localhost:4000/api/v1";

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setWebUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

export class WebApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "WebApiError";
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=")[1] ?? "") : null;
}

const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

async function ensureCsrfToken(): Promise<string | null> {
  const existing = readCookie("dk_csrf");
  if (existing) return existing;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { csrfToken?: string };
    return data.csrfToken ?? readCookie("dk_csrf");
  } catch {
    return null;
  }
}

export interface ProductListParams {
  page?: number;
  limit?: number;
  q?: string;
  categorySlug?: string;
  minPlotArea?: number;
  maxPlotArea?: number;
  floors?: number;
  bedrooms?: number;
  facing?: string;
  vastuCompliant?: boolean;
  minPricePaise?: number;
  maxPricePaise?: number;
  sort?: "latest" | "price_asc" | "price_desc" | "area_desc";
}

export async function webApiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (!headers.has("Content-Type") && init.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (MUTATING_METHODS.has(method) && typeof document !== "undefined") {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let details: unknown;
    try {
      const errBody = (await response.json()) as { message?: string | string[] };
      details = errBody;
      if (Array.isArray(errBody.message)) {
        message = errBody.message.join(", ");
      } else if (typeof errBody.message === "string") {
        message = errBody.message;
      }
    } catch {
      // ignore non-JSON body
    }

    if (
      response.status === 401 &&
      !path.startsWith("/auth/login") &&
      !path.startsWith("/auth/me") &&
      unauthorizedHandler
    ) {
      unauthorizedHandler();
    }

    throw new WebApiError(response.status, message, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export const webApi = {
  catalog: {
    listCategories: () =>
      webApiRequest<PublicProductCategoryDto[]>("/categories", {
        next: { revalidate: 60 },
      } as RequestInit),
    listProducts: (params: ProductListParams = {}) => {
      const sp = new URLSearchParams();
      if (params.page) sp.set("page", String(params.page));
      if (params.limit) sp.set("limit", String(params.limit));
      if (params.q) sp.set("q", params.q);
      if (params.categorySlug) sp.set("categorySlug", params.categorySlug);
      if (params.minPlotArea) sp.set("minPlotArea", String(params.minPlotArea));
      if (params.maxPlotArea) sp.set("maxPlotArea", String(params.maxPlotArea));
      if (params.floors) sp.set("floors", String(params.floors));
      if (params.bedrooms !== undefined) sp.set("bedrooms", String(params.bedrooms));
      if (params.facing) sp.set("facing", params.facing);
      if (params.vastuCompliant !== undefined) {
        sp.set("vastuCompliant", String(params.vastuCompliant));
      }
      if (params.minPricePaise !== undefined) {
        sp.set("minPricePaise", String(params.minPricePaise));
      }
      if (params.maxPricePaise !== undefined) {
        sp.set("maxPricePaise", String(params.maxPricePaise));
      }
      if (params.sort) {
        sp.set("sort", params.sort);
      }
      const qs = sp.toString();
      return webApiRequest<PaginatedResponse<PublicProductSummaryDto>>(
        `/products${qs ? `?${qs}` : ""}`,
        { cache: "no-store" },
      );
    },
    getProductBySlug: (slug: string) =>
      webApiRequest<PublicProductDetailDto>(
        `/products/${encodeURIComponent(slug)}`,
        { cache: "no-store" },
      ),
  },
  auth: {
    me: () => webApiRequest<AuthMeResponse>("/auth/me", { cache: "no-store" }),
    register: (payload: { email: string; name: string; password: string }) =>
      webApiRequest<AuthMeResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      webApiRequest<AuthMeResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    logout: () =>
      webApiRequest<{ success: boolean }>("/auth/logout", { method: "POST" }),
    logoutAll: () =>
      webApiRequest<{ success: boolean }>("/auth/logout-all", { method: "POST" }),
    forgotPassword: (email: string) =>
      webApiRequest<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    resetPassword: (payload: { token: string; newPassword: string }) =>
      webApiRequest<{ success: boolean }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },
  orders: {
    create: (productId: string) =>
      webApiRequest<OrderSummaryDto>("/orders", {
        method: "POST",
        body: JSON.stringify({ productId }),
      }),
    listMine: () =>
      webApiRequest<OrderSummaryDto[]>("/orders", { cache: "no-store" }),
  },
  payments: {
    initiate: (orderId: string) =>
      webApiRequest<InitiatePaymentResponseDto>(
        `/payments/orders/${encodeURIComponent(orderId)}/initiate`,
        { method: "POST" },
      ),
    verify: (orderId: string, payload: VerifyCheckoutSignatureInput) =>
      webApiRequest<VerifyPaymentResponseDto>(
        `/payments/orders/${encodeURIComponent(orderId)}/verify`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      ),
  },
  purchases: {
    list: () =>
      webApiRequest<PurchasedProductSummaryDto[]>("/me/purchases", {
        cache: "no-store",
      }),
    getLibrary: (productId: string) =>
      webApiRequest<PurchasedProductLibraryDto>(
        `/me/purchases/${encodeURIComponent(productId)}`,
        { cache: "no-store" },
      ),
    requestDownload: (productId: string, assetId: string) =>
      webApiRequest<SignedDownloadResponseDto>(
        `/me/purchases/${encodeURIComponent(productId)}/assets/${encodeURIComponent(assetId)}/download`,
        { method: "POST" },
      ),
    listDownloadHistory: () =>
      webApiRequest<DownloadHistoryItemDto[]>("/me/downloads", {
        cache: "no-store",
      }),
  },
  testAccess: {
    request: (orderId: string, productId: string, customerNote?: string) =>
      webApiRequest<CustomerTestAccessRequestDto>("/test-access/requests", {
        method: "POST",
        body: JSON.stringify({ orderId, productId, customerNote }),
      }),
    listMine: () =>
      webApiRequest<CustomerTestAccessRequestDto[]>(
        "/me/test-access-requests",
        { cache: "no-store" },
      ),
  },
};
