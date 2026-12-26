"use client";

import { useQuery } from "@tanstack/react-query";
import { FolderOpen, KeyRound } from "lucide-react";
import Link from "next/link";
import { AccountShell } from "@/components/account-shell";
import { webApi } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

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

export function AccountPurchasesClient() {
  const purchasesQuery = useQuery({
    queryKey: ["web", "purchases"],
    queryFn: () => webApi.purchases.list(),
  });

  const requestsQuery = useQuery({
    queryKey: ["web", "test-access-requests"],
    queryFn: () => webApi.testAccess.listMine(),
  });

  const purchases = purchasesQuery.data ?? [];
  const requests = requestsQuery.data ?? [];

  return (
    <AccountShell title="My Purchases">
      <div className="space-y-8">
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
                          {isTestAccess ? "Test Access (Unpaid)" : "Verified Purchase"}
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

        {/* Test Access Requests Status Section */}
        <section className="rounded-lg border border-stone-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-stone-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-stone-900">
              Test Access Requests
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Track non-production test access requests for unpaid orders while online Razorpay payments are pending launch.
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
