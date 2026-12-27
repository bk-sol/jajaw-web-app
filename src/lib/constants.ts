import { z } from "zod";

export const USER_ROLES = [
  "ADMIN_MANAGEMENT",
  "SALES_ESTIMATOR",
  "PRODUCTION_MANAGER",
  "DEPARTMENT_OPERATOR",
  "DISPATCH",
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<string, string> = {
  ADMIN_MANAGEMENT: "Management / Admin",
  SALES_ESTIMATOR: "Sales / Estimator",
  PRODUCTION_MANAGER: "Production Manager",
  DEPARTMENT_OPERATOR: "Department Operator",
  DISPATCH: "Dispatch",
};

export const DEPARTMENTS = [
  "PREPRESS",
  "PLATE_MAKING",
  "PRESS",
  "FINISHING",
  "QC",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const DEPARTMENT_LABELS: Record<string, string> = {
  PREPRESS: "Pre-press",
  PLATE_MAKING: "Plate Making (CTP)",
  PRESS: "Press",
  FINISHING: "Finishing / Bindery",
  QC: "Quality Control",
};

export interface RolePermissions {
  canViewPricing: boolean;
  canViewMargins: boolean;
  canManageCommercial: boolean;
  canScheduleProduction: boolean;
  canLogProduction: boolean;
  canManageDeliveries: boolean;
  canManageAdmin: boolean;
}

export const EMPTY_PERMISSIONS: RolePermissions = {
  canViewPricing: false,
  canViewMargins: false,
  canManageCommercial: false,
  canScheduleProduction: false,
  canLogProduction: false,
  canManageDeliveries: false,
  canManageAdmin: false,
};

export function toUpperCode(label: string): string {
  return label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export const WORK_CATEGORIES = [
  "SINGLE_PRINT",
  "PAGE_WORKS",
  "RECEIPTS",
  "OTHER",
] as const;
export type WorkCategory = (typeof WORK_CATEGORIES)[number];

export const WORK_CATEGORY_LABELS: Record<WorkCategory, string> = {
  SINGLE_PRINT: "Single Print",
  PAGE_WORKS: "Page Works",
  RECEIPTS: "Receipts",
  OTHER: "Other Works",
};

export const PRESS_TYPES = ["OFFSET", "DIGITAL"] as const;
export type PressType = (typeof PRESS_TYPES)[number];

export const CLEARANCE_TYPES = [
  "PENDING",
  "ADVANCE_PAYMENT",
  "PURCHASE_ORDER",
  "BOTH",
] as const;
export type ClearanceType = (typeof CLEARANCE_TYPES)[number];

export const CLEARANCE_LABELS: Record<ClearanceType, string> = {
  PENDING: "Awaiting PO / Advance",
  ADVANCE_PAYMENT: "Advance Verified",
  PURCHASE_ORDER: "PO Received",
  BOTH: "PO + Advance Verified",
};

export const PAYMENT_TYPES = ["CASH", "BANK", "CREDIT", "OTHER"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export const JOB_STATUSES = [
  "DRAFT",
  "PENDING_PRODUCTION",
  "SCHEDULED",
  "IN_PROGRESS",
  "READY_FOR_DISPATCH",
  "PARTIALLY_DELIVERED",
  "DELIVERED",
  "ON_HOLD",
  "CANCELLED",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const WORK_CATEGORY_FIELDS: Record<WorkCategory, string[]> = {
  SINGLE_PRINT: ["size", "color", "lamination"],
  PAGE_WORKS: ["size", "colorInner", "colorCover", "lamination"],
  RECEIPTS: ["receiptType", "color"],
  OTHER: ["size", "color", "lamination"],
};

export const FIELD_LABELS: Record<string, string> = {
  size: "Size",
  color: "Color",
  lamination: "Lamination",
  colorInner: "Color (Inner)",
  colorCover: "Color (Cover)",
  receiptType: "Receipt Type",
};

// Default dropdown presets seeded from Jajaw's prototype (paper types live in PaperType; binding lives in Finishing Rate Card)
export const DEFAULT_DROPDOWN_PRESETS: Record<string, string[]> = {
  size: ["A4", "A5", "A3", "A6", "Letter", "Legal", "Custom"],
  color: ["Full Color", "Black & White", "2-Color"],
  lamination: ["None", "Glossy", "Matte"],
  colorInner: ["Full Color", "Black & White", "2-Color"],
  colorCover: ["Full Color", "Black & White", "2-Color"],
  receiptType: [
    "Official Receipt",
    "Sales Invoice",
    "Delivery Receipt",
    "Acknowledgement",
  ],
};

// Zod schemas for validating SQLite string fields
export const userRoleSchema = z.enum(USER_ROLES);
export const departmentSchema = z.enum(DEPARTMENTS);
export const workCategorySchema = z.enum(WORK_CATEGORIES);
export const pressTypeSchema = z.enum(PRESS_TYPES);
export const clearanceTypeSchema = z.enum(CLEARANCE_TYPES);
export const paymentTypeSchema = z.enum(PAYMENT_TYPES);
export const jobStatusSchema = z.enum(JOB_STATUSES);

// Fallback permission lookup for built-in role strings (used in tests/pure helpers)
export function getFallbackPermissions(role: string): RolePermissions {
  switch (role) {
    case "ADMIN_MANAGEMENT":
      return {
        canViewPricing: true,
        canViewMargins: true,
        canManageCommercial: true,
        canScheduleProduction: true,
        canLogProduction: true,
        canManageDeliveries: true,
        canManageAdmin: true,
      };
    case "SALES_ESTIMATOR":
      return {
        ...EMPTY_PERMISSIONS,
        canViewPricing: true,
        canManageCommercial: true,
      };
    case "PRODUCTION_MANAGER":
      return {
        ...EMPTY_PERMISSIONS,
        canScheduleProduction: true,
        canLogProduction: true,
      };
    case "DEPARTMENT_OPERATOR":
      return {
        ...EMPTY_PERMISSIONS,
        canLogProduction: true,
      };
    case "DISPATCH":
      return {
        ...EMPTY_PERMISSIONS,
        canManageDeliveries: true,
      };
    default:
      return EMPTY_PERMISSIONS;
  }
}

// Legacy string-based helpers (prefer session.permissions in routes/APIs)
export function canViewPricing(role: string): boolean {
  return getFallbackPermissions(role).canViewPricing;
}

export function canViewProfitMargins(role: string): boolean {
  return getFallbackPermissions(role).canViewMargins;
}

export function canManageUsersAndSettings(role: string): boolean {
  return getFallbackPermissions(role).canManageAdmin;
}

export function canAccessCommercialDocs(role: string): boolean {
  return getFallbackPermissions(role).canManageCommercial;
}

export function canScheduleProduction(role: string): boolean {
  return getFallbackPermissions(role).canScheduleProduction;
}

export function canLogProduction(role: string): boolean {
  return getFallbackPermissions(role).canLogProduction;
}

export function canManageDeliveries(role: string): boolean {
  return getFallbackPermissions(role).canManageDeliveries;
}
