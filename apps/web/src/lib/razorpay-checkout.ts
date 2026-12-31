import type { InitiatePaymentResponseDto } from "@designkardo/shared-types";

const RAZORPAY_CHECKOUT_SCRIPT_URL =
  "https://checkout.razorpay.com/v1/checkout.js";

export interface RazorpaySuccessPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailureEvent {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

export interface RazorpayInstance {
  open(): void;
  on(
    event: "payment.failed",
    handler: (response: RazorpayFailureEvent) => void,
  ): void;
}

export interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    backdropclose?: boolean;
  };
  handler: (response: RazorpaySuccessPayload) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("Razorpay Checkout can only run in a browser"),
    );
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_CHECKOUT_SCRIPT_URL}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          scriptPromise = null;
          reject(new Error("Unable to load Razorpay Checkout script"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Unable to load Razorpay Checkout script"));
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export type RazorpayCheckoutOutcome =
  | {
      status: "completed";
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }
  | { status: "cancelled" }
  | { status: "failed"; reason: string };

export async function openRazorpayCheckout(params: {
  initiation: InitiatePaymentResponseDto;
  description: string;
}): Promise<RazorpayCheckoutOutcome> {
  await loadRazorpayCheckoutScript();

  if (!window.Razorpay) {
    throw new Error("Razorpay Checkout SDK is unavailable");
  }

  const RazorpayCtor = window.Razorpay;

  return new Promise<RazorpayCheckoutOutcome>((resolve) => {
    let settled = false;
    let lastFailureReason: string | null = null;

    const rzp = new RazorpayCtor({
      key: params.initiation.keyId,
      amount: params.initiation.amountPaise,
      currency: params.initiation.currency,
      name: "DesignKardo",
      description: params.description,
      order_id: params.initiation.providerOrderId,
      prefill: {
        name: params.initiation.customerName,
        email: params.initiation.customerEmail,
      },
      notes: {
        orderId: params.initiation.orderId,
        orderNumber: params.initiation.orderNumber,
      },
      theme: {
        color: "#153C32",
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            if (lastFailureReason) {
              resolve({ status: "failed", reason: lastFailureReason });
            } else {
              resolve({ status: "cancelled" });
            }
          }
        },
      },
      handler: (response) => {
        if (!settled) {
          settled = true;
          resolve({
            status: "completed",
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
        }
      },
    });

    // Razorpay keeps the Checkout modal open after payment.failed so the customer
    // can retry with another card/UPI; only record the reason until handler or ondismiss fires.
    rzp.on("payment.failed", (failure) => {
      lastFailureReason =
        failure.error?.description ||
        failure.error?.reason ||
        "Payment failed in Razorpay Checkout";
    });

    rzp.open();
  });
}
