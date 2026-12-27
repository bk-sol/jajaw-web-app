import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Username must be at least 2 characters")
    .max(40)
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username can only contain letters, numbers, . _ -"
    ),
  name: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email is required").max(160),
  password: z.string().min(4, "Password must be at least 4 characters").max(128),
  role: z.string().trim().min(1, "Role is required"),
  department: z.string().trim().nullable().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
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

  return NextResponse.json({ users });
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
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user data" },
        { status: 400 }
      );
    }

    const roleDef = await prisma.roleDefinition.findUnique({
      where: { code: parsed.data.role },
    });
    if (!roleDef || !roleDef.isActive) {
      return NextResponse.json(
        { error: "Selected role does not exist or is inactive." },
        { status: 400 }
      );
    }

    const deptCode = parsed.data.department?.trim() || null;
    if (deptCode) {
      const deptDef = await prisma.departmentDefinition.findUnique({
        where: { code: deptCode },
      });
      if (!deptDef || !deptDef.isActive) {
        return NextResponse.json(
          { error: "Selected department does not exist or is inactive." },
          { status: 400 }
        );
      }
    }

    if (parsed.data.role === "DEPARTMENT_OPERATOR" && !deptCode) {
      return NextResponse.json(
        { error: "Please select a department for a Department Operator." },
        { status: 400 }
      );
    }

    const username = parsed.data.username.toLowerCase();
    const email = parsed.data.email.toLowerCase();

    const conflict = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "A staff account with that username or email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const created = await prisma.user.create({
      data: {
        username,
        name: parsed.data.name,
        email,
        passwordHash,
        role: roleDef.code,
        department: deptCode,
        isActive: true,
      },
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

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json(
      { error: "Unable to create staff account." },
      { status: 500 }
    );
  }
}
