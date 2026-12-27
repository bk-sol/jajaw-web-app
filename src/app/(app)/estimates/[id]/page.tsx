import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { PressType, WorkCategory } from "@/lib/constants";
import type { EstimatorInput, SheetSectionInput } from "@/lib/estimator";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";
import { EstimateBuilder } from "@/components/EstimateBuilder";

function normalizeLegacySection(raw: Record<string, unknown>): SheetSectionInput {
  return {
    paperTypeId: String(raw.paperTypeId ?? ""),
    paperLabel: String(raw.paperLabel ?? "Bond 80 GSM"),
    paperGsm: Number(raw.paperGsm ?? 80),
    sheetPrice: Number(raw.sheetPrice ?? 0),
    parentSheetCode: String(raw.parentSheetCode ?? "SHEET_64X90"),
    parentSheetLabel: String(raw.parentSheetLabel ?? "64 × 90 cm"),
    parentWidthMm: Number(raw.parentWidthMm ?? 640),
    parentHeightMm: Number(raw.parentHeightMm ?? 900),
    trimWidthMm: Number(raw.trimWidthMm ?? 210),
    trimHeightMm: Number(raw.trimHeightMm ?? 297),
    bleedMm: Number(raw.bleedMm ?? 3),
    color: String(raw.color ?? "Full Color"),
    sides: raw.sides === "1-Sided" ? "1-Sided" : "2-Sided",
    plateCountOverride:
      typeof raw.plateCountOverride === "number" ? raw.plateCountOverride : null,
    pagesPerPlateOverride:
      typeof raw.pagesPerPlateOverride === "number"
        ? raw.pagesPerPlateOverride
        : null,
    upsOverride: typeof raw.upsOverride === "number" ? raw.upsOverride : null,
    wastagePercent: Number(raw.wastagePercent ?? 5),
    setupSheets: Number(raw.setupSheets ?? 50),
    wastageOverride:
      typeof raw.wastageOverride === "number" ? raw.wastageOverride : null,
  };
}

export default async function EstimateDetailPage({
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
    return <AccessDeniedCard moduleName="Cost Estimate" />;
  }

  const { id } = await params;
  const [estimate, clients, rates, papers, presets] = await Promise.all([
    prisma.costEstimate.findUnique({
      where: { id },
      include: {
        createdBy: { select: { name: true } },
        approvedBy: { select: { name: true } },
      },
    }),
    prisma.client.findMany({
      orderBy: { companyName: "asc" },
      select: { id: true, clientCode: true, companyName: true },
    }),
    prisma.rateItem.findMany({
      where: { isActive: true, group: { not: "PAPER" } },
      orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
    }),
    prisma.paperType.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.dropdownOption.findMany({
      where: {
        isActive: true,
        fieldKey: {
          notIn: ["paperType", "paperTypeInner", "paperTypeCover", "binding"],
        },
      },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      select: { workCategory: true, fieldKey: true, label: true },
    }),
  ]);

  if (!estimate) notFound();

  const raw = JSON.parse(estimate.categorySpecs) as Record<string, unknown>;
  const normalizedInput: EstimatorInput = {
    ...(raw as unknown as EstimatorInput),
    mainSection: normalizeLegacySection(
      (raw.mainSection as Record<string, unknown>) ?? {}
    ),
    coverSection: raw.coverSection
      ? normalizeLegacySection(raw.coverSection as Record<string, unknown>)
      : undefined,
    overrides: {
      paperCost: null,
      platePrepressCost: null,
      makeReadyCost: null,
      printingCost: null,
      finishingCost: null,
      ...((raw.overrides as Record<string, number | null>) ?? {}),
    },
  };

  return (
    <EstimateBuilder
      clients={clients}
      rates={rates.map((r) => ({ ...r, rate: Number(r.rate) }))}
      papers={papers.map((p) => ({
        id: p.id,
        name: p.name,
        gsm: p.gsm,
        category: p.category,
        pricePerSheet: Number(p.pricePerSheet),
        sheetsPerReam: p.sheetsPerReam,
        defaultSheetSize: p.defaultSheetSize,
        notes: p.notes,
        isActive: p.isActive,
      }))}
      presets={presets}
      canViewMargins={session.permissions.canViewMargins}
      existing={{
        id: estimate.id,
        estimateNumber: estimate.estimateNumber,
        version: estimate.version,
        status: estimate.status,
        clientId: estimate.clientId,
        workCategory: estimate.workCategory as WorkCategory,
        pressType: estimate.pressType as PressType,
        jobTitle: estimate.jobTitle,
        notes: estimate.notes,
        approvalNote: estimate.approvalNote,
        approvedAt: estimate.approvedAt?.toISOString() ?? null,
        approvedByName: estimate.approvedBy?.name ?? null,
        createdByName: estimate.createdBy.name,
        input: normalizedInput,
      }}
    />
  );
}
