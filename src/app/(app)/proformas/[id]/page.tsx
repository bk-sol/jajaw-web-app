import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { WORK_CATEGORY_LABELS, type WorkCategory } from "@/lib/constants";
import { formatInt, formatMoney } from "@/lib/utils";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";
import { ProformaPrintActions } from "@/components/ProformaPrintActions";

export default async function ProformaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  if (
    !session.permissions.canManageCommercial &&
    !session.permissions.canManageAdmin
  ) {
    return <AccessDeniedCard moduleName="Proforma Invoice" />;
  }

  const { id } = await params;
  const [proforma, settings] = await Promise.all([
    prisma.proformaInvoice.findUnique({
      where: { id },
      include: {
        client: true,
        issuedBy: { select: { name: true } },
        lineItems: { orderBy: { id: "asc" } },
        _count: { select: { jobOrders: true } },
      },
    }),
    prisma.appSetting.findMany(),
  ]);

  if (!proforma) notFound();

  const cfg = Object.fromEntries(settings.map((s) => [s.key, s.value]));

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/proformas"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Proformas
        </Link>
        <ProformaPrintActions
          id={proforma.id}
          status={proforma.status}
          canDelete={proforma._count.jobOrders === 0}
        />
      </div>

      {/* Printable A4 Sheet */}
      <article className="rounded-xl border border-slate-200 bg-white p-8 md:p-10 shadow-sm print:shadow-none print:border-0 print:p-0 space-y-6">
        {/* Letterhead */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div className="flex items-start gap-3">
            <div className="h-14 w-14 rounded-lg border border-slate-200 p-1.5 flex items-center justify-center shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Jajaw Printers"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {cfg.companyName ?? "Jajaw Printers"}
              </h1>
              <div className="text-xs text-slate-600 space-y-0.5 mt-0.5">
                {cfg.companyAddress && <div>{cfg.companyAddress}</div>}
                <div>
                  {cfg.companyPhone && <span>Tel: {cfg.companyPhone}</span>}
                  {cfg.companyEmail && <span className="ml-2">{cfg.companyEmail}</span>}
                </div>
                {cfg.companyTin && (
                  <div className="font-mono">TIN: {cfg.companyTin}</div>
                )}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs uppercase tracking-widest font-semibold text-blue-700">
              Proforma Invoice
            </div>
            <div className="font-mono text-lg font-bold text-slate-900 mt-0.5">
              {proforma.proformaNumber}
            </div>
            <div className="text-xs text-slate-600 mt-1 space-y-0.5">
              <div>Date: {proforma.issueDate.toISOString().slice(0, 10)}</div>
              <div>
                Valid Until:{" "}
                <strong>
                  {proforma.dueDate
                    ? proforma.dueDate.toISOString().slice(0, 10)
                    : "—"}
                </strong>
              </div>
              <div className="uppercase text-[10px] font-semibold text-slate-500">
                Status: {proforma.status}
              </div>
            </div>
          </div>
        </header>

        {/* Client Info */}
        <section className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm">
          <div className="text-[11px] uppercase tracking-wide font-semibold text-slate-500 mb-1">
            Prepared For
          </div>
          <div className="font-bold text-slate-900 text-base">
            {proforma.client.companyName}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-600 mt-1">
            {proforma.client.contactPerson && (
              <div>Attn: {proforma.client.contactPerson}</div>
            )}
            {proforma.client.phone && <div>Tel: {proforma.client.phone}</div>}
            {proforma.client.taxId && (
              <div className="font-mono">TIN: {proforma.client.taxId}</div>
            )}
            {proforma.client.billingAddress && (
              <div>Address: {proforma.client.billingAddress}</div>
            )}
          </div>
        </section>

        {/* Line Items Table */}
        <table className="w-full text-sm border border-slate-200">
          <thead className="bg-slate-900 text-white text-xs uppercase tracking-wide">
            <tr>
              <th className="px-3 py-2.5 text-left w-10">#</th>
              <th className="px-3 py-2.5 text-left">Category</th>
              <th className="px-3 py-2.5 text-left">Description</th>
              <th className="px-3 py-2.5 text-right">Qty</th>
              <th className="px-3 py-2.5 text-right">Unit Price</th>
              <th className="px-3 py-2.5 text-right">Total (Br.)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {proforma.lineItems.map((li, idx) => (
              <tr key={li.id}>
                <td className="px-3 py-3 text-xs text-slate-500">{idx + 1}</td>
                <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                  {WORK_CATEGORY_LABELS[li.workCategory as WorkCategory] ??
                    li.workCategory}
                </td>
                <td className="px-3 py-3 font-medium text-slate-900">
                  {li.description}
                </td>
                <td className="px-3 py-3 text-right font-mono text-slate-700">
                  {formatInt(li.quantity)}
                  {li.workCategory === "RECEIPTS" ? " pads" : ""}
                </td>
                <td className="px-3 py-3 text-right font-mono text-slate-700 whitespace-nowrap">
                  {formatMoney(li.unitPrice)}
                </td>
                <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                  {formatMoney(li.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-slate-700">
              <span>Subtotal</span>
              <span className="font-mono font-medium">
                {formatMoney(proforma.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>VAT (15%)</span>
              <span className="font-mono font-medium">
                {formatMoney(proforma.taxAmount)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 border-t-2 border-slate-900 pt-2">
              <span>Grand Total</span>
              <span className="font-mono">{formatMoney(proforma.grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* Terms & Bank Details */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-200 pt-4 text-xs text-slate-600">
          <div>
            <div className="font-semibold text-slate-900 uppercase tracking-wide mb-1">
              Bank Details
            </div>
            <div className="whitespace-pre-wrap">
              {cfg.companyBankDetails || "—"}
            </div>
          </div>
          <div>
            <div className="font-semibold text-slate-900 uppercase tracking-wide mb-1">
              Terms &amp; Notes
            </div>
            <div className="whitespace-pre-wrap">
              {proforma.termsAndConditions}
              {proforma.notes ? `\n${proforma.notes}` : ""}
            </div>
          </div>
        </section>

        {/* Signatures */}
        <section className="grid grid-cols-2 gap-8 pt-10 text-xs text-slate-700">
          <div>
            <div className="border-t border-slate-400 pt-2">
              <div className="font-semibold">Prepared By</div>
              <div className="text-slate-500 mt-0.5">
                {proforma.issuedBy.name}
              </div>
            </div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-2">
              <div className="font-semibold">Approved By (Management)</div>
              <div className="text-slate-500 mt-0.5">Signature &amp; Stamp</div>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
