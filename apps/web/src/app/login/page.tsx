import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-login-form";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
          Sign in to DesignKardo
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Access your purchased architectural packages and project downloads.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
