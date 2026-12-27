import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";

const updateUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.string().trim().min(1).optional(),
  department: z.string().trim().nullable().optional(),
  newPassword: z
    .string()
    .min(4, "Password must be at least 4 characters")
    .max(128)
    .optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { id } = await params;
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update data" },
        { status: 400 }
      );
    }

    if (id === session.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own account." },
        { status: 400 }
      );
    }

    const nextRoleCode = parsed.data.role ?? existing.role;
    const roleDef = await prisma.roleDefinition.findUnique({
      where: { code: nextRoleCode },
    });
    if (!roleDef || !roleDef.isActive) {
      return NextResponse.json(
        { error: "Selected role does not exist or is inactive." },
        { status: 400 }
      );
    }

    if (id === session.id && !roleDef.canManageAdmin) {
      return NextResponse.json(
        { error: "You cannot remove Admin access from your own account." },
        { status: 400 }
      );
    }

    const nextDepartment =
      parsed.data.department !== undefined
        ? parsed.data.department?.trim() || null
        : existing.department;

    if (nextDepartment) {
      const deptDef = await prisma.departmentDefinition.findUnique({
        where: { code: nextDepartment },
      });
      if (!deptDef || !deptDef.isActive) {
        return NextResponse.json(
          { error: "Selected department does not exist or is inactive." },
          { status: 400 }
        );
      }
    }

    if (nextRoleCode === "DEPARTMENT_OPERATOR" && !nextDepartment) {
      return NextResponse.json(
        { error: "Department Operators must have an assigned department." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {
      role: nextRoleCode,
      department: nextDepartment,
    };

    if (typeof parsed.data.isActive === "boolean") {
      data.isActive = parsed.data.isActive;
    }

    if (parsed.data.newPassword) {
      data.passwordHash = await hashPassword(parsed.data.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { error: "Unable to update staff account." },
      { status: 500 }
    );
  }
}
