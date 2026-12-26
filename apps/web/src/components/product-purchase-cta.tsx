"use client";

import type {
  CustomerTestAccessRequestDto,
  OrderSummaryDto,
} from "@designkardo/shared-types";
import { CheckCircle2, KeyRound, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { webApi, WebApiError } from "@/lib/api-client";
import { useWebAuth } from "@/lib/auth-context";
import { formatInrFromPaise } from "@/lib/format";

export function ProductPurchaseCta({
  productId,
  pricePaise,
  inventoryAvailable,
}: {
  productId: string;
  pricePaise: number;
  inventoryAvailable: boolean;
}) {
  const { user } = useWebAuth();
  const [createdOrder, setCreatedOrder] = useState<OrderSummaryDto | null>(null);
  const [testRequest, setTestRequest] =
    useState<CustomerTestAccessRequestDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRequestingAccess, setIsRequestingAccess] = useState(false);

  const handleCreateOrder = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const order = await webApi.orders.create(productId);
      setCreatedOrder(order);
    } catch (err) {
      setErrorMsg(
        err instanceof WebApiError
          ? err.message
          : "Unable to create order right now.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestTestAccess = async () => {
    if (!createdOrder) return;
    setErrorMsg(null);
    setIsRequestingAccess(true);
    try {
      const req = await webApi.testAccess.request(createdOrder.id, productId);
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

  return (
    <div className="space-y-3">
      {!user ? (
        <Link
          href="/login"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-5 py-3.5 text-sm font-medium text-white transition hover:bg-stone-800"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          Sign in to Buy Now ({formatInrFromPaise(pricePaise)})
        </Link>
      ) : createdOrder ? (
        <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div>
            <p className="font-semibold">
              Order Created: {createdOrder.orderNumber}
            </p>
            <p className="mt-1 text-xs">
              Order Status: <strong>{createdOrder.status}</strong> · Payment:{" "}
              <strong>UNPAID</strong> ({formatInrFromPaise(createdOrder.totalPaise)})
            </p>
            <p className="mt-2 text-xs leading-relaxed text-amber-900">
              Online payment is coming soon. You can request test access to download this product.
            </p>
          </div>

          {testRequest ? (
            <div className="rounded-md border border-stone-200 bg-white p-3 text-xs text-stone-800">
              <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                <CheckCircle2 className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Test Access Request: {testRequest.status}
              </div>
              <p className="mt-1 text-stone-600">
                An administrator must approve your request before private deliverables unlock. Order remains unpaid.
              </p>
              <Link
                href="/account/purchases"
                className="mt-2 inline-block font-medium text-stone-900 underline"
              >
                Track Status in My Purchases →
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isRequestingAccess}
                onClick={() => void handleRequestTestAccess()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-stone-800 disabled:opacity-60"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                {isRequestingAccess
                  ? "Submitting Request…"
                  : "Request Test Access"}
              </button>
              <Link
                href="/account/purchases"
                className="text-xs font-medium text-amber-950 underline"
              >
                View My Account →
              </Link>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void handleCreateOrder()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-5 py-3.5 text-sm font-medium text-white transition hover:bg-stone-800 disabled:opacity-60"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          {isSubmitting
            ? "Creating Order…"
            : `Buy Now / Get Access — ${formatInrFromPaise(pricePaise)}`}
        </button>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
}
