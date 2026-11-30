import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession, hasRequiredRole } from "@/lib/auth";
import { updateVendorStatus } from "@/lib/db/audit-service";

const statusSchema = z.object({
  status: z.enum(["ACTIVE", "WATCHLIST", "SUSPENDED"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!hasRequiredRole(session, ["ADMIN", "SUPERVISOR"])) {
    return NextResponse.json(
      { error: "Only ADMIN or SUPERVISOR officers can modify vendor authorization." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid vendor status." }, { status: 400 });
  }

  const updated = await updateVendorStatus(id, parsed.data.status);
  if (!updated) {
    return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
  }

  return NextResponse.json({ vendor: updated });
}
