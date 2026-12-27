"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, Loader2, ChevronDown, ChevronUp } from "lucide-react";

const DEMO_ACCOUNTS = [
  { role: "Management / Admin", user: "admin", pass: "admin123", pricing: "Full + Margins" },
  { role: "Sales / Estimator", user: "sales", pass: "sales123", pricing: "Quote Prices" },
  { role: "Production Manager", user: "production", pass: "prod123", pricing: "Hidden" },
  { role: "Operator (Pre-press)", user: "prepress", pass: "op123", pricing: "Hidden" },
  { role: "Operator (Plate Making)", user: "platemaking", pass: "op123", pricing: "Hidden" },
  { role: "Operator (Press)", user: "press", pass: "op123", pricing: "Hidden" },
  { role: "Operator (Finishing)", user: "finishing", pass: "op123", pricing: "Hidden" },
  { role: "Operator (QC)", user: "qc", pass: "op123", pricing: "Hidden" },
  { role: "Dispatch", user: "dispatch", pass: "disp123", pricing: "Hidden" },
];

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDemos, setShowDemos] = useState(true);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign-in failed");
        setLoading(false);
        return;
      }
      router.push(nextPath.startsWith("/") ? nextPath : "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="identifier"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Username or Email
          </label>
          <input
            id="identifier"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="e.g. admin or sales@jajaw.local"
            required
            autoComplete="username"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            required
            autoComplete="current-password"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogIn className="h-4 w-4" />
          )}
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={() => setShowDemos((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
        >
          <span>Test Accounts (click any row to fill)</span>
          {showDemos ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {showDemos && (
          <div className="mt-2.5 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 divide-y divide-slate-200">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.user}
                type="button"
                onClick={() => {
                  setIdentifier(acc.user);
                  setPassword(acc.pass);
                  setError(null);
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-blue-50 cursor-pointer"
              >
                <div>
                  <span className="font-medium text-slate-800">{acc.role}</span>
                  <span className="ml-1.5 font-mono text-slate-500">
                    ({acc.user} / {acc.pass})
                  </span>
                </div>
                <span
                  className={
                    acc.pricing === "Hidden"
                      ? "rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                      : "rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800"
                  }
                >
                  {acc.pricing}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
