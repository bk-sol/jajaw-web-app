import { z } from "zod";
import { pressTypeSchema, workCategorySchema } from "./constants";

const sectionSchema = z.object({
  paperTypeId: z.string(),
  paperLabel: z.string(),
  paperGsm: z.number().min(0),
  sheetPrice: z.number().min(0),
  parentSheetCode: z.string(),
  parentSheetLabel: z.string(),
  parentWidthMm: z.number().min(0),
  parentHeightMm: z.number().min(0),
  trimWidthMm: z.number().min(0),
  trimHeightMm: z.number().min(0),
  bleedMm: z.number().min(0),
  color: z.string(),
  sides: z.enum(["1-Sided", "2-Sided"]),
  plateCountOverride: z.number().int().min(0).nullable(),
  pagesPerPlateOverride: z.number().int().min(1).nullable(),
  upsOverride: z.number().int().min(1).nullable(),
  wastagePercent: z.number().min(0).max(200),
  setupSheets: z.number().int().min(0),
  wastageOverride: z.number().int().min(0).nullable(),
});

const finishingSchema = z.object({
  code: z.string(),
  label: z.string(),
  unitType: z.string(),
  rate: z.number().min(0),
  overrideCost: z.number().min(0).nullable(),
});

export const estimatePayloadSchema = z.object({
  clientId: z.string().min(1, "Please select a client"),
  workCategory: workCategorySchema,
  pressType: pressTypeSchema,
  jobTitle: z.string().trim().min(2, "Job description is required").max(160),
  notes: z.string().trim().max(1500).optional().nullable(),
  validUntil: z.string().optional().nullable(),
  input: z.object({
    workCategory: workCategorySchema,
    pressType: pressTypeSchema,
    quantityOrdered: z.number().int().min(1, "Quantity must be at least 1"),
    sizeLabel: z.string().optional(),
    laminationLabel: z.string().optional(),
    mainSection: sectionSchema,
    coverSection: sectionSchema.optional(),
    numPages: z.number().int().min(2).optional(),
    bindingLabel: z.string().optional(),
    receiptType: z.string().optional(),
    startingNo: z.string().optional(),
    numLeavesPerPad: z.number().int().min(1).optional(),
    copiesPerSet: z.number().int().min(1).optional(),
    copyColors: z.string().optional(),
    subType: z.string().optional(),
    dieLineRef: z.string().optional(),
    labelRollSpec: z.string().optional(),
    glueSeamSpec: z.string().optional(),
    finishingSelections: z.array(finishingSchema),
    dieToolingCost: z.number().min(0),
    designCost: z.number().min(0),
    otherCost: z.number().min(0),
    markupPercent: z.number().min(0).max(500),
    overrides: z.object({
      paperCost: z.number().min(0).nullable(),
      platePrepressCost: z.number().min(0).nullable(),
      makeReadyCost: z.number().min(0).nullable(),
      printingCost: z.number().min(0).nullable(),
      finishingCost: z.number().min(0).nullable(),
    }),
  }),
});

export function serializeEstimate(
  row: Record<string, unknown>,
  includeCosts: boolean
) {
  const base: Record<string, unknown> = {
    id: row.id,
    estimateNumber: row.estimateNumber,
    version: row.version,
    clientId: row.clientId,
    createdById: row.createdById,
    approvedById: row.approvedById,
    approvedAt: row.approvedAt,
    approvalNote: row.approvalNote,
    workCategory: row.workCategory,
    pressType: row.pressType,
    jobTitle: row.jobTitle,
    status: row.status,
    paperType: row.paperType,
    paperGsm: row.paperGsm,
    parentSheetSize: row.parentSheetSize,
    trimWidthMm: row.trimWidthMm,
    trimHeightMm: row.trimHeightMm,
    bleedMm: row.bleedMm,
    sides: row.sides,
    colorSpecFront: row.colorSpecFront,
    plateCount: row.plateCount,
    quantityOrdered: row.quantityOrdered,
    upsPerSheet: row.upsPerSheet,
    netSheets: row.netSheets,
    wastagePercent: row.wastagePercent,
    setupSheets: row.setupSheets,
    wastageSheets: row.wastageSheets,
    totalPrintRunSheets: row.totalPrintRunSheets,
    finishingOptions: row.finishingOptions,
    categorySpecs: row.categorySpecs,
    currency: row.currency,
    unitPrice: Number(row.unitPrice ?? 0),
    subtotal: Number(row.subtotal ?? 0),
    taxPercent: Number(row.taxPercent ?? 15),
    taxAmount: Number(row.taxAmount ?? 0),
    grandTotal: Number(row.grandTotal ?? 0),
    validUntil: row.validUntil,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    client: row.client,
    createdBy: row.createdBy,
    approvedBy: row.approvedBy,
  };

  if (includeCosts) {
    base.paperCost = Number(row.paperCost ?? 0);
    base.platePrepressCost = Number(row.platePrepressCost ?? 0);
    base.printingCost = Number(row.printingCost ?? 0);
    base.finishingCost = Number(row.finishingCost ?? 0);
    base.dieToolingCost = Number(row.dieToolingCost ?? 0);
    base.designCost = Number(row.designCost ?? 0);
    base.otherCost = Number(row.otherCost ?? 0);
    base.totalCost = Number(row.totalCost ?? 0);
    base.markupPercent = Number(row.markupPercent ?? 0);
  }
  return base;
}
