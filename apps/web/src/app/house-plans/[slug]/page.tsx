import { CheckCircle2, FileText, Lock, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { ProductDeliverablesList } from "@/components/product-deliverables-list";
import { ProductGallery } from "@/components/product-gallery";
import { ProductPurchaseCta } from "@/components/product-purchase-cta";
import { webApi, WebApiError } from "@/lib/api-client";
import { formatInrFromPaise } from "@/lib/format";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_WEB_URL || "https://designkardo.com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await webApi.catalog.getProductBySlug(slug);
    return {
      title: product.title,
      description: product.shortSummary,
      alternates: { canonical: `/house-plans/${product.slug}` },
      openGraph: {
        title: product.title,
        description: product.shortSummary,
        images: product.primaryElevationUrl
          ? [{ url: product.primaryElevationUrl, alt: product.title }]
          : [],
      },
    };
  } catch {
    return { title: "House Plan" };
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let product;
  try {
    product = await webApi.catalog.getProductBySlug(slug);
  } catch (err) {
    if (err instanceof WebApiError && err.statusCode === 404) {
      notFound();
    }
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-stone-900">
          Unable to load architectural package
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          The catalog service is temporarily unavailable.
        </p>
      </main>
    );
  }

  const totalDrawingsCount = product.deliverableCategories.reduce(
    (sum, cat) => sum + cat.assets.length,
    0,
  );
  const availableFormats = Array.from(
    new Set(
      product.deliverableCategories.flatMap((cat) =>
        cat.assets.map((a) => a.fileExtension.toUpperCase()),
      ),
    ),
  );
  const plotDimensionsLabel =
    product.plotWidthFt && product.plotLengthFt
      ? `${product.plotWidthFt} × ${product.plotLengthFt} ft`
      : null;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.shortSummary,
    image: product.primaryElevationUrl ? [product.primaryElevationUrl] : [],
    brand: { "@type": "Brand", name: "DesignKardo" },
    offers: {
      "@type": "Offer",
      priceCurrency: product.currency,
      price: (product.pricePaise / 100).toFixed(2),
      availability: product.inventoryAvailable
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: `${SITE_URL}/house-plans/${product.slug}`,
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "House Plans",
        item: `${SITE_URL}/house-plans`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.title,
        item: `${SITE_URL}/house-plans/${product.slug}`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-stone-500">
        <Link href="/" className="hover:text-stone-900">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/house-plans" className="hover:text-stone-900">
          House Plans
        </Link>{" "}
        / <span className="text-stone-900">{product.title}</span>
      </nav>

      {/* A. Product Hero Section: Left Gallery + Right Sticky Purchase Card */}
      <div className="grid items-start gap-10 lg:grid-cols-12">
        <div className="min-w-0 space-y-10 lg:col-span-7">
          <ProductGallery
            title={product.title}
            primaryElevationUrl={product.primaryElevationUrl}
            publicGallery={product.publicGallery}
          />

          {/* Architectural Overview */}
          <section className="border-t border-[#E7EAE5] pt-8">
            <h2 className="text-xl font-semibold text-[#202622]">
              Architectural Overview
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#737B75]">
              {product.description}
            </p>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-5">
          <div className="space-y-5 rounded-2xl border border-[#E7EAE5] bg-white p-6 shadow-sm">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {product.category && (
                  <span className="rounded-md bg-[#EBF1EE] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#153C32]">
                    {product.category.name}
                  </span>
                )}
                {plotDimensionsLabel && (
                  <span className="rounded-md border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-1 text-[11px] font-medium text-[#202622]">
                    Plot: {plotDimensionsLabel}
                  </span>
                )}
              </div>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#202622] sm:text-3xl sm:leading-tight">
                {product.title}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[#737B75]">
                {product.shortSummary}
              </p>
            </div>

            <div className="border-y border-[#E7EAE5] py-4">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-3xl font-semibold tracking-tight text-[#153C32]">
                  {formatInrFromPaise(product.pricePaise)}
                </span>
                {totalDrawingsCount > 0 && (
                  <span className="text-xs font-medium text-[#737B75]">
                    {totalDrawingsCount} verified drawing files
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-[#737B75]">
                Complete digital architectural package · Authorized library downloads
              </p>
            </div>

            {/* Verified Plot & Package Specifications */}
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] p-4 text-xs">
              <Spec
                label="Plot Dimensions"
                value={plotDimensionsLabel ?? "—"}
              />
              <Spec
                label="Plot Area"
                value={product.plotAreaSqFt ? `${product.plotAreaSqFt} sq ft` : "—"}
              />
              <Spec
                label="Built-Up Area"
                value={
                  product.builtUpAreaSqFt ? `${product.builtUpAreaSqFt} sq ft` : "—"
                }
              />
              <Spec label="Floors" value={product.floors ?? "—"} />
              <Spec label="Bedrooms" value={product.bedrooms ?? "—"} />
              <Spec label="Bathrooms" value={product.bathrooms ?? "—"} />
              <Spec label="Facing" value={product.facing ?? "—"} />
              <Spec
                label="Vastu"
                value={product.vastuCompliant ? "Vastu Compliant" : "Standard"}
              />
              {product.architecturalStyle && (
                <Spec label="Style" value={product.architecturalStyle} />
              )}
            </dl>

            <ProductPurchaseCta
              productId={product.id}
              productTitle={product.title}
              primaryElevationUrl={product.primaryElevationUrl ?? null}
              pricePaise={product.pricePaise}
              inventoryAvailable={product.inventoryAvailable}
            />

            <a
              href="#included-deliverables"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] px-4 py-2.5 text-xs font-semibold text-[#153C32] transition hover:border-[#8FA99A] hover:bg-white"
            >
              View Preview &amp; Included Deliverables ({totalDrawingsCount})
            </a>

            {/* Trust & Digital Delivery Summary */}
            <div className="space-y-2.5 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] p-4 text-xs text-[#737B75]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#153C32]"
                  aria-hidden="true"
                />
                <p>
                  <strong className="text-[#202622]">Secure Digital Downloads:</strong>{" "}
                  Original PDF and CAD files are stored privately and delivered via
                  time-limited authorized links.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <FileText
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#153C32]"
                  aria-hidden="true"
                />
                <p>
                  <strong className="text-[#202622]">Included Formats:</strong>{" "}
                  {availableFormats.length > 0
                    ? availableFormats.join(", ")
                    : "Digital architectural drawing files"}
                  .
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B99A62]"
                  aria-hidden="true"
                />
                <p>
                  <strong className="text-[#202622]">Instant Verified Access:</strong>{" "}
                  Pay securely via Razorpay (UPI, Cards, NetBanking). Your private
                  download library unlocks upon verified payment capture.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* C. Drawing Deliverables */}
      <section
        id="included-deliverables"
        className="mt-14 border-t border-[#E7EAE5] pt-10"
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              Package Contents
            </p>
            <h2 className="mt-1 text-xl font-semibold text-[#202622]">
              Included Drawings &amp; Deliverables
            </h2>
            <p className="mt-1 text-sm text-[#737B75]">
              Public previews are viewable anytime. Private PDF, structural,
              electrical, and RCP drawings unlock automatically once your
              entitlement or approved Test Access is active.
            </p>
          </div>
        </div>
        <ProductDeliverablesList
          categories={product.deliverableCategories}
          productId={product.id}
        />
      </section>

      {/* FAQs */}
      {product.faqs.length > 0 && (
        <section className="mt-14 border-t border-stone-200 pt-10">
          <h2 className="text-xl font-semibold text-stone-900">
            Package FAQs
          </h2>
          <div className="mt-4 space-y-3">
            {product.faqs.map((faq) => (
              <details
                key={faq.id}
                className="rounded-lg border border-stone-200 bg-white px-5 py-4"
              >
                <summary className="cursor-pointer text-sm font-semibold text-stone-900">
                  {faq.question}
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* Related Products */}
      {product.relatedProducts.length > 0 && (
        <section className="mt-14 border-t border-stone-200 pt-10">
          <h2 className="text-xl font-semibold text-stone-900">
            Related Architectural Designs
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function Spec({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-stone-900">{value}</dd>
    </div>
  );
}
