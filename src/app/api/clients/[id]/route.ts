import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sanitizeClientForRole } from "@/lib/privacy";

const clientUpdateSchema = z.object({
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;
  const client = await prisma.client.findUnique({
    where: { id },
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

  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const canCommercial =
    session.permissions.canManageCommercial || session.permissions.canManageAdmin;
  const sanitized = sanitizeClientForRole(
    client as unknown as Record<string, unknown>,
    session.permissions
  );

  return NextResponse.json({
    client: {
      ...sanitized,
      _count: canCommercial
        ? client._count
        : {
            jobOrders: client._count.jobOrders,
            deliveryNotes: client._count.deliveryNotes,
          },
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json(
      { error: "Only Management and Sales can edit clients." },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const existing = await prisma.client.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = clientUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid client data" },
        { status: 400 }
      );
    }

    const updated = await prisma.client.update({
      where: { id },
      data: {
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

    return NextResponse.json({ client: updated });
  } catch (error) {
    console.error("Update client error:", error);
    return NextResponse.json(
      { error: "Unable to update client right now." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.permissions.canManageCommercial && !session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.client.findUnique({
    where: { id },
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

  if (!existing) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const totalLinks =
    existing._count.estimates +
    existing._count.proformas +
    existing._count.jobOrders +
    existing._count.deliveryNotes;

  if (totalLinks > 0) {
    return NextResponse.json(
      {
        error:
          "Cannot delete a client with existing estimates, proformas, job orders, or delivery notes.",
      },
      { status: 409 }
    );
  }

  await prisma.client.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
