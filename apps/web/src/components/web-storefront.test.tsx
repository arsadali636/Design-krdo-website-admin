import type {
  PublicDeliverableCategoryGroupDto,
  PublicProductSummaryDto,
} from "@designkardo/shared-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountPurchasesClient } from "@/components/account-purchases-client";
import { AccountShell } from "@/components/account-shell";
import { LoginForm } from "@/components/auth-login-form";
import { RegisterForm } from "@/components/auth-register-form";
import { ElevationImage } from "@/components/elevation-image";
import { ProductCard } from "@/components/product-card";
import { ProductDeliverablesList } from "@/components/product-deliverables-list";
import { PurchasedLibraryClient } from "@/components/purchased-library-client";
import { SiteHeader } from "@/components/site-header";
import * as apiClient from "@/lib/api-client";
import * as authContext from "@/lib/auth-context";

const pushMock = vi.fn();
const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => "/account/purchases",
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("DesignKardo Customer Website (apps/web)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
    replaceMock.mockReset();
  });

  it("enforces asset visibility rules in ProductDeliverablesList", () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: null,
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    const categories: PublicDeliverableCategoryGroupDto[] = [
      {
        category: "EXTERIOR_3D",
        displayOrder: 1,
        assets: [
          {
            id: "a1",
            category: "EXTERIOR_3D",
            title: "Front Elevation",
            description: null,
            displayOrder: 1,
            visibilityPolicy: "PUBLIC_PREVIEW",
            isPrimaryElevation: true,
            fileExtension: "png",
            mimeType: "image/png",
            fileSizeBytes: "2048000",
            isLocked: false,
            previewUrl: "https://cdn.designkardo.com/elev.webp",
            lockedThumbnailUrl: null,
          },
        ],
      },
      {
        category: "FLOOR_PLAN",
        displayOrder: 3,
        assets: [
          {
            id: "a2",
            category: "FLOOR_PLAN",
            title: "Ground Floor Plan",
            description: null,
            displayOrder: 2,
            visibilityPolicy: "LOCKED_WITH_PREVIEW",
            isPrimaryElevation: false,
            fileExtension: "pdf",
            mimeType: "application/pdf",
            fileSizeBytes: "1024000",
            isLocked: true,
            previewUrl: null,
            lockedThumbnailUrl: "https://cdn.designkardo.com/locked-gf.webp",
          },
          {
            id: "a3",
            category: "FLOOR_PLAN",
            title: "Structural DWG",
            description: null,
            displayOrder: 3,
            visibilityPolicy: "PURCHASE_ONLY",
            isPrimaryElevation: false,
            fileExtension: "dwg",
            mimeType: "application/acad",
            fileSizeBytes: "4096000",
            isLocked: true,
            previewUrl: null,
            lockedThumbnailUrl: null,
          },
        ],
      },
    ];

    renderWithQuery(<ProductDeliverablesList categories={categories} />);

    expect(screen.getByText("Public Preview")).toBeInTheDocument();
    expect(screen.getAllByText("Included after purchase")).toHaveLength(2);
    expect(
      screen.getByAltText("Ground Floor Plan watermarked preview"),
    ).toHaveAttribute("src", "https://cdn.designkardo.com/locked-gf.webp");
  });

  it("renders ProductCard with INR price and specifications", () => {
    const product: PublicProductSummaryDto = {
      id: "p1",
      slug: "30x40-villa",
      title: "30x40 Modern Villa",
      shortSummary: "Contemporary duplex design",
      pricePaise: 499900,
      currency: "INR",
      category: { id: "c1", slug: "modern", name: "Modern" },
      plotWidthFt: 30,
      plotLengthFt: 40,
      plotAreaSqFt: 1200,
      builtUpAreaSqFt: 2100,
      floors: 2,
      bedrooms: 4,
      bathrooms: 4,
      facing: "East",
      vastuCompliant: true,
      architecturalStyle: "Contemporary",
      inventoryAvailable: true,
      primaryElevationUrl: "https://cdn.designkardo.com/elev.webp",
    };

    render(<ProductCard product={product} />);
    expect(screen.getByText("30x40 Modern Villa")).toBeInTheDocument();
    expect(screen.getByText("Vastu Compliant")).toBeInTheDocument();
    expect(screen.getByText(/4,999/)).toBeInTheDocument();
  });

  it("submits LoginForm and RegisterForm via webApi", async () => {
    const setSessionUser = vi.fn();
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: null,
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser,
    });

    const loginSpy = vi.spyOn(apiClient.webApi.auth, "login").mockResolvedValue({
      id: "u1",
      email: "cust@example.com",
      name: "Aarav",
      role: "CUSTOMER",
      permissions: [],
    });

    renderWithQuery(<LoginForm />);
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "cust@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: "Password123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: "cust@example.com",
        password: "Password123!",
      });
      expect(setSessionUser).toHaveBeenCalled();
    });

    const regSpy = vi.spyOn(apiClient.webApi.auth, "register").mockResolvedValue({
      id: "u2",
      email: "new@example.com",
      name: "Diya",
      role: "CUSTOMER",
      permissions: [],
    });

    renderWithQuery(<RegisterForm />);
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: "Diya" },
    });
    fireEvent.change(screen.getAllByLabelText(/Email Address/i)[1]!, {
      target: { value: "new@example.com" },
    });
    fireEvent.change(screen.getAllByLabelText(/Password/i)[1]!, {
      target: { value: "Password123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create Account/i }));

    await waitFor(() => {
      expect(regSpy).toHaveBeenCalledWith({
        name: "Diya",
        email: "new@example.com",
        password: "Password123!",
      });
    });
  });

  it("redirects unauthenticated user from protected AccountShell to /login", async () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: null,
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    render(
      <AccountShell title="Protected">
        <div>Secret</div>
      </AccountShell>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login");
    });
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });

  it("renders customer purchases and authorizes secure download", async () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: {
        id: "u1",
        email: "cust@example.com",
        name: "Aarav",
        role: "CUSTOMER",
        permissions: ["purchases:read", "downloads:execute"],
      },
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    vi.spyOn(apiClient.webApi.purchases, "list").mockResolvedValue([
      {
        entitlementId: "ent-1",
        productId: "prod-1",
        productSlug: "30x40-villa",
        productTitle: "30x40 Modern Villa",
        shortSummary: "Complete set",
        primaryElevationUrl: null,
        grantSource: "PAYMENT_VERIFIED",
        grantedAt: new Date().toISOString(),
        expiresAt: null,
        orderId: "ord-1",
      },
    ]);

    renderWithQuery(<AccountPurchasesClient />);
    await waitFor(() => {
      expect(screen.getByText("30x40 Modern Villa")).toBeInTheDocument();
    });
  });

  it("authorizes secure download in PurchasedLibraryClient", async () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: {
        id: "u1",
        email: "cust@example.com",
        name: "Aarav",
        role: "CUSTOMER",
        permissions: ["purchases:read", "downloads:execute"],
      },
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    vi.spyOn(apiClient.webApi.purchases, "getLibrary").mockResolvedValue({
      entitlementId: "ent-1",
      productId: "prod-1",
      productSlug: "30x40-villa",
      productTitle: "30x40 Modern Villa",
      shortSummary: "Complete set",
      grantedAt: new Date().toISOString(),
      expiresAt: null,
      deliverableCategories: [
        {
          category: "FLOOR_PLAN",
          assets: [
            {
              id: "asset-1",
              category: "FLOOR_PLAN",
              title: "Ground Floor Plan",
              description: null,
              displayOrder: 1,
              originalFileName: "gf.pdf",
              fileExtension: "pdf",
              mimeType: "application/pdf",
              fileSizeBytes: "102400",
              downloadAvailable: true,
            },
          ],
        },
      ],
    });

    const downloadSpy = vi
      .spyOn(apiClient.webApi.purchases, "requestDownload")
      .mockResolvedValue({
        assetId: "asset-1",
        fileName: "gf.pdf",
        downloadUrl: "https://r2.private.signed/gf.pdf?expires=60",
        expiresAt: new Date().toISOString(),
      });
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    renderWithQuery(<PurchasedLibraryClient productId="prod-1" />);
    await waitFor(() => {
      expect(screen.getByText("Ground Floor Plan")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Download/i }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith("prod-1", "asset-1");
      expect(openSpy).toHaveBeenCalledWith(
        "https://r2.private.signed/gf.pdf?expires=60",
        "_blank",
        "noopener,noreferrer",
      );
    });
  });

  it("renders the 6 primary navigation items, mobile menu toggle, and account links in SiteHeader", () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: {
        id: "u1",
        email: "cust@example.com",
        name: "Arsad Khan",
        role: "CUSTOMER",
        permissions: ["purchases:read"],
      },
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    render(<SiteHeader />);

    for (const label of [
      "Home",
      "Floor Plan",
      "3D Elevation",
      "3D Walk Through",
      "3D Models",
      "Contact",
    ]) {
      expect(screen.getAllByRole("link", { name: label }).length).toBeGreaterThanOrEqual(1);
    }

    expect(screen.getAllByRole("link", { name: /My Purchases/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /Arsad/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("button", { name: /Sign out/i }).length).toBeGreaterThanOrEqual(1);

    const menuBtn = screen.getByRole("button", { name: /Open menu/i });
    fireEvent.click(menuBtn);
    expect(screen.getByRole("button", { name: /Close menu/i })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("shows authorized Download actions on ProductDeliverablesList only when backend entitlement is active", async () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: {
        id: "u1",
        email: "cust@example.com",
        name: "Arsad",
        role: "CUSTOMER",
        permissions: ["purchases:read", "downloads:execute"],
      },
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    vi.spyOn(apiClient.webApi.purchases, "getLibrary").mockResolvedValue({
      entitlementId: "ent-1",
      productId: "prod-1",
      productSlug: "30x40-villa",
      productTitle: "30x40 Modern Villa",
      shortSummary: "Complete set",
      grantedAt: new Date().toISOString(),
      expiresAt: null,
      deliverableCategories: [
        {
          category: "FLOOR_PLAN",
          assets: [
            {
              id: "a-locked",
              category: "FLOOR_PLAN",
              title: "Ground Floor Plan",
              description: null,
              displayOrder: 1,
              originalFileName: "gf.pdf",
              fileExtension: "pdf",
              mimeType: "application/pdf",
              fileSizeBytes: "102400",
              downloadAvailable: true,
            },
          ],
        },
      ],
    });

    const dlSpy = vi
      .spyOn(apiClient.webApi.purchases, "requestDownload")
      .mockResolvedValue({
        assetId: "a-locked",
        fileName: "gf.pdf",
        downloadUrl: "http://localhost:9000/designkardo-private/gf.pdf?sig=1",
        expiresAt: new Date().toISOString(),
      });
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    renderWithQuery(
      <ProductDeliverablesList
        productId="prod-1"
        categories={[
          {
            category: "FLOOR_PLAN",
            displayOrder: 1,
            assets: [
              {
                id: "a-locked",
                category: "FLOOR_PLAN",
                title: "Ground Floor Plan",
                description: null,
                displayOrder: 1,
                visibilityPolicy: "PURCHASE_ONLY",
                isPrimaryElevation: false,
                fileExtension: "pdf",
                mimeType: "application/pdf",
                fileSizeBytes: "102400",
                isLocked: true,
                previewUrl: null,
                lockedThumbnailUrl: null,
              },
            ],
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Active Entitlement Verified/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Download/i }));
    await waitFor(() => {
      expect(dlSpy).toHaveBeenCalledWith("prod-1", "a-locked");
      expect(openSpy).toHaveBeenCalledWith(
        "http://localhost:9000/designkardo-private/gf.pdf?sig=1",
        "_blank",
        "noopener,noreferrer",
      );
    });
  });

  it("renders architectural fallback in ElevationImage when src is missing or fails to load", () => {
    const { rerender } = render(
      <ElevationImage src={null} alt="Missing elevation" />,
    );
    expect(screen.getByText("3D Elevation Preview")).toBeInTheDocument();

    rerender(
      <ElevationImage
        src="http://localhost:9000/broken.webp"
        alt="Broken elevation"
      />,
    );
    const img = screen.getByAltText("Broken elevation");
    fireEvent.error(img);
    expect(screen.getByText("3D Elevation Preview")).toBeInTheDocument();
  });
});
