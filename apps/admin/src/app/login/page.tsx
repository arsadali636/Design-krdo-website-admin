"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { adminApi, ApiError } from "@/lib/api-client";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid admin email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function AdminLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await adminApi.auth.login(values);
      if (user.role !== "ADMIN") {
        await adminApi.auth.logout().catch(() => {});
        setServerError(
          "This account does not have Administrator privileges.",
        );
        return;
      }
      queryClient.setQueryData(["auth", "me"], user);
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError("Unable to reach the DesignKardo API.");
      }
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-stone-900 text-white">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-stone-900">
              DesignKardo Admin
            </h1>
            <p className="text-xs text-stone-500">
              Architectural Commerce Console
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block text-sm font-medium text-stone-700"
            >
              Admin Email <span aria-hidden="true">*</span>
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "admin-email-err" : undefined}
              {...register("email")}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-base text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:outline-none"
              placeholder="admin@designkardo.com"
            />
            {errors.email && (
              <p id="admin-email-err" className="text-xs text-red-600">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-sm font-medium text-stone-700"
            >
              Password <span aria-hidden="true">*</span>
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "admin-password-err" : undefined
              }
              {...register("password")}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-base text-stone-900 focus:border-stone-900 focus:outline-none"
            />
            {errors.password && (
              <p id="admin-password-err" className="text-xs text-red-600">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800 disabled:opacity-60"
          >
            <LockKeyhole className="h-4 w-4" aria-hidden="true" />
            {isSubmitting ? "Signing in…" : "Sign in to Console"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-stone-500">
          Protected by centralized HttpOnly session cookies &amp; RBAC.
        </p>
      </div>
    </main>
  );
}
