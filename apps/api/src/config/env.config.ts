import { validateEnv, type AppEnv } from "@designkardo/validation";

export function validateApiEnv(rawEnv: Record<string, unknown>): AppEnv {
  return validateEnv(rawEnv);
}
