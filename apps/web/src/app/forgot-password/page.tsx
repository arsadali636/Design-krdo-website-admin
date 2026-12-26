"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { webApi, WebApiError } from "@/lib/api-client";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export default function ForgotPasswordPage() {
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: { email: string }) => {
    setErrMsg(null);
    try {
      const res = await webApi.auth.forgotPassword(values.email);
      setDoneMsg(res.message);
    } catch (err) {
      setErrMsg(err instanceof WebApiError ? err.message : "Request failed.");
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-stone-900">Reset Password</h1>
        <p className="mt-1 text-sm text-stone-600">
          Enter your email address to request a password reset token.
        </p>

        {doneMsg ? (
          <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {doneMsg}
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            {errMsg && (
              <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {errMsg}
              </div>
            )}
            <div>
              <label htmlFor="fp-email" className="block text-sm font-medium text-stone-700">
                Email Address *
              </label>
              <input
                id="fp-email"
                type="email"
                autoComplete="email"
                {...register("email")}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 text-base"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800"
            >
              {isSubmitting ? "Sending…" : "Send Reset Link"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
