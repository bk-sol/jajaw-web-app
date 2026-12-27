import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  calculateEstimate,
  getRateValue,
  type EstimatorInput,
  type RateItemDTO,
} from "@/lib/estimator";
import {
  estimatePayloadSchema,
  serializeEstimate,
} from "@/lib/estimate-helpers";
import { generateNextEstimateNumber } from "@/lib/sequences";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId")?.trim() || undefined;
  const status = searchParams.get("status")?.trim() || undefined;
  const workCategory = searchParams.get("workCategory")?.trim() || undefined;

  const rows = await prisma.costEstimate.findMany({
    where: {
      ...(clientId ? { clientId } : {}),
      ...(status ? { status } : {}),
      ...(workCategory ? { workCategory } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      client: { select: { id: true, clientCode: true, companyName: true } },
      createdBy: { select: { id: true, name: true, username: true } },
      approvedBy: { select: { id: true, name: true, username: true } },
    },
  });

  const canSeeMargins = session.permissions.canViewMargins;
  return NextResponse.json({
    estimates: rows.map((r) =>
      serializeEstimate(r as unknown as Record<string, unknown>, canSeeMargins)
    ),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = estimatePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid estimate data" },
        { status: 400 }
      );
    }

    const client = await prisma.client.findUnique({
      where: { id: parsed.data.clientId },
    });
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const rateRows = await prisma.rateItem.findMany({ where: { isActive: true } });
    const rates: RateItemDTO[] = rateRows.map((r) => ({ ...r, rate: Number(r.rate) }));
    const standardMarkup = getRateValue(rates, "STANDARD_MARKUP_PCT", 30);

    // Sales operates on the Management-set standard markup; only Management (canViewMargins) may change markup!
    const effectiveInput: EstimatorInput = {
      ...parsed.data.input,
      workCategory: parsed.data.workCategory,
      pressType: parsed.data.pressType,
      markupPercent: session.permissions.canViewMargins
        ? parsed.data.input.markupPercent
        : standardMarkup,
    };

    const calc = calculateEstimate(effectiveInput, rates);
    const estimateNumber = await generateNextEstimateNumber();
    const main = effectiveInput.mainSection;

    const validitySetting = await prisma.appSetting.findUnique({
      where: { key: "proformaValidityDays" },
    });
    const validityDays = Number(validitySetting?.value ?? "15");
    const validUntilDate = parsed.data.validUntil
      ? new Date(parsed.data.validUntil)
      : new Date(Date.now() + validityDays * 86400000);

    const created = await prisma.costEstimate.create({
      data: {
        estimateNumber,
        version: 1,
        clientId: client.id,
        createdById: session.id,
        workCategory: parsed.data.workCategory,
        pressType: parsed.data.pressType,
        jobTitle: parsed.data.jobTitle,
        status: "DRAFT",
        paperType: main.paperLabel,
        paperGsm: main.paperGsm,
        parentSheetSize: main.parentSheetLabel,
        trimWidthMm: main.trimWidthMm,
        trimHeightMm: main.trimHeightMm,
        bleedMm: main.bleedMm,
        sides: main.sides,
        colorSpecFront: main.color,
        plateCount: calc.plateCountTotal,
        quantityOrdered: effectiveInput.quantityOrdered,
        upsPerSheet: calc.main.upsUsed,
        netSheets: calc.netSheets,
        wastagePercent: main.wastagePercent,
        setupSheets: main.setupSheets,
        wastageSheets: calc.wastageSheets,
        totalPrintRunSheets: calc.totalPrintRunSheets,
        finishingOptions: JSON.stringify(calc.finishingBreakdown),
        categorySpecs: JSON.stringify(effectiveInput),
        currency: "Br.",
        paperCost: calc.paperCost,
        platePrepressCost: calc.platePrepressCost,
        printingCost: calc.printingCost,
        finishingCost: calc.finishingCost,
        dieToolingCost: calc.dieToolingCost,
        designCost: calc.designCost,
        otherCost: calc.otherCost,
        totalCost: calc.totalCost,
        markupPercent: calc.markupPercent,
        unitPrice: calc.unitPrice,
        subtotal: calc.subtotal,
        taxPercent: calc.taxPercent,
        taxAmount: calc.taxAmount,
        grandTotal: calc.grandTotal,
        validUntil: validUntilDate,
        notes: parsed.data.notes || null,
      },
      include: {
        client: { select: { id: true, clientCode: true, companyName: true } },
        createdBy: { select: { id: true, name: true, username: true } },
        approvedBy: { select: { id: true, name: true, username: true } },
      },
    });

    return NextResponse.json(
      {
        estimate: serializeEstimate(
          created as unknown as Record<string, unknown>,
          session.permissions.canViewMargins
        ),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create estimate error:", error);
    return NextResponse.json(
      { error: "Unable to create cost estimate right now." },
      { status: 500 }
    );
  }
}
