import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { CaseInspectorClient } from "@/components/CaseInspectorClient";
import { getServerSession } from "@/lib/auth";
import { getAuditCaseDetail, listInspectors } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  const { id } = await params;
  const [detail, inspectors] = await Promise.all([
    getAuditCaseDetail(id),
    listInspectors(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <DashboardShell user={session}>
      <CaseInspectorClient initialDetail={detail} inspectors={inspectors} />
    </DashboardShell>
  );
}
