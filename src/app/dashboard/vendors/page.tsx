"use client";

import { useEffect, useState } from "react";
import { Building2, ShieldAlert } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { HygieneScorePill, VendorStatusBadge } from "@/components/StatusBadges";
import { SessionUser, Vendor, VendorStatus } from "@/types/audit";

interface VendorRow extends Vendor {
  totalCases: number;
  openCases: number;
}

export default function VendorsPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadData() {
    try {
      const [meRes, vRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/admin/vendors"),
      ]);
      if (meRes.ok) setUser((await meRes.json()).user);
      if (vRes.ok) setVendors((await vRes.json()).vendors ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function changeVendorStatus(vendorId: string, status: VendorStatus) {
    setError(null);
    const res = await fetch(`/api/admin/vendors/${vendorId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Unable to update vendor status.");
      return;
    }
    setVendors((prev) =>
      prev.map((v) => (v.id === vendorId ? { ...v, status } : v))
    );
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">
        Loading Vendor Compliance Registry...
      </div>
    );
  }

  const canModify = user.role === "ADMIN" || user.role === "SUPERVISOR";

  return (
    <DashboardShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Building2 className="h-6 w-6 text-amber-400" />
            Authorized Catering Vendor Compliance
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            FSSAI license verification, rolling hygiene scores, and suspension
            controls stored in PostgreSQL.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            {error}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {vendors.map((v) => (
            <div key={v.id} className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono-code text-[11px] text-sky-300">
                    {v.vendorCode} • {v.zone} Zone
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-white">
                    {v.name}
                  </h2>
                  <p className="text-xs text-slate-400">{v.baseStation}</p>
                </div>
                <VendorStatusBadge status={v.status} />
              </div>

              <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div>
                  <p className="text-[10px] uppercase text-slate-500">FSSAI</p>
                  <p className="font-mono-code text-slate-200 mt-0.5">
                    {v.fssaiLicense}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-500">Cases</p>
                  <p className="font-mono-code text-slate-200 mt-0.5">
                    {v.openCases} open / {v.totalCases}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-500">
                    Compliance
                  </p>
                  <div className="mt-0.5">
                    <HygieneScorePill score={v.complianceScore} />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-400">
                  IRCTC ID: {v.irctcEmpanelmentId}
                </span>
                {canModify ? (
                  <div className="flex gap-1.5">
                    {(["ACTIVE", "WATCHLIST", "SUSPENDED"] as VendorStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={v.status === st}
                          onClick={() => void changeVendorStatus(v.id, st)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                            v.status === st
                              ? "border-sky-500/40 bg-sky-500/20 text-sky-200"
                              : "border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    Admin/Supervisor required to suspend
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
