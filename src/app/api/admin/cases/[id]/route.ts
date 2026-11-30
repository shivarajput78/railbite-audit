import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { getAuditCaseDetail, updateAuditCase } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z
    .enum(["OPEN", "UNDER_REVIEW", "ACTION_TAKEN", "RESOLVED", "DISMISSED"])
    .optional(),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  assignedInspectorId: z.string().nullable().optional(),
  resolutionSummary: z.string().max(1500).optional(),
  penaltyIssued: z.boolean().optional(),
  actionNote: z.string().min(3).max(1000),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const detail = await getAuditCaseDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Audit case not found." }, { status: 404 });
  }

  return NextResponse.json({ detail });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await updateAuditCase(id, session, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Audit case not found." }, { status: 404 });
  }

  return NextResponse.json({ detail: updated });
}
