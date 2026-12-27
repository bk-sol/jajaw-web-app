"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2 } from "lucide-react";

export function SendToProformaButton({
  estimateId,
  clientId,
}: {
  estimateId: string;
  clientId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/proformas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          estimateIds: [estimateId],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed");
        setLoading(false);
        return;
      }
      router.push(`/proformas/${data.proforma.id}`);
      router.refresh();
    } catch {
      setErr("Error");
      setLoading(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      {err && <span className="text-[10px] text-red-600">{err}</span>}
      <button
        type="button"
        disabled={loading}
        onClick={send}
        className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
      >
        {loading ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <FileText className="h-3 w-3" />
        )}
        → Proforma
      </button>
    </span>
  );
}
