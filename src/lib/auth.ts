import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./db";
import {
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  type RolePermissions,
  getFallbackPermissions,
} from "./constants";

export const SESSION_COOKIE_NAME = "jajaw_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  department: string | null;
  departmentLabel: string | null;
  permissions: RolePermissions;
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "jajaw-printers-dev-secret-change-in-production-32chars-min";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function resolveRoleAndDept(
  roleCode: string,
  deptCode: string | null
): Promise<{
  roleLabel: string;
  departmentLabel: string | null;
  permissions: RolePermissions;
}> {
  const [roleRow, deptRow] = await Promise.all([
    prisma.roleDefinition.findUnique({ where: { code: roleCode } }),
    deptCode
      ? prisma.departmentDefinition.findUnique({ where: { code: deptCode } })
      : Promise.resolve(null),
  ]);

  const permissions: RolePermissions = roleRow && roleRow.isActive
    ? {
        canViewPricing: roleRow.canViewPricing,
        canViewMargins: roleRow.canViewMargins,
        canManageCommercial: roleRow.canManageCommercial,
        canScheduleProduction: roleRow.canScheduleProduction,
        canLogProduction: roleRow.canLogProduction,
        canManageDeliveries: roleRow.canManageDeliveries,
        canManageAdmin: roleRow.canManageAdmin,
      }
    : getFallbackPermissions(roleCode);

  return {
    roleLabel: roleRow?.label ?? ROLE_LABELS[roleCode] ?? roleCode,
    departmentLabel: deptCode
      ? deptRow?.label ?? DEPARTMENT_LABELS[deptCode] ?? deptCode
      : null,
    permissions,
  };
}

export async function signSessionToken(user: {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  department: string | null;
}): Promise<string> {
  return new SignJWT({
    sub: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || !payload.username || typeof payload.role !== "string") {
      return null;
    }

    const roleCode = payload.role;
    const deptCode =
      typeof payload.department === "string" ? payload.department : null;

    const resolved = await resolveRoleAndDept(roleCode, deptCode);

    return {
      id: String(payload.sub),
      username: String(payload.username),
      name: String(payload.name ?? payload.username),
      email: String(payload.email ?? ""),
      role: roleCode,
      roleLabel: resolved.roleLabel,
      department: deptCode,
      departmentLabel: resolved.departmentLabel,
      permissions: resolved.permissions,
    };
  } catch {
    return null;
  }
}

export async function createSessionCookie(
  user: {
    id: string;
    username: string;
    name: string;
    email: string;
    role: string;
    department: string | null;
  },
  options?: { secure?: boolean }
): Promise<void> {
  const token = await signSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: options?.secure ?? process.env.FORCE_SECURE_COOKIE === "true",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.FORCE_SECURE_COOKIE === "true",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}
