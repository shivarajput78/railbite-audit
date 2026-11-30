import { AuditSeverity, AuditStatus, VendorStatus } from "@/types/audit";

export function StatusBadge({ status }: { status: AuditStatus }) {
  const styles: Record<AuditStatus, string> = {
    OPEN: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    UNDER_REVIEW: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    ACTION_TAKEN: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    RESOLVED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    DISMISSED: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  };

  const labels: Record<AuditStatus, string> = {
    OPEN: "Open",
    UNDER_REVIEW: "Under Review",
    ACTION_TAKEN: "Action Taken",
    RESOLVED: "Resolved",
    DISMISSED: "Dismissed",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${styles[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {labels[status]}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: AuditSeverity }) {
  const styles: Record<AuditSeverity, string> = {
    CRITICAL: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    HIGH: "bg-orange-500/15 text-orange-300 border-orange-500/35",
    MEDIUM: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    LOW: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono-code text-[11px] font-semibold uppercase tracking-wider ${styles[severity]}`}
    >
      {severity}
    </span>
  );
}

export function VendorStatusBadge({ status }: { status: VendorStatus }) {
  const styles: Record<VendorStatus, string> = {
    ACTIVE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    WATCHLIST: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    SUSPENDED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function HygieneScorePill({ score }: { score: number }) {
  const color =
    score >= 80
      ? "text-emerald-300 bg-emerald-500/10 border-emerald-500/30"
      : score >= 50
      ? "text-amber-300 bg-amber-500/10 border-amber-500/30"
      : "text-rose-300 bg-rose-500/10 border-rose-500/30";

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 font-mono-code text-xs font-bold ${color}`}
    >
      {score}/100
    </span>
  );
}
