import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  FIXED_VAT_PERCENT,
  round2,
} from "@/lib/estimator";
import { generateNextEstimateNumber } from "@/lib/sequences";
import { serializeEstimate } from "@/lib/estimate-helpers";

const workflowSchema = z.object({
  action: z.enum(["SUBMIT", "APPROVE", "REJECT", "MARK_SENT", "REVISE"]),
  markupPercent: z.number().min(0).max(500).optional(),
  approvalNote: z.string().trim().max(500).optional().nullable(),
});

export async function POST(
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

    const body = await request.json();
    const parsed = workflowSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workflow action" },
        { status: 400 }
      );
    }

    const { action, markupPercent, approvalNote } = parsed.data;
    const canApprove = session.permissions.canViewMargins;

    if (action === "SUBMIT") {
      if (existing.status !== "DRAFT" && existing.status !== "REJECTED") {
        return NextResponse.json(
          { error: "Only Draft or Rejected estimates can be submitted for approval." },
          { status: 409 }
        );
      }
      const updated = await prisma.costEstimate.update({
        where: { id },
        data: { status: "PENDING_APPROVAL", approvalNote: null },
        include: {
          client: { select: { id: true, clientCode: true, companyName: true } },
          createdBy: { select: { id: true, name: true, username: true } },
          approvedBy: { select: { id: true, name: true, username: true } },
        },
      });
      return NextResponse.json({
        estimate: serializeEstimate(
          updated as unknown as Record<string, unknown>,
          canApprove
        ),
      });
    }

    if (action === "APPROVE") {
      if (!canApprove) {
        return NextResponse.json(
          { error: "Only Management can approve estimates or adjust markup." },
          { status: 403 }
        );
      }
      if (existing.status !== "PENDING_APPROVAL" && existing.status !== "DRAFT") {
        return NextResponse.json(
          { error: "Only Pending or Draft estimates can be approved." },
          { status: 409 }
        );
      }

      const nextMarkup =
        markupPercent !== undefined ? markupPercent : Number(existing.markupPercent);
      const totalCost = Number(existing.totalCost);
      const qty = Math.max(1, existing.quantityOrdered);
      const subtotal = round2(totalCost * (1 + nextMarkup / 100));
      const unitPrice = round2(subtotal / qty);
      const taxAmount = round2(subtotal * (FIXED_VAT_PERCENT / 100));
      const grandTotal = round2(subtotal + taxAmount);

      let nextSpecs = existing.categorySpecs;
      try {
        const parsedSpecs = JSON.parse(existing.categorySpecs);
        parsedSpecs.markupPercent = nextMarkup;
        nextSpecs = JSON.stringify(parsedSpecs);
      } catch {
        // leave as-is
      }

      const updated = await prisma.costEstimate.update({
        where: { id },
        data: {
          status: "APPROVED",
          approvedById: session.id,
          approvedAt: new Date(),
          approvalNote: approvalNote || null,
          markupPercent: nextMarkup,
          categorySpecs: nextSpecs,
          subtotal,
          unitPrice,
          taxPercent: FIXED_VAT_PERCENT,
          taxAmount,
          grandTotal,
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
          canApprove
        ),
      });
    }

    if (action === "REJECT") {
      if (!canApprove) {
        return NextResponse.json(
          { error: "Only Management can reject estimates." },
          { status: 403 }
        );
      }
      const updated = await prisma.costEstimate.update({
        where: { id },
        data: {
          status: "REJECTED",
          approvedById: session.id,
          approvedAt: new Date(),
          approvalNote: approvalNote || "Returned for revision",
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
          canApprove
        ),
      });
    }

    if (action === "MARK_SENT") {
      if (existing.status !== "APPROVED") {
        return NextResponse.json(
          { error: "Estimate must be Approved by Management before sending to client." },
          { status: 409 }
        );
      }
      const updated = await prisma.costEstimate.update({
        where: { id },
        data: { status: "SENT_TO_CLIENT" },
        include: {
          client: { select: { id: true, clientCode: true, companyName: true } },
          createdBy: { select: { id: true, name: true, username: true } },
          approvedBy: { select: { id: true, name: true, username: true } },
        },
      });
      return NextResponse.json({
        estimate: serializeEstimate(
          updated as unknown as Record<string, unknown>,
          canApprove
        ),
      });
    }

    // REVISE: clone into a new DRAFT version
    const newNumber = await generateNextEstimateNumber();
    const cloned = await prisma.costEstimate.create({
      data: {
        estimateNumber: newNumber,
        version: existing.version + 1,
        clientId: existing.clientId,
        createdById: session.id,
        workCategory: existing.workCategory,
        pressType: existing.pressType,
        jobTitle: `${existing.jobTitle} (Rev ${existing.version + 1})`,
        status: "DRAFT",
        paperType: existing.paperType,
        paperGsm: existing.paperGsm,
        parentSheetSize: existing.parentSheetSize,
        boardOrStockType: existing.boardOrStockType,
        grainDirection: existing.grainDirection,
        trimWidthMm: existing.trimWidthMm,
        trimHeightMm: existing.trimHeightMm,
        openWidthMm: existing.openWidthMm,
        openHeightMm: existing.openHeightMm,
        bleedMm: existing.bleedMm,
        sides: existing.sides,
        colorSpecFront: existing.colorSpecFront,
        colorSpecBack: existing.colorSpecBack,
        pantoneColors: existing.pantoneColors,
        plateCount: existing.plateCount,
        quantityOrdered: existing.quantityOrdered,
        upsPerSheet: existing.upsPerSheet,
        netSheets: existing.netSheets,
        wastagePercent: existing.wastagePercent,
        setupSheets: existing.setupSheets,
        wastageSheets: existing.wastageSheets,
        totalPrintRunSheets: existing.totalPrintRunSheets,
        finishingOptions: existing.finishingOptions,
        categorySpecs: existing.categorySpecs,
        currency: existing.currency,
        paperCost: existing.paperCost,
        platePrepressCost: existing.platePrepressCost,
        printingCost: existing.printingCost,
        finishingCost: existing.finishingCost,
        dieToolingCost: existing.dieToolingCost,
        designCost: existing.designCost,
        otherCost: existing.otherCost,
        totalCost: existing.totalCost,
        markupPercent: existing.markupPercent,
        unitPrice: existing.unitPrice,
        subtotal: existing.subtotal,
        taxPercent: existing.taxPercent,
        taxAmount: existing.taxAmount,
        grandTotal: existing.grandTotal,
        validUntil: existing.validUntil,
        notes: existing.notes,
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
          cloned as unknown as Record<string, unknown>,
          canApprove
        ),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Estimate workflow error:", error);
    return NextResponse.json(
      { error: "Unable to process workflow action." },
      { status: 500 }
    );
  }
}
