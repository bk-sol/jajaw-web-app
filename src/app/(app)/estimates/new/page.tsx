import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";
import { EstimateBuilder } from "@/components/EstimateBuilder";

export default async function NewEstimatePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (
    !session.permissions.canManageCommercial &&
    !session.permissions.canManageAdmin
  ) {
    return <AccessDeniedCard moduleName="New Cost Estimate" />;
  }

  const [clients, rates, papers, presets] = await Promise.all([
    prisma.client.findMany({
      orderBy: { companyName: "asc" },
      select: { id: true, clientCode: true, companyName: true },
    }),
    prisma.rateItem.findMany({
      where: { isActive: true, group: { not: "PAPER" } },
      orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
    }),
    prisma.paperType.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.dropdownOption.findMany({
      where: {
        isActive: true,
        fieldKey: {
          notIn: ["paperType", "paperTypeInner", "paperTypeCover", "binding"],
        },
      },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      select: { workCategory: true, fieldKey: true, label: true },
    }),
  ]);

  return (
    <EstimateBuilder
      clients={clients}
      rates={rates.map((r) => ({ ...r, rate: Number(r.rate) }))}
      papers={papers.map((p) => ({
        id: p.id,
        name: p.name,
        gsm: p.gsm,
        category: p.category,
        pricePerSheet: Number(p.pricePerSheet),
        sheetsPerReam: p.sheetsPerReam,
        defaultSheetSize: p.defaultSheetSize,
        notes: p.notes,
        isActive: p.isActive,
      }))}
      presets={presets}
      canViewMargins={session.permissions.canViewMargins}
    />
  );
}
