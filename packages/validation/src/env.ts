import { z } from "zod";

const optionalNonEmptyString = z
  .string()
  .optional()
  .transform((v) => {
    const trimmed = v?.trim();
    return trimmed ? trimmed : undefined;
  });

const optionalUrl = z
  .string()
  .optional()
  .transform((v) => {
    const trimmed = v?.trim();
    return trimmed ? trimmed : undefined;
  })
  .pipe(z.string().url().optional());

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
    ADMIN_ORIGIN: z.string().url().default("http://localhost:3001"),
    API_ORIGIN: z.string().url().default("http://localhost:4000"),
    CORS_ALLOWED_ORIGINS: z
      .string()
      .default("http://localhost:3000,http://localhost:3001"),

    AUTH_COOKIE_NAME: z.string().min(1).default("dk_session"),
    AUTH_COOKIE_DOMAIN: z.string().optional().default(""),
    AUTH_COOKIE_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    AUTH_COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
    AUTH_SESSION_TTL_SECONDS: z.coerce
      .number()
      .int()
      .min(300)
      .max(2592000)
      .default(604800),
    ADMIN_SESSION_IDLE_TTL_SECONDS: z.coerce
      .number()
      .int()
      .min(300)
      .max(86400)
      .default(3600),
    CSRF_COOKIE_NAME: z.string().min(1).default("dk_csrf"),
    SESSION_SECRET: z
      .string()
      .min(16)
      .default("dev-only-session-secret-change-in-production"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    REDIS_URL: z.string().min(1).default("redis://localhost:6379"),

    STORAGE_PROVIDER: z.enum(["s3"]).default("s3"),
    STORAGE_ENDPOINT: z.string().url().default("http://localhost:9000"),
    STORAGE_PUBLIC_ENDPOINT: optionalUrl,
    STORAGE_REGION: z.string().min(1).default("auto"),
    STORAGE_FORCE_PATH_STYLE: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    STORAGE_PUBLIC_BUCKET: z.string().min(1).default("designkardo-public"),
    STORAGE_PRIVATE_BUCKET: z.string().min(1).default("designkardo-private"),
    STORAGE_PUBLIC_CDN_URL: z
      .string()
      .url()
      .default("http://localhost:9000/designkardo-public"),
    STORAGE_ACCESS_KEY_ID: z.string().min(1).default("minioadmin"),
    STORAGE_SECRET_ACCESS_KEY: z
      .string()
      .min(1)
      .default("minioadmin_dev_password"),
    STORAGE_SIGNED_URL_TTL_SECONDS: z.coerce
      .number()
      .int()
      .min(15)
      .max(300)
      .default(60),

    ENABLE_DEV_ENTITLEMENT_BYPASS: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),

    RAZORPAY_KEY_ID: optionalNonEmptyString,
    RAZORPAY_KEY_SECRET: optionalNonEmptyString,
    RAZORPAY_WEBHOOK_SECRET: optionalNonEmptyString,
    RAZORPAY_WEBHOOK_LEASE_SECONDS: z.coerce
      .number()
      .int()
      .min(10)
      .max(3600)
      .default(120),

    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(1),
    RATE_LIMIT_GLOBAL_TTL_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(3600000)
      .default(60000),
    RATE_LIMIT_GLOBAL_LIMIT: z.coerce
      .number()
      .int()
      .min(10)
      .max(10000)
      .default(120),
    RATE_LIMIT_AUTH_TTL_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(3600000)
      .default(60000),
    RATE_LIMIT_AUTH_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(15),
    RATE_LIMIT_PAYMENT_TTL_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(3600000)
      .default(60000),
    RATE_LIMIT_PAYMENT_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(20),
    RATE_LIMIT_SENSITIVE_TTL_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(3600000)
      .default(60000),
    RATE_LIMIT_SENSITIVE_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(30),
  })
  .superRefine((data, ctx) => {
    const razorpayKeys = [
      ["RAZORPAY_KEY_ID", data.RAZORPAY_KEY_ID],
      ["RAZORPAY_KEY_SECRET", data.RAZORPAY_KEY_SECRET],
      ["RAZORPAY_WEBHOOK_SECRET", data.RAZORPAY_WEBHOOK_SECRET],
    ] as const;
    const anyRazorpayConfigured = razorpayKeys.some(([, value]) => Boolean(value));
    if (anyRazorpayConfigured) {
      for (const [key, value] of razorpayKeys) {
        if (!value) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required when Razorpay is enabled`,
          });
        }
      }
    }

    if (data.NODE_ENV === "production") {
      if (
        data.SESSION_SECRET.length < 32 ||
        data.SESSION_SECRET.includes("dev-only")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SESSION_SECRET"],
          message:
            "SESSION_SECRET must be at least 32 characters and non-default in production",
        });
      }
      if (!data.AUTH_COOKIE_SECURE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["AUTH_COOKIE_SECURE"],
          message: "AUTH_COOKIE_SECURE must be true in production",
        });
      }
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
