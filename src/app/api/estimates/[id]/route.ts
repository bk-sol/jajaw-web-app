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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const row = await prisma.costEstimate.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, clientCode: true, companyName: true } },
      createdBy: { select: { id: true, name: true, username: true } },
      approvedBy: { select: { id: true, name: true, username: true } },
    },
  });

  if (!row) return NextResponse.json({ error: "Estimate not found" }, { status: 404 });

  return NextResponse.json({
    estimate: serializeEstimate(
      row as unknown as Record<string, unknown>,
      session.permissions.canViewMargins
    ),
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await params;
    const existing = await prisma.costEstimate.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Estimate not found" }, { status: 404 });
    }

    const canEditLocked = session.permissions.canViewMargins;
    if (
      !canEditLocked &&
      existing.status !== "DRAFT" &&
      existing.status !== "REJECTED"
    ) {
      return NextResponse.json(
        {
          error:
            "Only Draft or Rejected estimates can be edited. Create a revision instead.",
        },
        { status: 409 }
      );
    }

    const body = await request.json();
    const parsed = estimatePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid estimate data" },
        { status: 400 }
      );
    }

    const rateRows = await prisma.rateItem.findMany({ where: { isActive: true } });
    const rates: RateItemDTO[] = rateRows.map((r) => ({ ...r, rate: Number(r.rate) }));
    const standardMarkup = getRateValue(rates, "STANDARD_MARKUP_PCT", 30);

    const effectiveInput: EstimatorInput = {
      ...parsed.data.input,
      workCategory: parsed.data.workCategory,
      pressType: parsed.data.pressType,
      markupPercent: session.permissions.canViewMargins
        ? parsed.data.input.markupPercent
        : standardMarkup,
    };

    const calc = calculateEstimate(effectiveInput, rates);
    const main = effectiveInput.mainSection;

    const updated = await prisma.costEstimate.update({
      where: { id },
      data: {
        clientId: parsed.data.clientId,
        workCategory: parsed.data.workCategory,
        pressType: parsed.data.pressType,
        jobTitle: parsed.data.jobTitle,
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
        notes: parsed.data.notes || null,
        validUntil: parsed.data.validUntil
          ? new Date(parsed.data.validUntil)
          : existing.validUntil,
      },
      include: {
        client: { select: { id: true, clientCode: true, companyName: true } },
        createdBy: { select: { id: true, name: true, username: true } },
        approvedBy: { select: { id: true, name: true, username: true } },
      },
    });

    return NextResponse.json({
      estimate: serializeEstimate(
        updated as unknown as Record<string, unknown>,
        session.permissions.canViewMargins
      ),
    });
  } catch (error) {
    console.error("Update estimate error:", error);
    return NextResponse.json(
      { error: "Unable to update estimate." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.costEstimate.findUnique({
    where: { id },
    include: {
      _count: { select: { proformaLineItems: true, jobOrderItems: true } },
    },
  });
  if (!existing) {
    return NextResponse.json({ error: "Estimate not found" }, { status: 404 });
  }
  if (
    existing._count.proformaLineItems > 0 ||
    existing._count.jobOrderItems > 0
  ) {
    return NextResponse.json(
      { error: "Cannot delete an estimate already linked to a Proforma or Job Order." },
      { status: 409 }
    );
  }

  await prisma.costEstimate.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
