import Link from "next/link";
import {
  AlertOctagon,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Clock,
  ShieldAlert,
  TrainFront,
  Utensils,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PassengerFeedbackForm } from "@/components/PassengerFeedbackForm";
import { VendorStatusBadge } from "@/components/StatusBadges";
import { getServerSession } from "@/lib/auth";
import { verifyQrCode } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export default async function ScanQrPage({
  params,
}: {
  params: Promise<{ qrCode: string }>;
}) {
  const [{ qrCode }, session] = await Promise.all([params, getServerSession()]);
  const decoded = decodeURIComponent(qrCode);
  const info = await verifyQrCode(decoded, true);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar initialUser={session} />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-sky-300 transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to QR Scanner
        </Link>

        {!info ? (
          <div className="glass-panel rounded-2xl p-8 text-center space-y-4 border-rose-500/35">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
              <ShieldAlert className="h-9 w-9" />
            </div>
            <h1 className="text-2xl font-bold text-white">
              Unverified / Counterfeit Packaging Code
            </h1>
            <p className="text-sm text-slate-300 max-w-lg mx-auto">
              Code{" "}
              <span className="font-mono-code font-bold text-rose-300">
                {decoded.toUpperCase()}
              </span>{" "}
              is not registered in the authorized Railway Catering QR database.
              Do not consume unsealed or unauthorized meals.
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950"
              >
                Scan Another QR Code
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Verified Packet Card */}
            <div className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Authorized Packaging Verified
                    </span>
                    <span className="font-mono-code text-xs font-bold text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-full px-3 py-1">
                      {info.qrCode}
                    </span>
                    {info.isExpired && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-300">
                        <AlertOctagon className="h-3.5 w-3.5" />
                        SHELF-LIFE EXPIRED
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl font-bold text-white pt-1">
                    {info.batch.mealName}
                  </h1>
                </div>
                <VendorStatusBadge status={info.vendor.status} />
              </div>

              {info.isExpired && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
                  <AlertOctagon className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  <span>
                    <strong>Safety Alert:</strong> This meal batch expired on{" "}
                    {new Date(info.batch.expiresAt).toLocaleString()}. Please
                    report immediately below if served on board.
                  </span>
                </div>
              )}

              {info.vendor.status !== "ACTIVE" && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                  <strong>Vendor Compliance Notice:</strong>{" "}
                  {info.vendor.name} is currently marked{" "}
                  <span className="font-mono-code font-bold">
                    {info.vendor.status}
                  </span>{" "}
                  by Railway Quality Control.
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 pt-1">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-sky-400" />
                    Authorized Vendor
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {info.vendor.name}
                  </p>
                  <p className="mt-0.5 font-mono-code text-[11px] text-slate-400">
                    FSSAI: {info.vendor.fssaiLicense}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <TrainFront className="h-3.5 w-3.5 text-amber-400" />
                    Train &amp; Route
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {info.train.trainNumber} {info.train.trainName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {info.train.route}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Utensils className="h-3.5 w-3.5 text-emerald-400" />
                    Kitchen &amp; Batch
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {info.batch.kitchenUnit}
                  </p>
                  <p className="mt-0.5 font-mono-code text-[11px] text-slate-400">
                    Batch: {info.batch.batchCode}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-rose-400" />
                    Prep &amp; Consume By
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-200">
                    Prep: {new Date(info.batch.preparedAt).toLocaleTimeString()}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-amber-300">
                    Exp: {new Date(info.batch.expiresAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            </div>

            <PassengerFeedbackForm info={info} />
          </>
        )}
      </main>
    </div>
  );
}
