import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  AccessDeniedCard,
  ModulePlaceholderCard,
} from "@/components/ModulePlaceholder";

export default async function ProductionPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const canView =
    session.permissions.canLogProduction ||
    session.permissions.canScheduleProduction ||
    session.permissions.canManageAdmin;
  if (!canView) {
    return (
      <AccessDeniedCard
        moduleName="Production Queue"
        reason="The shop-floor queue is for Production Managers, Department Operators, and Management."
      />
    );
  }

  return (
    <ModulePlaceholderCard
      title="Production Queue & Department Logs"
      milestone="Milestone 5"
      description="Track each Job Order work item across Pre-press, Plate Making (auto-skipped for Digital), Press, Finishing, and QC."
      features={[
        "Operator queue filtered to the signed-in department station",
        "Quick Start / Pause / Complete buttons logging machine, output, and wastage",
        "Automatic wastage-overrun alerts vs. allowed spoilage sheets",
        "100% free of pricing and payment amounts",
      ]}
    />
  );
}
