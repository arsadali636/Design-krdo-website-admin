"use client";

import type {
  CustomerTestAccessRequestDto,
  OrderSummaryDto,
  PurchasedProductSummaryDto,
} from "@designkardo/shared-types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CreditCard,
  FolderOpen,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AccountShell } from "@/components/account-shell";
import { webApi, WebApiError } from "@/lib/api-client";
import { formatInrFromPaise, formatUtcDate } from "@/lib/format";
import { openRazorpayCheckout } from "@/lib/razorpay-checkout";

function requestStatusBadge(status: string) {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "PENDING":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "REVOKED":
    case "REJECTED":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-stone-100 text-stone-700 border-stone-200";
  }
}

function deriveOrderBadge(
  order: OrderSummaryDto,
  activeEntitlement: PurchasedProductSummaryDto | undefined,
  approvedTestAccess: CustomerTestAccessRequestDto | undefined,
): {
  label:
    | "Verified Purchase"
    | "Test Access (Unpaid)"
    | "Payment Pending"
    | "Payment Failed"
    | "Refunded";
  className: string;
  paymentStatusLabel: string;
} {
  if (order.status === "REFUNDED" || order.latestPaymentStatus === "REFUNDED") {
    return {
      label: "Refunded",
      className: "border-stone-300 bg-stone-100 text-stone-700",
      paymentStatusLabel: "REFUNDED",
    };
  }

  if (
    order.status === "PAID" ||
    activeEntitlement?.grantSource === "PAYMENT_VERIFIED"
  ) {
    return {
      label: "Verified Purchase",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      paymentStatusLabel: "CAPTURED",
    };
  }

  if (
    approvedTestAccess ||
    activeEntitlement?.grantSource === "TEST_ACCESS" ||
    activeEntitlement?.grantSource === "DEV_TEST_GRANT"
  ) {
    return {
      label: "Test Access (Unpaid)",
      className: "border-amber-200 bg-amber-50 text-amber-800",
      paymentStatusLabel: "UNPAID",
    };
  }

  if (order.latestPaymentStatus === "FAILED") {
    return {
      label: "Payment Failed",
      className: "border-red-200 bg-red-50 text-red-700",
      paymentStatusLabel: "FAILED",
    };
  }

  return {
    label: "Payment Pending",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    paymentStatusLabel:
      order.latestPaymentStatus === "AUTHORIZED" ? "AUTHORIZED" : "PENDING",
  };
}

export function AccountPurchasesClient() {
  const queryClient = useQueryClient();
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [paymentFeedback, setPaymentFeedback] = useState<{
    type: "error" | "info" | "success";
    message: string;
  } | null>(null);

  const purchasesQuery = useQuery({
    queryKey: ["web", "purchases"],
    queryFn: () => webApi.purchases.list(),
  });

  const ordersQuery = useQuery({
    queryKey: ["web", "orders"],
    queryFn: () => webApi.orders.listMine(),
  });

  const requestsQuery = useQuery({
    queryKey: ["web", "test-access-requests"],
    queryFn: () => webApi.testAccess.listMine(),
  });

  const purchases = purchasesQuery.data ?? [];
  const orders = ordersQuery.data ?? [];
  const requests = requestsQuery.data ?? [];

  const purchaseByProductId = new Map(
    purchases.map((p) => [p.productId, p]),
  );

  const handlePayOrder = async (order: OrderSummaryDto) => {
    setPaymentFeedback(null);
    setPayingOrderId(order.id);
    try {
      const initiation = await webApi.payments.initiate(order.id);
      const productName =
        order.items[0]?.productTitleSnapshot ?? order.orderNumber;
      const outcome = await openRazorpayCheckout({
        initiation,
        description: `${productName} (${order.orderNumber})`,
      });

      if (outcome.status === "cancelled") {
        setPaymentFeedback({
          type: "info",
          message: `Checkout cancelled for order ${order.orderNumber}. You can retry anytime.`,
        });
        return;
      }

      if (outcome.status === "failed") {
        setPaymentFeedback({
          type: "error",
          message: outcome.reason,
        });
        await queryClient.invalidateQueries({ queryKey: ["web", "orders"] });
        return;
      }

      const verified = await webApi.payments.verify(order.id, {
        razorpayOrderId: outcome.razorpayOrderId,
        razorpayPaymentId: outcome.razorpayPaymentId,
        razorpaySignature: outcome.razorpaySignature,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["web", "purchases"] }),
        queryClient.invalidateQueries({ queryKey: ["web", "orders"] }),
      ]);

      if (verified.entitlementGranted && verified.orderStatus === "PAID") {
        setPaymentFeedback({
          type: "success",
          message: `Payment verified for order ${order.orderNumber}. Your download library is now unlocked.`,
        });
      } else if (verified.paymentStatus === "AUTHORIZED") {
        setPaymentFeedback({
          type: "info",
          message: `Payment authorized for order ${order.orderNumber}. Downloads unlock once capture completes.`,
        });
      } else {
        setPaymentFeedback({
          type: "error",
          message: `Payment for order ${order.orderNumber} could not be confirmed as captured.`,
        });
      }
    } catch (err) {
      setPaymentFeedback({
        type: "error",
        message:
          err instanceof WebApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Unable to initiate payment right now.",
      });
    } finally {
      setPayingOrderId(null);
    }
  };

  return (
    <AccountShell title="My Purchases">
      <div className="space-y-8">
        {paymentFeedback && (
          <div
            role={paymentFeedback.type === "error" ? "alert" : "status"}
            className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
              paymentFeedback.type === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : paymentFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-stone-200 bg-stone-50 text-stone-700"
            }`}
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{paymentFeedback.message}</span>
          </div>
        )}

        {/* Active Unlocked Packages */}
        {purchasesQuery.isLoading ? (
          <div className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            Loading your architectural packages…
          </div>
        ) : purchasesQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Unable to load purchases right now.
          </div>
        ) : purchases.length === 0 ? (
          <div className="rounded-lg border border-stone-200 bg-white p-10 text-center">
            <p className="text-sm text-stone-600">
              You do not have any unlocked architectural packages yet.
            </p>
            <Link
              href="/house-plans"
              className="mt-4 inline-block rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white"
            >
              Browse House Plans
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {purchases.map((item) => {
              const isTestAccess =
                item.grantSource === "TEST_ACCESS" ||
                item.grantSource === "DEV_TEST_GRANT";
              return (
                <article
                  key={item.entitlementId}
                  className="flex flex-col overflow-hidden rounded-lg border border-stone-200 bg-white"
                >
                  <div className="aspect-[16/9] bg-stone-100">
                    {item.primaryElevationUrl ? (
                      <img
                        src={item.primaryElevationUrl}
                        alt={item.productTitle}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-stone-500">
                        Architectural Package
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-semibold text-stone-900">
                          {item.productTitle}
                        </h2>
                        <span
                          className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-medium ${
                            isTestAccess
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {isTestAccess
                            ? "Test Access (Unpaid)"
                            : "Verified Purchase"}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-stone-600">
                        {item.shortSummary}
                      </p>
                      <p className="mt-2 text-[11px] text-stone-500">
                        Unlocked {formatUtcDate(item.grantedAt)}
                      </p>
                    </div>
                    <Link
                      href={`/account/purchases/${item.productId}`}
                      className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Open Project Download Library
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Order History & Payment Status */}
        <section className="rounded-lg border border-stone-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-stone-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-stone-900">
              Orders &amp; Payment History
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            View order numbers, payment status, purchase status, and download
            availability.
          </p>

          {ordersQuery.isLoading ? (
            <p className="mt-4 text-xs text-stone-500">Loading orders…</p>
          ) : orders.length === 0 ? (
            <p className="mt-4 text-xs text-stone-500">No orders placed yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-stone-100">
              {orders.map((order) => {
                const firstItem = order.items[0];
                const productId = firstItem?.productId;
                const activeEntitlement = productId
                  ? purchaseByProductId.get(productId)
                  : undefined;
                const approvedTestAccess = requests.find(
                  (r) => r.orderId === order.id && r.status === "APPROVED",
                );
                const badge = deriveOrderBadge(
                  order,
                  activeEntitlement,
                  approvedTestAccess,
                );
                const canPay =
                  (order.status === "CREATED" ||
                    order.status === "PENDING_PAYMENT") &&
                  !activeEntitlement &&
                  badge.label !== "Test Access (Unpaid)";
                const isPaying = payingOrderId === order.id;

                return (
                  <div
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-stone-900">
                        {firstItem?.productTitleSnapshot ?? "Architectural Package"}
                      </p>
                      <p className="text-stone-500">
                        Order <span className="font-medium text-stone-700">{order.orderNumber}</span> ·{" "}
                        {formatUtcDate(order.createdAt)} · Amount:{" "}
                        <strong className="text-stone-800">
                          {order.status === "PAID" || order.status === "REFUNDED"
                            ? formatInrFromPaise(order.totalPaise)
                            : `${formatInrFromPaise(0)} (${formatInrFromPaise(order.totalPaise)} due)`}
                        </strong>
                      </p>
                      <p className="text-stone-500">
                        Payment: <span className="font-medium">{badge.paymentStatusLabel}</span> ·{" "}
                        Downloads:{" "}
                        <span className="font-medium">
                          {activeEntitlement
                            ? "Available"
                            : badge.label === "Refunded"
                              ? "Revoked (Refunded)"
                              : "Locked"}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>

                      {activeEntitlement && productId && (
                        <Link
                          href={`/account/purchases/${productId}`}
                          className="inline-flex items-center gap-1 rounded bg-stone-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-stone-800"
                        >
                          <FolderOpen className="h-3 w-3" aria-hidden="true" />
                          Download Files
                        </Link>
                      )}

                      {canPay && (
                        <button
                          type="button"
                          disabled={isPaying}
                          onClick={() => void handlePayOrder(order)}
                          className="inline-flex items-center gap-1 rounded bg-stone-900 px-3 py-1 text-[11px] font-medium text-white hover:bg-stone-800 disabled:opacity-60"
                        >
                          {isPaying ? (
                            <>
                              <RefreshCw
                                className="h-3 w-3 animate-spin"
                                aria-hidden="true"
                              />
                              Opening…
                            </>
                          ) : badge.label === "Payment Failed" ? (
                            "Retry Payment"
                          ) : (
                            "Pay Now"
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Test Access Requests Status Section */}
        <section className="rounded-lg border border-stone-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-stone-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-stone-900">
              Test Access Requests
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Track non-production test access requests for unpaid orders.
          </p>

          {requestsQuery.isLoading ? (
            <p className="mt-4 text-xs text-stone-500">Loading requests…</p>
          ) : requests.length === 0 ? (
            <p className="mt-4 text-xs text-stone-500">
              No test access requests submitted yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-stone-100">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <Link
                      href={`/house-plans/${req.productSlug}`}
                      className="font-medium text-stone-900 hover:underline"
                    >
                      {req.productTitle}
                    </Link>
                    <p className="mt-0.5 text-stone-500">
                      Order {req.orderNumber} · Payment:{" "}
                      <span className="font-medium">{req.paymentStatus}</span> ·
                      Requested {formatUtcDate(req.createdAt)}
                    </p>
                    {req.decisionReason && (
                      <p className="mt-0.5 text-stone-600">
                        Note: {req.decisionReason}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${requestStatusBadge(req.status)}`}
                    >
                      {req.status}
                    </span>
                    {req.status === "APPROVED" &&
                      req.entitlementStatus === "ACTIVE" && (
                        <Link
                          href={`/account/purchases/${req.productId}`}
                          className="rounded bg-stone-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-stone-800"
                        >
                          Download Files
                        </Link>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AccountShell>
  );
}
