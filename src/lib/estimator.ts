import type { PressType, WorkCategory } from "./constants";

export interface RateItemDTO {
  id: string;
  group: string;
  code: string;
  label: string;
  unitType: string;
  rate: number;
  metaJson: string;
  sortOrder: number;
  isActive: boolean;
}

export interface PaperTypeDTO {
  id: string;
  name: string;
  gsm: number;
  category: string;
  pricePerSheet: number;
  sheetsPerReam: number;
  defaultSheetSize: string | null;
  notes: string | null;
  isActive: boolean;
}

export interface SheetSectionInput {
  paperTypeId: string;
  paperLabel: string;
  paperGsm: number;
  sheetPrice: number; // Br. per parent sheet
  parentSheetCode: string;
  parentSheetLabel: string;
  parentWidthMm: number;
  parentHeightMm: number;
  trimWidthMm: number;
  trimHeightMm: number;
  bleedMm: number;
  color: string; // "Full Color" | "Black & White" | "2-Color"
  sides: "1-Sided" | "2-Sided";
  plateCountOverride: number | null; // null = auto-calculated accurately!
  pagesPerPlateOverride: number | null; // PAGE_WORKS signature size (e.g. A5=8, A4=4)
  upsOverride: number | null;
  wastagePercent: number;
  setupSheets: number;
  wastageOverride: number | null;
}

export interface FinishingLineSelection {
  code: string;
  label: string;
  unitType: string;
  rate: number;
  overrideCost: number | null;
}

export interface EstimatorOverrides {
  paperCost: number | null;
  platePrepressCost: number | null;
  makeReadyCost: number | null;
  printingCost: number | null;
  finishingCost: number | null;
}

export interface EstimatorInput {
  workCategory: WorkCategory;
  pressType: PressType;
  quantityOrdered: number; // For RECEIPTS, always No. of Pads
  sizeLabel?: string; // e.g. "A5", "A4", "A3", "Custom"
  laminationLabel?: string;
  mainSection: SheetSectionInput;
  coverSection?: SheetSectionInput;
  numPages?: number; // Page Works inside/text page count
  bindingLabel?: string;
  // Receipts specifics
  receiptType?: string;
  startingNo?: string;
  numLeavesPerPad?: number;
  copiesPerSet?: number;
  copyColors?: string;
  // Other specifics
  subType?: string;
  dieLineRef?: string;
  labelRollSpec?: string;
  glueSeamSpec?: string;
  // Finishing + extras
  finishingSelections: FinishingLineSelection[];
  dieToolingCost: number;
  designCost: number;
  otherCost: number;
  markupPercent: number;
  overrides: EstimatorOverrides;
}

export interface SectionCalcResult {
  upsSuggested: number;
  upsUsed: number;
  pagesPerPlate: number;
  signatures: number;
  autoPlates: number;
  platesUsed: number;
  netSheets: number;
  wastageSheets: number;
  totalSheets: number;
  impressionsK: number; // in thousands
  paperCost: number;
  plateCost: number;
  makeReadyCost: number;
  printingCost: number;
}

export interface FinishingCalcLine extends FinishingLineSelection {
  autoCost: number;
  finalCost: number;
  isOverridden: boolean;
}

export interface EstimatorResult {
  main: SectionCalcResult;
  cover: SectionCalcResult | null;
  receiptEndingNo: string | null;
  receiptTotalSets: number;
  netSheets: number;
  wastageSheets: number;
  totalPrintRunSheets: number;
  plateCountTotal: number;
  impressionsKTotal: number;
  autoPaperCost: number;
  autoPlateCost: number;
  autoMakeReadyCost: number;
  autoPrintingCost: number;
  autoFinishingCost: number;
  finishingBreakdown: FinishingCalcLine[];
  paperCost: number;
  platePrepressCost: number;
  makeReadyCost: number;
  printingCost: number;
  finishingCost: number;
  dieToolingCost: number;
  designCost: number;
  otherCost: number;
  totalCost: number;
  markupPercent: number;
  subtotal: number;
  unitPrice: number;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
}

export const FIXED_VAT_PERCENT = 15;

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

/** Maps color preset label to number of ink colors / plates per side. */
export function getColorCount(colorLabel: string): number {
  const c = (colorLabel || "").toLowerCase();
  if (c.includes("black") || c.includes("b&w") || c.includes("1-color") || c.includes("mono")) {
    return 1;
  }
  if (c.includes("2-color") || c.includes("two") || c.includes("mixed")) {
    return 2;
  }
  return 4; // Full Color (CMYK)
}

/** Default pages per plate side for Offset booklet signatures (matches Jajaw's real sheet: A5 -> 8, giving 24 plates on 32pg A5!). */
export function suggestPagesPerPlate(trimWidthMm: number, trimHeightMm: number): number {
  const area = trimWidthMm * trimHeightMm;
  if (area <= 0) return 4;
  if (area <= 18000) return 16; // A6 and smaller
  if (area <= 36000) return 8;  // A5 (~31,080 mm²) -> 32pg / (8*2) = 2 forms -> 16 text + 8 cover = 24 plates!
  if (area <= 72000) return 4;  // A4 (~62,370 mm²) -> 4 pages per plate side
  return 2;                     // A3 and larger
}

export function suggestUpsPerSheet(
  parentWidthMm: number,
  parentHeightMm: number,
  trimWidthMm: number,
  trimHeightMm: number,
  bleedMm = 3,
  gripperMm = 10
): number {
  if (
    parentWidthMm <= 0 ||
    parentHeightMm <= 0 ||
    trimWidthMm <= 0 ||
    trimHeightMm <= 0
  ) {
    return 1;
  }
  const usableW = Math.max(0, parentWidthMm - gripperMm);
  const usableH = Math.max(0, parentHeightMm - gripperMm);
  const pieceW = trimWidthMm + bleedMm * 2;
  const pieceH = trimHeightMm + bleedMm * 2;
  if (pieceW <= 0 || pieceH <= 0) return 1;

  const fitNormal = Math.floor(usableW / pieceW) * Math.floor(usableH / pieceH);
  const fitRotated = Math.floor(usableW / pieceH) * Math.floor(usableH / pieceW);
  return Math.max(1, fitNormal, fitRotated);
}

export function calcEndingSerial(
  startingNo: string | undefined,
  totalSets: number
): string | null {
  const raw = (startingNo ?? "").trim();
  if (!raw || totalSets <= 0) return null;
  const match = raw.match(/^(.*?)(\d+)$/);
  if (!match) return null;
  const prefix = match[1];
  const digits = match[2];
  const startNum = parseInt(digits, 10);
  const endNum = startNum + totalSets - 1;
  return `${prefix}${String(endNum).padStart(digits.length, "0")}`;
}

export function getRateValue(
  rates: RateItemDTO[],
  code: string,
  fallback = 0
): number {
  const found = rates.find((r) => r.code === code && r.isActive);
  return found ? Number(found.rate) : fallback;
}

function calcSection({
  section,
  requiredPieces,
  pressType,
  rates,
  gripperMm,
  isPageWorksText,
  numPages,
  quantityOrdered,
}: {
  section: SheetSectionInput;
  requiredPieces: number;
  pressType: PressType;
  rates: RateItemDTO[];
  gripperMm: number;
  isPageWorksText: boolean;
  numPages: number;
  quantityOrdered: number;
}): SectionCalcResult {
  const upsSuggested = suggestUpsPerSheet(
    section.parentWidthMm,
    section.parentHeightMm,
    section.trimWidthMm,
    section.trimHeightMm,
    section.bleedMm,
    gripperMm
  );
  const upsUsed = Math.max(1, section.upsOverride ?? upsSuggested);

  const colorsPerSide = getColorCount(section.color);
  const sideFactor = section.sides === "2-Sided" ? 2 : 1;

  // Accurate Offset Plate Calculation (matches Jajaw's real Breakdown Analysis sheet!)
  const pagesPerPlate =
    section.pagesPerPlateOverride ??
    suggestPagesPerPlate(section.trimWidthMm, section.trimHeightMm);
  const signatures = isPageWorksText
    ? Math.max(1, Math.ceil(Math.max(2, numPages) / (pagesPerPlate * sideFactor)))
    : 1;

  const autoPlates =
    pressType === "OFFSET" ? signatures * colorsPerSide * sideFactor : 0;
  const platesUsed =
    pressType === "OFFSET"
      ? section.plateCountOverride !== null && section.plateCountOverride >= 0
        ? Math.round(section.plateCountOverride)
        : autoPlates
      : 0;

  // Sheet calculation
  const netSheets = Math.max(0, Math.ceil(Math.max(0, requiredPieces) / upsUsed));
  const autoWastage =
    netSheets > 0
      ? Math.ceil(netSheets * (Math.max(0, section.wastagePercent) / 100)) +
        Math.max(0, section.setupSheets)
      : 0;
  const wastageSheets =
    section.wastageOverride !== null && section.wastageOverride >= 0
      ? Math.round(section.wastageOverride)
      : autoWastage;
  const totalSheets = netSheets + wastageSheets;

  const paperCost = round2(totalSheets * Math.max(0, section.sheetPrice));

  let plateCost = 0;
  let makeReadyCost = 0;
  let printingCost = 0;
  let impressionsK = 0;

  if (pressType === "OFFSET") {
    const plateRate = getRateValue(rates, "CTP_PLATE_RATE", 220);
    const makeReadyRate = getRateValue(rates, "MAKE_READY_PER_PLATE", 125);
    const runPer1000 = getRateValue(rates, "OFFSET_RUN_PER_1000", 75);
    const minRunFee = getRateValue(rates, "OFFSET_MIN_RUN_FEE", 1000);

    plateCost = round2(platesUsed * plateRate);
    makeReadyCost = round2(platesUsed * makeReadyRate);

    // Plate impressions (thousands):
    // For Page Works (matching Jajaw's real sheet: 24 plates * 10,000 copies = 240k!), use quantityOrdered * platesUsed.
    // For flat jobs (Single Print / Receipts / Other), each sheet goes through (colors * sides) plates.
    const rawImpressions = isPageWorksText
      ? Math.max(0, quantityOrdered) * platesUsed
      : totalSheets * platesUsed;
    impressionsK = Math.ceil(rawImpressions / 1000);
    printingCost =
      impressionsK > 0
        ? round2(Math.max(minRunFee, impressionsK * runPer1000))
        : 0;
  } else {
    const isBw = colorsPerSide === 1;
    const isTwoSided = section.sides === "2-Sided";
    const rateCode = isBw
      ? isTwoSided
        ? "DIGITAL_BW_2S"
        : "DIGITAL_BW_1S"
      : isTwoSided
      ? "DIGITAL_COLOR_2S"
      : "DIGITAL_COLOR_1S";
    const clickRate = getRateValue(rates, rateCode, isBw ? 6 : 25);
    impressionsK = round2(totalSheets / 1000);
    printingCost = round2(totalSheets * clickRate);
  }

  return {
    upsSuggested,
    upsUsed,
    pagesPerPlate,
    signatures,
    autoPlates,
    platesUsed,
    netSheets,
    wastageSheets,
    totalSheets,
    impressionsK,
    paperCost,
    plateCost,
    makeReadyCost,
    printingCost,
  };
}

export function calculateEstimate(
  input: EstimatorInput,
  rates: RateItemDTO[]
): EstimatorResult {
  const qty = Math.max(0, Math.round(Number(input.quantityOrdered) || 0));
  const gripperMm = getRateValue(rates, "GRIPPER_MARGIN_MM", 10);
  const numPages = Math.max(2, Math.round(Number(input.numPages) || 4));

  let mainRequiredPieces = qty;
  let receiptTotalSets = 0;
  let receiptEndingNo: string | null = null;

  if (input.workCategory === "PAGE_WORKS") {
    const leavesPerBook = Math.ceil(numPages / 2);
    mainRequiredPieces = qty * leavesPerBook;
  } else if (input.workCategory === "RECEIPTS") {
    const leavesPerPad = Math.max(
      1,
      Math.round(Number(input.numLeavesPerPad) || 50)
    );
    const plies = Math.max(1, Math.round(Number(input.copiesPerSet) || 2));
    receiptTotalSets = qty * leavesPerPad;
    mainRequiredPieces = receiptTotalSets * plies;
    receiptEndingNo = calcEndingSerial(input.startingNo, receiptTotalSets);
  }

  const main = calcSection({
    section: input.mainSection,
    requiredPieces: mainRequiredPieces,
    pressType: input.pressType,
    rates,
    gripperMm,
    isPageWorksText: input.workCategory === "PAGE_WORKS",
    numPages,
    quantityOrdered: qty,
  });

  let cover: SectionCalcResult | null = null;
  if (input.workCategory === "PAGE_WORKS" && input.coverSection) {
    // Cover is 1 spread per book (folded), plates = colorsFront + colorsBack (e.g. 8 for full/full)
    cover = calcSection({
      section: input.coverSection,
      requiredPieces: qty,
      pressType: input.pressType,
      rates,
      gripperMm,
      isPageWorksText: false,
      numPages: 4,
      quantityOrdered: qty,
    });
    // Adjust cover impressionsK for Page Works consistency (qty * cover plates)
    if (input.pressType === "OFFSET") {
      const runPer1000 = getRateValue(rates, "OFFSET_RUN_PER_1000", 75);
      const minRunFee = getRateValue(rates, "OFFSET_MIN_RUN_FEE", 1000);
      cover.impressionsK = Math.ceil((qty * cover.platesUsed) / 1000);
      cover.printingCost =
        cover.impressionsK > 0
          ? round2(Math.max(minRunFee, cover.impressionsK * runPer1000))
          : 0;
    }
  }

  const netSheets = main.netSheets + (cover?.netSheets ?? 0);
  const wastageSheets = main.wastageSheets + (cover?.wastageSheets ?? 0);
  const totalPrintRunSheets = main.totalSheets + (cover?.totalSheets ?? 0);
  const plateCountTotal = main.platesUsed + (cover?.platesUsed ?? 0);
  const impressionsKTotal = main.impressionsK + (cover?.impressionsK ?? 0);

  const autoPaperCost = round2(main.paperCost + (cover?.paperCost ?? 0));
  const autoPlateCost = round2(main.plateCost + (cover?.plateCost ?? 0));
  const autoMakeReadyCost = round2(
    main.makeReadyCost + (cover?.makeReadyCost ?? 0)
  );
  const autoPrintingCost = round2(main.printingCost + (cover?.printingCost ?? 0));

  const finishingBreakdown: FinishingCalcLine[] = input.finishingSelections.map(
    (sel) => {
      let autoCost = 0;
      if (sel.unitType === "FLAT_FEE") {
        autoCost = sel.rate;
      } else if (sel.unitType === "PER_SHEET") {
        const sheetsBasis =
          input.workCategory === "PAGE_WORKS" &&
          cover &&
          sel.code.startsWith("FIN_LAM")
            ? cover.totalSheets
            : totalPrintRunSheets;
        autoCost = sheetsBasis * sel.rate;
      } else if (sel.unitType === "PER_PAD") {
        autoCost = qty * sel.rate;
      } else {
        autoCost = qty * sel.rate;
      }
      autoCost = round2(autoCost);
      const isOverridden = sel.overrideCost !== null && sel.overrideCost >= 0;
      const finalCost = isOverridden ? round2(sel.overrideCost!) : autoCost;
      return { ...sel, autoCost, finalCost, isOverridden };
    }
  );

  const autoFinishingCost = round2(
    finishingBreakdown.reduce((sum, f) => sum + f.finalCost, 0)
  );

  const paperCost =
    input.overrides.paperCost !== null && input.overrides.paperCost >= 0
      ? round2(input.overrides.paperCost)
      : autoPaperCost;
  const platePrepressCost =
    input.overrides.platePrepressCost !== null &&
    input.overrides.platePrepressCost >= 0
      ? round2(input.overrides.platePrepressCost)
      : autoPlateCost;
  const makeReadyCost =
    input.overrides.makeReadyCost !== null && input.overrides.makeReadyCost >= 0
      ? round2(input.overrides.makeReadyCost)
      : autoMakeReadyCost;
  const printingCost =
    input.overrides.printingCost !== null && input.overrides.printingCost >= 0
      ? round2(input.overrides.printingCost)
      : autoPrintingCost;
  const finishingCost =
    input.overrides.finishingCost !== null &&
    input.overrides.finishingCost >= 0
      ? round2(input.overrides.finishingCost)
      : autoFinishingCost;

  const dieToolingCost = round2(Math.max(0, Number(input.dieToolingCost) || 0));
  const designCost = round2(Math.max(0, Number(input.designCost) || 0));
  const otherCost = round2(Math.max(0, Number(input.otherCost) || 0));

  const totalCost = round2(
    paperCost +
      platePrepressCost +
      makeReadyCost +
      printingCost +
      finishingCost +
      dieToolingCost +
      designCost +
      otherCost
  );

  const markupPercent = round2(Math.max(0, Number(input.markupPercent) || 0));
  const subtotal = round2(totalCost * (1 + markupPercent / 100));
  const unitPrice = qty > 0 ? round2(subtotal / qty) : 0;
  const taxAmount = round2(subtotal * (FIXED_VAT_PERCENT / 100));
  const grandTotal = round2(subtotal + taxAmount);

  return {
    main,
    cover,
    receiptEndingNo,
    receiptTotalSets,
    netSheets,
    wastageSheets,
    totalPrintRunSheets,
    plateCountTotal,
    impressionsKTotal,
    autoPaperCost,
    autoPlateCost,
    autoMakeReadyCost,
    autoPrintingCost,
    autoFinishingCost,
    finishingBreakdown,
    paperCost,
    platePrepressCost,
    makeReadyCost,
    printingCost,
    finishingCost,
    dieToolingCost,
    designCost,
    otherCost,
    totalCost,
    markupPercent,
    subtotal,
    unitPrice,
    taxPercent: FIXED_VAT_PERCENT,
    taxAmount,
    grandTotal,
  };
}
