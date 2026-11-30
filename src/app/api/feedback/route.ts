import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { submitPassengerFeedback } from "@/lib/db/audit-service";
import { HygieneFlag } from "@/types/audit";

const hygieneFlagEnum = z.enum([
  "broken_seal",
  "foreign_object",
  "stale_odor",
  "improper_temp",
  "missing_expiry",
  "unclean_packaging",
  "pest_contamination",
  "short_quantity",
]);

const imageSchema = z.object({
  filename: z.string().min(1).max(160),
  mimeType: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/svg+xml",
  ]),
  sizeBytes: z.number().int().positive().max(3_500_000),
  dataUrl: z
    .string()
    .refine((val) => val.startsWith("data:image/"), "Invalid image format"),
});

const feedbackSchema = z.object({
  qrCode: z.string().min(4).max(64),
  passengerName: z.string().min(2).max(80),
  passengerPhone: z.string().min(6).max(20),
  pnr: z.string().max(16).optional(),
  coach: z.string().max(10).optional(),
  seat: z.string().max(10).optional(),
  ratings: z.object({
    hygiene: z.number().int().min(1).max(5),
    packagingSeal: z.number().int().min(1).max(5),
    tasteQuality: z.number().int().min(1).max(5),
    temperature: z.number().int().min(1).max(5),
  }),
  hygieneFlags: z.array(hygieneFlagEnum).max(8),
  comment: z.string().min(5).max(1500),
  images: z.array(imageSchema).max(3).default([]),
  scanSource: z
    .enum(["CAMERA_QR", "UPLOAD_QR", "MANUAL_CODE", "DIRECT_LINK"])
    .default("DIRECT_LINK"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = feedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed. Please check all required fields.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await submitPassengerFeedback({
      ...parsed.data,
      hygieneFlags: parsed.data.hygieneFlags as HygieneFlag[],
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    return NextResponse.json(
      {
        message: "Audit report submitted to Railway Quality Command.",
        ...result,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === "QR_NOT_FOUND") {
      return NextResponse.json(
        { error: "QR packet code not found in authorized packaging registry." },
        { status: 404 }
      );
    }
    console.error("Feedback submit error:", err);
    return NextResponse.json(
      { error: "Unable to record passenger feedback right now." },
      { status: 500 }
    );
  }
}
