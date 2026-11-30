"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Gavel,
  Loader2,
  Maximize2,
  ShieldAlert,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import {
  HygieneScorePill,
  SeverityBadge,
  StatusBadge,
  VendorStatusBadge,
} from "@/components/StatusBadges";
import {
  AuditCaseDetail,
  AuditSeverity,
  AuditStatus,
  HYGIENE_FLAG_LABELS,
  SessionUser,
} from "@/types/audit";

export function CaseInspectorClient({
  initialDetail,
  inspectors,
}: {
  initialDetail: AuditCaseDetail;
  inspectors: SessionUser[];
}) {
  const [detail, setDetail] = useState(initialDetail);
  const [status, setStatus] = useState<AuditStatus>(
    initialDetail.auditCase.status
  );
  const [severity, setSeverity] = useState<AuditSeverity>(
    initialDetail.auditCase.severity
  );
  const [assignedInspectorId, setAssignedInspectorId] = useState<string>(
    initialDetail.auditCase.assignedInspectorId ?? ""
  );
  const [penaltyIssued, setPenaltyIssued] = useState(
    initialDetail.auditCase.penaltyIssued
  );
  const [resolutionSummary, setResolutionSummary] = useState(
    initialDetail.auditCase.resolutionSummary ?? ""
  );
  const [actionNote, setActionNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/cases/${encodeURIComponent(detail.auditCase.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            severity,
            assignedInspectorId: assignedInspectorId || null,
            resolutionSummary: resolutionSummary || undefined,
            penaltyIssued,
            actionNote,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save inspection update.");
        return;
      }
      setDetail(json.detail);
      setActionNote("");
      setMessage("Audit case updated and logged to PostgreSQL timeline.");
    } catch {
      setError("Network error updating case.");
    } finally {
      setSaving(false);
    }
  }

  const fb = detail.feedback;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-sky-300 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Audit Queue
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono-code text-2xl font-bold text-white">
              {detail.auditCase.ticketNumber}
            </h1>
            <StatusBadge status={detail.auditCase.status} />
            <SeverityBadge severity={detail.auditCase.severity} />
            <HygieneScorePill score={detail.auditCase.hygieneScore} />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {detail.train.trainNumber} {detail.train.trainName} •{" "}
            {detail.batch?.mealName ?? "Authorized Meal Packet"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2.5 text-right">
          <p className="text-[11px] text-slate-400">QR Batch Token</p>
          <p className="font-mono-code text-xs font-bold text-sky-300">
            {detail.auditCase.qrCode}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: MongoDB Evidence Vault + Timeline */}
        <div className="lg:col-span-7 space-y-6">
          {/* MongoDB Passenger Evidence Card */}
          <div className="glass-panel rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Camera className="h-4 w-4 text-emerald-400" />
                Passenger Evidence Document (MongoDB)
              </h2>
              <span className="font-mono-code text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded">
                DOC: {detail.auditCase.feedbackDocId.slice(0, 12)}...
              </span>
            </div>

            {fb ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Hygiene", val: fb.ratings.hygiene },
                    { label: "Seal", val: fb.ratings.packagingSeal },
                    { label: "Taste", val: fb.ratings.tasteQuality },
                    { label: "Temp", val: fb.ratings.temperature },
                  ].map((r) => (
                    <div
                      key={r.label}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                    >
                      <p className="text-[11px] text-slate-400">{r.label}</p>
                      <p className="mt-1 flex items-center gap-1 font-mono-code text-sm font-bold text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-amber-400" />
                        {r.val}/5
                      </p>
                    </div>
                  ))}
                </div>

                {fb.hygieneFlags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {fb.hygieneFlags.map((flag) => (
                      <span
                        key={flag}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-200"
                      >
                        <ShieldAlert className="h-3 w-3 text-rose-400" />
                        {HYGIENE_FLAG_LABELS[flag]?.label ?? flag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-400">
                    <span>
                      Passenger:{" "}
                      <strong className="text-slate-200">
                        {fb.passengerName}
                      </strong>{" "}
                      ({fb.passengerPhoneMasked})
                    </span>
                    <span className="font-mono-code">
                      {fb.coach ? `Coach ${fb.coach}` : ""}{" "}
                      {fb.seat ? `Seat ${fb.seat}` : ""}{" "}
                      {fb.pnrMasked ? `• PNR ${fb.pnrMasked}` : ""}
                    </span>
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    “{fb.comment}”
                  </p>
                </div>

                {/* Photo Evidence */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                    Captured Food Photos ({fb.images.length})
                  </h3>
                  {fb.images.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-xs text-slate-500">
                      No food images attached to this submission.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {fb.images.map((img) => (
                        <div
                          key={img.id}
                          className="group relative overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
                        >
                          <img
                            src={img.dataUrl}
                            alt={img.filename}
                            className="h-48 w-full object-cover cursor-pointer group-hover:scale-[1.02] transition"
                            onClick={() => setZoomImage(img.dataUrl)}
                          />
                          <button
                            type="button"
                            onClick={() => setZoomImage(img.dataUrl)}
                            className="absolute right-2 top-2 rounded-lg bg-slate-950/80 p-1.5 text-slate-200 border border-slate-700 hover:text-white cursor-pointer"
                            aria-label="Enlarge evidence photo"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                          <div className="p-2.5 border-t border-slate-800">
                            <p className="truncate text-xs font-medium text-slate-200">
                              {img.filename}
                            </p>
                            <p className="font-mono-code text-[10px] text-slate-500 truncate">
                              SHA256: {img.sha256}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400">
                Feedback document unavailable.
              </p>
            )}
          </div>

          {/* Audit Action Timeline */}
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-sky-400" />
              Immutable Audit Action Log (PostgreSQL)
            </h2>
            <div className="space-y-3">
              {detail.actions.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      {a.actorName}{" "}
                      <span className="font-mono-code text-[11px] font-normal text-sky-400">
                        ({a.actorRole})
                      </span>
                    </span>
                    <span className="font-mono-code text-[11px] text-slate-500">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    {a.note}
                  </p>
                  {a.newStatus && (
                    <p className="mt-2 font-mono-code text-[11px] text-amber-300">
                      Transition: {a.previousStatus ?? "NEW"} → {a.newStatus}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Vendor Info + Enforcement Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">
                Authorized Vendor Profile
              </h2>
              <VendorStatusBadge status={detail.vendor.status} />
            </div>
            <p className="text-sm font-semibold text-sky-200">
              {detail.vendor.name}
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 pt-1">
              <div>
                <span className="block text-[10px] uppercase">FSSAI No.</span>
                <span className="font-mono-code text-slate-200">
                  {detail.vendor.fssaiLicense}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase">Empanelment</span>
                <span className="font-mono-code text-slate-200">
                  {detail.vendor.irctcEmpanelmentId}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase">Base Hub</span>
                <span className="text-slate-200">
                  {detail.vendor.baseStation}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase">
                  Compliance Index
                </span>
                <span className="font-mono-code text-amber-300 font-bold">
                  {detail.vendor.complianceScore}%
                </span>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleUpdate}
            className="glass-panel rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Gavel className="h-4 w-4 text-amber-400" />
              Inspector Triage &amp; Enforcement
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Case Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AuditStatus)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                  <option value="ACTION_TAKEN">ACTION_TAKEN</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="DISMISSED">DISMISSED</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Severity
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as AuditSeverity)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Assign Food Safety Officer
              </label>
              <div className="relative">
                <UserCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <select
                  value={assignedInspectorId}
                  onChange={(e) => setAssignedInspectorId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-9 pr-3 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {inspectors.map((insp) => (
                    <option key={insp.id} value={insp.id}>
                      {insp.fullName} ({insp.zone} • {insp.badgeNumber})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={penaltyIssued}
                onChange={(e) => setPenaltyIssued(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-500"
              />
              <div>
                <span className="block text-xs font-bold text-rose-200">
                  Issue Vendor Penalty / Show-Cause Notice
                </span>
                <span className="block text-[11px] text-slate-400">
                  Flags vendor record and notifies passenger tracker
                </span>
              </div>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Official Resolution Summary (visible on Ticket Tracker)
              </label>
              <textarea
                rows={2}
                value={resolutionSummary}
                onChange={(e) => setResolutionSummary(e.target.value)}
                placeholder="e.g., Pantry car stock inspected at Jhansi; batch quarantined..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Audit Log Note *
              </label>
              <textarea
                required
                minLength={3}
                rows={2}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Describe inspection findings or action taken..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            {message && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                {message}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Committing Update...
                </>
              ) : (
                "Save Audit Decision"
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Lightbox Modal */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setZoomImage(null)}
        >
          <div
            className="relative max-w-4xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="absolute -top-11 right-0 rounded-xl border border-slate-700 bg-slate-900 p-2 text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Close enlarged photo"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomImage}
              alt="Enlarged food evidence"
              className="max-h-[82vh] w-full rounded-2xl border border-slate-700 object-contain bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
}
