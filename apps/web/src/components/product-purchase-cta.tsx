"use client";

import type {
  CustomerTestAccessRequestDto,
  OrderSummaryDto,
  VerifyPaymentResponseDto,
} from "@designkardo/shared-types";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FolderOpen,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { webApi, WebApiError } from "@/lib/api-client";
import { useWebAuth } from "@/lib/auth-context";
import { formatInrFromPaise } from "@/lib/format";
import { openRazorpayCheckout } from "@/lib/razorpay-checkout";

type CheckoutStage =
  | "idle"
  | "creating_order"
  | "initiating_payment"
  | "checkout_open"
  | "verifying"
  | "success"
  | "pending"
  | "cancelled"
  | "failed";

export function ProductPurchaseCta({
  productId,
  productTitle = "Architectural Drawing Package",
  primaryElevationUrl = null,
  pricePaise,
  inventoryAvailable,
}: {
  productId: string;
  productTitle?: string;
  primaryElevationUrl?: string | null;
  pricePaise: number;
  inventoryAvailable: boolean;
}) {
  const { user } = useWebAuth();
  const queryClient = useQueryClient();

  const [stage, setStage] = useState<CheckoutStage>("idle");
  const [createdOrder, setCreatedOrder] = useState<OrderSummaryDto | null>(null);
  const [verificationResult, setVerificationResult] =
    useState<VerifyPaymentResponseDto | null>(null);
  const [testRequest, setTestRequest] =
    useState<CustomerTestAccessRequestDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRequestingAccess, setIsRequestingAccess] = useState(false);

  const isBusy =
    stage === "creating_order" ||
    stage === "initiating_payment" ||
    stage === "checkout_open" ||
    stage === "verifying";

  const runPaymentForOrder = async (order: OrderSummaryDto) => {
    setErrorMsg(null);
    setStage("initiating_payment");

    try {
      const initiation = await webApi.payments.initiate(order.id);
      setStage("checkout_open");

      const outcome = await openRazorpayCheckout({
        initiation,
        description: `${productTitle} (${order.orderNumber})`,
      });

      if (outcome.status === "cancelled") {
        setStage("cancelled");
        return;
      }

      if (outcome.status === "failed") {
        setErrorMsg(outcome.reason);
        setStage("failed");
        return;
      }

      setStage("verifying");
      const verified = await webApi.payments.verify(order.id, {
        razorpayOrderId: outcome.razorpayOrderId,
        razorpayPaymentId: outcome.razorpayPaymentId,
        razorpaySignature: outcome.razorpaySignature,
      });
      setVerificationResult(verified);

      if (verified.entitlementGranted && verified.orderStatus === "PAID") {
        setStage("success");
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["web", "purchases"] }),
          queryClient.invalidateQueries({ queryKey: ["web", "orders"] }),
        ]);
      } else if (verified.paymentStatus === "AUTHORIZED") {
        setStage("pending");
      } else {
        setErrorMsg(
          "Payment could not be verified as captured. Please retry or check your account orders.",
        );
        setStage("failed");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof WebApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Unable to complete Razorpay checkout right now.",
      );
      setStage("failed");
    }
  };

  const handleBuyNow = async () => {
    setErrorMsg(null);
    if (createdOrder) {
      await runPaymentForOrder(createdOrder);
      return;
    }

    setStage("creating_order");
    try {
      const order = await webApi.orders.create(productId);
      setCreatedOrder(order);
      await runPaymentForOrder(order);
    } catch (err) {
      setErrorMsg(
        err instanceof WebApiError
          ? err.message
          : "Unable to create order right now.",
      );
      setStage("failed");
    }
  };

  const handleRequestTestAccess = async () => {
    setErrorMsg(null);
    setIsRequestingAccess(true);
    try {
      const order = createdOrder ?? (await webApi.orders.create(productId));
      if (!createdOrder) {
        setCreatedOrder(order);
      }
      const req = await webApi.testAccess.request(order.id, productId);
      setTestRequest(req);
    } catch (err) {
      setErrorMsg(
        err instanceof WebApiError
          ? err.message
          : "Unable to submit test access request right now.",
      );
    } finally {
      setIsRequestingAccess(false);
    }
  };

  if (!inventoryAvailable) {
    return (
      <div className="rounded-lg border border-stone-200 bg-stone-100 px-4 py-3 text-center text-sm font-medium text-stone-600">
        Currently Unavailable
      </div>
    );
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#153C32] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#102E26]"
      >
        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
        Sign in to Buy Now ({formatInrFromPaise(pricePaise)})
      </Link>
    );
  }

  if (stage === "success" && verificationResult?.entitlementGranted) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Payment Verified &amp; Unlocked</p>
            <p className="mt-1 text-xs text-emerald-900">
              Order <strong>{verificationResult.orderNumber}</strong> is paid (
              {formatInrFromPaise(createdOrder?.totalPaise ?? pricePaise)}). Your
              private architectural files are ready to download.
            </p>
          </div>
        </div>
        <Link
          href={`/account/purchases/${productId}`}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-emerald-700"
        >
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          Open Download Library
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Order & Checkout Summary */}
      {createdOrder && (
        <div className="rounded-xl border border-stone-200 bg-white p-4 text-xs text-stone-700 shadow-sm">
          <div className="flex items-center gap-3">
            {primaryElevationUrl && (
              <img
                src={primaryElevationUrl}
                alt={productTitle}
                className="h-12 w-12 shrink-0 rounded-md border border-stone-200 object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-stone-900">
                {productTitle}
              </p>
              <p className="mt-0.5 text-stone-500">
                Order {createdOrder.orderNumber} ·{" "}
                <strong className="text-stone-900">
                  {formatInrFromPaise(createdOrder.totalPaise)}
                </strong>
              </p>
            </div>
          </div>

          {stage === "verifying" && (
            <div
              role="status"
              className="mt-3 flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-stone-800"
            >
              <RefreshCw
                className="h-4 w-4 animate-spin text-stone-700"
                aria-hidden="true"
              />
              <span>
                Verifying payment signature with DesignKardo server…
              </span>
            </div>
          )}

          {stage === "pending" && (
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Payment Authorized — Pending Capture</p>
                <p className="mt-0.5">
                  Your payment is authorized and awaiting final bank capture.
                  Downloads unlock automatically once captured.
                </p>
                <Link
                  href="/account/purchases"
                  className="mt-1.5 inline-block font-medium underline"
                >
                  Track in My Purchases →
                </Link>
              </div>
            </div>
          )}

          {stage === "cancelled" && (
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-stone-700"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-stone-900">
                  Checkout Cancelled
                </p>
                <p className="mt-0.5">
                  No payment was captured. You can retry payment anytime from
                  here or My Purchases.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Primary Buy / Pay / Retry Button */}
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void handleBuyNow()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#153C32] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#102E26] disabled:opacity-60"
      >
        {stage === "creating_order" ? (
          <>
            <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            Creating Order…
          </>
        ) : stage === "initiating_payment" ? (
          <>
            <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            Preparing Razorpay Checkout…
          </>
        ) : stage === "checkout_open" ? (
          <>
            <Lock className="h-4 w-4" aria-hidden="true" />
            Complete Payment in Razorpay…
          </>
        ) : stage === "verifying" ? (
          <>
            <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            Verifying Payment…
          </>
        ) : stage === "failed" || stage === "cancelled" ? (
          <>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry Payment — {formatInrFromPaise(createdOrder?.totalPaise ?? pricePaise)}
          </>
        ) : (
          <>
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            Buy Now — {formatInrFromPaise(pricePaise)}
          </>
        )}
      </button>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
        <ShieldCheck className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
        <span>
          Secured by Razorpay (UPI, Cards, NetBanking) · Server-verified access
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Preserved Non-Production Test Access Workflow */}
      {testRequest ? (
        <div className="rounded-lg border border-stone-200 bg-white p-3 text-xs text-stone-800">
          <div className="flex items-center gap-1.5 font-semibold text-stone-900">
            <CheckCircle2
              className="h-4 w-4 text-amber-600"
              aria-hidden="true"
            />
            Test Access Request: {testRequest.status}
          </div>
          <p className="mt-1 text-stone-600">
            An administrator must approve your request before private
            deliverables unlock. Order remains unpaid.
          </p>
          <Link
            href="/account/purchases"
            className="mt-2 inline-block font-medium text-stone-900 underline"
          >
            Track Status in My Purchases →
          </Link>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
          <span className="text-stone-600">Testing in staging?</span>
          <button
            type="button"
            disabled={isRequestingAccess || isBusy}
            onClick={() => void handleRequestTestAccess()}
            className="inline-flex items-center gap-1.5 font-medium text-stone-900 underline hover:text-stone-700 disabled:opacity-60"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            {isRequestingAccess ? "Submitting…" : "Request Test Access"}
          </button>
        </div>
      )}
    </div>
  );
}
