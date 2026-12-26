import type {
  AdminTestAccessOverviewDto,
  AdminTestAccessRequestDto,
  AssetCategoryType,
  AssetUploadStatusType,
  AssetVisibilityPolicyType,
  AuthMeResponse,
  PaginatedResponse,
  PublicProductCategoryDto,
  PublicProductDetailDto,
} from "@designkardo/shared-types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:4000/api/v1";

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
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

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (!headers.has("Content-Type") && init.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (MUTATING_METHODS.has(method)) {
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
      const errBody = (await response.json()) as {
        message?: string | string[];
      };
      details = errBody;
      if (Array.isArray(errBody.message)) {
        message = errBody.message.join(", ");
      } else if (typeof errBody.message === "string") {
        message = errBody.message;
      }
    } catch {
      // ignore JSON parse failure
    }
    if (response.status === 401 && path !== "/auth/login" && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiError(response.status, message, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function uploadToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream",
    );

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Storage upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during storage upload"));
    xhr.send(file);
  });
}

// ============================================================================
// Domain API Shapes
// ============================================================================

export interface AdminProductAsset {
  id: string;
  productId: string;
  category: AssetCategoryType;
  title: string;
  description: string | null;
  displayOrder: number;
  visibilityPolicy: AssetVisibilityPolicyType;
  uploadStatus: AssetUploadStatusType;
  isApprovedForPublic: boolean;
  isPrimaryElevation: boolean;
  originalFileName: string;
  mimeType: string;
  fileExtension: string;
  fileSizeBytes: string;
  checksumSha256: string | null;
  publicPreviewKey: string | null;
  lockedThumbnailKey: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductRecord {
  id: string;
  categoryId: string | null;
  slug: string;
  title: string;
  shortSummary: string;
  description: string;
  pricePaise: number;
  currency: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  plotWidthFt: string | number | null;
  plotLengthFt: string | number | null;
  plotAreaSqFt: number | null;
  builtUpAreaSqFt: number | null;
  floors: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  facing: string | null;
  vastuCompliant: boolean;
  architecturalStyle: string | null;
  inventoryCount: number | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: { id: string; slug: string; name: string } | null;
  faqs?: Array<{
    id: string;
    question: string;
    answer: string;
    displayOrder: number;
  }>;
  assets?: AdminProductAsset[];
  _count?: { assets: number; faqs: number };
}

export interface AdminOrderRecord {
  id: string;
  orderNumber: string;
  status: string;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  currency: string;
  createdAt: string;
  user: { id: string; email: string; name: string };
  items: Array<{
    id: string;
    productId: string;
    productTitleSnapshot: string;
    unitPricePaise: number;
    quantity: number;
  }>;
  paymentAttempts: Array<{
    id: string;
    provider: string;
    status: string;
    amountPaise: number;
    createdAt: string;
  }>;
}

export interface AdminDownloadAuditRecord {
  id: string;
  userId: string;
  productId: string;
  assetId: string;
  ipAddress: string | null;
  userAgent: string | null;
  signedUrlExpiresAt: string;
  downloadedAt: string;
  user: { id: string; email: string; name: string };
  product: { id: string; slug: string; title: string };
  asset: { id: string; title: string; originalFileName: string };
}

export const adminApi = {
  auth: {
    me: () => apiRequest<AuthMeResponse>("/auth/me"),
    login: (payload: { email: string; password: string }) =>
      apiRequest<AuthMeResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    logout: () =>
      apiRequest<{ success: boolean }>("/auth/logout", { method: "POST" }),
  },
  categories: {
    list: () => apiRequest<PublicProductCategoryDto[]>("/categories"),
    create: (payload: {
      slug: string;
      name: string;
      description?: string;
      displayOrder?: number;
    }) =>
      apiRequest<PublicProductCategoryDto>("/admin/categories", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (
      id: string,
      payload: {
        name?: string;
        description?: string;
        displayOrder?: number;
        isActive?: boolean;
      },
    ) =>
      apiRequest<PublicProductCategoryDto>(`/admin/categories/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
  },
  products: {
    list: (params: { page?: number; limit?: number; q?: string; categorySlug?: string }) => {
      const sp = new URLSearchParams();
      if (params.page) sp.set("page", String(params.page));
      if (params.limit) sp.set("limit", String(params.limit));
      if (params.q) sp.set("q", params.q);
      if (params.categorySlug) sp.set("categorySlug", params.categorySlug);
      return apiRequest<PaginatedResponse<AdminProductRecord>>(
        `/admin/products?${sp.toString()}`,
      );
    },
    get: (id: string) => apiRequest<AdminProductRecord>(`/admin/products/${id}`),
    preview: (id: string) =>
      apiRequest<PublicProductDetailDto>(`/admin/products/${id}/preview`),
    create: (payload: Record<string, unknown>) =>
      apiRequest<AdminProductRecord>("/admin/products", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Record<string, unknown>) =>
      apiRequest<AdminProductRecord>(`/admin/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    publish: (id: string) =>
      apiRequest<AdminProductRecord>(`/admin/products/${id}/publish`, {
        method: "POST",
      }),
    unpublish: (id: string) =>
      apiRequest<AdminProductRecord>(`/admin/products/${id}/unpublish`, {
        method: "POST",
      }),
    archive: (id: string) =>
      apiRequest<AdminProductRecord>(`/admin/products/${id}/archive`, {
        method: "POST",
      }),
  },
  assets: {
    list: (productId: string) =>
      apiRequest<AdminProductAsset[]>(`/admin/products/${productId}/assets`),
    initiateUpload: (
      productId: string,
      payload: {
        category: AssetCategoryType;
        title: string;
        description?: string;
        visibilityPolicy: AssetVisibilityPolicyType;
        displayOrder?: number;
        originalFileName: string;
        mimeType: string;
        fileExtension: string;
        fileSizeBytes: number;
      },
    ) =>
      apiRequest<{ assetId: string; uploadUrl: string; expiresAt: string }>(
        `/admin/products/${productId}/assets/initiate-upload`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      ),
    completeUpload: (
      productId: string,
      assetId: string,
      checksumSha256?: string,
    ) =>
      apiRequest<AdminProductAsset>(
        `/admin/products/${productId}/assets/${assetId}/complete`,
        {
          method: "POST",
          body: JSON.stringify(checksumSha256 ? { checksumSha256 } : {}),
        },
      ),
    update: (
      productId: string,
      assetId: string,
      payload: {
        title?: string;
        category?: AssetCategoryType;
        visibilityPolicy?: AssetVisibilityPolicyType;
        displayOrder?: number;
      },
    ) =>
      apiRequest<AdminProductAsset>(
        `/admin/products/${productId}/assets/${assetId}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
      ),
    reorder: (
      productId: string,
      items: Array<{ assetId: string; displayOrder: number }>,
    ) =>
      apiRequest<AdminProductAsset[]>(
        `/admin/products/${productId}/assets/reorder`,
        {
          method: "PATCH",
          body: JSON.stringify({ items }),
        },
      ),
    approvePublic: (productId: string, assetId: string) =>
      apiRequest<AdminProductAsset>(
        `/admin/products/${productId}/assets/${assetId}/approve-public`,
        { method: "POST" },
      ),
    reject: (productId: string, assetId: string, reason: string) =>
      apiRequest<AdminProductAsset>(
        `/admin/products/${productId}/assets/${assetId}/reject`,
        {
          method: "POST",
          body: JSON.stringify({ reason }),
        },
      ),
    setPrimaryElevation: (productId: string, assetId: string) =>
      apiRequest<AdminProductAsset>(
        `/admin/products/${productId}/assets/${assetId}/set-primary-elevation`,
        { method: "POST" },
      ),
    delete: (productId: string, assetId: string) =>
      apiRequest<{ deleted: boolean }>(
        `/admin/products/${productId}/assets/${assetId}`,
        { method: "DELETE" },
      ),
  },
  orders: {
    listAdmin: () => apiRequest<AdminOrderRecord[]>("/admin/orders"),
  },
  downloads: {
    listAudit: () =>
      apiRequest<AdminDownloadAuditRecord[]>("/admin/downloads/audit"),
  },
  testAccess: {
    listOverview: () =>
      apiRequest<AdminTestAccessOverviewDto>("/admin/test-access-requests"),
    approve: (requestId: string, reason?: string) =>
      apiRequest<AdminTestAccessRequestDto>(
        `/admin/test-access-requests/${encodeURIComponent(requestId)}/approve`,
        {
          method: "POST",
          body: JSON.stringify({ reason }),
        },
      ),
    reject: (requestId: string, reason: string) =>
      apiRequest<AdminTestAccessRequestDto>(
        `/admin/test-access-requests/${encodeURIComponent(requestId)}/reject`,
        {
          method: "POST",
          body: JSON.stringify({ reason }),
        },
      ),
    revoke: (requestId: string, reason: string) =>
      apiRequest<AdminTestAccessRequestDto>(
        `/admin/test-access-requests/${encodeURIComponent(requestId)}/revoke`,
        {
          method: "POST",
          body: JSON.stringify({ reason }),
        },
      ),
  },
};
