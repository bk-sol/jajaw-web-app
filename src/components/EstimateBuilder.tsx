"use client";

import { useState, useMemo, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Send,
  CheckCircle2,
  XCircle,
  Copy,
  RotateCcw,
  Loader2,
  Lock,
  Trash2,
  UserPlus,
  ChevronDown,
  ChevronUp,
  X,
  FileText,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  WORK_CATEGORIES,
  WORK_CATEGORY_LABELS,
  type PressType,
  type WorkCategory,
} from "@/lib/constants";
import {
  calculateEstimate,
  getRateValue,
  type EstimatorInput,
  type FinishingLineSelection,
  type PaperTypeDTO,
  type RateItemDTO,
  type SheetSectionInput,
} from "@/lib/estimator";
import { cn, formatInt, formatMoney } from "@/lib/utils";

export interface SimpleClient {
  id: string;
  clientCode: string;
  companyName: string;
}

export interface PresetOptionDTO {
  workCategory: string;
  fieldKey: string;
  label: string;
}

export interface ExistingEstimateData {
  id: string;
  estimateNumber: string;
  version: number;
  status: string;
  clientId: string;
  workCategory: WorkCategory;
  pressType: PressType;
  jobTitle: string;
  notes: string | null;
  approvalNote: string | null;
  approvedAt: string | null;
  approvedByName: string | null;
  createdByName: string;
  input: EstimatorInput;
}

const SIZE_PRESETS_MM: Record<string, { w: number; h: number }> = {
  A3: { w: 297, h: 420 },
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
  A6: { w: 105, h: 148 },
  Letter: { w: 216, h: 279 },
  Legal: { w: 216, h: 356 },
};

const STATUS_BADGE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  PENDING_APPROVAL: "bg-amber-100 text-amber-900 border-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  SENT_TO_CLIENT: "bg-blue-100 text-blue-800 border-blue-300",
  REJECTED: "bg-red-100 text-red-800 border-red-300",
  EXPIRED: "bg-slate-200 text-slate-600 border-slate-300",
};

function makeSectionFromPaper(
  papers: PaperTypeDTO[],
  rates: RateItemDTO[],
  pressType: PressType,
  sizeLabel: string,
  preferredNamePart?: string
): SheetSectionInput {
  const sheetSizes = rates.filter((r) => r.group === "SHEET_SIZE");
  const paper =
    (preferredNamePart
      ? papers.find((p) =>
          p.name.toLowerCase().includes(preferredNamePart.toLowerCase())
        )
      : undefined) ?? papers[0];
  const defaultSheet =
    sheetSizes.find((s) =>
      pressType === "DIGITAL"
        ? s.code === "SHEET_SRA3"
        : s.code === (paper?.defaultSheetSize ?? "SHEET_64X90")
    ) ?? sheetSizes[0];

  let sw = 640;
  let sh = 900;
  if (defaultSheet) {
    try {
      const m = JSON.parse(defaultSheet.metaJson);
      sw = Number(m.widthMm) || 640;
      sh = Number(m.heightMm) || 900;
    } catch {
      // default
    }
  }
  const dims = SIZE_PRESETS_MM[sizeLabel] ?? SIZE_PRESETS_MM.A4;

  return {
    paperTypeId: paper?.id ?? "",
    paperLabel: paper?.name ?? "Bond 80 GSM",
    paperGsm: paper?.gsm ?? 80,
    sheetPrice: paper?.pricePerSheet ?? 0,
    parentSheetCode: defaultSheet?.code ?? "",
    parentSheetLabel: defaultSheet?.label ?? "64 × 90 cm",
    parentWidthMm: sw,
    parentHeightMm: sh,
    trimWidthMm: dims.w,
    trimHeightMm: dims.h,
    bleedMm: getRateValue(rates, "DEFAULT_BLEED_MM", 3),
    color: "Full Color",
    sides: "2-Sided",
    plateCountOverride: null,
    pagesPerPlateOverride: null,
    upsOverride: null,
    wastagePercent: getRateValue(
      rates,
      pressType === "OFFSET" ? "OFFSET_WASTAGE_PCT" : "DIGITAL_WASTAGE_PCT",
      pressType === "OFFSET" ? 5 : 2
    ),
    setupSheets: getRateValue(
      rates,
      pressType === "OFFSET" ? "OFFSET_SETUP_SHEETS" : "DIGITAL_SETUP_SHEETS",
      pressType === "OFFSET" ? 50 : 5
    ),
    wastageOverride: null,
  };
}

export function EstimateBuilder({
  clients: initialClients,
  rates,
  papers,
  presets,
  canViewMargins,
  existing,
}: {
  clients: SimpleClient[];
  rates: RateItemDTO[];
  papers: PaperTypeDTO[];
  presets: PresetOptionDTO[];
  canViewMargins: boolean;
  existing?: ExistingEstimateData;
}) {
  const router = useRouter();
  const isEdit = Boolean(existing);
  const readOnly =
    Boolean(existing) &&
    !canViewMargins &&
    existing?.status !== "DRAFT" &&
    existing?.status !== "REJECTED";

  const sheetRates = useMemo(
    () => rates.filter((r) => r.group === "SHEET_SIZE"),
    [rates]
  );
  const finishingRates = useMemo(
    () => rates.filter((r) => r.group === "FINISHING"),
    [rates]
  );
  const standardMarkup = getRateValue(rates, "STANDARD_MARKUP_PCT", 30);

  // Client list + inline "+ New Client" modal
  const [clients, setClients] = useState<SimpleClient[]>(initialClients);
  const [clientId, setClientId] = useState(
    existing?.clientId ?? initialClients[0]?.id ?? ""
  );
  const [showNewClient, setShowNewClient] = useState(false);
  const [ncName, setNcName] = useState("");
  const [ncContact, setNcContact] = useState("");
  const [ncPhone, setNcPhone] = useState("");
  const [ncTin, setNcTin] = useState("");
  const [ncSaving, setNcSaving] = useState(false);
  const [ncErr, setNcErr] = useState<string | null>(null);

  const [jobTitle, setJobTitle] = useState(existing?.jobTitle ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [approvalNote, setApprovalNote] = useState(existing?.approvalNote ?? "");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [input, setInput] = useState<EstimatorInput>(() => {
    if (existing?.input) return existing.input;
    const defaultPress: PressType = "OFFSET";
    return {
      workCategory: "SINGLE_PRINT",
      pressType: defaultPress,
      quantityOrdered: 1000,
      sizeLabel: "A4",
      laminationLabel: "None",
      mainSection: makeSectionFromPaper(papers, rates, defaultPress, "A4", "150"),
      coverSection: makeSectionFromPaper(papers, rates, defaultPress, "A4", "250"),
      numPages: 32,
      bindingLabel: "Stapled (Stitch)",
      receiptType: "Official Receipt",
      startingNo: "00001",
      numLeavesPerPad: 50,
      copiesPerSet: 2,
      copyColors: "White / Pink",
      subType: "Packaging Box",
      dieLineRef: "",
      labelRollSpec: "",
      glueSeamSpec: "",
      finishingSelections: [],
      dieToolingCost: 0,
      designCost: 0,
      otherCost: 0,
      markupPercent: standardMarkup,
      overrides: {
        paperCost: null,
        platePrepressCost: null,
        makeReadyCost: null,
        printingCost: null,
        finishingCost: null,
      },
    };
  });

  const [saving, setSaving] = useState(false);
  const [workflowLoading, setWorkflowLoading] = useState<string | null>(null);
  const [sendingToProforma, setSendingToProforma] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingEstimate, setDeletingEstimate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const calc = useMemo(() => calculateEstimate(input, rates), [input, rates]);

  const sizeOptions = useMemo(() => {
    const fromDb = presets
      .filter((p) => p.workCategory === input.workCategory && p.fieldKey === "size")
      .map((p) => p.label);
    return fromDb.length > 0 ? fromDb : ["A4", "A5", "A3", "A6", "Letter", "Legal", "Custom"];
  }, [presets, input.workCategory]);

  const colorOptions = useMemo(() => {
    const fromDb = presets
      .filter(
        (p) =>
          p.workCategory === input.workCategory &&
          (p.fieldKey === "color" || p.fieldKey === "colorInner")
      )
      .map((p) => p.label);
    return fromDb.length > 0 ? Array.from(new Set(fromDb)) : ["Full Color", "Black & White", "2-Color"];
  }, [presets, input.workCategory]);

  const receiptTypeOptions = useMemo(() => {
    const fromDb = presets
      .filter((p) => p.workCategory === "RECEIPTS" && p.fieldKey === "receiptType")
      .map((p) => p.label);
    return fromDb.length > 0
      ? fromDb
      : ["Official Receipt", "Sales Invoice", "Delivery Receipt", "Acknowledgement"];
  }, [presets]);

  // Inline Create Client handler
  async function handleCreateClient(e: FormEvent) {
    e.preventDefault();
    setNcSaving(true);
    setNcErr(null);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: ncName,
          contactPerson: ncContact || null,
          phone: ncPhone || null,
          taxId: ncTin || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNcErr(data.error || "Could not add client");
        setNcSaving(false);
        return;
      }
      const added: SimpleClient = {
        id: data.client.id,
        clientCode: data.client.clientCode,
        companyName: data.client.companyName,
      };
      setClients((prev) => [added, ...prev]);
      setClientId(added.id);
      setNcName("");
      setNcContact("");
      setNcPhone("");
      setNcTin("");
      setShowNewClient(false);
      setNotice(`Added & selected client "${added.companyName}".`);
    } catch {
      setNcErr("Network error. Please try again.");
    } finally {
      setNcSaving(false);
    }
  }

  function applyPaperToSection(which: "main" | "cover", paperId: string) {
    const p = papers.find((x) => x.id === paperId);
    if (!p) return;
    setInput((prev) => {
      const sec = which === "cover" ? prev.coverSection ?? prev.mainSection : prev.mainSection;
      const updated: SheetSectionInput = {
        ...sec,
        paperTypeId: p.id,
        paperLabel: p.name,
        paperGsm: p.gsm,
        sheetPrice: p.pricePerSheet,
      };
      return which === "cover"
        ? { ...prev, coverSection: updated }
        : { ...prev, mainSection: updated };
    });
  }

  function applySizePreset(label: string) {
    const dims = SIZE_PRESETS_MM[label];
    setInput((prev) => ({
      ...prev,
      sizeLabel: label,
      mainSection: dims
        ? {
            ...prev.mainSection,
            trimWidthMm: dims.w,
            trimHeightMm: dims.h,
            pagesPerPlateOverride: null,
            upsOverride: null,
          }
        : prev.mainSection,
      coverSection:
        prev.coverSection && dims
          ? {
              ...prev.coverSection,
              trimWidthMm: dims.w,
              trimHeightMm: dims.h,
              upsOverride: null,
            }
          : prev.coverSection,
    }));
  }

  function switchCategory(cat: WorkCategory) {
    setInput((prev) => {
      let nextMain = { ...prev.mainSection };
      let nextCover = prev.coverSection
        ? { ...prev.coverSection }
        : makeSectionFromPaper(papers, rates, prev.pressType, prev.sizeLabel ?? "A5", "250");

      if (cat === "PAGE_WORKS") {
        const bond = papers.find((p) => p.gsm === 80) ?? papers[0];
        if (bond) {
          nextMain = { ...nextMain, paperTypeId: bond.id, paperLabel: bond.name, paperGsm: bond.gsm, sheetPrice: bond.pricePerSheet };
        }
        const card = papers.find((p) => p.gsm >= 250 && p.category === "CARD") ?? papers[0];
        if (card) {
          nextCover = { ...nextCover, paperTypeId: card.id, paperLabel: card.name, paperGsm: card.gsm, sheetPrice: card.pricePerSheet };
        }
        const dims = SIZE_PRESETS_MM.A5;
        nextMain.trimWidthMm = dims.w;
        nextMain.trimHeightMm = dims.h;
        nextCover.trimWidthMm = dims.w;
        nextCover.trimHeightMm = dims.h;
      } else if (cat === "RECEIPTS") {
        const ncr = papers.find((p) => p.category === "NCR") ?? papers[0];
        if (ncr) {
          nextMain = { ...nextMain, paperTypeId: ncr.id, paperLabel: ncr.name, paperGsm: ncr.gsm, sheetPrice: ncr.pricePerSheet, color: "Black & White", sides: "1-Sided" };
        }
      } else if (cat === "OTHER") {
        const board = papers.find((p) => p.category === "BOARD") ?? papers[0];
        if (board) {
          nextMain = { ...nextMain, paperTypeId: board.id, paperLabel: board.name, paperGsm: board.gsm, sheetPrice: board.pricePerSheet };
        }
      }

      return {
        ...prev,
        workCategory: cat,
        sizeLabel: cat === "PAGE_WORKS" ? "A5" : prev.sizeLabel ?? "A4",
        mainSection: nextMain,
        coverSection: nextCover,
      };
    });
  }

  function switchPressType(next: PressType) {
    const wastage = getRateValue(
      rates,
      next === "OFFSET" ? "OFFSET_WASTAGE_PCT" : "DIGITAL_WASTAGE_PCT",
      next === "OFFSET" ? 5 : 2
    );
    const setup = getRateValue(
      rates,
      next === "OFFSET" ? "OFFSET_SETUP_SHEETS" : "DIGITAL_SETUP_SHEETS",
      next === "OFFSET" ? 50 : 5
    );
    setInput((prev) => ({
      ...prev,
      pressType: next,
      mainSection: {
        ...prev.mainSection,
        plateCountOverride: null,
        wastagePercent: wastage,
        setupSheets: setup,
      },
      coverSection: prev.coverSection
        ? {
            ...prev.coverSection,
            plateCountOverride: null,
            wastagePercent: wastage,
            setupSheets: setup,
          }
        : undefined,
    }));
  }

  function toggleFinishing(rateItem: RateItemDTO) {
    setInput((prev) => {
      const exists = prev.finishingSelections.some((f) => f.code === rateItem.code);
      if (exists) {
        return {
          ...prev,
          finishingSelections: prev.finishingSelections.filter(
            (f) => f.code !== rateItem.code
          ),
        };
      }
      const nextSel: FinishingLineSelection = {
        code: rateItem.code,
        label: rateItem.label,
        unitType: rateItem.unitType,
        rate: rateItem.rate,
        overrideCost: null,
      };
      return {
        ...prev,
        finishingSelections: [...prev.finishingSelections, nextSel],
      };
    });
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!clientId) {
      setError("Please select a client or click '+ New Client'.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        clientId,
        workCategory: input.workCategory,
        pressType: input.pressType,
        jobTitle,
        notes: notes || null,
        input,
      };
      const url = isEdit ? `/api/estimates/${existing!.id}` : "/api/estimates";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save estimate");
        setSaving(false);
        return;
      }
      if (!isEdit) {
        router.push(`/estimates/${data.estimate.id}`);
        router.refresh();
      } else {
        setNotice(`Saved ${data.estimate.estimateNumber}.`);
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function runWorkflow(
    action: "SUBMIT" | "APPROVE" | "REJECT" | "MARK_SENT" | "REVISE"
  ) {
    if (!existing) return;
    setWorkflowLoading(action);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/estimates/${existing.id}/workflow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "APPROVE" && canViewMargins
            ? { markupPercent: input.markupPercent, approvalNote: approvalNote || null }
            : {}),
          ...(action === "REJECT"
            ? { approvalNote: approvalNote || "Returned for revision" }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Workflow action failed");
      } else if (action === "REVISE") {
        router.push(`/estimates/${data.estimate.id}`);
        router.refresh();
      } else {
        setNotice(`Status updated to ${data.estimate.status.replaceAll("_", " ")}.`);
        router.refresh();
      }
    } finally {
      setWorkflowLoading(null);
    }
  }

  function setFinishingOverride(code: string, raw: string) {
    setInput((prev) => ({
      ...prev,
      finishingSelections: prev.finishingSelections.map((f) =>
        f.code === code
          ? {
              ...f,
              overrideCost: raw === "" ? null : Math.max(0, Number(raw) || 0),
            }
          : f
      ),
    }));
  }

  async function handleSendToProforma() {
    if (!existing) return;
    setSendingToProforma(true);
    setError(null);
    try {
      const res = await fetch("/api/proformas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: existing.clientId,
          estimateIds: [existing.id],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create Proforma Invoice");
        setSendingToProforma(false);
        return;
      }
      router.push(`/proformas/${data.proforma.id}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSendingToProforma(false);
    }
  }

  async function confirmDeleteEstimate() {
    if (!existing) return;
    setDeletingEstimate(true);
    setError(null);
    try {
      const res = await fetch(`/api/estimates/${existing.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Cannot delete estimate");
        setShowDeleteConfirm(false);
        return;
      }
      router.push("/estimates");
      router.refresh();
    } finally {
      setDeletingEstimate(false);
    }
  }

  function breakdownRow(
    label: string,
    qtyText: string,
    autoValue: number,
    overrideKey?: keyof EstimatorInput["overrides"]
  ) {
    const isOverridden = overrideKey ? input.overrides[overrideKey] !== null : false;
    return (
      <tr className="border-b border-slate-100 last:border-0">
        <td className="py-2 pr-2 text-xs text-slate-700 font-medium">
          {label}
          {isOverridden && (
            <button
              type="button"
              onClick={() =>
                overrideKey &&
                setInput((prev) => ({
                  ...prev,
                  overrides: { ...prev.overrides, [overrideKey]: null },
                }))
              }
              title={`Reset to auto (${autoValue.toFixed(2)})`}
              className="ml-1.5 inline-flex items-center text-[10px] text-amber-700 hover:underline cursor-pointer"
            >
              <RotateCcw className="h-2.5 w-2.5 mr-0.5" />
              auto
            </button>
          )}
        </td>
        <td className="py-2 px-1 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
          {qtyText}
        </td>
        <td className="py-1.5 pl-2 text-right">
          {overrideKey ? (
            <input
              disabled={readOnly}
              type="number"
              step="0.01"
              min={0}
              placeholder={autoValue.toFixed(2)}
              value={input.overrides[overrideKey] ?? ""}
              onChange={(e) =>
                setInput((prev) => ({
                  ...prev,
                  overrides: {
                    ...prev.overrides,
                    [overrideKey]:
                      e.target.value === ""
                        ? null
                        : Math.max(0, Number(e.target.value) || 0),
                  },
                }))
              }
              className={cn(
                "w-24 rounded border px-2 py-1 text-right font-mono text-xs disabled:bg-slate-50",
                isOverridden
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-slate-50 text-slate-900"
              )}
            />
          ) : (
            <span className="font-mono text-xs text-slate-900">
              {formatMoney(autoValue, "")}
            </span>
          )}
        </td>
      </tr>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <form onSubmit={handleSave} className="space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/estimates"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  {existing ? existing.estimateNumber : "Cost Breakdown Analysis"}
                </h1>
                {existing && (
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                      STATUS_BADGE[existing.status] ?? "bg-slate-100"
                    )}
                  >
                    {existing.status.replaceAll("_", " ")}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Simple estimate form — calculations happen automatically in the background.
              </p>
            </div>
          </div>

          {existing && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runWorkflow("REVISE")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Revision
              </button>
              {(existing.status === "APPROVED" ||
                existing.status === "SENT_TO_CLIENT") && (
                <button
                  type="button"
                  disabled={sendingToProforma}
                  onClick={handleSendToProforma}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {sendingToProforma ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                  Send to Proforma
                </button>
              )}
              {existing.status === "APPROVED" && (
                <button
                  type="button"
                  onClick={() => runWorkflow("MARK_SENT")}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  Mark Sent
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          )}
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {notice}
          </div>
        )}
        {existing?.approvalNote && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <strong>Management Note:</strong> {existing.approvalNote}
            {existing.approvedByName && ` — ${existing.approvedByName}`}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 7 COLS: Clean Paper-Style Job Specification Form */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              {/* Customer + inline "+ New Client" */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  Customer *
                </label>
                <div className="sm:col-span-2 flex gap-2">
                  <select
                    required
                    disabled={readOnly}
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                  >
                    <option value="">Select customer…</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.clientCode})
                      </option>
                    ))}
                  </select>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setNcErr(null);
                        setShowNewClient(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      New Client
                    </button>
                  )}
                </div>
              </div>

              {/* Description */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  disabled={readOnly}
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Booklet, Poster, Receipt Book, Box"
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>

              {/* Work Type & Press */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  Work Type
                </label>
                <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                  {WORK_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      disabled={readOnly}
                      onClick={() => switchCategory(cat)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-semibold border transition cursor-pointer",
                        input.workCategory === cat
                          ? "bg-slate-900 border-slate-900 text-white"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      {WORK_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  Press
                </label>
                <div className="sm:col-span-2 inline-flex rounded-lg bg-slate-100 p-1 w-48">
                  {(["OFFSET", "DIGITAL"] as PressType[]).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      disabled={readOnly}
                      onClick={() => switchPressType(pt)}
                      className={cn(
                        "flex-1 rounded-md py-1 text-xs font-semibold cursor-pointer",
                        input.pressType === pt
                          ? "bg-white text-blue-700 shadow-xs"
                          : "text-slate-600"
                      )}
                    >
                      {pt === "OFFSET" ? "Offset" : "Digital"}
                    </button>
                  ))}
                </div>
              </div>

              <hr className="border-slate-100" />

              {/* Quantity & Size (like paper sheet!) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  {input.workCategory === "RECEIPTS"
                    ? "No. of Pads *"
                    : input.workCategory === "PAGE_WORKS"
                    ? "Quantity & Pages *"
                    : "Quantity *"}
                </label>
                <div className="sm:col-span-2 flex gap-2">
                  <input
                    type="number"
                    required
                    min={1}
                    disabled={readOnly}
                    value={input.quantityOrdered}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        quantityOrdered: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                  {input.workCategory === "PAGE_WORKS" && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-500">×</span>
                      <input
                        type="number"
                        min={2}
                        disabled={readOnly}
                        value={input.numPages ?? 32}
                        onChange={(e) =>
                          setInput((prev) => ({
                            ...prev,
                            numPages: Math.max(2, Number(e.target.value) || 2),
                          }))
                        }
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono"
                      />
                      <span className="text-xs text-slate-500">pg</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  Size
                </label>
                <select
                  disabled={readOnly}
                  value={input.sizeLabel ?? "A4"}
                  onChange={(e) => applySizePreset(e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {sizeOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                      {SIZE_PRESETS_MM[s]
                        ? ` (${SIZE_PRESETS_MM[s].w} × ${SIZE_PRESETS_MM[s].h} mm)`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Paper Type(s) from shared PaperType DB */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  {input.workCategory === "PAGE_WORKS"
                    ? "Text Paper"
                    : input.workCategory === "RECEIPTS"
                    ? "NCR Paper"
                    : "Paper Type"}
                </label>
                <select
                  disabled={readOnly}
                  value={input.mainSection.paperTypeId}
                  onChange={(e) => applyPaperToSection("main", e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.gsm} GSM)
                    </option>
                  ))}
                </select>
              </div>

              {input.workCategory === "PAGE_WORKS" && input.coverSection && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <label className="text-sm font-medium text-slate-700">
                    Cover Paper
                  </label>
                  <select
                    disabled={readOnly}
                    value={input.coverSection.paperTypeId}
                    onChange={(e) => applyPaperToSection("cover", e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {papers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.gsm} GSM)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Print Color & Sides */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-sm font-medium text-slate-700">
                  {input.workCategory === "PAGE_WORKS" ? "Text Print" : "Print Color"}
                </label>
                <div className="sm:col-span-2 flex gap-2">
                  <select
                    disabled={readOnly}
                    value={input.mainSection.color}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        mainSection: { ...prev.mainSection, color: e.target.value },
                      }))
                    }
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {colorOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    disabled={readOnly}
                    value={input.mainSection.sides}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        mainSection: {
                          ...prev.mainSection,
                          sides: e.target.value as "1-Sided" | "2-Sided",
                        },
                      }))
                    }
                    className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="1-Sided">1-Sided</option>
                    <option value="2-Sided">2-Sided</option>
                  </select>
                </div>
              </div>

              {input.workCategory === "PAGE_WORKS" && input.coverSection && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <label className="text-sm font-medium text-slate-700">
                    Cover Print
                  </label>
                  <div className="sm:col-span-2 flex gap-2">
                    <select
                      disabled={readOnly}
                      value={input.coverSection.color}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          coverSection: prev.coverSection
                            ? { ...prev.coverSection, color: e.target.value }
                            : undefined,
                        }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {colorOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      disabled={readOnly}
                      value={input.coverSection.sides}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          coverSection: prev.coverSection
                            ? {
                                ...prev.coverSection,
                                sides: e.target.value as "1-Sided" | "2-Sided",
                              }
                            : undefined,
                        }))
                      }
                      className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="1-Sided">1-Sided</option>
                      <option value="2-Sided">2-Sided</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Receipts specifics */}
              {input.workCategory === "RECEIPTS" && (
                <div className="rounded-lg bg-blue-50/60 border border-blue-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-blue-900">
                      Receipt Book Details
                    </span>
                    {calc.receiptEndingNo && (
                      <span className="font-mono font-semibold text-blue-800">
                        Serial: {input.startingNo} → {calc.receiptEndingNo} (
                        {formatInt(calc.receiptTotalSets)} sets)
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Receipt Type
                      </label>
                      <select
                        disabled={readOnly}
                        value={input.receiptType ?? ""}
                        onChange={(e) =>
                          setInput((prev) => ({ ...prev, receiptType: e.target.value }))
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      >
                        {receiptTypeOptions.map((rt) => (
                          <option key={rt} value={rt}>
                            {rt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Starting No.
                      </label>
                      <input
                        disabled={readOnly}
                        type="text"
                        value={input.startingNo ?? ""}
                        onChange={(e) =>
                          setInput((prev) => ({ ...prev, startingNo: e.target.value }))
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Leaves / Pad
                      </label>
                      <input
                        disabled={readOnly}
                        type="number"
                        min={1}
                        value={input.numLeavesPerPad ?? 50}
                        onChange={(e) =>
                          setInput((prev) => ({
                            ...prev,
                            numLeavesPerPad: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Copies / Plies
                      </label>
                      <select
                        disabled={readOnly}
                        value={input.copiesPerSet ?? 2}
                        onChange={(e) =>
                          setInput((prev) => ({
                            ...prev,
                            copiesPerSet: Number(e.target.value) || 2,
                          }))
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      >
                        <option value={1}>1-Ply (Original)</option>
                        <option value={2}>2-Ply (Duplicate)</option>
                        <option value={3}>3-Ply (Triplicate)</option>
                        <option value={4}>4-Ply (Quadruplicate)</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Copy Colors
                      </label>
                      <input
                        disabled={readOnly}
                        type="text"
                        value={input.copyColors ?? ""}
                        onChange={(e) =>
                          setInput((prev) => ({ ...prev, copyColors: e.target.value }))
                        }
                        placeholder="e.g. White / Pink"
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Other specifics */}
              {input.workCategory === "OTHER" && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Sub-Type
                    </label>
                    <select
                      disabled={readOnly}
                      value={input.subType ?? "Packaging Box"}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, subType: e.target.value }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="Packaging Box">Packaging Box</option>
                      <option value="Board Print">Board Print</option>
                      <option value="Sticker Label (Sheet)">Sticker Label (Sheet)</option>
                      <option value="Sticker Label (Roll)">Sticker Label (Roll)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Die-Cutting Blade Fee (Br.)
                    </label>
                    <input
                      disabled={readOnly}
                      type="number"
                      step="0.01"
                      min={0}
                      value={input.dieToolingCost}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          dieToolingCost: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Die-Line Ref
                    </label>
                    <input
                      disabled={readOnly}
                      type="text"
                      value={input.dieLineRef ?? ""}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, dieLineRef: e.target.value }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Glue / Label Roll Spec
                    </label>
                    <input
                      disabled={readOnly}
                      type="text"
                      value={input.glueSeamSpec ?? ""}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, glueSeamSpec: e.target.value }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Finishing & Bindery Checkbox Cards with Live Prices */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-slate-700">
                    Finishing, Lamination &amp; Bindery
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Select any applicable options (binding is included here)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {finishingRates.map((rateItem) => {
                    const selected = input.finishingSelections.find(
                      (f) => f.code === rateItem.code
                    );
                    const lineCalc = calc.finishingBreakdown.find(
                      (f) => f.code === rateItem.code
                    );
                    return (
                      <div
                        key={rateItem.code}
                        className={cn(
                          "rounded-lg border p-3 transition",
                          selected
                            ? "border-blue-300 bg-blue-50/40"
                            : "border-slate-200 bg-white hover:bg-slate-50/70"
                        )}
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={readOnly}
                            checked={Boolean(selected)}
                            onChange={() => toggleFinishing(rateItem)}
                            className="mt-0.5 rounded border-slate-300"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-slate-900">
                              {rateItem.label}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              Br. {rateItem.rate.toFixed(2)} /{" "}
                              {rateItem.unitType
                                .toLowerCase()
                                .replaceAll("_", " ")}
                            </div>
                          </div>
                        </label>

                        {selected && (
                          <div className="mt-2 flex items-center justify-between gap-2 pl-6 text-[11px]">
                            <span className="text-slate-600 font-mono">
                              Auto: Br.{" "}
                              {lineCalc?.autoCost.toFixed(2) ?? "0.00"}
                            </span>
                            <input
                              disabled={readOnly}
                              type="number"
                              step="0.01"
                              min={0}
                              placeholder="Override Br."
                              value={selected.overrideCost ?? ""}
                              onChange={(e) =>
                                setFinishingOverride(
                                  rateItem.code,
                                  e.target.value
                                )
                              }
                              className="w-24 rounded border border-slate-300 bg-white px-2 py-0.5 text-right font-mono text-xs"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Artwork / Design & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Artwork / Design Fee (Br.)
                  </label>
                  <input
                    disabled={readOnly}
                    type="number"
                    step="0.01"
                    min={0}
                    value={input.designCost}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        designCost: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Other / Misc (Br.)
                  </label>
                  <input
                    disabled={readOnly}
                    type="number"
                    step="0.01"
                    min={0}
                    value={input.otherCost}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        otherCost: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Remarks / Notes
                  </label>
                  <textarea
                    disabled={readOnly}
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* COLLAPSED Advanced Sheet & Plate Settings (kept out of beginners' way!) */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between px-5 py-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <span>
                  Advanced Sheet, Signature &amp; Wastage Settings (Auto: {calc.plateCountTotal} plates,{" "}
                  {formatInt(calc.main.upsUsed)} ups/sheet, {input.mainSection.wastagePercent}% +{" "}
                  {input.mainSection.setupSheets} setup)
                </span>
                {showAdvanced ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showAdvanced && (
                <div className="border-t border-slate-200 p-5 bg-slate-50/60 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="col-span-2">
                    <label className="block text-slate-600 mb-1">Parent Sheet Size</label>
                    <select
                      disabled={readOnly}
                      value={input.mainSection.parentSheetCode}
                      onChange={(e) => {
                        const s = sheetRates.find((r) => r.code === e.target.value);
                        if (!s) return;
                        let w = 640, h = 900;
                        try {
                          const m = JSON.parse(s.metaJson);
                          w = Number(m.widthMm) || w;
                          h = Number(m.heightMm) || h;
                        } catch { /* default */ }
                        setInput((prev) => ({
                          ...prev,
                          mainSection: { ...prev.mainSection, parentSheetCode: s.code, parentSheetLabel: s.label, parentWidthMm: w, parentHeightMm: h },
                        }));
                      }}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                    >
                      {sheetRates.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">
                      Ups Override ({calc.main.upsSuggested})
                    </label>
                    <input
                      disabled={readOnly}
                      type="number"
                      min={1}
                      placeholder={String(calc.main.upsSuggested)}
                      value={input.mainSection.upsOverride ?? ""}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          mainSection: {
                            ...prev.mainSection,
                            upsOverride: e.target.value ? Number(e.target.value) : null,
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">
                      Plates Override ({calc.main.autoPlates})
                    </label>
                    <input
                      disabled={readOnly || input.pressType === "DIGITAL"}
                      type="number"
                      min={0}
                      placeholder={String(calc.main.autoPlates)}
                      value={input.mainSection.plateCountOverride ?? ""}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          mainSection: {
                            ...prev.mainSection,
                            plateCountOverride:
                              e.target.value !== "" ? Math.max(0, Number(e.target.value)) : null,
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
                    />
                  </div>

                  {input.workCategory === "PAGE_WORKS" && (
                    <div>
                      <label className="block text-slate-600 mb-1">
                        Pages / Plate ({calc.main.pagesPerPlate})
                      </label>
                      <input
                        disabled={readOnly}
                        type="number"
                        min={1}
                        placeholder={String(calc.main.pagesPerPlate)}
                        value={input.mainSection.pagesPerPlateOverride ?? ""}
                        onChange={(e) =>
                          setInput((prev) => ({
                            ...prev,
                            mainSection: {
                              ...prev.mainSection,
                              pagesPerPlateOverride: e.target.value ? Number(e.target.value) : null,
                            },
                          }))
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-600 mb-1">Wastage %</label>
                    <input
                      disabled={readOnly}
                      type="number"
                      step="0.5"
                      min={0}
                      value={input.mainSection.wastagePercent}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          mainSection: {
                            ...prev.mainSection,
                            wastagePercent: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">Setup Sheets</label>
                    <input
                      disabled={readOnly}
                      type="number"
                      min={0}
                      value={input.mainSection.setupSheets}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          mainSection: {
                            ...prev.mainSection,
                            setupSheets: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">W (mm)</label>
                    <input
                      disabled={readOnly}
                      type="number"
                      min={1}
                      value={input.mainSection.trimWidthMm}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          mainSection: {
                            ...prev.mainSection,
                            trimWidthMm: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 mb-1">H (mm)</label>
                    <input
                      disabled={readOnly}
                      type="number"
                      min={1}
                      value={input.mainSection.trimHeightMm}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          mainSection: {
                            ...prev.mainSection,
                            trimHeightMm: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT 5 COLS: Familiar Paper-Style Breakdown Table */}
          <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-2">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Breakdown Summary
                </h2>
                <span className="text-[11px] font-mono text-slate-500">Br.</span>
              </div>

              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-semibold uppercase text-slate-400">
                    <th className="py-1 text-left">Item</th>
                    <th className="py-1 text-right">Qty</th>
                    <th className="py-1 text-right">Value (Br.)</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdownRow(
                    input.workCategory === "PAGE_WORKS" ? "Text Paper" : "Paper",
                    `${formatInt(calc.main.totalSheets)} sht`,
                    calc.autoPaperCost,
                    "paperCost"
                  )}
                  {calc.cover && (
                    <tr className="border-b border-slate-100">
                      <td className="py-1.5 text-[11px] text-slate-500 pl-3">
                        ↳ incl. Cover Paper
                      </td>
                      <td className="py-1.5 text-right font-mono text-[11px] text-slate-400">
                        {formatInt(calc.cover.totalSheets)} sht
                      </td>
                      <td className="py-1.5 text-right font-mono text-[11px] text-slate-500">
                        {formatMoney(calc.cover.paperCost, "")}
                      </td>
                    </tr>
                  )}
                  {input.pressType === "OFFSET" && (
                    <>
                      {breakdownRow(
                        "Plate",
                        `${calc.plateCountTotal} pl`,
                        calc.autoPlateCost,
                        "platePrepressCost"
                      )}
                      {breakdownRow(
                        "Make Ready",
                        `${calc.plateCountTotal}`,
                        calc.autoMakeReadyCost,
                        "makeReadyCost"
                      )}
                    </>
                  )}
                  {breakdownRow(
                    "Printing",
                    input.pressType === "OFFSET" ? `${calc.impressionsKTotal}k` : `${formatInt(calc.totalPrintRunSheets)}`,
                    calc.autoPrintingCost,
                    "printingCost"
                  )}
                  {breakdownRow(
                    "Finishing",
                    `${input.finishingSelections.length} sel`,
                    calc.autoFinishingCost,
                    "finishingCost"
                  )}
                  {calc.dieToolingCost > 0 &&
                    breakdownRow("Die Cutter", "1", calc.dieToolingCost)}
                  {calc.designCost > 0 &&
                    breakdownRow("Art Work", "1", calc.designCost)}
                  {calc.otherCost > 0 &&
                    breakdownRow("Others", "1", calc.otherCost)}
                </tbody>
              </table>

              <div className="border-t-2 border-slate-900 pt-3 space-y-2 text-sm">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Total Cost</span>
                  <span className="font-mono font-medium">
                    {formatMoney(calc.totalCost)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 flex items-center gap-1">
                    Margin / Markup %
                    {!canViewMargins && <Lock className="h-3 w-3 text-slate-400" />}
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={500}
                    disabled={!canViewMargins}
                    value={input.markupPercent}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        markupPercent: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-20 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs disabled:bg-slate-100"
                  />
                </div>

                <div className="flex justify-between text-slate-800">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold">
                    {formatMoney(calc.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>VAT (15% fixed)</span>
                  <span className="font-mono">{formatMoney(calc.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 border-t border-slate-200 pt-2">
                  <span>Grand Total</span>
                  <span className="font-mono text-blue-700">
                    {formatMoney(calc.grandTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Unit Price (ex. VAT)</span>
                  <span className="font-mono">{formatMoney(calc.unitPrice)}</span>
                </div>
              </div>

              {!readOnly && (
                <button
                  type="submit"
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {isEdit ? "Save Changes" : "Save Estimate"}
                </button>
              )}

              {existing &&
                (existing.status === "DRAFT" || existing.status === "REJECTED") && (
                  <button
                    type="button"
                    disabled={workflowLoading !== null}
                    onClick={() => runWorkflow("SUBMIT")}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    Submit for Management Approval
                  </button>
                )}

              {existing &&
                canViewMargins &&
                (existing.status === "PENDING_APPROVAL" ||
                  existing.status === "DRAFT") && (
                  <div className="border-t border-slate-200 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      Management Approval
                    </div>
                    <input
                      type="text"
                      placeholder="Optional approval note"
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={workflowLoading !== null}
                        onClick={() => runWorkflow("APPROVE")}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      {existing.status === "PENDING_APPROVAL" && (
                        <button
                          type="button"
                          disabled={workflowLoading !== null}
                          onClick={() => runWorkflow("REJECT")}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Return
                        </button>
                      )}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      </form>

      {/* Inline "+ New Client" Modal */}
      {showNewClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-base font-semibold text-slate-900">
                Add New Client
              </h2>
              <button
                type="button"
                onClick={() => setShowNewClient(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateClient} className="p-5 space-y-3">
              {ncErr && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {ncErr}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={ncName}
                  onChange={(e) => setNcName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={ncContact}
                    onChange={(e) => setNcContact(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone No.
                  </label>
                  <input
                    type="text"
                    value={ncPhone}
                    onChange={(e) => setNcPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  TIN No. (optional)
                </label>
                <input
                  type="text"
                  value={ncTin}
                  onChange={(e) => setNcTin(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewClient(false)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ncSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {ncSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save &amp; Select Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete Cost Estimate?"
        message={
          existing
            ? `Are you sure you want to delete "${existing.estimateNumber}" (${existing.jobTitle})? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Estimate"
        loading={deletingEstimate}
        onConfirm={confirmDeleteEstimate}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
}
