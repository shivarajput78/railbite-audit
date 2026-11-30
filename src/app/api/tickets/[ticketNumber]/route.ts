import { NextRequest, NextResponse } from "next/server";
import { getTicketStatus } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ ticketNumber: string }> }
) {
  const { ticketNumber } = await context.params;
  if (!ticketNumber || ticketNumber.trim().length < 4) {
    return NextResponse.json(
      { error: "Valid ticket number is required." },
      { status: 400 }
    );
  }

  const detail = await getTicketStatus(ticketNumber);
  if (!detail) {
    return NextResponse.json(
      { error: `No audit ticket found matching "${ticketNumber.toUpperCase()}".` },
      { status: 404 }
    );
  }

  // Return sanitized passenger-facing view
  return NextResponse.json({
    ticketNumber: detail.auditCase.ticketNumber,
    status: detail.auditCase.status,
    severity: detail.auditCase.severity,
    hygieneScore: detail.auditCase.hygieneScore,
    penaltyIssued: detail.auditCase.penaltyIssued,
    resolutionSummary: detail.auditCase.resolutionSummary,
    createdAt: detail.auditCase.createdAt,
    updatedAt: detail.auditCase.updatedAt,
    vendorName: detail.vendor.name,
    fssaiLicense: detail.vendor.fssaiLicense,
    trainNumber: detail.train.trainNumber,
    trainName: detail.train.trainName,
    mealName: detail.batch?.mealName ?? "Authorized Meal Packet",
    qrCode: detail.auditCase.qrCode,
    hygieneFlags: detail.feedback?.hygieneFlags ?? [],
    evidenceCount: detail.feedback?.images?.length ?? 0,
    actions: detail.actions.map((a) => ({
      id: a.id,
      actorName: a.actorName,
      actorRole: a.actorRole,
      actionType: a.actionType,
      note: a.note,
      newStatus: a.newStatus,
      createdAt: a.createdAt,
    })),
  });
}
