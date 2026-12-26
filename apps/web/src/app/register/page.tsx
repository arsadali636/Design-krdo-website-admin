import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth-register-form";

export const metadata: Metadata = {
  title: "Create Account",
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
          Create your DesignKardo account
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Save designs, place orders, and access purchased CAD &amp; PDF packages.
        </p>
        <div className="mt-6">
          <RegisterForm />
        </div>
      </div>
    </main>
  );
}
