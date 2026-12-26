import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Common questions about DesignKardo architectural packages, deliverables, and downloads.",
  alternates: { canonical: "/faq" },
};

const FAQS = [
  {
    q: "What is visible before I purchase a house plan?",
    a: "Every published design shows its main 3D exterior elevation, admin-approved public preview images, architectural specifications, and a categorized list of included deliverables. Original PDF, DWG, working, electrical, RCP, and structural drawings remain locked until purchase.",
  },
  {
    q: "How do I download my files after purchasing?",
    a: "After a verified purchase, sign in to My Purchases, open your project's download library, and download each deliverable directly using secure, time-limited links.",
  },
  {
    q: "Are prices listed in Indian Rupees (INR)?",
    a: "Yes. All ready-made architectural packages on DesignKardo are priced in INR.",
  },
];

export default function FaqPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
        Frequently Asked Questions
      </h1>
      <div className="mt-8 space-y-3">
        {FAQS.map((item) => (
          <details
            key={item.q}
            className="rounded-lg border border-stone-200 bg-white px-5 py-4"
          >
            <summary className="cursor-pointer text-sm font-semibold text-stone-900">
              {item.q}
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </main>
  );
}
