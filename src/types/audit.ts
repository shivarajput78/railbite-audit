export type UserRole = "ADMIN" | "INSPECTOR" | "SUPERVISOR";

export type AuditStatus =
  | "OPEN"
  | "UNDER_REVIEW"
  | "ACTION_TAKEN"
  | "RESOLVED"
  | "DISMISSED";

export type AuditSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type VendorStatus = "ACTIVE" | "WATCHLIST" | "SUSPENDED";

export type MealCategory =
  | "Breakfast"
  | "Lunch"
  | "Dinner"
  | "Snack"
  | "Beverage"
  | "Water";

export type HygieneFlag =
  | "broken_seal"
  | "foreign_object"
  | "stale_odor"
  | "improper_temp"
  | "missing_expiry"
  | "unclean_packaging"
  | "pest_contamination"
  | "short_quantity";

export const HYGIENE_FLAG_LABELS: Record<
  HygieneFlag,
  { label: string; severityWeight: number; description: string }
> = {
  broken_seal: {
    label: "Broken Tamper Seal",
    severityWeight: 25,
    description: "Security/tamper-evident seal was torn or unsealed on delivery",
  },
  foreign_object: {
    label: "Foreign Particle / Hair",
    severityWeight: 35,
    description: "Visible foreign object, plastic, hair, or debris in meal",
  },
  stale_odor: {
    label: "Stale / Sour Odor",
    severityWeight: 30,
    description: "Food smelled spoiled, fermented, or stale upon opening",
  },
  improper_temp: {
    label: "Cold / Improper Temp",
    severityWeight: 15,
    description: "Hot meal served cold or chilled item served warm",
  },
  missing_expiry: {
    label: "Missing / Illegible Expiry",
    severityWeight: 20,
    description: "Batch stamp, prep time, or best-before label missing/tampered",
  },
  unclean_packaging: {
    label: "Unclean / Leaking Container",
    severityWeight: 20,
    description: "Greasy exterior, oil leakage, or damaged food-grade tray",
  },
  pest_contamination: {
    label: "Insect / Pest Contamination",
    severityWeight: 45,
    description: "Critical bio-hazard: insect or pest found inside sealed pack",
  },
  short_quantity: {
    label: "Underweight / Missing Item",
    severityWeight: 10,
    description: "Portion below standard weight or billed item missing",
  },
};

// PostgreSQL Entities
export interface DbUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  zone: string;
  badgeNumber: string;
  passwordHash: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  zone: string;
  badgeNumber: string;
}

export interface Train {
  id: string;
  trainNumber: string;
  trainName: string;
  zone: string;
  route: string;
}

export interface Vendor {
  id: string;
  vendorCode: string;
  name: string;
  fssaiLicense: string;
  irctcEmpanelmentId: string;
  baseStation: string;
  zone: string;
  contactEmail: string;
  status: VendorStatus;
  complianceScore: number;
  createdAt: string;
}

export interface PackagingBatch {
  id: string;
  qrCode: string;
  batchCode: string;
  vendorId: string;
  trainId: string;
  mealName: string;
  mealCategory: MealCategory;
  kitchenUnit: string;
  preparedAt: string;
  expiresAt: string;
  isAuthorized: boolean;
  scanCount: number;
  createdAt: string;
}

export interface AuditCase {
  id: string;
  ticketNumber: string;
  feedbackDocId: string;
  batchId: string | null;
  qrCode: string;
  vendorId: string;
  trainId: string;
  status: AuditStatus;
  severity: AuditSeverity;
  hygieneScore: number;
  assignedInspectorId: string | null;
  resolutionSummary: string | null;
  penaltyIssued: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditAction {
  id: string;
  caseId: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  actionType: string;
  note: string;
  previousStatus: AuditStatus | null;
  newStatus: AuditStatus | null;
  createdAt: string;
}

// MongoDB Entities
export interface EvidenceImage {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  dataUrl: string;
  capturedAt: string;
}

export interface FeedbackRatings {
  hygiene: number;
  packagingSeal: number;
  tasteQuality: number;
  temperature: number;
}

export interface PassengerFeedbackDoc {
  _id: string;
  ticketNumber: string;
  qrCode: string;
  batchCode: string;
  vendorCode: string;
  trainNumber: string;
  passengerName: string;
  passengerPhoneMasked: string;
  pnrMasked?: string;
  coach?: string;
  seat?: string;
  ratings: FeedbackRatings;
  hygieneFlags: HygieneFlag[];
  comment: string;
  images: EvidenceImage[];
  deviceMeta: {
    userAgent?: string;
    scanSource: "CAMERA_QR" | "UPLOAD_QR" | "MANUAL_CODE" | "DIRECT_LINK";
  };
  createdAt: string;
}

// Composite API & View Models
export interface VerifiedQRInfo {
  qrCode: string;
  isAuthorized: boolean;
  isExpired: boolean;
  batch: PackagingBatch;
  vendor: Vendor;
  train: Train;
}

export interface AuditCaseListItem extends AuditCase {
  vendorName: string;
  vendorCode: string;
  vendorStatus: VendorStatus;
  fssaiLicense: string;
  trainNumber: string;
  trainName: string;
  zone: string;
  mealName: string;
  mealCategory: MealCategory;
  batchCode: string;
  kitchenUnit: string;
  assignedInspectorName: string | null;
  hygieneFlags: HygieneFlag[];
  evidenceCount: number;
  passengerComment: string;
  coach?: string;
}

export interface AuditCaseDetail {
  auditCase: AuditCase;
  vendor: Vendor;
  train: Train;
  batch: PackagingBatch | null;
  assignedInspector: SessionUser | null;
  feedback: PassengerFeedbackDoc | null;
  actions: AuditAction[];
}

export interface DashboardMetrics {
  totalAudits: number;
  openCases: number;
  underReviewCases: number;
  criticalCases: number;
  resolvedCases: number;
  avgHygieneScore: number;
  slaComplianceRate: number;
  totalQrBatches: number;
  totalQrScans: number;
  flaggedVendors: number;
  flagBreakdown: { flag: HygieneFlag; label: string; count: number }[];
  zoneStats: { zone: string; totalCases: number; avgHygiene: number }[];
  dailyTrend: { date: string; total: number; critical: number }[];
}

export interface HealthStatus {
  status: "healthy" | "degraded";
  timestamp: string;
  databases: {
    postgres: {
      mode: "connected" | "demo_fallback" | "error";
      latencyMs?: number;
      detail: string;
    };
    mongodb: {
      mode: "connected" | "demo_fallback" | "error";
      latencyMs?: number;
      detail: string;
    };
  };
}
