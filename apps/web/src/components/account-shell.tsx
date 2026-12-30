"use client";

import { Download, FolderCheck, LayoutDashboard, LogOut, User } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useWebAuth } from "@/lib/auth-context";

const ACCOUNT_LINKS = [
  { label: "Account Overview", href: "/account", icon: LayoutDashboard },
  { label: "My Purchases", href: "/account/purchases", icon: FolderCheck },
  { label: "Download History", href: "/account/downloads", icon: Download },
  { label: "Profile & Security", href: "/account/profile", icon: User },
];

export function AccountShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { user, isLoading, logout } = useWebAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-stone-500">
        Loading your account…
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="rounded-xl border border-[#E7EAE5] bg-white p-4 shadow-sm">
            <div className="border-b border-[#E7EAE5] pb-3">
              <p className="text-sm font-semibold text-[#202622]">{user.name}</p>
              <p className="truncate text-xs text-[#737B75]">{user.email}</p>
            </div>
            <nav aria-label="Account navigation" className="mt-3 space-y-1">
              {ACCOUNT_LINKS.map((link) => {
                const Icon = link.icon;
                const active =
                  link.href === "/account"
                    ? pathname === "/account"
                    : pathname === link.href ||
                      pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
                      active
                        ? "bg-[#153C32] font-medium text-white"
                        : "text-[#202622] hover:bg-[#F7F8F5]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {link.label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => void logout()}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                Sign Out
              </button>
            </nav>
          </div>
        </aside>

        <section className="space-y-6 lg:col-span-9">
          <h1 className="text-2xl font-semibold tracking-tight text-[#202622]">
            {title}
          </h1>
          {children}
        </section>
      </div>
    </main>
  );
}
