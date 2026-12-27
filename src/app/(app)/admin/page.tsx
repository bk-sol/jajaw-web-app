import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatSequence } from "@/lib/utils";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";
import { AdminConsole } from "@/components/AdminConsole";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!session.permissions.canManageAdmin) {
    return (
      <AccessDeniedCard
        moduleName="Admin & Presets"
        reason="Only Management / Admin accounts can manage staff users, roles, departments, paper types, rate cards, and dropdown presets."
      />
    );
  }

  const [presets, users, roles, departments, rates, papers, settings] =
    await Promise.all([
      prisma.dropdownOption.findMany({
        where: {
          isActive: true,
          fieldKey: {
            notIn: ["paperType", "paperTypeInner", "paperTypeCover", "binding"],
          },
        },
        orderBy: [
          { workCategory: "asc" },
          { fieldKey: "asc" },
          { sortOrder: "asc" },
          { label: "asc" },
        ],
        select: {
          id: true,
          workCategory: true,
          fieldKey: true,
          label: true,
        },
      }),
      prisma.user.findMany({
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
      }),
      prisma.roleDefinition.findMany({
        orderBy: [{ isSystem: "desc" }, { label: "asc" }],
      }),
      prisma.departmentDefinition.findMany({
        orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      }),
      prisma.rateItem.findMany({
        where: { isActive: true, group: { not: "PAPER" } },
        orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
      }),
      prisma.paperType.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.appSetting.findMany(),
    ]);

  const settingsMap = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  const nextJoDisplay = formatSequence(
    Number(settingsMap.nextJoSequence ?? "1181"),
    Number(settingsMap.joNumberPadding ?? "5")
  );

  return (
    <AdminConsole
      currentUserId={session.id}
      initialPresets={presets}
      initialUsers={users.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
      }))}
      initialRoles={roles.map((r) => ({
        id: r.id,
        code: r.code,
        label: r.label,
        description: r.description,
        isSystem: r.isSystem,
        isActive: r.isActive,
        canViewPricing: r.canViewPricing,
        canViewMargins: r.canViewMargins,
        canManageCommercial: r.canManageCommercial,
        canScheduleProduction: r.canScheduleProduction,
        canLogProduction: r.canLogProduction,
        canManageDeliveries: r.canManageDeliveries,
        canManageAdmin: r.canManageAdmin,
      }))}
      initialDepartments={departments.map((d) => ({
        id: d.id,
        code: d.code,
        label: d.label,
        sortOrder: d.sortOrder,
        isSystem: d.isSystem,
        isActive: d.isActive,
      }))}
      initialRates={rates.map((r) => ({ ...r, rate: Number(r.rate) }))}
      initialPapers={papers.map((p) => ({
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
      initialCompany={{
        companyName: settingsMap.companyName ?? "Jajaw Printers",
        companyTin: settingsMap.companyTin ?? "",
        companyAddress: settingsMap.companyAddress ?? "",
        companyPhone: settingsMap.companyPhone ?? "",
        companyEmail: settingsMap.companyEmail ?? "",
        companyBankDetails: settingsMap.companyBankDetails ?? "",
        proformaValidityDays: Number(settingsMap.proformaValidityDays ?? "15"),
      }}
      nextJoDisplay={nextJoDisplay}
    />
  );
}
