"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Calculator,
  FileText,
  ClipboardList,
  Factory,
  Truck,
  Shield,
  LogOut,
  Lock,
  Eye,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { getNavForPermissions, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<NavItem["icon"], React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  clients: Users,
  estimates: Calculator,
  proformas: FileText,
  jobOrders: ClipboardList,
  production: Factory,
  deliveries: Truck,
  admin: Shield,
};

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const navItems = getNavForPermissions(user.permissions);
  const pricingVisible = user.permissions.canViewPricing;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="no-print w-64 shrink-0 bg-slate-900 text-slate-100 flex flex-col border-r border-slate-800">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-slate-800">
          <div className="h-10 w-10 rounded-lg bg-white/95 p-1.5 flex items-center justify-center shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Jajaw Printers"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="font-semibold tracking-tight text-sm truncate">
              Jajaw Printers
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Job Order Tracker
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" &&
                pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  isActive
                    ? "bg-blue-600 text-white font-medium shadow-xs"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.milestone && (
                  <span
                    className={cn(
                      "text-[10px] font-medium px-1.5 py-0.5 rounded",
                      isActive
                        ? "bg-blue-500/50 text-blue-50"
                        : "bg-slate-800 text-slate-400"
                    )}
                  >
                    {item.milestone}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="rounded-lg bg-slate-800/80 p-3 space-y-1.5">
            <div className="text-xs font-semibold text-white truncate">
              {user.name}
            </div>
            <div className="text-[11px] text-slate-300">
              {user.roleLabel}
              {user.departmentLabel ? ` · ${user.departmentLabel}` : ""}
            </div>
            <div className="pt-1">
              {pricingVisible ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <Eye className="h-3 w-3" />
                  Pricing Visible
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                  <Lock className="h-3 w-3" />
                  Pricing Hidden (Server-Enforced)
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
          <div className="text-center text-[10px] text-slate-500">
            SQLite + Prisma · Local Shared DB
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-auto">{children}</main>
    </div>
  );
}
