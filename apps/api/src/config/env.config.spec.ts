import { describe, expect, it } from "vitest";
import { validateApiEnv } from "./env.config";

const BASE_ENV = {
  NODE_ENV: "development",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/designkardo",
};

describe("Environment validation (Razorpay config)", () => {
  it("succeeds when Razorpay credentials are absent", () => {
    const env = validateApiEnv({ ...BASE_ENV });
    expect(env.RAZORPAY_KEY_ID).toBeUndefined();
    expect(env.RAZORPAY_KEY_SECRET).toBeUndefined();
    expect(env.RAZORPAY_WEBHOOK_SECRET).toBeUndefined();
  });

  it("treats empty string Razorpay credentials as unset", () => {
    const env = validateApiEnv({
      ...BASE_ENV,
      RAZORPAY_KEY_ID: "",
      RAZORPAY_KEY_SECRET: "   ",
      RAZORPAY_WEBHOOK_SECRET: "",
    });
    expect(env.RAZORPAY_KEY_ID).toBeUndefined();
    expect(env.RAZORPAY_KEY_SECRET).toBeUndefined();
    expect(env.RAZORPAY_WEBHOOK_SECRET).toBeUndefined();
  });

  it("fails when Razorpay is partially configured", () => {
    expect(() =>
      validateApiEnv({
        ...BASE_ENV,
        RAZORPAY_KEY_ID: "rzp_test_placeholder",
      }),
    ).toThrow(/RAZORPAY_KEY_SECRET is required when Razorpay is enabled/);

    expect(() =>
      validateApiEnv({
        ...BASE_ENV,
        RAZORPAY_KEY_ID: "rzp_test_placeholder",
        RAZORPAY_KEY_SECRET: "secret_placeholder",
      }),
    ).toThrow(/RAZORPAY_WEBHOOK_SECRET is required when Razorpay is enabled/);
  });

  it("succeeds when all Razorpay credentials are provided", () => {
    const env = validateApiEnv({
      ...BASE_ENV,
      RAZORPAY_KEY_ID: "rzp_test_placeholder",
      RAZORPAY_KEY_SECRET: "secret_placeholder",
      RAZORPAY_WEBHOOK_SECRET: "webhook_placeholder",
    });
    expect(env.RAZORPAY_KEY_ID).toBe("rzp_test_placeholder");
    expect(env.RAZORPAY_KEY_SECRET).toBe("secret_placeholder");
    expect(env.RAZORPAY_WEBHOOK_SECRET).toBe("webhook_placeholder");
  });
});
