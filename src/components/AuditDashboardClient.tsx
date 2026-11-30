"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Database,
  Filter,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import {
  HygieneScorePill,
  SeverityBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import { formatTimeAgo } from "@/lib/hygiene";
import {
  AuditCaseListItem,
  DashboardMetrics,
  HealthStatus,
} from "@/types/audit";

export function AuditDashboardClient({
  initialMetrics,
  initialCases,
  initialHealth,
}: {
  initialMetrics: DashboardMetrics;
  initialCases: AuditCaseListItem[];
  initialHealth: HealthStatus;
}) {
  const [metrics, setMetrics] = useState(initialMetrics);
  const [cases, setCases] = useState(initialCases);
  const [health, setHealth] = useState(initialHealth);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  async function fetchFiltered(
    nextStatus = statusFilter,
    nextSeverity = severityFilter,
    nextSearch = search
  ) {
    setRefreshing(true);
    try {
      const qs = new URLSearchParams({
        status: nextStatus,
        severity: nextSeverity,
        search: nextSearch,
      });
      const res = await fetch(`/api/admin/dashboard?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      setMetrics(json.metrics);
      setCases(json.cases);
      if (json.health) setHealth(json.health);
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchFiltered(statusFilter, severityFilter, search);
    }, 220);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, severityFilter, search]);

  const maxFlagCount = Math.max(
    1,
    ...metrics.flagBreakdown.map((f) => f.count)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Centralized Food Hygiene Audit Command
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Real-time passenger complaint triage, photographic evidence vault,
            and vendor SLA enforcement.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 font-mono-code text-[11px] text-slate-300 flex items-center gap-2">
            <Database className="h-3.5 w-3.5 text-sky-400" />
            <span>
              PG:{" "}
              <strong
                className={
                  health.databases.postgres.mode === "connected"
                    ? "text-emerald-400"
                    : "text-amber-300"
                }
              >
                {health.databases.postgres.mode.toUpperCase()}
              </strong>
            </span>
            <span className="text-slate-600">|</span>
            <span>
              Mongo:{" "}
              <strong
                className={
                  health.databases.mongodb.mode === "connected"
                    ? "text-emerald-400"
                    : "text-amber-300"
                }
              >
                {health.databases.mongodb.mode.toUpperCase()}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => void fetchFiltered()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Open & Under Review",
            value: metrics.openCases + metrics.underReviewCases,
            sub: `${metrics.openCases} awaiting initial triage`,
            icon: AlertTriangle,
            accent: "text-amber-400 bg-amber-500/10 border-amber-500/25",
          },
          {
            label: "Critical Hygiene Alerts",
            value: metrics.criticalCases,
            sub: "Foreign objects / bio-hazards",
            icon: ShieldAlert,
            accent: "text-rose-400 bg-rose-500/10 border-rose-500/25",
          },
          {
            label: "Fleet Hygiene Index",
            value: `${metrics.avgHygieneScore}%`,
            sub: `${metrics.totalAudits} audited meal packets`,
            icon: Activity,
            accent: "text-sky-400 bg-sky-500/10 border-sky-500/25",
          },
          {
            label: "Resolved / Actioned",
            value: metrics.resolvedCases,
            sub: `${metrics.slaComplianceRate}% SLA compliance`,
            icon: CheckCircle2,
            accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="glass-panel rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border ${kpi.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-code text-3xl font-bold text-white">
                {kpi.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Analytics Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Hygiene Issue Breakdown */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-4">
            Reported Hygiene Violations Breakdown (MongoDB Aggregation)
          </h2>
          {metrics.flagBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500">No violations logged yet.</p>
          ) : (
            <div className="space-y-3">
              {metrics.flagBreakdown.slice(0, 6).map((item) => {
                const pct = Math.round((item.count / maxFlagCount) * 100);
                return (
                  <div key={item.flag} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-200 font-medium">
                        {item.label}
                      </span>
                      <span className="font-mono-code text-sky-300 font-semibold">
                        {item.count} case{item.count > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-sky-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Zone Performance */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-4">
            Railway Zone Hygiene Scores
          </h2>
          <div className="space-y-3">
            {metrics.zoneStats.map((z) => (
              <div
                key={z.zone}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3"
              >
                <div>
                  <p className="font-mono-code text-sm font-bold text-white">
                    {z.zone} Zone
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {z.totalCases} audit report{z.totalCases > 1 ? "s" : ""}
                  </p>
                </div>
                <HygieneScorePill score={z.avgHygiene} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filters + Queue */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket ID, QR code, train #, vendor, or complaint..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Filter className="h-3.5 w-3.5" />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 focus:border-sky-500 focus:outline-none"
              aria-label="Filter by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="ACTION_TAKEN">Action Taken</option>
              <option value="RESOLVED">Resolved</option>
              <option value="DISMISSED">Dismissed</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 focus:border-sky-500 focus:outline-none"
              aria-label="Filter by severity"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        {/* Cases List */}
        {cases.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-8 text-center text-sm text-slate-400">
            No audit cases match your active filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4">Ticket / QR</th>
                  <th className="py-3 px-3">Severity &amp; Status</th>
                  <th className="py-3 px-3">Train &amp; Vendor</th>
                  <th className="py-3 px-3">Evidence</th>
                  <th className="py-3 px-3">Score</th>
                  <th className="py-3 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {cases.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-900/50 transition group"
                  >
                    <td className="py-3.5 pr-4 align-top">
                      <div className="font-mono-code text-xs font-bold text-sky-300">
                        {c.ticketNumber}
                      </div>
                      <div className="font-mono-code text-[11px] text-slate-500 mt-0.5">
                        {c.qrCode}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatTimeAgo(c.createdAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <SeverityBadge severity={c.severity} />
                        <StatusBadge status={c.status} />
                      </div>
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-xs">
                      <p className="font-semibold text-slate-100 text-xs">
                        {c.trainNumber} • {c.mealName}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {c.vendorName}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-1">
                        {c.passengerComment}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono-code text-xs text-slate-300">
                        <Camera className="h-3 w-3 text-amber-400" />
                        {c.evidenceCount}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <HygieneScorePill score={c.hygieneScore} />
                    </td>
                    <td className="py-3.5 pl-3 align-top text-right">
                      <Link
                        href={`/dashboard/cases/${c.id}`}
                        className="inline-flex items-center rounded-xl bg-sky-500/15 border border-sky-500/30 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition"
                      >
                        Inspect →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
