"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Printer, CheckCircle2, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export function ProformaPrintActions({
  id,
  status,
  canDelete,
}: {
  id: string;
  status: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function markAccepted() {
    setBusy(true);
    setErr(null);
    await fetch(`/api/proformas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ACCEPTED" }),
    });
    router.refresh();
    setBusy(false);
  }

  async function confirmDelete() {
    setDeleting(true);
    setErr(null);
    try {
      const res = await fetch(`/api/proformas/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        setErr(d.error || "Cannot delete proforma");
        setShowDelete(false);
        return;
      }
      router.push("/proformas");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      {err && <span className="text-xs text-red-600 mr-2">{err}</span>}
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
      >
        <Printer className="h-3.5 w-3.5" />
        Print / Save A4 PDF
      </button>
      {status !== "ACCEPTED" && status !== "CANCELLED" && (
        <button
          type="button"
          disabled={busy}
          onClick={markAccepted}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Mark Accepted
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          onClick={() => setShowDelete(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      )}

      <ConfirmDialog
        open={showDelete}
        title="Delete Proforma Invoice?"
        message="Are you sure you want to delete this Proforma Invoice? This cannot be undone."
        confirmLabel="Delete Proforma"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setShowDelete(false)}
      />
    </div>
  );
}
