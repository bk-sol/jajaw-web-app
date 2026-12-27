import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  AccessDeniedCard,
  ModulePlaceholderCard,
} from "@/components/ModulePlaceholder";

export default async function DeliveriesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const canView =
    session.permissions.canManageDeliveries ||
    session.permissions.canManageCommercial ||
    session.permissions.canScheduleProduction ||
    session.permissions.canManageAdmin;
  if (!canView) {
    return (
      <AccessDeniedCard
        moduleName="Delivery Notes"
        reason="Delivery Notes are handled by Dispatch and viewed by Management, Sales, and Production Managers."
      />
    );
  }

  return (
    <ModulePlaceholderCard
      title="Delivery Notes (Partial & Full Shipments)"
      milestone="Milestone 6"
      description="Dispatch completed items in partial or full batches with automatic remaining balance tracking."
      features={[
        "Supports multiple partial Delivery Notes per Job Order",
        "Tracks quantity ordered, delivered, and remaining per work item",
        "Auto-updates Job Order status from PARTIALLY_DELIVERED to DELIVERED at 0 balance",
        "Printable Delivery Note with driver, vehicle, packages, and signature block",
      ]}
    />
  );
}
