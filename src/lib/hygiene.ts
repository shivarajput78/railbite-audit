import {
  AuditSeverity,
  FeedbackRatings,
  HYGIENE_FLAG_LABELS,
  HygieneFlag,
} from "@/types/audit";

export function calculateHygieneScore(
  ratings: FeedbackRatings,
  flags: HygieneFlag[]
): number {
  // Base score from 1..5 weighted ratings (hygiene and seal weighted higher)
  const weightedAvg =
    ratings.hygiene * 0.4 +
    ratings.packagingSeal * 0.25 +
    ratings.tasteQuality * 0.2 +
    ratings.temperature * 0.15;

  const baseScore = Math.round(((weightedAvg - 1) / 4) * 100);

  // Subtract severity penalties for specific hygiene flags
  const penalty = flags.reduce((sum, flag) => {
    const meta = HYGIENE_FLAG_LABELS[flag];
    return sum + (meta ? Math.round(meta.severityWeight * 0.65) : 10);
  }, 0);

  return Math.max(5, Math.min(100, baseScore - penalty));
}

export function deriveSeverity(
  hygieneScore: number,
  flags: HygieneFlag[]
): AuditSeverity {
  if (
    flags.includes("pest_contamination") ||
    flags.includes("foreign_object") ||
    hygieneScore <= 30
  ) {
    return "CRITICAL";
  }
  if (
    flags.includes("stale_odor") ||
    flags.includes("broken_seal") ||
    hygieneScore <= 55
  ) {
    return "HIGH";
  }
  if (flags.length > 0 || hygieneScore <= 75) {
    return "MEDIUM";
  }
  return "LOW";
}

export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 4) return "******";
  return `${digits.slice(0, 2)}****${digits.slice(-4)}`;
}

export function maskPnr(raw?: string): string | undefined {
  if (!raw) return undefined;
  const clean = raw.replace(/[^a-zA-Z0-9]/g, "");
  if (clean.length < 4) return undefined;
  return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
}

export function generateTicketNumber(): string {
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  const numPart = Math.floor(100 + Math.random() * 900);
  return `AUD-${numPart}${randomPart}`;
}

export function isBatchExpired(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() < Date.now();
}

export function formatTimeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
