import { NextRequest, NextResponse } from "next/server";
import { verifyQrCode } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

function extractQrCode(raw: string): string {
  const trimmed = raw.trim();
  const scanMatch = trimmed.match(/\/scan\/([A-Za-z0-9_-]+)/i);
  if (scanMatch?.[1]) {
    return scanMatch[1].toUpperCase();
  }
  return trimmed.toUpperCase();
}

export async function GET(request: NextRequest) {
  const rawCode = request.nextUrl.searchParams.get("code");
  const track = request.nextUrl.searchParams.get("track") === "1";

  if (!rawCode || !rawCode.trim()) {
    return NextResponse.json(
      { error: "QR code parameter is required." },
      { status: 400 }
    );
  }

  const normalized = extractQrCode(rawCode);
  const info = await verifyQrCode(normalized, track);
  if (!info) {
    return NextResponse.json(
      {
        authorized: false,
        qrCode: normalized,
        error:
          "Unregistered or counterfeit QR code. This meal packet is not in the authorized IRCTC/RailBite registry.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json({
    authorized: info.isAuthorized,
    data: info,
  });
}
