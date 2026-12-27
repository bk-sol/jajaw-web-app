"use client";

import { useState, useMemo, type FormEvent } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Eye,
  Building2,
  Loader2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export interface ClientRow {
  id: string;
  clientCode: string;
  companyName: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  taxId?: string | null;
  billingAddress?: string | null;
  deliveryAddress?: string | null;
  paymentTerms?: string | null;
  notes?: string | null;
  _count?: {
    estimates?: number;
    proformas?: number;
    jobOrders?: number;
    deliveryNotes?: number;
  };
}

interface FormState {
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  taxId: string;
  billingAddress: string;
  deliveryAddress: string;
  paymentTerms: string;
  notes: string;
}

const EMPTY_FORM: FormState = {
  companyName: "",
  contactPerson: "",
  phone: "",
  email: "",
  taxId: "",
  billingAddress: "",
  deliveryAddress: "",
  paymentTerms: "",
  notes: "",
};

export function ClientsManager({
  initialClients,
  canEdit,
  showDeliveryAddress,
}: {
  initialClients: ClientRow[];
  canEdit: boolean;
  showDeliveryAddress: boolean;
}) {
  const [clients, setClients] = useState<ClientRow[]>(initialClients);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClientRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ClientRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => {
      return (
        c.companyName.toLowerCase().includes(q) ||
        c.clientCode.toLowerCase().includes(q) ||
        (c.contactPerson ?? "").toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        (c.taxId ?? "").toLowerCase().includes(q)
      );
    });
  }, [clients, search]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(c: ClientRow) {
    setEditing(c);
    setForm({
      companyName: c.companyName,
      contactPerson: c.contactPerson ?? "",
      phone: c.phone ?? "",
      email: c.email ?? "",
      taxId: c.taxId ?? "",
      billingAddress: c.billingAddress ?? "",
      deliveryAddress: c.deliveryAddress ?? "",
      paymentTerms: c.paymentTerms ?? "",
      notes: c.notes ?? "",
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const url = editing ? `/api/clients/${editing.id}` : "/api/clients";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save client");
        setSaving(false);
        return;
      }

      if (editing) {
        setClients((prev) =>
          prev.map((row) => (row.id === editing.id ? data.client : row))
        );
        setNotice(`Updated ${data.client.companyName} (${data.client.clientCode}).`);
      } else {
        setClients((prev) => [data.client, ...prev]);
        setNotice(`Added ${data.client.companyName} (${data.client.clientCode}).`);
      }
      setModalOpen(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: ClientRow) {
    setConfirmTarget(c);
  }

  async function confirmDeleteClient() {
    if (!confirmTarget) return;
    setDeleting(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/clients/${confirmTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Cannot delete client");
        return;
      }
      setClients((prev) => prev.filter((row) => row.id !== confirmTarget.id));
      setNotice(`Deleted ${confirmTarget.companyName}.`);
    } finally {
      setDeleting(false);
      setConfirmTarget(null);
    }
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Client Directory
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {canEdit
              ? "Manage Jajaw Printers customers, contacts, TIN numbers, and delivery addresses."
              : "Read-only customer list filtered to your role."}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Client
          </button>
        )}
      </header>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {error && !modalOpen && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-700 hover:text-red-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company name, code (CL-0001), contact, phone, or TIN..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Company Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Phone</th>
                {canEdit && <th className="px-4 py-3">TIN No.</th>}
                {showDeliveryAddress && (
                  <th className="px-4 py-3">Delivery Address</th>
                )}
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 7 : showDeliveryAddress ? 6 : 5}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    <Building2 className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    {clients.length === 0
                      ? canEdit
                        ? "No clients yet. Click 'New Client' to add your first customer."
                        : "No clients have been added yet."
                      : "No clients match your search."}
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {c.clientCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <Link
                        href={`/clients/${c.id}`}
                        className="hover:text-blue-700 hover:underline"
                      >
                        {c.companyName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.contactPerson || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.phone || "—"}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {c.taxId || "—"}
                      </td>
                    )}
                    {showDeliveryAddress && (
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                        {c.deliveryAddress || "—"}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        href={`/clients/${c.id}`}
                        title="View Details"
                        className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Eye className="h-4 w-4" />
                      </Link>
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            title="Edit Client"
                            className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            title="Delete Client"
                            className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? `Edit Client (${editing.clientCode})` : "Add New Client"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.companyName}
                    onChange={(e) =>
                      setForm({ ...form, companyName: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) =>
                      setForm({ ...form, contactPerson: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Phone No.
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    TIN No.
                  </label>
                  <input
                    type="text"
                    value={form.taxId}
                    onChange={(e) =>
                      setForm({ ...form, taxId: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Billing Address
                  </label>
                  <input
                    type="text"
                    value={form.billingAddress}
                    onChange={(e) =>
                      setForm({ ...form, billingAddress: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Delivery Address
                  </label>
                  <input
                    type="text"
                    value={form.deliveryAddress}
                    onChange={(e) =>
                      setForm({ ...form, deliveryAddress: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    value={form.paymentTerms}
                    onChange={(e) =>
                      setForm({ ...form, paymentTerms: e.target.value })
                    }
                    placeholder="e.g. Advance Payment, PO / Credit, 50% Advance / 50% On Delivery"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) =>
                      setForm({ ...form, notes: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? "Save Changes" : "Create Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Delete Client?"
        message={
          confirmTarget
            ? `Are you sure you want to delete "${confirmTarget.companyName}" (${confirmTarget.clientCode})? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Client"
        loading={deleting}
        onConfirm={confirmDeleteClient}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
