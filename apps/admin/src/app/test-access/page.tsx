"use client";

import { PERMISSIONS } from "@designkardo/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { adminApi, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { formatUtcDate } from "@/lib/format";

function statusClass(status: string) {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700";
    case "PENDING":
      return "bg-amber-50 text-amber-800";
    case "REVOKED":
    case "REJECTED":
      return "bg-red-50 text-red-700";
    default:
      return "bg-stone-100 text-stone-700";
  }
}

export default function TestAccessPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionInfo, setActionInfo] = useState<string | null>(null);

  const canGrant = hasPermission(PERMISSIONS.DEV_ENTITLEMENT_GRANT);
  const canRevoke = hasPermission(PERMISSIONS.ENTITLEMENTS_REVOKE);

  const overviewQuery = useQuery({
    queryKey: ["admin", "test-access"],
    queryFn: () => adminApi.testAccess.listOverview(),
  });

  const approveMutation = useMutation({
    mutationFn: (requestId: string) =>
      adminApi.testAccess.approve(requestId, "Approved by admin for QA testing"),
    onSuccess: (updated) => {
      setActionError(null);
      setActionInfo(
        `Approved test access for ${updated.customerEmail} (${updated.orderNumber}). Entitlement source: ${updated.grantSource ?? "TEST_ACCESS"}. Order remains UNPAID.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "test-access"] });
    },
    onError: (err) => {
      setActionInfo(null);
      setActionError(
        err instanceof ApiError ? err.message : "Failed to approve test access.",
      );
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (requestId: string) =>
      adminApi.testAccess.reject(requestId, "Rejected by administrator"),
    onSuccess: (updated) => {
      setActionError(null);
      setActionInfo(`Rejected test access request for ${updated.customerEmail}.`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "test-access"] });
    },
    onError: (err) => {
      setActionInfo(null);
      setActionError(
        err instanceof ApiError ? err.message : "Failed to reject request.",
      );
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (requestId: string) =>
      adminApi.testAccess.revoke(requestId, "Test access revoked by admin"),
    onSuccess: (updated) => {
      setActionError(null);
      setActionInfo(
        `Revoked test access for ${updated.customerEmail} (${updated.productTitle}).`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "test-access"] });
    },
    onError: (err) => {
      setActionInfo(null);
      setActionError(
        err instanceof ApiError ? err.message : "Failed to revoke test access.",
      );
    },
  });

  const requests = overviewQuery.data?.requests ?? [];
  const history = overviewQuery.data?.history ?? [];

  return (
    <AdminShell title="Test Access Requests">
      <div className="space-y-6">
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Non-Production Test Access Workflow
            </p>
            <p className="mt-1">
              Approving test access grants a{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5">
                TEST_ACCESS
              </code>{" "}
              entitlement while keeping the linked order unpaid. Strictly disabled in production.
            </p>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
          >
            {actionError}
          </div>
        )}
        {actionInfo && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            {actionInfo}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="border-b border-stone-200 px-5 py-3.5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
              <KeyRound className="h-4 w-4 text-stone-600" />
              Customer Test Access Requests
            </h2>
          </div>

          {overviewQuery.isLoading ? (
            <div className="p-8 text-center text-sm text-stone-500">
              Loading test access requests…
            </div>
          ) : overviewQuery.isError ? (
            <div className="p-8 text-center text-sm text-red-700">
              Failed to load test access requests.
            </div>
          ) : requests.length === 0 ? (
            <div className="p-10 text-center text-sm text-stone-500">
              No test access requests submitted yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Order & Payment</th>
                    <th className="px-4 py-3 font-medium">Request Status</th>
                    <th className="px-4 py-3 font-medium">Entitlement</th>
                    <th className="px-4 py-3 font-medium">Requested</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {requests.map((req) => (
                    <tr key={req.id} className="hover:bg-stone-50/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-stone-900">
                          {req.customerName}
                        </p>
                        <p className="text-xs text-stone-500">
                          {req.customerEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-stone-900">
                          {req.productTitle}
                        </p>
                        <p className="text-xs text-stone-500">
                          {req.productSlug}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-mono font-medium text-stone-900">
                          {req.orderNumber}
                        </p>
                        <p className="text-stone-500">
                          Order: {req.orderStatus} · Payment:{" "}
                          <span className="font-semibold text-amber-700">
                            {req.paymentStatus}
                          </span>
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(req.status)}`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {req.entitlementStatus ? (
                          <div>
                            <span className="font-medium text-stone-900">
                              {req.entitlementStatus}
                            </span>
                            <p className="text-stone-500">
                              {req.grantSource ?? "TEST_ACCESS"}
                            </p>
                          </div>
                        ) : (
                          <span className="text-stone-400">None</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-500">
                        {formatUtcDate(req.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {req.status === "PENDING" && canGrant && (
                            <>
                              <button
                                type="button"
                                disabled={approveMutation.isPending}
                                onClick={() => approveMutation.mutate(req.id)}
                                className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60"
                              >
                                <Check className="h-3 w-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={rejectMutation.isPending}
                                onClick={() => rejectMutation.mutate(req.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-60"
                              >
                                <X className="h-3 w-3" />
                                Reject
                              </button>
                            </>
                          )}
                          {req.status === "APPROVED" && canRevoke && (
                            <button
                              type="button"
                              disabled={revokeMutation.isPending}
                              onClick={() => revokeMutation.mutate(req.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-60"
                            >
                              Revoke Access
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="border-b border-stone-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-stone-900">
              Grant & Revocation Audit History
            </h2>
          </div>
          {history.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500">
              No grant or revocation events recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Action</th>
                    <th className="px-4 py-2.5 font-medium">Actor</th>
                    <th className="px-4 py-2.5 font-medium">Target</th>
                    <th className="px-4 py-2.5 font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5 font-mono font-medium text-stone-900">
                        {item.action}
                      </td>
                      <td className="px-4 py-2.5 text-stone-600">
                        {item.actorEmail ?? "System"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-stone-500">
                        {item.targetType}:{item.targetId.slice(0, 8)}…
                      </td>
                      <td className="px-4 py-2.5 text-stone-500">
                        {formatUtcDate(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
