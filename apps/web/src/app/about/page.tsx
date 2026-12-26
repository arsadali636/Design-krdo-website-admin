import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About DesignKardo",
  description:
    "DesignKardo is an India-focused architectural and interior design studio offering ready-made house plans and execution-ready drawing packages.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
        About DesignKardo
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-stone-700">
        <p>
          DesignKardo is a single-seller architectural and interior design marketplace built for residential homeowners, builders, and contractors across India.
        </p>
        <p>
          Every architectural package on DesignKardo is created by our internal studio team—combining 3D exterior elevations with structured technical deliverables including floor plans, working drawings, electrical layouts, reflected ceiling plans (RCP), structural drawings, and PDF/DWG files.
        </p>
        <p>
          We believe buyers should know exactly what drawings they are purchasing before checkout, and receive reliable, organized access to their project files afterward.
        </p>
      </div>
    </main>
  );
}
