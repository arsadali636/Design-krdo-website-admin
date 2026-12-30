"use client";

import { Building2, LogOut, Menu, ShoppingBag, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useWebAuth } from "@/lib/auth-context";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Floor Plan", href: "/house-plans" },
  { label: "3D Elevation", href: "/3d-elevations" },
  { label: "3D Walk Through", href: "/3d-walkthroughs" },
  { label: "3D Models", href: "/3d-models" },
  { label: "Contact", href: "/contact" },
] as const;

export function SiteHeader() {
  const { user, logout } = useWebAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/#")) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b border-[#E7EAE5] bg-white/95 backdrop-blur-md transition-shadow duration-200 ${
        scrolled ? "shadow-sm" : ""
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-lg font-semibold tracking-tight text-[#202622]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#153C32] text-white">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>DesignKardo</span>
        </Link>

        {/* Center: Primary Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-6 lg:flex xl:gap-7"
        >
          {NAV_LINKS.map((link) => {
            const active = isNavActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`relative py-1 text-sm font-medium transition-colors ${
                  active
                    ? "text-[#153C32] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:rounded-full after:bg-[#B99A62]"
                    : "text-[#737B75] hover:text-[#202622]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Account & CTA */}
        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          {user ? (
            <>
              <Link
                href="/account/purchases"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  pathname.startsWith("/account/purchases")
                    ? "bg-[#EBF1EE] text-[#153C32]"
                    : "text-[#202622] hover:bg-[#F7F8F5]"
                }`}
              >
                <ShoppingBag className="h-4 w-4 text-[#153C32]" aria-hidden="true" />
                My Purchases
              </Link>
              <Link
                href="/account/profile"
                className={`inline-flex items-center gap-1.5 rounded-lg border border-[#E7EAE5] bg-white px-3 py-1.5 text-sm font-medium text-[#202622] transition hover:border-[#8FA99A] hover:bg-[#F7F8F5]`}
              >
                <User className="h-4 w-4 text-[#153C32]" aria-hidden="true" />
                <span>{user.name.split(" ")[0]}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[#737B75] transition hover:bg-[#F7F8F5] hover:text-[#202622]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-2.5 py-1.5 text-sm font-medium text-[#202622] transition hover:text-[#153C32]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-[#153C32] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#102E26]"
              >
                Create Account
              </Link>
            </>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#202622] transition hover:bg-[#F7F8F5] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      <div
        className={`overflow-hidden border-t border-[#E7EAE5] bg-white transition-all duration-200 lg:hidden ${
          mobileOpen ? "max-h-[520px] opacity-100" : "max-h-0 border-t-0 opacity-0"
        }`}
      >
        <div className="space-y-4 px-4 py-5">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => {
              const active = isNavActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-[#EBF1EE] text-[#153C32]"
                      : "text-[#202622] hover:bg-[#F7F8F5]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <hr className="border-[#E7EAE5]" />

          {user ? (
            <div className="flex flex-col space-y-1.5">
              <Link
                href="/account/purchases"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#153C32] hover:bg-[#F7F8F5]"
              >
                My Purchases
              </Link>
              <Link
                href="/account/profile"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#202622] hover:bg-[#F7F8F5]"
              >
                Profile ({user.email})
              </Link>
              <Link
                href="/account"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#737B75] hover:bg-[#F7F8F5]"
              >
                Account Overview
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void logout();
                }}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex gap-3 pt-1">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg border border-[#E7EAE5] px-3 py-2.5 text-center text-sm font-medium text-[#202622]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg bg-[#153C32] px-3 py-2.5 text-center text-sm font-medium text-white"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
