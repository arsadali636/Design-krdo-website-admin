import type { Metadata } from "next";
import {
  ModelsShowcaseClient,
  type ModelProductGroup,
} from "@/components/models-showcase-client";
import { webApi } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "3D Models & CAD Assets",
  description:
    "Browse DesignKardo architectural packages that include editable CAD/DWG and 3D model files with entitlement-protected downloads.",
  alternates: { canonical: "/3d-models" },
};

const MODEL_EXTENSIONS = new Set([
  "dwg",
  "dxf",
  "glb",
  "gltf",
  "obj",
  "skp",
  "rvt",
  "fbx",
  "3ds",
]);

export default async function ThreeDModelsPage() {
  const groups: ModelProductGroup[] = [];
  let apiError = false;

  try {
    const list = await webApi.catalog.listProducts({ page: 1, limit: 24 });
    const details = await Promise.allSettled(
      list.items.map((item) => webApi.catalog.getProductBySlug(item.slug)),
    );

    for (const res of details) {
      if (res.status !== "fulfilled") continue;
      const product = res.value;
      const modelAssets = product.deliverableCategories
        .flatMap((cat) => cat.assets)
        .filter(
          (asset) =>
            asset.category === "DWG_FILE" ||
            MODEL_EXTENSIONS.has(asset.fileExtension.toLowerCase()),
        );

      if (modelAssets.length > 0) {
        groups.push({
          productId: product.id,
          productSlug: product.slug,
          productTitle: product.title,
          pricePaise: product.pricePaise,
          primaryElevationUrl: product.primaryElevationUrl,
          assets: modelAssets,
        });
      }
    }
  } catch {
    apiError = true;
  }

  return (
    <main>
      <section className="border-b border-[#E7EAE5] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B99A62]">
            CAD &amp; 3D Assets · Verified Packages
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#202622] sm:text-4xl">
            3D Models &amp; Editable CAD Deliverables
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#737B75]">
            Inspect published architectural packages containing DWG/CAD and 3D
            model assets. Private files remain protected and unlock via signed
            downloads once your entitlement is active.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <ModelsShowcaseClient groups={groups} apiError={apiError} />
      </section>
    </main>
  );
}
