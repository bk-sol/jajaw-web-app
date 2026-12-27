import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatSequence } from "@/lib/utils";
import {
  CheckCircle2,
  Circle,
  Users,
  Database,
  Hash,
  ShieldCheck,
  Lock,
  Eye,
} from "lucide-react";

const MILESTONES = [
  { id: 1, title: "Foundation, Schema & Role-Based Login", done: true },
  { id: 2, title: "Client Directory & Admin Dropdown Presets", done: true },
  { id: 3, title: "Single-Type Estimates & Multi-Work Proformas", done: true },
  { id: 4, title: "Job Orders (PO / Advance Gate) & Scheduling", done: false },
  { id: 5, title: "Shop-Floor Department & Wastage Logs", done: false },
  { id: 6, title: "Partial/Full Delivery Notes & Role Dashboards", done: false },
];

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [userCount, clientCount, presetCount, nextJoSetting, paddingSetting] =
    await Promise.all([
      prisma.user.count({ where: { isActive: true } }),
      prisma.client.count(),
      prisma.dropdownOption.count({ where: { isActive: true } }),
      prisma.appSetting.findUnique({ where: { key: "nextJoSequence" } }),
      prisma.appSetting.findUnique({ where: { key: "joNumberPadding" } }),
    ]);

  const nextJoFormatted = formatSequence(
    Number(nextJoSetting?.value ?? "1181"),
    Number(paddingSetting?.value ?? "5")
  );

  const pricingVisible = session.permissions.canViewPricing;
  const marginsVisible = session.permissions.canViewMargins;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {session.name}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {session.roleLabel}
            {session.departmentLabel ? ` · ${session.departmentLabel}` : ""} — Milestone 3 (Cost Estimates &amp; Proforma Invoices) is live.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {pricingVisible ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <Eye className="h-3.5 w-3.5" />
              {marginsVisible
                ? "Pricing & Profit Margins Visible"
                : "Quote Pricing Visible (Margins Restricted)"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
              <Lock className="h-3.5 w-3.5" />
              Pricing & Financials Strictly Hidden
            </span>
          )}
        </div>
      </header>

      {/* Live DB stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Staff Accounts</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {userCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Individual logins seeded
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Spec Dropdown Presets</span>
            <Database className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {presetCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across 4 Jajaw categories
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Clients</span>
            <ShieldCheck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {clientCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Active customer directory
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Next J.O. No.</span>
            <Hash className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
            #{nextJoFormatted}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Locked at launch (read-only)
          </div>
        </div>
      </div>

      {/* Build progress */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          6-Step Build Roadmap
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MILESTONES.map((m) => (
            <div
              key={m.id}
              className={
                m.done
                  ? "flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3"
                  : "flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3"
              }
            >
              {m.done ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="h-5 w-5 text-slate-300 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-500">
                  Milestone {m.id}
                  {m.done ? " · Completed" : " · Upcoming"}
                </div>
                <div className="text-sm font-medium text-slate-900 truncate">
                  {m.title}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
