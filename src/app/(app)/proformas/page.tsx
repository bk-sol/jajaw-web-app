import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, FileText } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/utils";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";

const STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  ISSUED: "bg-blue-100 text-blue-800",
  ACCEPTED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export default async function ProformasPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (
    !session.permissions.canManageCommercial &&
    !session.permissions.canManageAdmin
  ) {
    return (
      <AccessDeniedCard
        moduleName="Proforma Invoices"
        reason="Proforma Invoices contain pricing and are visible only to Management and Sales / Estimators."
      />
    );
  }

  const proformas = await prisma.proformaInvoice.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      client: { select: { companyName: true, clientCode: true } },
      lineItems: true,
    },
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Proforma Invoices
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Optional multi-work commercial quote combining approved Cost Estimates. Always includes 15% VAT.
          </p>
        </div>

        <Link
          href="/proformas/new"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          New Proforma
        </Link>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">PI No.</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Valid Until</th>
                <th className="px-4 py-3 text-right">Grand Total (incl. VAT)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {proformas.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    <FileText className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    No proforma invoices yet. Click &ldquo;New Proforma&rdquo; to combine approved estimates.
                  </td>
                </tr>
              ) : (
                proformas.map((pi) => (
                  <tr key={pi.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                      <Link href={`/proformas/${pi.id}`} className="hover:underline">
                        {pi.proformaNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {pi.client.companyName}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {pi.lineItems.length} work item(s)
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {pi.dueDate
                        ? pi.dueDate.toISOString().slice(0, 10)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {formatMoney(pi.grandTotal)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_STYLE[pi.status] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {pi.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/proformas/${pi.id}`}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        View / Print
                      </Link>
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
