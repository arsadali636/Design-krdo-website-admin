"use client";

import { PERMISSIONS, type Permission } from "@designkardo/shared-types";
import {
  Activity,
  Building2,
  ChevronRight,
  Download,
  FileText,
  FolderKanban,
  FolderTree,
  Globe,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  planned?: boolean;
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  {
    label: "Products",
    href: "/products",
    icon: Package,
    permission: PERMISSIONS.CATALOG_READ,
  },
  {
    label: "Categories",
    href: "/categories",
    icon: FolderTree,
    permission: PERMISSIONS.CATALOG_READ,
  },
  {
    label: "Media Library",
    href: "/media",
    icon: ImageIcon,
    permission: PERMISSIONS.CATALOG_READ,
  },
  {
    label: "Orders",
    href: "/orders",
    icon: ShoppingBag,
    permission: PERMISSIONS.ORDERS_READ,
  },
  {
    label: "Test Access",
    href: "/test-access",
    icon: KeyRound,
    permission: PERMISSIONS.ORDERS_READ,
  },
  {
    label: "Customers",
    href: "/customers",
    icon: Users,
    permission: PERMISSIONS.ORDERS_READ,
  },
  {
    label: "Downloads",
    href: "/downloads",
    icon: Download,
    permission: PERMISSIONS.AUDIT_READ,
  },
  {
    label: "Custom Projects",
    href: "/planned/custom-projects",
    icon: FolderKanban,
    planned: true,
  },
  {
    label: "Reviews",
    href: "/planned/reviews",
    icon: MessageSquare,
    planned: true,
  },
  {
    label: "Coupons",
    href: "/planned/coupons",
    icon: Tag,
    planned: true,
  },
  {
    label: "CMS / Blog",
    href: "/planned/cms-blog",
    icon: FileText,
    planned: true,
  },
  {
    label: "SEO",
    href: "/planned/seo",
    icon: Globe,
    planned: true,
  },
  {
    label: "Staff & Permissions",
    href: "/planned/staff-permissions",
    icon: ShieldCheck,
    planned: true,
  },
  {
    label: "Audit Logs",
    href: "/planned/audit-logs",
    icon: Activity,
    planned: true,
  },
  {
    label: "Settings",
    href: "/planned/settings",
    icon: Settings,
    planned: true,
  },
];

export function AdminShell({
  title,
  breadcrumbs = [],
  actions,
  children,
}: {
  title: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, isLoading, hasPermission, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50">
        <div className="text-sm text-stone-500">Verifying admin session…</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const visibleNav = ADMIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission),
  );

  const renderNavLinks = (isMobile = false) => (
    <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => isMobile && setMobileOpen(false)}
            className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition ${
              active
                ? "bg-stone-900 font-medium text-white"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
            }`}
            title={collapsed && !isMobile ? item.label : undefined}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
            </span>
            {(!collapsed || isMobile) && item.planned && (
              <span
                className={`ml-2 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                  active
                    ? "bg-stone-700 text-stone-200"
                    : "bg-stone-200 text-stone-600"
                }`}
              >
                Planned
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-stone-50 text-stone-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden border-r border-stone-200 bg-white transition-all lg:flex lg:flex-col ${
          collapsed ? "lg:w-16" : "lg:w-64"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-stone-200 px-3">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2 font-semibold text-stone-900">
              <Building2 className="h-5 w-5" aria-hidden="true" />
              <span>DesignKardo</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>
        {renderNavLinks(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-stone-200 px-4">
              <span className="flex items-center gap-2 font-semibold text-stone-900">
                <Building2 className="h-5 w-5" aria-hidden="true" />
                <span>DesignKardo</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-stone-500 truncate">
              <Link href="/" className="hover:text-stone-900">
                Admin
              </Link>
              {breadcrumbs.map((bc, idx) => (
                <span key={idx} className="flex items-center gap-1.5 truncate">
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {bc.href ? (
                    <Link href={bc.href} className="hover:text-stone-900 truncate">
                      {bc.label}
                    </Link>
                  ) : (
                    <span className="font-medium text-stone-900 truncate">
                      {bc.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-stone-900">{user.name}</p>
              <p className="text-[11px] text-stone-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
                {title}
              </h1>
              {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
