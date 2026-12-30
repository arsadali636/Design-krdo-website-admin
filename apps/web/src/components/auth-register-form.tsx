"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { webApi, WebApiError } from "@/lib/api-client";
import { useWebAuth } from "@/lib/auth-context";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterForm() {
  const router = useRouter();
  const { setSessionUser } = useWebAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      const user = await webApi.auth.register(values);
      setSessionUser(user);
      router.push("/account");
    } catch (err) {
      setServerError(
        err instanceof WebApiError ? err.message : "Registration failed.",
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {serverError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <div>
        <label htmlFor="reg-name" className="block text-sm font-medium text-stone-700">
          Full Name *
        </label>
        <input
          id="reg-name"
          type="text"
          autoComplete="name"
          {...register("name")}
          aria-invalid={Boolean(errors.name)}
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 text-base"
        />
        {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
      </div>

      <div>
        <label htmlFor="reg-email" className="block text-sm font-medium text-stone-700">
          Email Address *
        </label>
        <input
          id="reg-email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...register("email")}
          aria-invalid={Boolean(errors.email)}
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 text-base"
        />
        {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
      </div>

      <div>
        <label htmlFor="reg-password" className="block text-sm font-medium text-stone-700">
          Password *
        </label>
        <input
          id="reg-password"
          type="password"
          autoComplete="new-password"
          {...register("password")}
          aria-invalid={Boolean(errors.password)}
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 text-base"
        />
        {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-[44px] w-full rounded-xl bg-[#153C32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#102E26] disabled:opacity-60"
      >
        {isSubmitting ? "Creating account…" : "Create Account"}
      </button>

      <p className="text-center text-sm text-stone-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-stone-900 underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
