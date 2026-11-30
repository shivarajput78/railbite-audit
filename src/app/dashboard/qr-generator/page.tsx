"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  PlusCircle,
  QrCode,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { MealCategory, SessionUser, Train, Vendor, VerifiedQRInfo } from "@/types/audit";

interface BatchItem extends VerifiedQRInfo {
  scanUrl: string;
  qrDataUrl: string;
}

export default function QrGeneratorPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [trains, setTrains] = useState<Train[]>([]);
  const [loading, setLoading] = useState(true);

  const [vendorId, setVendorId] = useState("");
  const [trainId, setTrainId] = useState("");
  const [mealName, setMealName] = useState("");
  const [mealCategory, setMealCategory] = useState<MealCategory>("Lunch");
  const [kitchenUnit, setKitchenUnit] = useState("");
  const [shelfLifeHours, setShelfLifeHours] = useState(6);
  const [creating, setCreating] = useState(false);
  const [createdMsg, setCreatedMsg] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [meRes, batchRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/admin/batches"),
      ]);
      if (meRes.ok) {
        const meJson = await meRes.json();
        setUser(meJson.user);
      }
      if (batchRes.ok) {
        const json = await batchRes.json();
        setBatches(json.batches ?? []);
        setVendors(json.vendors ?? []);
        setTrains(json.trains ?? []);
        if (!vendorId && json.vendors?.[0]) setVendorId(json.vendors[0].id);
        if (!trainId && json.trains?.[0]) setTrainId(json.trains[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreatedMsg(null);
    try {
      const res = await fetch("/api/admin/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId,
          trainId,
          mealName,
          mealCategory,
          kitchenUnit,
          shelfLifeHours,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setCreatedMsg(
          `Authorized QR Batch ${json.batch.qrCode} registered in PostgreSQL.`
        );
        setMealName("");
        setKitchenUnit("");
        await loadAll();
      }
    } finally {
      setCreating(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">
        Loading QR Batch Studio...
      </div>
    );
  }

  return (
    <DashboardShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <QrCode className="h-6 w-6 text-sky-400" />
            Authorized Packaging QR Studio
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Issue cryptographically tracked QR labels for base kitchens and
            on-board pantry cars.
          </p>
        </div>

        <form
          onSubmit={handleCreate}
          className="glass-panel rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-emerald-400" />
            Register New Meal Batch
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Authorized Vendor
              </label>
              <select
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-white"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Assigned Train
              </label>
              <select
                value={trainId}
                onChange={(e) => setTrainId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-white"
              >
                {trains.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.trainNumber} — {t.trainName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Meal Category
              </label>
              <select
                value={mealCategory}
                onChange={(e) =>
                  setMealCategory(e.target.value as MealCategory)
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-white"
              >
                {["Breakfast", "Lunch", "Dinner", "Snack", "Beverage", "Water"].map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Meal / Item Description *
              </label>
              <input
                type="text"
                required
                value={mealName}
                onChange={(e) => setMealName(e.target.value)}
                placeholder="e.g., Standard Veg Combo Thali"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-white placeholder:text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Kitchen / Pantry Unit *
              </label>
              <input
                type="text"
                required
                value={kitchenUnit}
                onChange={(e) => setKitchenUnit(e.target.value)}
                placeholder="e.g., NDLS Base Kitchen Bay 2"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-white placeholder:text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Shelf Life (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={72}
                value={shelfLifeHours}
                onChange={(e) => setShelfLifeHours(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 font-mono-code text-xs text-white"
              />
            </div>
          </div>

          {createdMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {createdMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating QR Label...
              </>
            ) : (
              "Generate Authorized QR Batch"
            )}
          </button>
        </form>

        {/* Active Batches Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {batches.map((b) => (
            <div
              key={b.batch.id}
              className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="flex gap-3.5">
                <img
                  src={b.qrDataUrl}
                  alt={b.qrCode}
                  className="h-24 w-24 rounded-xl bg-white p-1.5 shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-mono-code text-xs font-bold text-sky-300">
                    {b.qrCode}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white line-clamp-2">
                    {b.batch.mealName}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {b.train.trainNumber} • {b.vendor.vendorCode}
                  </p>
                  <p className="mt-1 font-mono-code text-[11px] text-amber-300">
                    Scans: {b.batch.scanCount}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 pt-3 gap-2">
                <a
                  href={b.qrDataUrl}
                  download={`${b.qrCode}.png`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PNG
                </a>
                <Link
                  href={`/scan/${encodeURIComponent(b.qrCode)}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300"
                >
                  Open Scan Page
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
