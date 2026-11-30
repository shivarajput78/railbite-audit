import { jwtVerify } from "jose";
import { SessionUser, UserRole } from "@/types/audit";

export const SESSION_COOKIE_NAME = "railbite_session";

export function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "railbite-dev-jwt-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fullName !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }

    return {
      id: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role as UserRole,
      zone: typeof payload.zone === "string" ? payload.zone : "HQ",
      badgeNumber:
        typeof payload.badgeNumber === "string" ? payload.badgeNumber : "RB-00",
    };
  } catch {
    return null;
  }
}
