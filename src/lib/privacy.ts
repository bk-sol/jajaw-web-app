import {
  type RolePermissions,
  getFallbackPermissions,
} from "./constants";

function resolvePerms(roleOrPerms: string | RolePermissions): RolePermissions {
  return typeof roleOrPerms === "string"
    ? getFallbackPermissions(roleOrPerms)
    : roleOrPerms;
}

/**
 * Strictly strips financial fields on the SERVER before returning data to
 * Production Managers, Department Operators, Dispatch, or any custom role
 * without canViewPricing.
 */
export function sanitizeJobOrderForRole<T extends Record<string, unknown>>(
  jobOrder: T,
  roleOrPerms: string | RolePermissions
): Partial<T> {
  const perms = resolvePerms(roleOrPerms);
  if (perms.canViewPricing) {
    return jobOrder;
  }

  const copy: Record<string, unknown> = { ...jobOrder };
  delete copy.advanceAmount;
  delete copy.advancePaymentRef;
  delete copy.advanceReceiptNo;
  delete copy.paymentType;
  delete copy.proforma;

  return copy as Partial<T>;
}

/**
 * Strips cost/margin fields for roles without canViewMargins.
 */
export function sanitizeEstimateForRole<T extends Record<string, unknown>>(
  estimate: T,
  roleOrPerms: string | RolePermissions
): Partial<T> | null {
  const perms = resolvePerms(roleOrPerms);
  if (!perms.canViewPricing) {
    return null;
  }

  if (perms.canViewMargins) {
    return estimate;
  }

  const copy: Record<string, unknown> = { ...estimate };
  delete copy.markupPercent;
  delete copy.totalCost;
  delete copy.paperCost;
  delete copy.platePrepressCost;
  delete copy.printingCost;
  delete copy.finishingCost;
  delete copy.dieToolingCost;
  delete copy.designCost;
  delete copy.otherCost;

  return copy as Partial<T>;
}

/**
 * Restricts Client fields based on role permissions.
 */
export function sanitizeClientForRole<T extends Record<string, unknown>>(
  client: T,
  roleOrPerms: string | RolePermissions
): Partial<T> {
  const perms = resolvePerms(roleOrPerms);
  if (perms.canManageCommercial || perms.canManageAdmin) {
    return client;
  }

  if (perms.canManageDeliveries) {
    return {
      id: client.id,
      clientCode: client.clientCode,
      companyName: client.companyName,
      contactPerson: client.contactPerson,
      phone: client.phone,
      deliveryAddress: client.deliveryAddress,
    } as unknown as Partial<T>;
  }

  if (perms.canScheduleProduction) {
    return {
      id: client.id,
      clientCode: client.clientCode,
      companyName: client.companyName,
      contactPerson: client.contactPerson,
      phone: client.phone,
    } as unknown as Partial<T>;
  }

  // Operators / other minimal roles
  return {
    id: client.id,
    clientCode: client.clientCode,
    companyName: client.companyName,
  } as unknown as Partial<T>;
}
