import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sanitizeClientForRole } from "@/lib/privacy";
import { AccessDeniedCard } from "@/components/ModulePlaceholder";
import { ClientsManager, type ClientRow } from "@/components/ClientsManager";

export default async function ClientsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const canView =
    session.permissions.canManageCommercial ||
    session.permissions.canScheduleProduction ||
    session.permissions.canManageDeliveries ||
    session.permissions.canManageAdmin;
  if (!canView) {
    return (
      <AccessDeniedCard
        moduleName="Clients"
        reason="Department Operators see only the company name directly on assigned job tickets."
      />
    );
  }

  const rawClients = await prisma.client.findMany({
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

  const canEdit =
    session.permissions.canManageCommercial || session.permissions.canManageAdmin;
  const showDeliveryAddress = canEdit || session.permissions.canManageDeliveries;

  const initialClients = rawClients.map((c) => {
    const sanitized = sanitizeClientForRole(
      c as unknown as Record<string, unknown>,
      session.permissions
    );
    return {
      ...sanitized,
      _count: canEdit
        ? c._count
        : {
            jobOrders: c._count.jobOrders,
            deliveryNotes: c._count.deliveryNotes,
          },
    } as ClientRow;
  });

  return (
    <ClientsManager
      initialClients={initialClients}
      canEdit={canEdit}
      showDeliveryAddress={showDeliveryAddress}
    />
  );
}
