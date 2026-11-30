import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import {
  createPackagingBatch,
  listSampleQrBatches,
  listVendorsAndTrains,
} from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

const createBatchSchema = z.object({
  vendorId: z.string().min(1),
  trainId: z.string().min(1),
  mealName: z.string().min(3).max(140),
  mealCategory: z.enum([
    "Breakfast",
    "Lunch",
    "Dinner",
    "Snack",
    "Beverage",
    "Water",
  ]),
  kitchenUnit: z.string().min(3).max(100),
  shelfLifeHours: z.number().int().min(1).max(72),
});

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const origin =
    request.nextUrl.origin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";

  const [batches, meta] = await Promise.all([
    listSampleQrBatches(),
    listVendorsAndTrains(),
  ]);

  const enriched = await Promise.all(
    batches.map(async (item) => {
      const scanUrl = `${origin}/scan/${item.qrCode}`;
      const qrDataUrl = await QRCode.toDataURL(scanUrl, {
        width: 240,
        margin: 1,
        color: { dark: "#0f172a", light: "#f8fafc" },
      });
      return { ...item, scanUrl, qrDataUrl };
    })
  );

  return NextResponse.json({
    batches: enriched,
    vendors: meta.vendors,
    trains: meta.trains,
  });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid batch configuration", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const batch = await createPackagingBatch(parsed.data);
  const origin =
    request.nextUrl.origin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";
  const scanUrl = `${origin}/scan/${batch.qrCode}`;
  const qrDataUrl = await QRCode.toDataURL(scanUrl, {
    width: 280,
    margin: 1,
    color: { dark: "#0f172a", light: "#f8fafc" },
  });

  return NextResponse.json(
    { batch, scanUrl, qrDataUrl },
    { status: 201 }
  );
}
