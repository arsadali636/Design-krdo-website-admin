import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminLoginPage from "@/app/login/page";
import { ADMIN_NAV_ITEMS } from "@/components/admin-shell";
import { AssetManager } from "@/components/asset-manager";
import {
  ProductEditorForm,
  productFormSchema,
  toProductApiPayload,
} from "@/components/product-editor-form";
import * as apiClient from "@/lib/api-client";

const pushMock = vi.fn();
const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("DesignKardo Admin Dashboard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
    replaceMock.mockReset();
  });

  it("includes all 16 sidebar modules with planned modules clearly marked", () => {
    expect(ADMIN_NAV_ITEMS).toHaveLength(16);
    expect(ADMIN_NAV_ITEMS.some((i) => i.label === "Test Access")).toBe(true);
    const planned = ADMIN_NAV_ITEMS.filter((i) => i.planned);
    expect(planned.length).toBe(8);
  });

  it("rejects non-ADMIN login attempts on AdminLoginPage", async () => {
    vi.spyOn(apiClient.adminApi.auth, "login").mockResolvedValue({
      id: "u1",
      email: "cust@example.com",
      name: "Customer",
      role: "CUSTOMER",
      permissions: ["catalog:read"],
    });
    const logoutSpy = vi
      .spyOn(apiClient.adminApi.auth, "logout")
      .mockResolvedValue({ success: true });

    renderWithQuery(<AdminLoginPage />);

    fireEvent.change(screen.getByLabelText(/Admin Email/i), {
      target: { value: "cust@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: "Password123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign in to Console/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/does not have Administrator privileges/i),
      ).toBeInTheDocument();
    });
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("validates product schema and converts INR price to integer paise", () => {
    const invalid = productFormSchema.safeParse({
      title: "A",
      slug: "INVALID SLUG",
      shortSummary: "short",
      description: "short",
      priceInr: 0,
    });
    expect(invalid.success).toBe(false);

    const valid = productFormSchema.parse({
      title: "30x40 Modern Villa",
      slug: "30x40-modern-villa",
      shortSummary: "Complete architectural design package for 30x40 plot",
      description: "Detailed architectural, structural, and MEP package.",
      priceInr: 4999.5,
      vastuCompliant: true,
      faqs: [{ question: "Are CAD files included?", answer: "Yes, DWG and PDF are included." }],
    });

    const payload = toProductApiPayload(valid);
    expect(payload.pricePaise).toBe(499950);
    expect(payload.faqs).toHaveLength(1);
  });

  it("renders ProductEditorForm and shows validation errors on empty submit", async () => {
    vi.spyOn(apiClient.adminApi.categories, "list").mockResolvedValue([]);
    const onSubmit = vi.fn();

    renderWithQuery(
      <ProductEditorForm
        onSubmitValues={onSubmit}
        submitLabel="Save Product"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Save Product/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Title must be at least 3 characters/i),
      ).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("executes presigned upload -> completeUpload workflow in AssetManager", async () => {
    vi.spyOn(apiClient.adminApi.assets, "list").mockResolvedValue([]);
    vi.spyOn(apiClient, "computeFileSha256").mockResolvedValue("a".repeat(64));
    const initSpy = vi
      .spyOn(apiClient.adminApi.assets, "initiateUpload")
      .mockResolvedValue({
        assetId: "asset-1",
        uploadUrl: "https://minio.local/private/upload",
        expiresAt: new Date().toISOString(),
      });
    const uploadSpy = vi
      .spyOn(apiClient, "uploadToPresignedUrl")
      .mockResolvedValue(undefined);
    const completeSpy = vi
      .spyOn(apiClient.adminApi.assets, "completeUpload")
      .mockResolvedValue({} as apiClient.AdminProductAsset);

    const { container } = renderWithQuery(<AssetManager productId="prod-1" />);
    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["%PDF-1.4"], "floor-plan.pdf", {
      type: "application/pdf",
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(initSpy).toHaveBeenCalledTimes(1);
      expect(uploadSpy).toHaveBeenCalledWith(
        "https://minio.local/private/upload",
        file,
        expect.any(Function),
      );
      expect(completeSpy).toHaveBeenCalledWith(
        "prod-1",
        "asset-1",
        "a".repeat(64),
      );
    });
  });
});
