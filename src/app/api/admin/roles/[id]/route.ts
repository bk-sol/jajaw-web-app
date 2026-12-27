import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const updateRoleSchema = z.object({
  label: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(200).optional().nullable(),
  isActive: z.boolean().optional(),
  canViewPricing: z.boolean().optional(),
  canViewMargins: z.boolean().optional(),
  canManageCommercial: z.boolean().optional(),
  canScheduleProduction: z.boolean().optional(),
  canLogProduction: z.boolean().optional(),
  canManageDeliveries: z.boolean().optional(),
  canManageAdmin: z.boolean().optional(),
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
    const existing = await prisma.roleDefinition.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid role update" },
        { status: 400 }
      );
    }

    if (existing.isSystem && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Built-in system roles cannot be deactivated." },
        { status: 400 }
      );
    }

    if (existing.code === "ADMIN_MANAGEMENT" && parsed.data.canManageAdmin === false) {
      return NextResponse.json(
        { error: "Management / Admin must keep admin access." },
        { status: 400 }
      );
    }

    const updated = await prisma.roleDefinition.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ role: updated });
  } catch (error) {
    console.error("Update role error:", error);
    return NextResponse.json(
      { error: "Unable to update role." },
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
  const existing = await prisma.roleDefinition.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Role not found" }, { status: 404 });
  }
  if (existing.isSystem) {
    return NextResponse.json(
      { error: "Built-in system roles cannot be deleted." },
      { status: 400 }
    );
  }

  const usersCount = await prisma.user.count({ where: { role: existing.code } });
  if (usersCount > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete "${existing.label}" because ${usersCount} staff account(s) still use it. Reassign them first or deactivate it.`,
      },
      { status: 409 }
    );
  }

  await prisma.roleDefinition.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
