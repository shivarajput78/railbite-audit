import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { AuditDashboardClient } from "@/components/AuditDashboardClient";
import { getServerSession } from "@/lib/auth";
import {
  getDashboardMetrics,
  getDatabaseHealth,
  listAuditCases,
} from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  const [metrics, cases, health] = await Promise.all([
    getDashboardMetrics(),
    listAuditCases(),
    getDatabaseHealth(),
  ]);

  return (
    <DashboardShell user={session}>
      <AuditDashboardClient
        initialMetrics={metrics}
        initialCases={cases}
        initialHealth={health}
      />
    </DashboardShell>
  );
}
