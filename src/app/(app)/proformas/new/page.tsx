import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";
import { ProformaBuilder } from "@/components/ProformaBuilder";

export default async function NewProformaPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (
    !session.permissions.canManageCommercial &&
    !session.permissions.canManageAdmin
  ) {
    return <AccessDeniedCard moduleName="New Proforma Invoice" />;
  }

  const [clients, estimates, validitySetting] = await Promise.all([
    prisma.client.findMany({
      orderBy: { companyName: "asc" },
      select: { id: true, clientCode: true, companyName: true },
    }),
    prisma.costEstimate.findMany({
      where: { status: { in: ["APPROVED", "SENT_TO_CLIENT"] } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        estimateNumber: true,
        clientId: true,
        workCategory: true,
        jobTitle: true,
        quantityOrdered: true,
        subtotal: true,
        status: true,
      },
    }),
    prisma.appSetting.findUnique({ where: { key: "proformaValidityDays" } }),
  ]);

  return (
    <ProformaBuilder
      clients={clients}
      approvedEstimates={estimates.map((e) => ({
        ...e,
        subtotal: Number(e.subtotal),
      }))}
      validityDays={Number(validitySetting?.value ?? "15")}
    />
  );
}
