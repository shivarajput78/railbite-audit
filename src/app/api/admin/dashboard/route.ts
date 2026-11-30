import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import {
  getDashboardMetrics,
  getDatabaseHealth,
  listAuditCases,
  listInspectors,
} from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = request.nextUrl.searchParams.get("status") ?? "ALL";
  const severity = request.nextUrl.searchParams.get("severity") ?? "ALL";
  const search = request.nextUrl.searchParams.get("search") ?? "";

  const [metrics, cases, inspectors, health] = await Promise.all([
    getDashboardMetrics(),
    listAuditCases({ status, severity, search }),
    listInspectors(),
    getDatabaseHealth(),
  ]);

  return NextResponse.json({
    user: session,
    metrics,
    cases,
    inspectors,
    health,
  });
}
