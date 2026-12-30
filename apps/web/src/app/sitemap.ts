import type { MetadataRoute } from "next";
import { webApi } from "@/lib/api-client";

const SITE_URL = process.env.NEXT_PUBLIC_WEB_URL || "https://designkardo.com";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/house-plans",
    "/3d-elevations",
    "/3d-walkthroughs",
    "/3d-models",
    "/cost-estimator",
    "/custom-design",
    "/about",
    "/contact",
    "/faq",
    "/privacy-policy",
    "/terms-and-conditions",
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.8,
  }));

  try {
    const products = await webApi.catalog.listProducts({ page: 1, limit: 50 });
    const productRoutes: MetadataRoute.Sitemap = products.items.map((p) => ({
      url: `${SITE_URL}/house-plans/${p.slug}`,
      changeFrequency: "weekly",
      priority: 0.9,
    }));
    return [...staticRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
