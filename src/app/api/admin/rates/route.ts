import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { toUpperCode } from "@/lib/constants";

const updateRateSchema = z.object({
  id: z.string().min(1),
  rate: z.number().min(0, "Rate cannot be negative"),
  label: z.string().trim().min(1).max(120).optional(),
  metaJson: z.string().optional(),
});

const createRateSchema = z.object({
  group: z.enum(["PAPER", "FINISHING", "SHEET_SIZE"]),
  label: z.string().trim().min(2).max(100),
  unitType: z.enum(["PER_SHEET", "PER_PIECE", "PER_PAD", "FLAT_FEE", "COUNT"]),
  rate: z.number().min(0),
  metaJson: z.string().optional().default("{}"),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const allowed =
    session.permissions.canManageCommercial ||
    session.permissions.canViewPricing ||
    session.permissions.canManageAdmin;
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rates = await prisma.rateItem.findMany({
    where: { isActive: true },
    orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
  });

  return NextResponse.json({
    rates: rates.map((r) => ({ ...r, rate: Number(r.rate) })),
  });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = updateRateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid rate update" },
        { status: 400 }
      );
    }

    const updated = await prisma.rateItem.update({
      where: { id: parsed.data.id },
      data: {
        rate: parsed.data.rate,
        ...(parsed.data.label ? { label: parsed.data.label } : {}),
        ...(parsed.data.metaJson !== undefined
          ? { metaJson: parsed.data.metaJson }
          : {}),
      },
    });

    return NextResponse.json({
      rate: { ...updated, rate: Number(updated.rate) },
    });
  } catch (error) {
    console.error("Update rate error:", error);
    return NextResponse.json(
      { error: "Unable to update rate." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createRateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid rate data" },
        { status: 400 }
      );
    }

    const prefix =
      parsed.data.group === "PAPER"
        ? "PAPER_"
        : parsed.data.group === "FINISHING"
        ? "FIN_"
        : "SHEET_";
    const code = `${prefix}${toUpperCode(parsed.data.label)}`;

    const exists = await prisma.rateItem.findUnique({ where: { code } });
    if (exists) {
      return NextResponse.json(
        { error: `A rate item matching "${parsed.data.label}" already exists.` },
        { status: 409 }
      );
    }

    const count = await prisma.rateItem.count({
      where: { group: parsed.data.group },
    });

    const created = await prisma.rateItem.create({
      data: {
        group: parsed.data.group,
        code,
        label: parsed.data.label,
        unitType: parsed.data.unitType,
        rate: parsed.data.rate,
        metaJson: parsed.data.metaJson,
        sortOrder: (count + 1) * 10,
        isActive: true,
      },
    });

    return NextResponse.json(
      { rate: { ...created, rate: Number(created.rate) } },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create rate error:", error);
    return NextResponse.json(
      { error: "Unable to create rate item." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Rate item id is required" }, { status: 400 });
  }

  const existing = await prisma.rateItem.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Rate item not found" }, { status: 404 });
  }

  await prisma.rateItem.update({
    where: { id },
    data: { isActive: false },
  });

  return NextResponse.json({ ok: true });
}
