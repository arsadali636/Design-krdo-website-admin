import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact DesignKardo",
  description: "Contact information and support scope for DesignKardo.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
        Contact DesignKardo
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-stone-600">
        For questions about an existing architectural package purchase or account access, please sign in to your{" "}
        <a href="/account" className="font-medium text-stone-900 underline">
          customer account
        </a>
        .
      </p>
      <div className="mt-6 rounded-lg border border-stone-200 bg-white p-6 text-sm text-stone-600">
        Online inquiry and support ticketing forms are planned for a future release.
      </div>
    </main>
  );
}
