"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { webApi, WebApiError } from "@/lib/api-client";

const schema = z.object({
  token: z.string().trim().min(32, "Valid reset token is required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

export default function ResetPasswordPage() {
  const [success, setSuccess] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ token: string; newPassword: string }>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: { token: string; newPassword: string }) => {
    setErrMsg(null);
    try {
      await webApi.auth.resetPassword(values);
      setSuccess(true);
    } catch (err) {
      setErrMsg(err instanceof WebApiError ? err.message : "Reset failed.");
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-stone-900">
          Set New Password
        </h1>

        {success ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              Your password has been updated and all previous sessions were signed out.
            </div>
            <Link
              href="/login"
              className="block w-full rounded-lg bg-stone-900 px-4 py-2.5 text-center text-sm font-medium text-white"
            >
              Sign In Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            {errMsg && (
              <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {errMsg}
              </div>
            )}
            <div>
              <label htmlFor="rp-token" className="block text-sm font-medium text-stone-700">
                Reset Token *
              </label>
              <input
                id="rp-token"
                type="text"
                {...register("token")}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 text-base"
              />
              {errors.token && (
                <p className="mt-1 text-xs text-red-600">{errors.token.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="rp-pass" className="block text-sm font-medium text-stone-700">
                New Password *
              </label>
              <input
                id="rp-pass"
                type="password"
                autoComplete="new-password"
                {...register("newPassword")}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 text-base"
              />
              {errors.newPassword && (
                <p className="mt-1 text-xs text-red-600">{errors.newPassword.message}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800"
            >
              {isSubmitting ? "Updating…" : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
