import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  WORK_CATEGORY_FIELDS,
  workCategorySchema,
} from "@/lib/constants";

const createPresetSchema = z.object({
  workCategory: workCategorySchema,
  fieldKey: z.string().trim().min(1),
  label: z.string().trim().min(1, "Option label is required").max(80),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("workCategory");

  const options = await prisma.dropdownOption.findMany({
    where: {
      isActive: true,
      ...(category ? { workCategory: category } : {}),
    },
    orderBy: [{ workCategory: "asc" }, { fieldKey: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
  });

  return NextResponse.json({ options });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createPresetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid preset data" },
        { status: 400 }
      );
    }

    const allowedFields = WORK_CATEGORY_FIELDS[parsed.data.workCategory];
    if (!allowedFields.includes(parsed.data.fieldKey)) {
      return NextResponse.json(
        { error: "Invalid field for this work category" },
        { status: 400 }
      );
    }

    const existing = await prisma.dropdownOption.findUnique({
      where: {
        workCategory_fieldKey_label: {
          workCategory: parsed.data.workCategory,
          fieldKey: parsed.data.fieldKey,
          label: parsed.data.label,
        },
      },
    });

    if (existing && existing.isActive) {
      return NextResponse.json(
        { error: `"${parsed.data.label}" already exists.` },
        { status: 409 }
      );
    }

    if (existing) {
      const reactivated = await prisma.dropdownOption.update({
        where: { id: existing.id },
        data: { isActive: true },
      });
      return NextResponse.json({ option: reactivated }, { status: 201 });
    }

    const count = await prisma.dropdownOption.count({
      where: {
        workCategory: parsed.data.workCategory,
        fieldKey: parsed.data.fieldKey,
      },
    });

    const created = await prisma.dropdownOption.create({
      data: {
        workCategory: parsed.data.workCategory,
        fieldKey: parsed.data.fieldKey,
        label: parsed.data.label,
        sortOrder: count,
        isActive: true,
      },
    });

    return NextResponse.json({ option: created }, { status: 201 });
  } catch (error) {
    console.error("Create preset error:", error);
    return NextResponse.json(
      { error: "Unable to add preset right now." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Preset id is required" }, { status: 400 });
  }

  const existing = await prisma.dropdownOption.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Preset not found" }, { status: 404 });
  }

  await prisma.dropdownOption.update({
    where: { id },
    data: { isActive: false },
  });

  return NextResponse.json({ ok: true });
}
