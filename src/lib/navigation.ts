import type { RolePermissions } from "./constants";

export interface NavItem {
  href: string;
  label: string;
  icon:
    | "dashboard"
    | "clients"
    | "estimates"
    | "proformas"
    | "jobOrders"
    | "production"
    | "deliveries"
    | "admin";
  milestone?: string;
  isAllowed: (p: RolePermissions) => boolean;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: "dashboard",
    isAllowed: () => true,
  },
  {
    href: "/clients",
    label: "Clients",
    icon: "clients",
    isAllowed: (p) =>
      p.canManageCommercial ||
      p.canScheduleProduction ||
      p.canManageDeliveries ||
      p.canManageAdmin,
  },
  {
    href: "/estimates",
    label: "Cost Estimates",
    icon: "estimates",
    isAllowed: (p) => p.canManageCommercial || p.canManageAdmin,
  },
  {
    href: "/proformas",
    label: "Proforma Invoices",
    icon: "proformas",
    isAllowed: (p) => p.canManageCommercial || p.canManageAdmin,
  },
  {
    href: "/job-orders",
    label: "Job Orders",
    icon: "jobOrders",
    milestone: "M4",
    isAllowed: (p) =>
      p.canManageCommercial ||
      p.canScheduleProduction ||
      p.canManageDeliveries ||
      p.canManageAdmin,
  },
  {
    href: "/production",
    label: "Production Queue",
    icon: "production",
    milestone: "M5",
    isAllowed: (p) =>
      p.canLogProduction || p.canScheduleProduction || p.canManageAdmin,
  },
  {
    href: "/deliveries",
    label: "Delivery Notes",
    icon: "deliveries",
    milestone: "M6",
    isAllowed: (p) =>
      p.canManageDeliveries ||
      p.canManageCommercial ||
      p.canScheduleProduction ||
      p.canManageAdmin,
  },
  {
    href: "/admin",
    label: "Admin & Presets",
    icon: "admin",
    isAllowed: (p) => p.canManageAdmin,
  },
];

export function getNavForPermissions(permissions: RolePermissions): NavItem[] {
  return NAV_ITEMS.filter((item) => item.isAllowed(permissions));
}
