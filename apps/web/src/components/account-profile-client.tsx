"use client";

import { AccountShell } from "@/components/account-shell";
import { useWebAuth } from "@/lib/auth-context";

export function AccountProfileClient() {
  const { user, logoutAll } = useWebAuth();

  return (
    <AccountShell title="Profile & Security">
      {user && (
        <div className="space-y-6">
          <div className="rounded-lg border border-stone-200 bg-white p-6">
            <dl className="grid gap-4 sm:grid-cols-2 text-sm">
              <div>
                <dt className="text-xs text-stone-500">Full Name</dt>
                <dd className="mt-1 font-medium text-stone-900">{user.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Email Address</dt>
                <dd className="mt-1 font-medium text-stone-900">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Account Role</dt>
                <dd className="mt-1 font-medium text-stone-900">{user.role}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-lg border border-stone-200 bg-white p-6">
            <h2 className="text-base font-semibold text-stone-900">
              Session Security
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Your session is protected by server-side HttpOnly cookies. You can revoke all active sessions across devices below.
            </p>
            <button
              type="button"
              onClick={() => void logoutAll()}
              className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Sign Out of All Devices
            </button>
          </div>
        </div>
      )}
    </AccountShell>
  );
}
