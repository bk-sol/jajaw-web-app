import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { toUpperCode } from "@/lib/constants";

const createRoleSchema = z.object({
  label: z.string().trim().min(2, "Role name must be at least 2 characters").max(60),
  description: z.string().trim().max(200).optional().nullable(),
  canViewPricing: z.boolean().optional().default(false),
  canViewMargins: z.boolean().optional().default(false),
  canManageCommercial: z.boolean().optional().default(false),
  canScheduleProduction: z.boolean().optional().default(false),
  canLogProduction: z.boolean().optional().default(false),
  canManageDeliveries: z.boolean().optional().default(false),
  canManageAdmin: z.boolean().optional().default(false),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const roles = await prisma.roleDefinition.findMany({
    orderBy: [{ isSystem: "desc" }, { label: "asc" }],
  });
  return NextResponse.json({ roles });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid role data" },
        { status: 400 }
      );
    }

    const code = toUpperCode(parsed.data.label);
    if (!code) {
      return NextResponse.json(
        { error: "Role name must contain letters or numbers." },
        { status: 400 }
      );
    }

    const existing = await prisma.roleDefinition.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json(
        { error: `A role matching "${parsed.data.label}" already exists.` },
        { status: 409 }
      );
    }

    const role = await prisma.roleDefinition.create({
      data: {
        code,
        label: parsed.data.label,
        description: parsed.data.description?.trim() || null,
        isSystem: false,
        isActive: true,
        canViewPricing: parsed.data.canViewPricing,
        canViewMargins: parsed.data.canViewMargins,
        canManageCommercial: parsed.data.canManageCommercial,
        canScheduleProduction: parsed.data.canScheduleProduction,
        canLogProduction: parsed.data.canLogProduction,
        canManageDeliveries: parsed.data.canManageDeliveries,
        canManageAdmin: parsed.data.canManageAdmin,
      },
    });

    return NextResponse.json({ role }, { status: 201 });
  } catch (error) {
    console.error("Create role error:", error);
    return NextResponse.json(
      { error: "Unable to create role right now." },
      { status: 500 }
    );
  }
}
