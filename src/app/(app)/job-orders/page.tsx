import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  AccessDeniedCard,
  ModulePlaceholderCard,
} from "@/components/ModulePlaceholder";

export default async function JobOrdersPage() {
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
        moduleName="Job Orders"
        reason="Department Operators work directly inside the Production Queue for their assigned station."
      />
    );
  }

  return (
    <ModulePlaceholderCard
      title="Job Orders (Multi-Work, PO / Advance Gate)"
      milestone="Milestone 4"
      description="Bundle multiple work types into one Job Order, gated strictly by Purchase Order (PO) or Advance Payment."
      features={[
        "Combines multiple estimates (with or without a Proforma Invoice)",
        "Opening gate blocks Production until PO # or Advance Payment is verified",
        "Tracks Designer, Outsourced to, assigned machines, and printable Job Tickets",
        "Zero financial data sent to Production Manager, Operators, or Dispatch",
      ]}
    />
  );
}
