import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Custom Architecture & Interior Design Services",
  description:
    "Explore DesignKardo's bespoke architectural planning, 3D elevation design, and interior design services for Indian residential sites.",
  alternates: { canonical: "/custom-design" },
};

const SERVICES = [
  {
    title: "Custom House Planning",
    description:
      "Tailored floor plans, setback compliance, Vastu orientation, and spatial zoning designed around your exact plot dimensions and family requirements.",
  },
  {
    title: "Bespoke 3D Exterior & Interior Design",
    description:
      "Photorealistic 3D exterior elevations and interior material concepts coordinated with your structural and MEP drawings.",
  },
  {
    title: "Execution-Ready Working Drawings",
    description:
      "Complete architectural working drawings, electrical layouts, reflected ceiling plans (RCP), structural drawings, and foundation details.",
  },
];

export default function CustomDesignPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">
        Bespoke Studio Services
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
        Custom Architecture &amp; Interior Design
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-600">
        Every DesignKardo project is authored by our in-house architectural and interior team. When a ready-made package does not fit your site geometry, we offer bespoke planning and technical documentation.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {SERVICES.map((svc) => (
          <div
            key={svc.title}
            className="rounded-lg border border-stone-200 bg-white p-6"
          >
            <h2 className="text-base font-semibold text-stone-900">
              {svc.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {svc.description}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-lg border border-amber-200 bg-amber-50 p-6">
        <h2 className="text-sm font-semibold text-amber-950">
          Online Custom Request Intake — Planned
        </h2>
        <p className="mt-1.5 text-sm text-amber-900">
          Direct online custom project brief submission is scheduled for a later phase. In the meantime, you can explore our ready-made{" "}
          <Link href="/house-plans" className="font-medium underline">
            architectural packages
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
