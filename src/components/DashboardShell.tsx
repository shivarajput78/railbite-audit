"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  ClipboardList,
  LogOut,
  QrCode,
  ShieldCheck,
  TrainFront,
} from "lucide-react";
import { SessionUser } from "@/types/audit";

export function DashboardShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navItems = [
    { href: "/dashboard", label: "Audit Queue", icon: ClipboardList },
    {
      href: "/dashboard/qr-generator",
      label: "QR Batch Studio",
      icon: QrCode,
    },
    { href: "/dashboard/vendors", label: "Vendor Compliance", icon: Building2 },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-68 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#070B14]/95 backdrop-blur-xl flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-400">
                <TrainFront className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">RailBite Command</p>
                <p className="font-mono-code text-[10px] text-amber-400">
                  QUALITY AUDIT DESK
                </p>
              </div>
            </Link>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
            {navItems.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard" ||
                    pathname.startsWith("/dashboard/cases")
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                    active
                      ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Officer Profile Card */}
        <div className="p-4 border-t border-slate-800/80 hidden lg:block space-y-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-bold text-white truncate">
                {user.fullName}
              </span>
            </div>
            <p className="mt-1 font-mono-code text-[11px] text-slate-400">
              {user.role} • {user.zone} • {user.badgeNumber}
            </p>
          </div>

          <div className="flex gap-2">
            <Link
              href="/"
              className="flex-1 text-center rounded-xl border border-slate-800 bg-slate-900 py-2 text-xs font-medium text-slate-300 hover:text-white transition"
            >
              Public Portal
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <div className="lg:hidden flex items-center justify-between px-4 py-2.5 border-b border-slate-800/80 bg-slate-950/80 text-xs">
          <span className="text-slate-300 font-medium">
            {user.fullName}{" "}
            <span className="font-mono-code text-sky-400">({user.role})</span>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="text-rose-400 font-semibold"
          >
            Logout
          </button>
        </div>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
