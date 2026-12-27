import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const updateDeptSchema = z.object({
  label: z.string().trim().min(2).max(60).optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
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
    const existing = await prisma.departmentDefinition.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateDeptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid department update" },
        { status: 400 }
      );
    }

    if (existing.isSystem && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Built-in system departments cannot be deactivated." },
        { status: 400 }
      );
    }

    const updated = await prisma.departmentDefinition.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ department: updated });
  } catch (error) {
    console.error("Update department error:", error);
    return NextResponse.json(
      { error: "Unable to update department." },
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
  const existing = await prisma.departmentDefinition.findUnique({
    where: { id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Department not found" }, { status: 404 });
  }
  if (existing.isSystem) {
    return NextResponse.json(
      { error: "Built-in system departments cannot be deleted." },
      { status: 400 }
    );
  }

  const [userCount, logCount] = await Promise.all([
    prisma.user.count({ where: { department: existing.code } }),
    prisma.departmentLog.count({ where: { department: existing.code } }),
  ]);

  if (userCount > 0 || logCount > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete "${existing.label}" because it is referenced by ${userCount} staff account(s) or ${logCount} log(s).`,
      },
      { status: 409 }
    );
  }

  await prisma.departmentDefinition.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
