"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Loader2, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";

const DEMO_ACCOUNTS = [
  {
    role: "Chief Food Safety Admin",
    email: "admin@railbite.in",
    pass: "Admin@123",
    badge: "HQ-CFSO-001",
  },
  {
    role: "Quality Inspector (NR)",
    email: "inspector@railbite.in",
    pass: "Inspector@123",
    badge: "NR-INSP-104",
  },
  {
    role: "Zone Supervisor (WR)",
    email: "supervisor@railbite.in",
    pass: "Supervisor@123",
    badge: "WR-SUP-219",
  },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid credentials.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error communicating with authentication server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md glass-panel rounded-3xl p-7 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 border border-sky-500/35 text-sky-400">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            Railway Quality Command Login
          </h1>
          <p className="text-xs text-slate-400">
            Authorized access for Food Safety Inspectors, Zone Supervisors, and
            Admins.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Officer Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="inspector@railbite.in"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 py-3 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60 transition cursor-pointer shadow-lg shadow-sky-500/20"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying Credentials...
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                Sign In to Audit Dashboard
              </>
            )}
          </button>
        </form>

        <div className="border-t border-slate-800 pt-5 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-amber-400" />
            Quick-Fill Officer Credentials (Evaluation)
          </p>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                }}
                className="w-full flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-left hover:border-sky-500/40 transition cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    {acc.role}
                  </p>
                  <p className="font-mono-code text-[11px] text-slate-400">
                    {acc.email} / {acc.pass}
                  </p>
                </div>
                <span className="font-mono-code text-[10px] text-sky-400 bg-sky-500/10 border border-sky-500/25 px-2 py-0.5 rounded">
                  {acc.badge}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-slate-400">
            Loading login portal...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
