import Link from "next/link";
import {
  Camera,
  Database,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  TrainFront,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { QrScannerPanel } from "@/components/QrScannerPanel";
import { getServerSession } from "@/lib/auth";
import { getDashboardMetrics } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [session, metrics] = await Promise.all([
    getServerSession(),
    getDashboardMetrics(),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar initialUser={session} />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-12 space-y-10">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-br from-[#0D1526] via-[#090E1A] to-[#0B1322] p-6 sm:p-10 shadow-2xl">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
          <div className="absolute -left-24 -bottom-24 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

          <div className="relative grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300">
                <TrainFront className="h-3.5 w-3.5" />
                Railway Catering Hygiene &amp; Compliance Platform
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
                Scan Food Packaging.{" "}
                <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
                  Audit Hygiene in Seconds.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                Every authorized railway meal packet carries a verifiable QR
                seal. Passengers verify kitchen authenticity, upload food
                evidence photos, and escalate hygiene issues directly to
                Regional Food Safety Inspectors.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href="#scanner"
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400 transition shadow-lg shadow-sky-500/20"
                >
                  <Camera className="h-4 w-4" />
                  Scan Packaging QR
                </a>
                <Link
                  href="/track"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition"
                >
                  <FileCheck2 className="h-4 w-4 text-amber-400" />
                  Track Complaint
                </Link>
                <Link
                  href={session ? "/dashboard" : "/login"}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20 transition"
                >
                  <LockKeyhole className="h-4 w-4" />
                  {session ? "Open Quality Command" : "Inspector Dashboard"}
                </Link>
              </div>
            </div>

            {/* Live Telemetry Strip */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
              {[
                {
                  label: "QR Scans Logged",
                  value: metrics.totalQrScans.toLocaleString(),
                  sub: `${metrics.totalQrBatches} Active Batches`,
                  accent: "text-sky-400",
                },
                {
                  label: "Avg Hygiene Index",
                  value: `${metrics.avgHygieneScore}%`,
                  sub: "Weighted Seal + Prep Score",
                  accent: "text-emerald-400",
                },
                {
                  label: "Active Escalations",
                  value: String(metrics.openCases + metrics.underReviewCases),
                  sub: `${metrics.criticalCases} Critical Alerts`,
                  accent: "text-rose-400",
                },
                {
                  label: "SLA Triage Rate",
                  value: `${metrics.slaComplianceRate}%`,
                  sub: `${metrics.flaggedVendors} Vendors Flagged`,
                  accent: "text-amber-400",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-4 backdrop-blur-md"
                >
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    {stat.label}
                  </p>
                  <p
                    className={`mt-1.5 font-mono-code text-2xl font-bold ${stat.accent}`}
                  >
                    {stat.value}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive QR Scanner */}
        <section id="scanner">
          <QrScannerPanel />
        </section>

        {/* Dual-Database Engineering Highlight */}
        <section className="glass-panel rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400 mb-2">
            <Database className="h-4 w-4" />
            Polyglot Persistence Architecture
          </div>
          <h2 className="text-xl font-bold text-white">
            Dual-Database Engine: PostgreSQL + MongoDB
          </h2>
          <p className="mt-1 text-sm text-slate-400 max-w-3xl">
            Designed with clear data-boundary separation for high-throughput
            railway audits and strict regulatory traceability.
          </p>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sky-300 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  PostgreSQL (Relational Core)
                </h3>
                <span className="font-mono-code text-[11px] text-sky-400/80">
                  ACID &amp; Foreign Keys
                </span>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                <li>
                  • <span className="font-mono-code text-sky-200">vendors</span>{" "}
                  &amp; <span className="font-mono-code text-sky-200">trains</span>:
                  FSSAI license numbers, IRCTC empanelment IDs, compliance
                  scores
                </li>
                <li>
                  •{" "}
                  <span className="font-mono-code text-sky-200">
                    packaging_batches
                  </span>
                  : Signed QR batch codes, kitchen bay, expiry timestamps
                </li>
                <li>
                  •{" "}
                  <span className="font-mono-code text-sky-200">
                    audit_cases
                  </span>{" "}
                  &amp;{" "}
                  <span className="font-mono-code text-sky-200">
                    audit_actions
                  </span>
                  : Case SLA states, inspector assignments, penalty memos
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-emerald-300 flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  MongoDB (Document &amp; Evidence Store)
                </h3>
                <span className="font-mono-code text-[11px] text-emerald-400/80">
                  Flexible BSON + Media
                </span>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                <li>
                  •{" "}
                  <span className="font-mono-code text-emerald-200">
                    passenger_feedbacks
                  </span>
                  : Multi-axis quality ratings, variable hygiene flag arrays
                </li>
                <li>
                  • Embedded{" "}
                  <span className="font-mono-code text-emerald-200">
                    images[]
                  </span>{" "}
                  payloads with SHA-256 integrity hashes &amp; capture timestamps
                </li>
                <li>
                  • Device &amp; scan-source telemetry linked via{" "}
                  <span className="font-mono-code text-emerald-200">
                    feedbackDocId
                  </span>{" "}
                  to PostgreSQL audit cases
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-[#050810] py-6 text-center text-xs text-slate-500">
        RailBite Audit Platform • Next.js + PostgreSQL + MongoDB • Passenger Food
        Safety &amp; Quality Assurance
      </footer>
    </div>
  );
}
