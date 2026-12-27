import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Calculator } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  WORK_CATEGORY_LABELS,
  type WorkCategory,
} from "@/lib/constants";
import { formatInt, formatMoney } from "@/lib/utils";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";
import { SendToProformaButton } from "@/components/SendToProformaButton";

const STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  PENDING_APPROVAL: "bg-amber-100 text-amber-900",
  APPROVED: "bg-emerald-100 text-emerald-800",
  SENT_TO_CLIENT: "bg-blue-100 text-blue-800",
  REJECTED: "bg-red-100 text-red-800",
  EXPIRED: "bg-slate-200 text-slate-600",
};

export default async function EstimatesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (
    !session.permissions.canManageCommercial &&
    !session.permissions.canManageAdmin
  ) {
    return (
      <AccessDeniedCard
        moduleName="Cost Estimates"
        reason="Cost Estimates contain pricing and are visible only to Management and Sales / Estimators."
      />
    );
  }

  const estimates = await prisma.costEstimate.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      client: { select: { companyName: true, clientCode: true } },
      createdBy: { select: { name: true } },
    },
  });

  const pendingCount = estimates.filter(
    (e) => e.status === "PENDING_APPROVAL"
  ).length;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            Cost Estimates
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                {pendingCount} Pending Approval
              </span>
            )}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Each Cost Estimate covers <strong>one</strong> type of work. Combine approved estimates into a Proforma Invoice or Job Order.
          </p>
        </div>

        <Link
          href="/estimates/new"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          New Estimate
        </Link>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">Est. No.</th>
                <th className="px-4 py-3">Client / Job</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Grand Total (incl. VAT)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {estimates.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    <Calculator className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    No cost estimates yet. Click &ldquo;New Estimate&rdquo; to create your first quote.
                  </td>
                </tr>
              ) : (
                estimates.map((est) => (
                  <tr key={est.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      <Link
                        href={`/estimates/${est.id}`}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {est.estimateNumber}
                      </Link>
                      {est.version > 1 && (
                        <span className="ml-1 text-[10px] text-slate-400">
                          v{est.version}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {est.jobTitle}
                      </div>
                      <div className="text-xs text-slate-500">
                        {est.client.companyName} · {est.pressType}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {WORK_CATEGORY_LABELS[est.workCategory as WorkCategory] ??
                        est.workCategory}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700">
                      {formatInt(est.quantityOrdered)}
                      {est.workCategory === "RECEIPTS" ? " pads" : ""}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {formatMoney(est.grandTotal)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_STYLE[est.status] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {est.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {(est.status === "APPROVED" ||
                          est.status === "SENT_TO_CLIENT") && (
                          <SendToProformaButton
                            estimateId={est.id}
                            clientId={est.clientId}
                          />
                        )}
                        <Link
                          href={`/estimates/${est.id}`}
                          className="text-xs font-medium text-blue-700 hover:underline"
                        >
                          View / Edit
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
