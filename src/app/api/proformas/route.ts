import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { FIXED_VAT_PERCENT, round2 } from "@/lib/estimator";
import { generateNextProformaNumber } from "@/lib/sequences";

const createProformaSchema = z.object({
  clientId: z.string().min(1, "Please select a client"),
  estimateIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one approved estimate"),
  notes: z.string().trim().max(1000).optional().nullable(),
  termsAndConditions: z.string().trim().max(1500).optional().nullable(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const proformas = await prisma.proformaInvoice.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      client: { select: { id: true, clientCode: true, companyName: true } },
      issuedBy: { select: { name: true } },
      lineItems: true,
    },
  });

  return NextResponse.json({
    proformas: proformas.map((p) => ({
      ...p,
      subtotal: Number(p.subtotal),
      taxPercent: Number(p.taxPercent),
      taxAmount: Number(p.taxAmount),
      grandTotal: Number(p.grandTotal),
      lineItems: p.lineItems.map((li) => ({
        ...li,
        unitPrice: Number(li.unitPrice),
        lineTotal: Number(li.lineTotal),
      })),
    })),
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
    const parsed = createProformaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid proforma data" },
        { status: 400 }
      );
    }

    const uniqueIds = Array.from(new Set(parsed.data.estimateIds));
    const estimates = await prisma.costEstimate.findMany({
      where: { id: { in: uniqueIds } },
    });

    if (estimates.length !== uniqueIds.length) {
      return NextResponse.json(
        { error: "One or more selected estimates were not found." },
        { status: 404 }
      );
    }

    const wrongClient = estimates.find((e) => e.clientId !== parsed.data.clientId);
    if (wrongClient) {
      return NextResponse.json(
        { error: "All estimates on a Proforma must belong to the same client." },
        { status: 400 }
      );
    }

    const unapproved = estimates.find(
      (e) => e.status !== "APPROVED" && e.status !== "SENT_TO_CLIENT"
    );
    if (unapproved) {
      return NextResponse.json(
        {
          error: `Estimate ${unapproved.estimateNumber} must be Approved by Management before adding it to a Proforma Invoice.`,
        },
        { status: 409 }
      );
    }

    const validitySetting = await prisma.appSetting.findUnique({
      where: { key: "proformaValidityDays" },
    });
    const validityDays = Math.max(1, Number(validitySetting?.value ?? "15"));
    const issueDate = new Date();
    const dueDate = new Date(issueDate.getTime() + validityDays * 86400000);

    const lineItemsData = estimates.map((e) => {
      const subtotalLine = round2(Number(e.subtotal));
      const qty = Math.max(1, e.quantityOrdered);
      return {
        estimateId: e.id,
        workCategory: e.workCategory,
        description: `${e.jobTitle} (${e.estimateNumber})`,
        quantity: qty,
        unitPrice: round2(subtotalLine / qty),
        lineTotal: subtotalLine,
      };
    });

    const subtotal = round2(
      lineItemsData.reduce((sum, li) => sum + li.lineTotal, 0)
    );
    const taxAmount = round2(subtotal * (FIXED_VAT_PERCENT / 100));
    const grandTotal = round2(subtotal + taxAmount);

    const proformaNumber = await generateNextProformaNumber();

    const created = await prisma.proformaInvoice.create({
      data: {
        proformaNumber,
        clientId: parsed.data.clientId,
        issuedById: session.id,
        issueDate,
        dueDate,
        status: "ISSUED",
        currency: "Br.",
        subtotal,
        taxPercent: FIXED_VAT_PERCENT,
        taxAmount,
        grandTotal,
        notes: parsed.data.notes || null,
        termsAndConditions:
          parsed.data.termsAndConditions ||
          `Validity: ${validityDays} days from issue date. Production begins upon Purchase Order (PO) or Advance Payment confirmation.`,
        lineItems: { create: lineItemsData },
      },
      include: {
        client: { select: { id: true, clientCode: true, companyName: true } },
        lineItems: true,
      },
    });

    return NextResponse.json(
      {
        proforma: {
          ...created,
          subtotal: Number(created.subtotal),
          taxPercent: Number(created.taxPercent),
          taxAmount: Number(created.taxAmount),
          grandTotal: Number(created.grandTotal),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create proforma error:", error);
    return NextResponse.json(
      { error: "Unable to create proforma invoice." },
      { status: 500 }
    );
  }
}
