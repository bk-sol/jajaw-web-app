"use client";

import { useState, type FormEvent } from "react";
import { Plus, Save, Trash2, Loader2, Layers } from "lucide-react";
import type { PaperTypeDTO } from "@/lib/estimator";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const CATEGORIES = [
  { value: "PAPER", label: "Paper (Text / Sheet)" },
  { value: "CARD", label: "Card / Cover" },
  { value: "BOARD", label: "Packaging Board" },
  { value: "STICKER", label: "Sticker / Label" },
  { value: "NCR", label: "NCR / Carbonless" },
];

export function PaperTypesManager({
  initialPapers,
}: {
  initialPapers: PaperTypeDTO[];
}) {
  const [papers, setPapers] = useState<PaperTypeDTO[]>(initialPapers);
  const [drafts, setDrafts] = useState<
    Record<string, { name: string; gsm: string; category: string; pricePerSheet: string; sheetsPerReam: string }>
  >(() => {
    const m: Record<string, { name: string; gsm: string; category: string; pricePerSheet: string; sheetsPerReam: string }> = {};
    for (const p of initialPapers) {
      m[p.id] = {
        name: p.name,
        gsm: String(p.gsm),
        category: p.category,
        pricePerSheet: String(p.pricePerSheet),
        sheetsPerReam: String(p.sheetsPerReam),
      };
    }
    return m;
  });

  const [newName, setNewName] = useState("");
  const [newGsm, setNewGsm] = useState("80");
  const [newCategory, setNewCategory] = useState("PAPER");
  const [newPrice, setNewPrice] = useState("");
  const [newReamSheets, setNewReamSheets] = useState("500");
  const [newReamPrice, setNewReamPrice] = useState("");
  const [showReamHelper, setShowReamHelper] = useState(false);

  const [savingId, setSavingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PaperTypeDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    setMsg(null);
    setErr(null);
    try {
      const sheets = Number(newReamSheets) || 500;
      const price =
        newPrice !== ""
          ? Number(newPrice)
          : newReamPrice !== ""
          ? Math.round((Number(newReamPrice) / sheets) * 100) / 100
          : 0;

      const res = await fetch("/api/admin/papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          gsm: Number(newGsm) || 80,
          category: newCategory,
          pricePerSheet: Math.max(0, price),
          sheetsPerReam: sheets,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not add paper type");
      } else {
        const p: PaperTypeDTO = data.paper;
        setPapers((prev) => [...prev, p]);
        setDrafts((prev) => ({
          ...prev,
          [p.id]: {
            name: p.name,
            gsm: String(p.gsm),
            category: p.category,
            pricePerSheet: String(p.pricePerSheet),
            sheetsPerReam: String(p.sheetsPerReam),
          },
        }));
        setNewName("");
        setNewPrice("");
        setNewReamPrice("");
        setMsg(`Added "${p.name}". It is now shared across Estimates, Dropdowns, and Job Orders.`);
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleSave(p: PaperTypeDTO) {
    const d = drafts[p.id];
    if (!d) return;
    setSavingId(p.id);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/papers/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: d.name,
          gsm: Number(d.gsm) || 80,
          category: d.category,
          pricePerSheet: Math.max(0, Number(d.pricePerSheet) || 0),
          sheetsPerReam: Math.max(1, Number(d.sheetsPerReam) || 500),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not update paper type");
      } else {
        setPapers((prev) => prev.map((x) => (x.id === p.id ? data.paper : x)));
        setMsg(`Updated "${data.paper.name}".`);
      }
    } finally {
      setSavingId(null);
    }
  }

  async function confirmDeletePaper() {
    if (!deleteTarget) return;
    setDeleting(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/papers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json();
        setErr(d.error || "Could not delete paper type");
        return;
      }
      setPapers((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      setMsg(`Removed "${deleteTarget.name}".`);
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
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

      {/* Add new Paper Type */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-700" />
              Shared Paper Types Database
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Single source of truth for paper names, GSMs, and prices — automatically shared across the Cost Estimator and Job Orders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowReamHelper((v) => !v)}
            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            {showReamHelper ? "Hide Ream Calculator" : "Convert from Ream Price?"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Paper Name *
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Art Glossy 150 GSM"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              GSM
            </label>
            <input
              type="number"
              min={20}
              max={1500}
              value={newGsm}
              onChange={(e) => setNewGsm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Price / Sheet (Br.)
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="e.g. 7.00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        {showReamHelper && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
            <span className="text-slate-600">Optional Ream Price (Br.):</span>
            <input
              type="number"
              step="0.01"
              value={newReamPrice}
              onChange={(e) => setNewReamPrice(e.target.value)}
              placeholder="e.g. 1500"
              className="w-28 rounded border border-slate-300 bg-white px-2 py-1 font-mono"
            />
            <span>÷</span>
            <input
              type="number"
              value={newReamSheets}
              onChange={(e) => setNewReamSheets(e.target.value)}
              className="w-16 rounded border border-slate-300 bg-white px-2 py-1 font-mono"
            />
            <span className="text-slate-500">sheets/ream</span>
            {newReamPrice && (
              <span className="font-mono font-semibold text-blue-700">
                = Br. {(Number(newReamPrice) / (Number(newReamSheets) || 500)).toFixed(2)} / sheet
              </span>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add Paper Type
          </button>
        </div>
      </form>

      {/* Editable Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">Paper Name</th>
                <th className="px-4 py-3 w-24">GSM</th>
                <th className="px-4 py-3 w-44">Category</th>
                <th className="px-4 py-3 w-32 text-right">Price / Sheet (Br.)</th>
                <th className="px-4 py-3 w-36 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {papers.map((p) => {
                const d = drafts[p.id] ?? {
                  name: p.name,
                  gsm: String(p.gsm),
                  category: p.category,
                  pricePerSheet: String(p.pricePerSheet),
                  sheetsPerReam: String(p.sheetsPerReam),
                };
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={d.name}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...d, name: e.target.value },
                          }))
                        }
                        className="w-full rounded border border-transparent hover:border-slate-300 focus:border-blue-600 bg-transparent px-2 py-1 text-sm font-medium outline-none"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="number"
                        value={d.gsm}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...d, gsm: e.target.value },
                          }))
                        }
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-sm font-mono"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        value={d.category}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...d, category: e.target.value },
                          }))
                        }
                        className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={d.pricePerSheet}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...d, pricePerSheet: e.target.value },
                          }))
                        }
                        className="w-24 rounded border border-slate-300 px-2 py-1 text-sm font-mono text-right"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={savingId === p.id}
                        onClick={() => handleSave(p)}
                        className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer mr-1"
                      >
                        {savingId === p.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Save className="h-3 w-3" />
                        )}
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        title={`Delete ${p.name}`}
                        className="inline-flex items-center justify-center rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Paper Type?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" (${deleteTarget.gsm} GSM) from the shared Paper Types list?`
            : ""
        }
        confirmLabel="Delete Paper Type"
        loading={deleting}
        onConfirm={confirmDeletePaper}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
