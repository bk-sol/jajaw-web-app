import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const updatePaperSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  gsm: z.number().int().min(20).max(1500).optional(),
  category: z.enum(["PAPER", "CARD", "BOARD", "STICKER", "NCR"]).optional(),
  pricePerSheet: z.number().min(0).optional(),
  sheetsPerReam: z.number().int().min(1).max(2000).optional(),
  defaultSheetSize: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updatePaperSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid paper update" },
        { status: 400 }
      );
    }

    const updated = await prisma.paperType.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({
      paper: { ...updated, pricePerSheet: Number(updated.pricePerSheet) },
    });
  } catch (error) {
    console.error("Update paper type error:", error);
    return NextResponse.json(
      { error: "Unable to update paper type." },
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
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await prisma.paperType.update({
    where: { id },
    data: { isActive: false },
  });
  return NextResponse.json({ ok: true });
}
