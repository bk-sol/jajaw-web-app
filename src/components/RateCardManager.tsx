"use client";

import { useState, type FormEvent } from "react";
import { Save, Plus, Loader2, Calculator, Building2, Trash2 } from "lucide-react";
import type { RateItemDTO } from "@/lib/estimator";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export interface CompanyInfoSettings {
  companyName: string;
  companyTin: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyBankDetails: string;
  proformaValidityDays: number;
}

const GROUP_META: Array<{ key: RateItemDTO["group"]; title: string; subtitle: string }> = [
  {
    key: "GENERAL",
    title: "Standard Markup & Wastage Defaults",
    subtitle: "Sales/Estimators operate on the standard markup %. Management approves or adjusts every quote.",
  },
  {
    key: "PRESS",
    title: "Offset Plates, Make Ready, Run Charges & Digital Click Rates (Br.)",
    subtitle: "Edit any label or rate directly, or remove unused entries.",
  },
  {
    key: "FINISHING",
    title: "Finishing & Bindery Rate Card (Br.)",
    subtitle: "Paper types live in the dedicated Paper Types tab (shared everywhere).",
  },
];

const UNIT_BADGE: Record<string, string> = {
  PER_SHEET: "per sheet",
  PER_PLATE: "per plate",
  PER_1000: "per 1,000",
  PER_PIECE: "per piece",
  PER_PAD: "per pad",
  FLAT_FEE: "flat fee",
  PERCENT: "%",
  COUNT: "count / mm",
};

export function RateCardManager({
  initialRates,
  initialCompany,
}: {
  initialRates: RateItemDTO[];
  initialCompany: CompanyInfoSettings;
}) {
  // Paper rates now live in PaperTypesManager — filter out any legacy PAPER group rows
  const [rates, setRates] = useState<RateItemDTO[]>(
    initialRates.filter((r) => r.group !== "PAPER")
  );
  const [draftValues, setDraftValues] = useState<
    Record<string, { label: string; rate: string }>
  >(() => {
    const map: Record<string, { label: string; rate: string }> = {};
    for (const r of initialRates) {
      map[r.id] = { label: r.label, rate: String(r.rate) };
    }
    return map;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RateItemDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [newLabel, setNewLabel] = useState("");
  const [newUnit, setNewUnit] = useState<
    "PER_SHEET" | "PER_PIECE" | "PER_PAD" | "FLAT_FEE"
  >("PER_PIECE");
  const [newRate, setNewRate] = useState("0");
  const [adding, setAdding] = useState(false);

  const [company, setCompany] = useState<CompanyInfoSettings>(initialCompany);
  const [savingCompany, setSavingCompany] = useState(false);

  async function saveRate(item: RateItemDTO) {
    const draft = draftValues[item.id] ?? {
      label: item.label,
      rate: String(item.rate),
    };
    const val = Number(draft.rate);
    if (!Number.isFinite(val) || val < 0) {
      setErr("Rate must be a valid non-negative number.");
      return;
    }
    setSavingId(item.id);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/rates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          label: draft.label.trim() || item.label,
          rate: val,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not update rate");
      } else {
        setRates((prev) => prev.map((r) => (r.id === item.id ? data.rate : r)));
        setDraftValues((prev) => ({
          ...prev,
          [item.id]: { label: data.rate.label, rate: String(data.rate.rate) },
        }));
        setMsg(`Saved "${data.rate.label}" = ${data.rate.rate}`);
      }
    } finally {
      setSavingId(null);
    }
  }

  async function confirmDeleteRate() {
    if (!deleteTarget) return;
    setDeleting(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(
        `/api/admin/rates?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        setErr(data.error || "Could not delete rate item");
        return;
      }
      setRates((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setMsg(`Deleted "${deleteTarget.label}".`);
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  async function handleAddRate(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group: "FINISHING",
          label: newLabel,
          unitType: newUnit,
          rate: Number(newRate) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not add finishing rate");
      } else {
        setRates((prev) => [...prev, data.rate]);
        setDraftValues((prev) => ({
          ...prev,
          [data.rate.id]: {
            label: data.rate.label,
            rate: String(data.rate.rate),
          },
        }));
        setNewLabel("");
        setNewRate("0");
        setMsg(`Added "${data.rate.label}".`);
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveCompany(e: FormEvent) {
    e.preventDefault();
    setSavingCompany(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(company),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not save company info");
      } else {
        setMsg("Saved Proforma company & bank details.");
      }
    } finally {
      setSavingCompany(false);
    }
  }

  return (
    <div className="space-y-6">
      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      {/* Company & Bank Details */}
      <form
        onSubmit={handleSaveCompany}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-700" />
              Proforma Invoice Header &amp; Bank Details
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Printed on every A4 Proforma Invoice (VAT is always 15% added on top of subtotal).
            </p>
          </div>
          <button
            type="submit"
            disabled={savingCompany}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {savingCompany ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Details
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Company Name
            </label>
            <input
              type="text"
              required
              value={company.companyName}
              onChange={(e) => setCompany({ ...company, companyName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              TIN No.
            </label>
            <input
              type="text"
              value={company.companyTin}
              onChange={(e) => setCompany({ ...company, companyTin: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Validity (days)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={company.proformaValidityDays}
              onChange={(e) =>
                setCompany({
                  ...company,
                  proformaValidityDays: Number(e.target.value) || 15,
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Phone
            </label>
            <input
              type="text"
              value={company.companyPhone}
              onChange={(e) => setCompany({ ...company, companyPhone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              type="text"
              value={company.companyEmail}
              onChange={(e) => setCompany({ ...company, companyEmail: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Address
            </label>
            <input
              type="text"
              value={company.companyAddress}
              onChange={(e) => setCompany({ ...company, companyAddress: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Bank Details (shown at bottom of Proforma)
            </label>
            <textarea
              rows={2}
              value={company.companyBankDetails}
              onChange={(e) =>
                setCompany({ ...company, companyBankDetails: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </form>

      {/* Rate Card Groups */}
      {GROUP_META.map((grp) => {
        const items = rates.filter((r) => r.group === grp.key);
        return (
          <div
            key={grp.key}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Calculator className="h-4 w-4 text-blue-700" />
                {grp.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{grp.subtitle}</p>
            </div>

            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {items.map((item) => {
                const draft = draftValues[item.id] ?? {
                  label: item.label,
                  rate: String(item.rate),
                };
                return (
                  <div
                    key={item.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-[220px]">
                      <input
                        type="text"
                        value={draft.label}
                        onChange={(e) =>
                          setDraftValues((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, label: e.target.value },
                          }))
                        }
                        className="w-full rounded border border-transparent hover:border-slate-300 focus:border-blue-600 px-2 py-1 text-sm font-medium text-slate-900 outline-none"
                      />
                      <div className="px-2 text-[11px] text-slate-400 font-mono">
                        {UNIT_BADGE[item.unitType] ?? item.unitType}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={draft.rate}
                        onChange={(e) =>
                          setDraftValues((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, rate: e.target.value },
                          }))
                        }
                        className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono text-right"
                      />
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => saveRate(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                      >
                        {savingId === item.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Save className="h-3 w-3" />
                        )}
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        title={`Delete ${item.label}`}
                        className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Add new Finishing Rate Item */}
      <form
        onSubmit={handleAddRate}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-3"
      >
        <h3 className="text-sm font-semibold text-slate-900">
          Add New Finishing / Bindery Rate Item
        </h3>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Name *
            </label>
            <input
              type="text"
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. Eyeletting, Punching, Collating, Foil Stamping"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Billing Unit
            </label>
            <select
              value={newUnit}
              onChange={(e) =>
                setNewUnit(
                  e.target.value as "PER_SHEET" | "PER_PIECE" | "PER_PAD" | "FLAT_FEE"
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="PER_SHEET">Per Sheet</option>
              <option value="PER_PIECE">Per Piece</option>
              <option value="PER_PAD">Per Pad</option>
              <option value="FLAT_FEE">Flat Fee</option>
            </select>
          </div>
          <div className="w-28">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Rate (Br.)
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              value={newRate}
              onChange={(e) => setNewRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {adding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add Item
          </button>
        </div>
      </form>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Rate Item?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.label}" (Br. ${deleteTarget.rate}) from the Rate Card?`
            : ""
        }
        confirmLabel="Delete Rate Item"
        loading={deleting}
        onConfirm={confirmDeleteRate}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
