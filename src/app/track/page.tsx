"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Search,
  ShieldAlert,
  TrainFront,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import {
  HygieneScorePill,
  SeverityBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import {
  AuditSeverity,
  AuditStatus,
  HYGIENE_FLAG_LABELS,
  HygieneFlag,
} from "@/types/audit";

interface TicketView {
  ticketNumber: string;
  status: AuditStatus;
  severity: AuditSeverity;
  hygieneScore: number;
  penaltyIssued: boolean;
  resolutionSummary: string | null;
  createdAt: string;
  updatedAt: string;
  vendorName: string;
  fssaiLicense: string;
  trainNumber: string;
  trainName: string;
  mealName: string;
  qrCode: string;
  hygieneFlags: HygieneFlag[];
  evidenceCount: number;
  actions: {
    id: string;
    actorName: string;
    actorRole: string;
    actionType: string;
    note: string;
    newStatus: AuditStatus | null;
    createdAt: string;
  }[];
}

function TrackerContent() {
  const searchParams = useSearchParams();
  const initialTicket = searchParams.get("ticket") ?? "";
  const [ticketInput, setTicketInput] = useState(initialTicket);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketView | null>(null);

  async function lookupTicket(code: string) {
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/tickets/${encodeURIComponent(code.trim())}`
      );
      const json = await res.json();
      if (!res.ok) {
        setTicket(null);
        setError(json.error || "Ticket not found.");
        return;
      }
      setTicket(json);
    } catch {
      setError("Failed to look up ticket status.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialTicket) {
      void lookupTicket(initialTicket);
    }
  }, [initialTicket]);

  return (
    <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 space-y-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-white">
          Track Food Audit Complaint
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Enter your ticket ID to inspect live railway quality team actions and
          resolution status.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookupTicket(ticketInput);
          }}
          className="mt-5 flex gap-3"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value)}
              placeholder="Enter Ticket ID (e.g., AUD-409K8M)"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 py-3 pl-10 pr-4 font-mono-code text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50 transition cursor-pointer"
          >
            {loading ? "Searching..." : "Track"}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Sample Tickets:</span>
          {["AUD-409K8M", "AUD-712P3X", "AUD-284T9Q", "AUD-915J2R"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTicketInput(t);
                void lookupTicket(t);
              }}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono-code text-sky-300 hover:border-sky-500/40 cursor-pointer"
            >
              {t}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            {error}
          </div>
        )}
      </div>

      {ticket && (
        <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono-code text-lg font-bold text-sky-300">
                  {ticket.ticketNumber}
                </span>
                <StatusBadge status={ticket.status} />
                <SeverityBadge severity={ticket.severity} />
                <HygieneScorePill score={ticket.hygieneScore} />
              </div>
              <h2 className="mt-2 text-lg font-bold text-white">
                {ticket.mealName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400 flex items-center gap-1.5">
                <TrainFront className="h-3.5 w-3.5 text-amber-400" />
                {ticket.trainNumber} {ticket.trainName} • {ticket.vendorName}
              </p>
            </div>
            {ticket.penaltyIssued && (
              <span className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-300">
                Penalty / Show-Cause Issued
              </span>
            )}
          </div>

          {ticket.hygieneFlags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {ticket.hygieneFlags.map((flag) => (
                <span
                  key={flag}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200"
                >
                  {HYGIENE_FLAG_LABELS[flag]?.label ?? flag}
                </span>
              ))}
            </div>
          )}

          {ticket.resolutionSummary && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                Official Inspector Resolution
              </p>
              {ticket.resolutionSummary}
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-sky-400" />
              Audit Action Timeline
            </h3>
            <div className="space-y-3">
              {ticket.actions.map((action) => (
                <div
                  key={action.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      {action.actorName}{" "}
                      <span className="font-mono-code text-[11px] font-normal text-sky-400">
                        ({action.actorRole})
                      </span>
                    </span>
                    <span className="font-mono-code text-[11px] text-slate-500">
                      {new Date(action.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    {action.note}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function TrackPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl p-8 text-sm text-slate-400">
            Loading complaint tracker...
          </div>
        }
      >
        <TrackerContent />
      </Suspense>
    </div>
  );
}
