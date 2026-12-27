import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Calculator, FileText, ClipboardList, Truck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sanitizeClientForRole } from "@/lib/privacy";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const canView =
    session.permissions.canManageCommercial ||
    session.permissions.canScheduleProduction ||
    session.permissions.canManageDeliveries ||
    session.permissions.canManageAdmin;
  if (!canView) {
    return (
      <AccessDeniedCard
        moduleName="Client Details"
        reason="Your role cannot access the client directory."
      />
    );
  }

  const { id } = await params;
  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          estimates: true,
          proformas: true,
          jobOrders: true,
          deliveryNotes: true,
        },
      },
    },
  });

  if (!client) notFound();

  const canSeeCommercial =
    session.permissions.canManageCommercial || session.permissions.canManageAdmin;
  const safe = sanitizeClientForRole(
    client as unknown as Record<string, unknown>,
    session.permissions
  ) as Record<string, string | null | undefined>;

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Clients
        </Link>
      </div>

      <header className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="font-mono text-xs font-medium text-blue-700 mb-1">
          {safe.clientCode}
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          {safe.companyName}
        </h1>

        <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-xs font-medium text-slate-500">Contact Person</dt>
            <dd className="text-slate-900 mt-0.5">{safe.contactPerson || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Phone</dt>
            <dd className="text-slate-900 mt-0.5">{safe.phone || "—"}</dd>
          </div>
          {(canSeeCommercial || session.permissions.canManageDeliveries) && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Delivery Address</dt>
              <dd className="text-slate-900 mt-0.5">{safe.deliveryAddress || "—"}</dd>
            </div>
          )}
          {canSeeCommercial && (
            <>
              <div>
                <dt className="text-xs font-medium text-slate-500">TIN No.</dt>
                <dd className="font-mono text-slate-900 mt-0.5">{safe.taxId || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Email</dt>
                <dd className="text-slate-900 mt-0.5">{safe.email || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Payment Terms</dt>
                <dd className="text-slate-900 mt-0.5">{safe.paymentTerms || "—"}</dd>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs font-medium text-slate-500">Billing Address</dt>
                <dd className="text-slate-900 mt-0.5">{safe.billingAddress || "—"}</dd>
              </div>
              {safe.notes && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <dt className="text-xs font-medium text-slate-500">Notes</dt>
                  <dd className="text-slate-700 mt-0.5 whitespace-pre-wrap">{safe.notes}</dd>
                </div>
              )}
            </>
          )}
        </dl>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {canSeeCommercial && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Cost Estimates</span>
                <Calculator className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {client._count.estimates}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Proforma Invoices</span>
                <FileText className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {client._count.proformas}
              </div>
            </div>
          </>
        )}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Job Orders</span>
            <ClipboardList className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {client._count.jobOrders}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Delivery Notes</span>
            <Truck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {client._count.deliveryNotes}
          </div>
        </div>
      </div>
    </div>
  );
}
