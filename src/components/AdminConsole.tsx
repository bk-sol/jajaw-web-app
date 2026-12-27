"use client";

import { useState, type FormEvent } from "react";
import {
  Plus,
  X,
  Users,
  SlidersHorizontal,
  UserPlus,
  KeyRound,
  Lock,
  Loader2,
  Power,
  ShieldCheck,
  Factory,
  Trash2,
  Calculator,
  Layers,
} from "lucide-react";
import {
  RateCardManager,
  type CompanyInfoSettings,
} from "@/components/RateCardManager";
import { PaperTypesManager } from "@/components/PaperTypesManager";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { PaperTypeDTO, RateItemDTO } from "@/lib/estimator";
import {
  FIELD_LABELS,
  WORK_CATEGORIES,
  WORK_CATEGORY_FIELDS,
  WORK_CATEGORY_LABELS,
  type WorkCategory,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface PresetRow {
  id: string;
  workCategory: string;
  fieldKey: string;
  label: string;
}

export interface StaffRow {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  department: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface RoleRow {
  id: string;
  code: string;
  label: string;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  canViewPricing: boolean;
  canViewMargins: boolean;
  canManageCommercial: boolean;
  canScheduleProduction: boolean;
  canLogProduction: boolean;
  canManageDeliveries: boolean;
  canManageAdmin: boolean;
}

export interface DepartmentRow {
  id: string;
  code: string;
  label: string;
  sortOrder: number;
  isSystem: boolean;
  isActive: boolean;
}

const PERMISSION_OPTIONS: Array<{
  key: keyof Pick<
    RoleRow,
    | "canManageCommercial"
    | "canViewPricing"
    | "canViewMargins"
    | "canScheduleProduction"
    | "canLogProduction"
    | "canManageDeliveries"
    | "canManageAdmin"
  >;
  label: string;
  sensitive?: boolean;
}> = [
  { key: "canManageCommercial", label: "Clients, Estimates & Proformas" },
  { key: "canScheduleProduction", label: "Schedule Job Orders" },
  { key: "canLogProduction", label: "Log Department Output & Wastage" },
  { key: "canManageDeliveries", label: "Manage Delivery Notes" },
  { key: "canViewPricing", label: "View Pricing & Totals", sensitive: true },
  { key: "canViewMargins", label: "View Costs & Profit Margins", sensitive: true },
  { key: "canManageAdmin", label: "Admin Access (Users & Presets)", sensitive: true },
];

export function AdminConsole({
  currentUserId,
  initialPresets,
  initialUsers,
  initialRoles,
  initialDepartments,
  initialRates,
  initialPapers,
  initialCompany,
  nextJoDisplay,
}: {
  currentUserId: string;
  initialPresets: PresetRow[];
  initialUsers: StaffRow[];
  initialRoles: RoleRow[];
  initialDepartments: DepartmentRow[];
  initialRates: RateItemDTO[];
  initialPapers: PaperTypeDTO[];
  initialCompany: CompanyInfoSettings;
  nextJoDisplay: string;
}) {
  const [section, setSection] = useState<"presets" | "papers" | "rates" | "roles" | "users">("presets");

  // Presets state
  const [activeCategory, setActiveCategory] =
    useState<WorkCategory>("SINGLE_PRINT");
  const [presets, setPresets] = useState<PresetRow[]>(initialPresets);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [presetMsg, setPresetMsg] = useState<string | null>(null);

  // Roles & Departments state
  const [roles, setRoles] = useState<RoleRow[]>(initialRoles);
  const [departments, setDepartments] = useState<DepartmentRow[]>(initialDepartments);
  const [roleLabel, setRoleLabel] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [rolePerms, setRolePerms] = useState({
    canManageCommercial: false,
    canScheduleProduction: false,
    canLogProduction: false,
    canManageDeliveries: false,
    canViewPricing: false,
    canViewMargins: false,
    canManageAdmin: false,
  });
  const [roleSaving, setRoleSaving] = useState(false);
  const [rdError, setRdError] = useState<string | null>(null);
  const [rdMsg, setRdMsg] = useState<string | null>(null);

  const [deptLabel, setDeptLabel] = useState("");
  const [deptOrder, setDeptOrder] = useState("60");
  const [deptSaving, setDeptSaving] = useState(false);

  // Users state
  const [users, setUsers] = useState<StaffRow[]>(initialUsers);
  const [newUsername, setNewUsername] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState(
    initialRoles.find((r) => r.code === "DEPARTMENT_OPERATOR")?.code ??
      initialRoles[0]?.code ??
      "DEPARTMENT_OPERATOR"
  );
  const [newDept, setNewDept] = useState(
    initialDepartments[0]?.code ?? ""
  );
  const [userSaving, setUserSaving] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);
  const [userMsg, setUserMsg] = useState<string | null>(null);
  const [confirmRole, setConfirmRole] = useState<RoleRow | null>(null);
  const [confirmDept, setConfirmDept] = useState<DepartmentRow | null>(null);
  const [deletingRd, setDeletingRd] = useState(false);
  const [resetTarget, setResetTarget] = useState<StaffRow | null>(null);
  const [resetPw, setResetPw] = useState("");
  const [resetSaving, setResetSaving] = useState(false);

  const activeRoles = roles.filter((r) => r.isActive);
  const activeDepartments = departments.filter((d) => d.isActive);
  const selectedRoleDef = roles.find((r) => r.code === newRole);
  const showDeptSelector =
    selectedRoleDef?.code === "DEPARTMENT_OPERATOR" ||
    Boolean(selectedRoleDef?.canLogProduction && !selectedRoleDef?.canScheduleProduction);

  // Preset handlers
  async function addPreset(workCategory: WorkCategory, fieldKey: string) {
    const key = `${workCategory}.${fieldKey}`;
    const label = (draftInputs[key] ?? "").trim();
    if (!label) return;
    setPresetMsg(null);

    const res = await fetch("/api/admin/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workCategory, fieldKey, label }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPresetMsg(data.error || "Could not add option");
      return;
    }

    setPresets((prev) => [...prev, data.option]);
    setDraftInputs((prev) => ({ ...prev, [key]: "" }));
  }

  async function removePreset(id: string) {
    setPresetMsg(null);
    const res = await fetch(`/api/admin/presets?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setPresetMsg(data.error || "Could not remove option");
      return;
    }
    setPresets((prev) => prev.filter((p) => p.id !== id));
  }

  // Role handlers
  async function handleCreateRole(e: FormEvent) {
    e.preventDefault();
    setRdError(null);
    setRdMsg(null);
    setRoleSaving(true);
    try {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: roleLabel,
          description: roleDesc || null,
          ...rolePerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRdError(data.error || "Could not create role");
        setRoleSaving(false);
        return;
      }
      setRoles((prev) => [...prev, data.role]);
      setRoleLabel("");
      setRoleDesc("");
      setRolePerms({
        canManageCommercial: false,
        canScheduleProduction: false,
        canLogProduction: false,
        canManageDeliveries: false,
        canViewPricing: false,
        canViewMargins: false,
        canManageAdmin: false,
      });
      setRdMsg(`Created role "${data.role.label}". It is now available when adding staff accounts.`);
    } catch {
      setRdError("Network error. Please try again.");
    } finally {
      setRoleSaving(false);
    }
  }

  async function handleToggleRolePerm(
    role: RoleRow,
    key: keyof typeof rolePerms
  ) {
    setRdError(null);
    setRdMsg(null);
    const res = await fetch(`/api/admin/roles/${role.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: !role[key] }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRdError(data.error || "Could not update permission");
      return;
    }
    setRoles((prev) => prev.map((r) => (r.id === role.id ? data.role : r)));
  }

  async function confirmDeleteRole() {
    if (!confirmRole) return;
    setDeletingRd(true);
    setRdError(null);
    setRdMsg(null);
    try {
      const res = await fetch(`/api/admin/roles/${confirmRole.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setRdError(data.error || "Could not delete role");
        return;
      }
      setRoles((prev) => prev.filter((r) => r.id !== confirmRole.id));
      setRdMsg(`Deleted role "${confirmRole.label}".`);
    } finally {
      setDeletingRd(false);
      setConfirmRole(null);
    }
  }

  // Department handlers
  async function handleCreateDept(e: FormEvent) {
    e.preventDefault();
    setRdError(null);
    setRdMsg(null);
    setDeptSaving(true);
    try {
      const res = await fetch("/api/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: deptLabel,
          sortOrder: Number(deptOrder) || 100,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRdError(data.error || "Could not create department");
        setDeptSaving(false);
        return;
      }
      setDepartments((prev) =>
        [...prev, data.department].sort(
          (a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)
        )
      );
      setDeptLabel("");
      setDeptOrder(String((Number(deptOrder) || 60) + 10));
      setRdMsg(`Created department "${data.department.label}".`);
    } catch {
      setRdError("Network error. Please try again.");
    } finally {
      setDeptSaving(false);
    }
  }

  async function confirmDeleteDept() {
    if (!confirmDept) return;
    setDeletingRd(true);
    setRdError(null);
    setRdMsg(null);
    try {
      const res = await fetch(`/api/admin/departments/${confirmDept.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setRdError(data.error || "Could not delete department");
        return;
      }
      setDepartments((prev) => prev.filter((d) => d.id !== confirmDept.id));
      setRdMsg(`Deleted department "${confirmDept.label}".`);
    } finally {
      setDeletingRd(false);
      setConfirmDept(null);
    }
  }

  // User handlers
  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setUserError(null);
    setUserMsg(null);
    setUserSaving(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
          department: showDeptSelector && newDept ? newDept : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserError(data.error || "Could not create user");
        setUserSaving(false);
        return;
      }

      setUsers((prev) => [...prev, data.user]);
      setNewUsername("");
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setUserMsg(`Created account "${data.user.username}".`);
    } catch {
      setUserError("Network error. Please try again.");
    } finally {
      setUserSaving(false);
    }
  }

  async function handleToggleActive(u: StaffRow) {
    setUserError(null);
    setUserMsg(null);
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setUserError(data.error || "Could not update account");
      return;
    }
    setUsers((prev) => prev.map((row) => (row.id === u.id ? data.user : row)));
    setUserMsg(
      `${data.user.username} is now ${data.user.isActive ? "Active" : "Inactive"}.`
    );
  }

  async function submitResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPw.length < 4) {
      setUserError("Password must be at least 4 characters.");
      return;
    }
    setResetSaving(true);
    setUserError(null);
    setUserMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${resetTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: resetPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserError(data.error || "Could not reset password");
        return;
      }
      setUserMsg(`Password updated for "${resetTarget.username}".`);
      setResetTarget(null);
      setResetPw("");
    } finally {
      setResetSaving(false);
    }
  }

  function getRoleLabel(code: string) {
    return roles.find((r) => r.code === code)?.label ?? code;
  }

  function getDeptLabel(code: string | null) {
    if (!code) return null;
    return departments.find((d) => d.code === code)?.label ?? code;
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin & Presets
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage dropdown options, custom roles, departments, and individual staff logins.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600 shadow-xs">
          <Lock className="h-3.5 w-3.5 text-slate-400" />
          <span>
            Next J.O. No.: <strong className="font-mono text-slate-900">#{nextJoDisplay}</strong> (locked — set once at launch)
          </span>
        </div>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setSection("presets")}
          className={cn(
            "inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer",
            section === "presets"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Dropdown Presets
        </button>
        <button
          type="button"
          onClick={() => setSection("papers")}
          className={cn(
            "inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer",
            section === "papers"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          )}
        >
          <Layers className="h-4 w-4" />
          Paper Types ({initialPapers.length})
        </button>
        <button
          type="button"
          onClick={() => setSection("rates")}
          className={cn(
            "inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer",
            section === "rates"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          )}
        >
          <Calculator className="h-4 w-4" />
          Rate Card &amp; Margin
        </button>
        <button
          type="button"
          onClick={() => setSection("roles")}
          className={cn(
            "inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer",
            section === "roles"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          )}
        >
          <ShieldCheck className="h-4 w-4" />
          Roles &amp; Departments
        </button>
        <button
          type="button"
          onClick={() => setSection("users")}
          className={cn(
            "inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition cursor-pointer",
            section === "users"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          )}
        >
          <Users className="h-4 w-4" />
          Staff Accounts ({users.length})
        </button>
      </div>

      {/* TAB 1: DROPDOWN PRESETS */}
      {section === "presets" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {WORK_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setPresetMsg(null);
                }}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer",
                  activeCategory === cat
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                )}
              >
                {WORK_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {presetMsg && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
              {presetMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WORK_CATEGORY_FIELDS[activeCategory].map((fieldKey) => {
              const items = presets.filter(
                (p) =>
                  p.workCategory === activeCategory && p.fieldKey === fieldKey
              );
              const inputKey = `${activeCategory}.${fieldKey}`;
              const fieldLabel = FIELD_LABELS[fieldKey] ?? fieldKey;

              return (
                <div
                  key={inputKey}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {fieldLabel}
                    </h3>
                    <span className="text-xs text-slate-400">
                      {items.length} options
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 min-h-[32px]">
                    {items.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        No options yet.
                      </span>
                    ) : (
                      items.map((opt) => (
                        <span
                          key={opt.id}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 pl-3 pr-1.5 py-1 text-xs font-medium text-slate-800"
                        >
                          {opt.label}
                          <button
                            type="button"
                            onClick={() => removePreset(opt.id)}
                            title={`Remove ${opt.label}`}
                            className="rounded-full p-0.5 text-slate-400 hover:bg-red-100 hover:text-red-700 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={draftInputs[inputKey] ?? ""}
                      onChange={(e) =>
                        setDraftInputs((prev) => ({
                          ...prev,
                          [inputKey]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addPreset(activeCategory, fieldKey);
                        }
                      }}
                      placeholder={`Add ${fieldLabel}...`}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                    />
                    <button
                      type="button"
                      onClick={() => addPreset(activeCategory, fieldKey)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 1A: SHARED PAPER TYPES */}
      {section === "papers" && <PaperTypesManager initialPapers={initialPapers} />}

      {/* TAB 1B: RATE CARD & MARGIN */}
      {section === "rates" && (
        <RateCardManager
          initialRates={initialRates}
          initialCompany={initialCompany}
        />
      )}

      {/* TAB 2: ROLES & DEPARTMENTS */}
      {section === "roles" && (
        <div className="space-y-6">
          {rdError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {rdError}
            </div>
          )}
          {rdMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              {rdMsg}
            </div>
          )}

          {/* Custom Roles */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-blue-700" />
                User Roles
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Create custom roles (e.g. Graphic Designer, Accountant, Supervisor) and choose exactly what they can access. Pricing &amp; margins stay off by default.
              </p>
            </div>

            <form
              onSubmit={handleCreateRole}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Role Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={roleLabel}
                    onChange={(e) => setRoleLabel(e.target.value)}
                    placeholder="e.g. Graphic Designer"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Short Description
                  </label>
                  <input
                    type="text"
                    value={roleDesc}
                    onChange={(e) => setRoleDesc(e.target.value)}
                    placeholder="Optional note on what this role handles"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-2">
                  Permissions
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {PERMISSION_OPTIONS.map((perm) => (
                    <label
                      key={perm.key}
                      className={cn(
                        "flex items-center gap-2 rounded-md border px-3 py-2 text-xs cursor-pointer bg-white",
                        perm.sensitive
                          ? "border-amber-200 text-amber-900"
                          : "border-slate-200 text-slate-700"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={rolePerms[perm.key]}
                        onChange={(e) =>
                          setRolePerms((prev) => ({
                            ...prev,
                            [perm.key]: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300"
                      />
                      <span>{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={roleSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {roleSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Add Role
                </button>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-y border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2.5">Role</th>
                    <th className="px-3 py-2.5">Key Permissions (click to toggle)</th>
                    <th className="px-3 py-2.5 text-right">Type / Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {roles.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3 align-top">
                        <div className="font-medium text-slate-900">{r.label}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {r.code}
                        </div>
                        {r.description && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {r.description}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {PERMISSION_OPTIONS.map((perm) => {
                            const on = r[perm.key];
                            return (
                              <button
                                key={perm.key}
                                type="button"
                                onClick={() => handleToggleRolePerm(r, perm.key)}
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition cursor-pointer",
                                  on
                                    ? perm.sensitive
                                      ? "bg-amber-100 border-amber-300 text-amber-900"
                                      : "bg-blue-100 border-blue-300 text-blue-900"
                                    : "bg-white border-slate-200 text-slate-400 hover:text-slate-600"
                                )}
                              >
                                {perm.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                        {r.isSystem ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                            System
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRole(r)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Custom Departments */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Factory className="h-4 w-4 text-blue-700" />
                Production Departments
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Add shop-floor stations (e.g. Numbering, Die-Cutting, Lamination, Binding) and set their sequence order.
              </p>
            </div>

            <form
              onSubmit={handleCreateDept}
              className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  value={deptLabel}
                  onChange={(e) => setDeptLabel(e.target.value)}
                  placeholder="e.g. Numbering & Perforation"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div className="w-28">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sort Order
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={deptOrder}
                  onChange={(e) => setDeptOrder(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <button
                type="submit"
                disabled={deptSaving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
              >
                {deptSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add Department
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {departments.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {d.label}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {d.code} · Order {d.sortOrder}
                    </div>
                  </div>
                  {d.isSystem ? (
                    <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      System
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDept(d)}
                      title={`Delete ${d.label}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STAFF ACCOUNTS */}
      {section === "users" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-blue-700" />
              Create Staff Account
            </h2>

            {userError && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {userError}
              </div>
            )}
            {userMsg && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                {userMsg}
              </div>
            )}

            <form
              onSubmit={handleCreateUser}
              className="grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initial Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Role *
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                >
                  {activeRoles.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              {showDeptSelector ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="">— Optional / None —</option>
                    {activeDepartments.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={userSaving}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer w-full"
                  >
                    {userSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Create Account
                  </button>
                </div>
              )}

              {showDeptSelector && (
                <div className="md:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={userSaving}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                  >
                    {userSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Create Account
                  </button>
                </div>
              )}
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Role / Dept</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {u.name}
                        </div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {u.username}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {getRoleLabel(u.role)}
                        {u.department && (
                          <span className="text-slate-500">
                            {" "}
                            · {getDeptLabel(u.department)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            u.isActive
                              ? "inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
                              : "inline-flex rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                          }
                        >
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPw("");
                          }}
                          title="Reset Password"
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset PW
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          disabled={u.id === currentUserId}
                          title={u.isActive ? "Deactivate" : "Reactivate"}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Power className="h-3.5 w-3.5" />
                          {u.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmRole)}
        title="Delete Custom Role?"
        message={
          confirmRole
            ? `Delete custom role "${confirmRole.label}"? Roles still assigned to staff cannot be deleted.`
            : ""
        }
        confirmLabel="Delete Role"
        loading={deletingRd}
        onConfirm={confirmDeleteRole}
        onCancel={() => setConfirmRole(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDept)}
        title="Delete Custom Department?"
        message={
          confirmDept
            ? `Delete custom department "${confirmDept.label}"?`
            : ""
        }
        confirmLabel="Delete Department"
        loading={deletingRd}
        onConfirm={confirmDeleteDept}
        onCancel={() => setConfirmDept(null)}
      />

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-base font-semibold text-slate-900">
                Reset Password
              </h2>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitResetPassword} className="p-5 space-y-3">
              <p className="text-xs text-slate-600">
                Set a new password for{" "}
                <strong className="text-slate-900">{resetTarget.username}</strong>.
              </p>
              <input
                type="password"
                required
                minLength={4}
                autoFocus
                value={resetPw}
                onChange={(e) => setResetPw(e.target.value)}
                placeholder="Min 4 characters"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {resetSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
