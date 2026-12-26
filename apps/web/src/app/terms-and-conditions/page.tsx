import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  alternates: { canonical: "/terms-and-conditions" },
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
        Terms &amp; Conditions
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-stone-700">
        <p>
          All architectural drawings, 3D exterior elevations, interior renders, PDF documents, and DWG CAD files sold on DesignKardo are licensed for single-project residential construction use by the purchasing customer and may not be redistributed or resold.
        </p>
        <p>
          Site-specific soil testing, local municipal authority approvals, and on-site structural verification should always be performed by a licensed local engineer before construction.
        </p>
      </div>
    </main>
  );
}
