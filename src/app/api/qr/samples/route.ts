import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { listSampleQrBatches } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin =
    request.nextUrl.origin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";

  const batches = await listSampleQrBatches();
  const enriched = await Promise.all(
    batches.map(async (item) => {
      const scanUrl = `${origin}/scan/${item.qrCode}`;
      const qrDataUrl = await QRCode.toDataURL(scanUrl, {
        width: 240,
        margin: 1,
        color: {
          dark: "#0f172a",
          light: "#f8fafc",
        },
      });
      return {
        ...item,
        scanUrl,
        qrDataUrl,
      };
    })
  );

  return NextResponse.json({ batches: enriched });
}
