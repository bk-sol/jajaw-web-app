import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const updateStatusSchema = z.object({
  status: z.enum(["DRAFT", "ISSUED", "ACCEPTED", "CANCELLED"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updated = await prisma.proformaInvoice.update({
    where: { id },
    data: { status: parsed.data.status },
  });

  return NextResponse.json({
    proforma: {
      ...updated,
      subtotal: Number(updated.subtotal),
      taxPercent: Number(updated.taxPercent),
      taxAmount: Number(updated.taxAmount),
      grandTotal: Number(updated.grandTotal),
    },
  });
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
  const existing = await prisma.proformaInvoice.findUnique({
    where: { id },
    include: { _count: { select: { jobOrders: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Proforma not found" }, { status: 404 });
  }
  if (existing._count.jobOrders > 0) {
    return NextResponse.json(
      { error: "Cannot delete a Proforma already linked to a Job Order." },
      { status: 409 }
    );
  }

  await prisma.proformaInvoice.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
