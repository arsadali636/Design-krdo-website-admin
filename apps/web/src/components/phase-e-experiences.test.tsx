import type {
  AuthMeResponse,
  PublicProductCategoryDto,
  PublicProductSummaryDto,
} from "@designkardo/shared-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ElevationsGalleryClient } from "@/components/elevations-gallery-client";
import {
  ModelsShowcaseClient,
  type ModelProductGroup,
} from "@/components/models-showcase-client";
import { SiteHeader } from "@/components/site-header";
import * as apiClient from "@/lib/api-client";
import * as authContext from "@/lib/auth-context";

vi.mock("next/navigation", () => ({
  usePathname: () => "/3d-elevations",
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const CATEGORIES: PublicProductCategoryDto[] = [
  {
    id: "c1",
    slug: "modern-contemporary",
    name: "Modern Contemporary",
    description: null,
    displayOrder: 1,
  },
];

const ELEVATION_PRODUCTS: PublicProductSummaryDto[] = [
  {
    id: "p1",
    slug: "villa-one",
    title: "30x40 Contemporary Villa",
    shortSummary: "Duplex elevation",
    pricePaise: 499900,
    currency: "INR",
    category: { id: "c1", slug: "modern-contemporary", name: "Modern Contemporary" },
    plotWidthFt: 30,
    plotLengthFt: 40,
    plotAreaSqFt: 1200,
    builtUpAreaSqFt: 2000,
    floors: 2,
    bedrooms: 3,
    bathrooms: 3,
    facing: "East",
    vastuCompliant: true,
    architecturalStyle: "Contemporary",
    inventoryAvailable: true,
    primaryElevationUrl: "http://localhost:9000/designkardo-public/elev1.webp",
  },
  {
    id: "p2",
    slug: "villa-two",
    title: "50x60 Luxury Estate",
    shortSummary: "Large plot elevation",
    pricePaise: 899900,
    currency: "INR",
    category: { id: "c1", slug: "modern-contemporary", name: "Modern Contemporary" },
    plotWidthFt: 50,
    plotLengthFt: 60,
    plotAreaSqFt: 3000,
    builtUpAreaSqFt: 4200,
    floors: 2,
    bedrooms: 5,
    bathrooms: 5,
    facing: "North",
    vastuCompliant: true,
    architecturalStyle: "Minimalist",
    inventoryAvailable: true,
    primaryElevationUrl: "http://localhost:9000/designkardo-public/elev2.webp",
  },
];

const CUSTOMER: AuthMeResponse = {
  id: "u1",
  email: "cust@example.com",
  name: "Arsad",
  role: "CUSTOMER",
  permissions: ["purchases:read", "downloads:execute"],
};

describe("Phase E: 3D Elevation, Walkthrough & Models Experiences", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders real elevation cards, filters by plot size/style, opens lightbox, and links to PDP", () => {
    render(
      <ElevationsGalleryClient
        products={ELEVATION_PRODUCTS}
        categories={CATEGORIES}
      />,
    );

    expect(screen.getByText("30x40 Contemporary Villa")).toBeInTheDocument();
    expect(screen.getByText("50x60 Luxury Estate")).toBeInTheDocument();

    const links = screen.getAllByRole("link", { name: /View Project/i });
    expect(links[0]).toHaveAttribute("href", "/house-plans/villa-one");

    // Filter by Architectural Style
    fireEvent.change(screen.getByLabelText(/Architectural Style/i), {
      target: { value: "Minimalist" },
    });
    expect(
      screen.queryByText("30x40 Contemporary Villa"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("50x60 Luxury Estate")).toBeInTheDocument();

    // Open Zoom Lightbox
    fireEvent.click(screen.getByRole("button", { name: /Zoom 50x60 Luxury Estate/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Close zoom modal/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders empty and error states in ElevationsGalleryClient", () => {
    const { rerender } = render(
      <ElevationsGalleryClient products={[]} categories={[]} />,
    );
    expect(
      screen.getByText(/No published 3D elevations match/i),
    ).toBeInTheDocument();

    rerender(
      <ElevationsGalleryClient products={[]} categories={[]} apiError />,
    );
    expect(
      screen.getByText(/Unable to load 3D elevations right now/i),
    ).toBeInTheDocument();
  });

  it("renders ModelsShowcaseClient empty coming-soon and error states", () => {
    const { rerender } = renderWithQuery(<ModelsShowcaseClient groups={[]} />);
    expect(
      screen.getByText(/Standalone 3D Model Library Coming Soon/i),
    ).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ModelsShowcaseClient groups={[]} apiError />
      </QueryClientProvider>,
    );
    expect(
      screen.getByText(/Unable to load 3D & CAD model catalog right now/i),
    ).toBeInTheDocument();
  });

  it("gates 3D/CAD model downloads by backend entitlement in ModelsShowcaseClient", async () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: CUSTOMER,
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    vi.spyOn(apiClient.webApi.purchases, "getLibrary").mockResolvedValue({
      entitlementId: "ent-1",
      productId: "p1",
      productSlug: "villa-one",
      productTitle: "30x40 Contemporary Villa",
      shortSummary: "Summary",
      grantedAt: new Date().toISOString(),
      expiresAt: null,
      deliverableCategories: [
        {
          category: "DWG_FILE",
          assets: [
            {
              id: "dwg-1",
              category: "DWG_FILE",
              title: "Complete CAD Working File",
              description: null,
              displayOrder: 1,
              originalFileName: "working.dwg",
              fileExtension: "dwg",
              mimeType: "application/acad",
              fileSizeBytes: "204800",
              downloadAvailable: true,
            },
          ],
        },
      ],
    });

    const dlSpy = vi
      .spyOn(apiClient.webApi.purchases, "requestDownload")
      .mockResolvedValue({
        assetId: "dwg-1",
        fileName: "working.dwg",
        downloadUrl: "http://localhost:9000/designkardo-private/working.dwg?sig=1",
        expiresAt: new Date().toISOString(),
      });
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    const groups: ModelProductGroup[] = [
      {
        productId: "p1",
        productSlug: "villa-one",
        productTitle: "30x40 Contemporary Villa",
        pricePaise: 499900,
        primaryElevationUrl: null,
        assets: [
          {
            id: "dwg-1",
            category: "DWG_FILE",
            title: "Complete CAD Working File",
            description: null,
            displayOrder: 1,
            visibilityPolicy: "PURCHASE_ONLY",
            isPrimaryElevation: false,
            fileExtension: "dwg",
            mimeType: "application/acad",
            fileSizeBytes: "204800",
            isLocked: true,
            previewUrl: null,
            lockedThumbnailUrl: null,
          },
        ],
      },
    ];

    renderWithQuery(<ModelsShowcaseClient groups={groups} />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Download/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Download/i }));
    await waitFor(() => {
      expect(dlSpy).toHaveBeenCalledWith("p1", "dwg-1");
      expect(openSpy).toHaveBeenCalled();
    });
  });

  it("links SiteHeader 3D Elevation, 3D Walk Through, and 3D Models to dedicated routes", () => {
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: null,
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });

    render(<SiteHeader />);
    expect(screen.getAllByRole("link", { name: "3D Elevation" })[0]).toHaveAttribute(
      "href",
      "/3d-elevations",
    );
    expect(
      screen.getAllByRole("link", { name: "3D Walk Through" })[0],
    ).toHaveAttribute("href", "/3d-walkthroughs");
    expect(screen.getAllByRole("link", { name: "3D Models" })[0]).toHaveAttribute(
      "href",
      "/3d-models",
    );
  });
});
