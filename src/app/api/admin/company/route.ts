import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

// Explicitly excludes nextJoSequence — J.O. numbering is locked at launch!
const companySchema = z.object({
  companyName: z.string().trim().min(1).max(160),
  companyTin: z.string().trim().max(60),
  companyAddress: z.string().trim().max(300),
  companyPhone: z.string().trim().max(100),
  companyEmail: z.string().trim().max(160),
  companyBankDetails: z.string().trim().max(600),
  proformaValidityDays: z.number().int().min(1).max(180),
});

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.permissions.canManageAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = companySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid company settings" },
        { status: 400 }
      );
    }

    const entries: Array<[string, string]> = [
      ["companyName", parsed.data.companyName],
      ["companyTin", parsed.data.companyTin],
      ["companyAddress", parsed.data.companyAddress],
      ["companyPhone", parsed.data.companyPhone],
      ["companyEmail", parsed.data.companyEmail],
      ["companyBankDetails", parsed.data.companyBankDetails],
      ["proformaValidityDays", String(parsed.data.proformaValidityDays)],
    ];

    await prisma.$transaction(
      entries.map(([key, value]) =>
        prisma.appSetting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        })
      )
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Update company settings error:", error);
    return NextResponse.json(
      { error: "Unable to save company settings." },
      { status: 500 }
    );
  }
}
