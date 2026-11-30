"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Database,
  Menu,
  QrCode,
  SearchCheck,
  ShieldCheck,
  TrainFront,
  X,
} from "lucide-react";
import { HealthStatus, SessionUser } from "@/types/audit";

export function Navbar({ initialUser }: { initialUser?: SessionUser | null }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [user, setUser] = useState<SessionUser | null>(initialUser ?? null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => setHealth(data))
      .catch(() => {});

    if (initialUser === undefined) {
      fetch("/api/auth/me")
        .then((r) => (r.ok ? r.json() : { user: null }))
        .then((data) => setUser(data.user ?? null))
        .catch(() => {});
    }
  }, [initialUser]);

  const links = [
    { href: "/", label: "QR Scanner", icon: QrCode },
    { href: "/track", label: "Track Ticket", icon: SearchCheck },
    {
      href: user ? "/dashboard" : "/login",
      label: user ? "Audit Command" : "Quality Portal",
      icon: ShieldCheck,
    },
  ];

  const pgConnected = health?.databases.postgres.mode === "connected";
  const mongoConnected = health?.databases.mongodb.mode === "connected";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060911]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/20 via-amber-500/15 to-emerald-500/20 border border-sky-500/30 shadow-lg shadow-sky-500/10 group-hover:border-sky-400/60 transition">
            <TrainFront className="h-5 w-5 text-sky-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-100">
                RailBite
              </span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono-code text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-500/30">
                AUDIT
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Railway Food Hygiene &amp; QR Verification
            </p>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-2">
          {links.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}

          {health && (
            <div
              title={`PostgreSQL: ${health.databases.postgres.detail} | MongoDB: ${health.databases.mongodb.detail}`}
              className="ml-2 inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-[11px] font-mono-code text-slate-300"
            >
              <Database className="h-3.5 w-3.5 text-sky-400" />
              <span
                className={pgConnected ? "text-emerald-400" : "text-amber-300"}
              >
                PG:{pgConnected ? "LIVE" : "DEMO"}
              </span>
              <span className="text-slate-600">•</span>
              <span
                className={
                  mongoConnected ? "text-emerald-400" : "text-amber-300"
                }
              >
                MONGO:{mongoConnected ? "LIVE" : "DEMO"}
              </span>
            </div>
          )}
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden rounded-xl border border-slate-800 bg-slate-900/80 p-2 text-slate-300 hover:text-white"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#070B14] px-4 py-3 space-y-1.5">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/70"
              >
                <Icon className="h-4 w-4 text-sky-400" />
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
