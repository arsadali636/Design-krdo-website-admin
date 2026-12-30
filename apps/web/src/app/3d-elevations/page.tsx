import type { Metadata } from "next";
import { ElevationsGalleryClient } from "@/components/elevations-gallery-client";
import { webApi } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "3D Exterior Elevations",
  description:
    "Explore DesignKardo's 3D architectural exterior elevations with plot specifications, style filters, and high-resolution zoom previews.",
  alternates: { canonical: "/3d-elevations" },
};

export default async function ThreeDElevationsPage() {
  const [categoriesRes, productsRes] = await Promise.allSettled([
    webApi.catalog.listCategories(),
    webApi.catalog.listProducts({ page: 1, limit: 48 }),
  ]);

  const categories =
    categoriesRes.status === "fulfilled" ? categoriesRes.value : [];
  const products =
    productsRes.status === "fulfilled" ? productsRes.value.items : [];
  const apiError = productsRes.status === "rejected";

  return (
    <main>
      <section className="border-b border-[#E7EAE5] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B99A62]">
            Exterior Visualization · Studio Gallery
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#202622] sm:text-4xl">
            3D Exterior Elevations
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#737B75]">
            Browse photorealistic 3D residential facade studies from published
            DesignKardo packages. Each elevation pairs with execution-ready
            floor plans and technical drawings.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <ElevationsGalleryClient
          products={products}
          categories={categories}
          apiError={apiError}
        />
      </section>
    </main>
  );
}
