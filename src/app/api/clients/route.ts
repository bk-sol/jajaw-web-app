import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sanitizeClientForRole } from "@/lib/privacy";
import { generateNextClientCode } from "@/lib/sequences";

const clientCreateSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required").max(160),
  contactPerson: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal(""))
    .nullable(),
  taxId: z.string().trim().max(60).optional().nullable(),
  billingAddress: z.string().trim().max(300).optional().nullable(),
  deliveryAddress: z.string().trim().max(300).optional().nullable(),
  paymentTerms: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

function emptyToNull(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const canAccess =
    session.permissions.canManageCommercial ||
    session.permissions.canScheduleProduction ||
    session.permissions.canManageDeliveries ||
    session.permissions.canManageAdmin;
  if (!canAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";

  const clients = await prisma.client.findMany({
    where: q
      ? {
          OR: [
            { companyName: { contains: q } },
            { clientCode: { contains: q } },
            { contactPerson: { contains: q } },
            { phone: { contains: q } },
            { taxId: { contains: q } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          estimates: true,
          proformas: true,
          jobOrders: true,
          deliveryNotes: true,
        },
      },
    },
  });

  const canCommercial =
    session.permissions.canManageCommercial || session.permissions.canManageAdmin;
  const sanitized = clients.map((c) => {
    const base = sanitizeClientForRole(
      c as unknown as Record<string, unknown>,
      session.permissions
    );
    return {
      ...base,
      _count: canCommercial
        ? c._count
        : { jobOrders: c._count.jobOrders, deliveryNotes: c._count.deliveryNotes },
    };
  });

  return NextResponse.json({ clients: sanitized });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json(
      { error: "Only Management and Sales can create clients." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = clientCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid client data" },
        { status: 400 }
      );
    }

    const clientCode = await generateNextClientCode();
    const created = await prisma.client.create({
      data: {
        clientCode,
        companyName: parsed.data.companyName,
        contactPerson: emptyToNull(parsed.data.contactPerson),
        phone: emptyToNull(parsed.data.phone),
        email: emptyToNull(parsed.data.email),
        taxId: emptyToNull(parsed.data.taxId),
        billingAddress: emptyToNull(parsed.data.billingAddress),
        deliveryAddress: emptyToNull(parsed.data.deliveryAddress),
        paymentTerms: emptyToNull(parsed.data.paymentTerms),
        notes: emptyToNull(parsed.data.notes),
      },
      include: {
        _count: {
          select: {
            estimates: true,
            proformas: true,
            jobOrders: true,
            deliveryNotes: true,
          },
        },
      },
    });

    return NextResponse.json({ client: created }, { status: 201 });
  } catch (error) {
    console.error("Create client error:", error);
    return NextResponse.json(
      { error: "Unable to create client right now." },
      { status: 500 }
    );
  }
}
