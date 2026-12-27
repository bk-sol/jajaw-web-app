"use client";

import { useState, useMemo, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FilePlus2, Loader2 } from "lucide-react";
import { WORK_CATEGORY_LABELS, type WorkCategory } from "@/lib/constants";
import { FIXED_VAT_PERCENT, round2 } from "@/lib/estimator";
import { formatInt, formatMoney } from "@/lib/utils";

export interface ApprovedEstimateChoice {
  id: string;
  estimateNumber: string;
  clientId: string;
  workCategory: string;
  jobTitle: string;
  quantityOrdered: number;
  subtotal: number;
  status: string;
}

export interface SimpleClientOption {
  id: string;
  clientCode: string;
  companyName: string;
}

export function ProformaBuilder({
  clients,
  approvedEstimates,
  validityDays,
}: {
  clients: SimpleClientOption[];
  approvedEstimates: ApprovedEstimateChoice[];
  validityDays: number;
}) {
  const router = useRouter();
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientEstimates = useMemo(
    () => approvedEstimates.filter((e) => e.clientId === clientId),
    [approvedEstimates, clientId]
  );

  const chosen = useMemo(
    () => clientEstimates.filter((e) => selectedIds.includes(e.id)),
    [clientEstimates, selectedIds]
  );

  const subtotal = round2(chosen.reduce((s, e) => s + e.subtotal, 0));
  const taxAmount = round2(subtotal * (FIXED_VAT_PERCENT / 100));
  const grandTotal = round2(subtotal + taxAmount);

  function toggleEstimate(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!clientId) {
      setError("Please select a client.");
      return;
    }
    if (selectedIds.length === 0) {
      setError("Select at least one approved estimate to combine.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/proformas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          estimateIds: selectedIds,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create Proforma Invoice");
        setSaving(false);
        return;
      }
      router.push(`/proformas/${data.proforma.id}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleCreate} className="p-8 max-w-5xl mx-auto space-y-6">
      <header className="flex items-center gap-3">
        <Link
          href="/proformas"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Proformas
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            New Proforma Invoice
          </h1>
          <p className="text-xs text-slate-500">
            Combine one or more Management-approved Cost Estimates (even across different categories). Valid for {validityDays} days.
          </p>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Client *
          </label>
          <select
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setSelectedIds([]);
            }}
            className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select client…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName} ({c.clientCode})
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="text-sm font-medium text-slate-700 mb-2">
            Select Approved Estimates to Include
          </div>

          {clientEstimates.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No Management-approved estimates for this client yet. Approve an estimate in{" "}
              <Link href="/estimates" className="text-blue-700 underline">
                Cost Estimates
              </Link>{" "}
              first.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {clientEstimates.map((est) => {
                const checked = selectedIds.includes(est.id);
                return (
                  <label
                    key={est.id}
                    className={`flex items-center justify-between gap-4 px-4 py-3 cursor-pointer ${
                      checked ? "bg-blue-50/50" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEstimate(est.id)}
                        className="rounded border-slate-300"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {est.jobTitle}
                        </div>
                        <div className="text-xs text-slate-500">
                          <span className="font-mono">{est.estimateNumber}</span> ·{" "}
                          {WORK_CATEGORY_LABELS[est.workCategory as WorkCategory] ??
                            est.workCategory}{" "}
                          · Qty {formatInt(est.quantityOrdered)}
                          {est.workCategory === "RECEIPTS" ? " pads" : ""}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono text-sm font-semibold text-slate-900 whitespace-nowrap">
                      {formatMoney(est.subtotal)}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Additional Notes (optional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="border-t border-slate-200 pt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1 text-sm">
            <div className="text-slate-600">
              Subtotal: <span className="font-mono font-medium">{formatMoney(subtotal)}</span>
            </div>
            <div className="text-slate-600">
              VAT (15% fixed): <span className="font-mono font-medium">{formatMoney(taxAmount)}</span>
            </div>
            <div className="text-lg font-bold text-slate-900">
              Grand Total: <span className="font-mono text-blue-700">{formatMoney(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || selectedIds.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FilePlus2 className="h-4 w-4" />
            )}
            Generate Proforma Invoice
          </button>
        </div>
      </div>
    </form>
  );
}
