import Link from "next/link";
import { ShieldAlert, Clock, ArrowLeft } from "lucide-react";

export function AccessDeniedCard({
  moduleName,
  reason,
}: {
  moduleName: string;
  reason?: string;
}) {
  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="rounded-xl border border-red-200 bg-white p-8 shadow-xs text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          {reason ??
            `Your role does not have permission to view ${moduleName}. This restriction is enforced on the server.`}
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ModulePlaceholderCard({
  title,
  milestone,
  description,
  features,
}: {
  title: string;
  milestone: string;
  description: string;
  features: string[];
}) {
  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      <header>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 mb-2">
          <Clock className="h-3.5 w-3.5" />
          Planned for {milestone}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{description}</p>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Database tables already created in Milestone 1 — ready to wire up:
        </h2>
        <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
          {features.map((feat) => (
            <li key={feat}>{feat}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
