"use client";

import { Building2, Menu, User, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useWebAuth } from "@/lib/auth-context";

const NAV_LINKS = [
  { label: "House Plans", href: "/house-plans" },
  { label: "Custom Design", href: "/custom-design" },
  { label: "About", href: "/about" },
  { label: "FAQ", href: "/faq" },
];

export function SiteHeader() {
  const { user, logout } = useWebAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-stone-900"
        >
          <Building2 className="h-5 w-5 text-brand-700" aria-hidden="true" />
          <span>DesignKardo</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-stone-600 transition hover:text-stone-900"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link
                href="/account/purchases"
                className="text-sm font-medium text-stone-700 hover:text-stone-900"
              >
                My Purchases
              </Link>
              <Link
                href="/account"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-800 hover:bg-stone-100"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                {user.name.split(" ")[0]}
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-xs font-medium text-stone-500 hover:text-stone-900"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-stone-700 hover:text-stone-900"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-stone-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-stone-800"
              >
                Create Account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="rounded-lg p-2 text-stone-700 hover:bg-stone-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col space-y-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium text-stone-700"
              >
                {link.label}
              </Link>
            ))}
            <hr className="border-stone-200" />
            {user ? (
              <>
                <Link
                  href="/account/purchases"
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-medium text-stone-900"
                >
                  My Purchases
                </Link>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-medium text-stone-700"
                >
                  Account ({user.email})
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="text-left text-sm font-medium text-red-600"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex gap-3 pt-1">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-center text-sm font-medium"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg bg-stone-900 px-3 py-2 text-center text-sm font-medium text-white"
                >
                  Register
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
