import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { listVendorsAndTrains } from "@/lib/db/audit-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await listVendorsAndTrains();
  return NextResponse.json(data);
}
