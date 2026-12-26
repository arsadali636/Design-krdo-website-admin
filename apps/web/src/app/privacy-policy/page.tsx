import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
        Privacy Policy
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-stone-700">
        <p>
          DesignKardo collects only the account, order, and download audit information necessary to authenticate customers, fulfill architectural package entitlements, and protect digital deliverables.
        </p>
        <p>
          Authentication sessions use secure server-side HttpOnly cookies and are never stored in browser localStorage.
        </p>
      </div>
    </main>
  );
}
