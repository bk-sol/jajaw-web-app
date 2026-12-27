import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { toUpperCode } from "@/lib/constants";

const createDeptSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "Department name must be at least 2 characters")
    .max(60),
  sortOrder: z.number().int().min(0).max(999).optional().default(100),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const departments = await prisma.departmentDefinition.findMany({
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
  });
  return NextResponse.json({ departments });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createDeptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid department data" },
        { status: 400 }
      );
    }

    const code = toUpperCode(parsed.data.label);
    if (!code) {
      return NextResponse.json(
        { error: "Department name must contain letters or numbers." },
        { status: 400 }
      );
    }

    const existing = await prisma.departmentDefinition.findUnique({
      where: { code },
    });
    if (existing) {
      return NextResponse.json(
        { error: `A department matching "${parsed.data.label}" already exists.` },
        { status: 409 }
      );
    }

    const department = await prisma.departmentDefinition.create({
      data: {
        code,
        label: parsed.data.label,
        sortOrder: parsed.data.sortOrder,
        isSystem: false,
        isActive: true,
      },
    });

    return NextResponse.json({ department }, { status: 201 });
  } catch (error) {
    console.error("Create department error:", error);
    return NextResponse.json(
      { error: "Unable to create department right now." },
      { status: 500 }
    );
  }
}
