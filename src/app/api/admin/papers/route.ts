import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const createPaperSchema = z.object({
  name: z.string().trim().min(2, "Paper name is required").max(100),
  gsm: z.number().int().min(20).max(1500),
  category: z.enum(["PAPER", "CARD", "BOARD", "STICKER", "NCR"]).default("PAPER"),
  pricePerSheet: z.number().min(0),
  sheetsPerReam: z.number().int().min(1).max(2000).default(500),
  defaultSheetSize: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const allowed =
    session.permissions.canManageAdmin ||
    session.permissions.canManageCommercial ||
    session.permissions.canViewPricing;
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const papers = await prisma.paperType.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({
    papers: papers.map((p) => ({
      ...p,
      pricePerSheet: Number(p.pricePerSheet),
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createPaperSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid paper data" },
        { status: 400 }
      );
    }

    const exists = await prisma.paperType.findUnique({
      where: { name: parsed.data.name },
    });
    if (exists && exists.isActive) {
      return NextResponse.json(
        { error: `"${parsed.data.name}" already exists.` },
        { status: 409 }
      );
    }

    if (exists) {
      const reactivated = await prisma.paperType.update({
        where: { id: exists.id },
        data: { ...parsed.data, isActive: true },
      });
      return NextResponse.json(
        { paper: { ...reactivated, pricePerSheet: Number(reactivated.pricePerSheet) } },
        { status: 201 }
      );
    }

    const count = await prisma.paperType.count();
    const created = await prisma.paperType.create({
      data: {
        name: parsed.data.name,
        gsm: parsed.data.gsm,
        category: parsed.data.category,
        pricePerSheet: parsed.data.pricePerSheet,
        sheetsPerReam: parsed.data.sheetsPerReam,
        defaultSheetSize: parsed.data.defaultSheetSize || null,
        notes: parsed.data.notes || null,
        sortOrder: (count + 1) * 10,
        isActive: true,
      },
    });

    return NextResponse.json(
      { paper: { ...created, pricePerSheet: Number(created.pricePerSheet) } },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create paper type error:", error);
    return NextResponse.json(
      { error: "Unable to add paper type." },
      { status: 500 }
    );
  }
}
