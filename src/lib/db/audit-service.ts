import crypto from "crypto";
import { Pool } from "pg";
import { Db } from "mongodb";
import {
  AuditAction,
  AuditCase,
  AuditCaseDetail,
  AuditCaseListItem,
  AuditSeverity,
  AuditStatus,
  DashboardMetrics,
  DbUser,
  EvidenceImage,
  FeedbackRatings,
  HYGIENE_FLAG_LABELS,
  HealthStatus,
  HygieneFlag,
  MealCategory,
  PackagingBatch,
  PassengerFeedbackDoc,
  SessionUser,
  Train,
  Vendor,
  VendorStatus,
  VerifiedQRInfo,
} from "@/types/audit";
import {
  calculateHygieneScore,
  deriveSeverity,
  generateTicketNumber,
  isBatchExpired,
  maskPhone,
  maskPnr,
} from "@/lib/hygiene";
import { ensurePostgresReady, getPostgresPool } from "@/lib/db/postgres";
import { getFeedbackCollection, getMongoDb } from "@/lib/db/mongodb";
import {
  isDemoFallbackAllowed,
  loadDemoStore,
  saveDemoStore,
} from "@/lib/db/demo-store";

async function tryPostgres(): Promise<Pool | null> {
  const pool = getPostgresPool();
  if (!pool) return null;
  try {
    await ensurePostgresReady(pool);
    return pool;
  } catch (err) {
    if (!isDemoFallbackAllowed()) throw err;
    return null;
  }
}

async function tryMongo(): Promise<Db | null> {
  try {
    return await getMongoDb();
  } catch (err) {
    if (!isDemoFallbackAllowed()) throw err;
    return null;
  }
}

function mapPgUser(row: Record<string, unknown>): DbUser {
  return {
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    role: row.role as DbUser["role"],
    zone: String(row.zone),
    badgeNumber: String(row.badge_number),
    passwordHash: String(row.password_hash),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function mapPgTrain(row: Record<string, unknown>): Train {
  return {
    id: String(row.id),
    trainNumber: String(row.train_number),
    trainName: String(row.train_name),
    zone: String(row.zone),
    route: String(row.route),
  };
}

function mapPgVendor(row: Record<string, unknown>): Vendor {
  return {
    id: String(row.id),
    vendorCode: String(row.vendor_code),
    name: String(row.name),
    fssaiLicense: String(row.fssai_license),
    irctcEmpanelmentId: String(row.irctc_empanelment_id),
    baseStation: String(row.base_station),
    zone: String(row.zone),
    contactEmail: String(row.contact_email),
    status: row.status as VendorStatus,
    complianceScore: Number(row.compliance_score),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function mapPgBatch(row: Record<string, unknown>): PackagingBatch {
  return {
    id: String(row.id),
    qrCode: String(row.qr_code),
    batchCode: String(row.batch_code),
    vendorId: String(row.vendor_id),
    trainId: String(row.train_id),
    mealName: String(row.meal_name),
    mealCategory: row.meal_category as MealCategory,
    kitchenUnit: String(row.kitchen_unit),
    preparedAt: new Date(String(row.prepared_at)).toISOString(),
    expiresAt: new Date(String(row.expires_at)).toISOString(),
    isAuthorized: Boolean(row.is_authorized),
    scanCount: Number(row.scan_count),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function mapPgCase(row: Record<string, unknown>): AuditCase {
  return {
    id: String(row.id),
    ticketNumber: String(row.ticket_number),
    feedbackDocId: String(row.feedback_doc_id),
    batchId: row.batch_id ? String(row.batch_id) : null,
    qrCode: String(row.qr_code),
    vendorId: String(row.vendor_id),
    trainId: String(row.train_id),
    status: row.status as AuditStatus,
    severity: row.severity as AuditSeverity,
    hygieneScore: Number(row.hygiene_score),
    assignedInspectorId: row.assigned_inspector_id
      ? String(row.assigned_inspector_id)
      : null,
    resolutionSummary: row.resolution_summary
      ? String(row.resolution_summary)
      : null,
    penaltyIssued: Boolean(row.penalty_issued),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function mapPgAction(row: Record<string, unknown>): AuditAction {
  return {
    id: String(row.id),
    caseId: String(row.case_id),
    actorId: row.actor_id ? String(row.actor_id) : null,
    actorName: String(row.actor_name),
    actorRole: String(row.actor_role),
    actionType: String(row.action_type),
    note: String(row.note),
    previousStatus: row.previous_status
      ? (String(row.previous_status) as AuditStatus)
      : null,
    newStatus: row.new_status
      ? (String(row.new_status) as AuditStatus)
      : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function getDatabaseHealth(): Promise<HealthStatus> {
  const pgStatus: HealthStatus["databases"]["postgres"] = {
    mode: "demo_fallback",
    detail: "Using local JSON fallback store",
  };
  const mongoStatus: HealthStatus["databases"]["mongodb"] = {
    mode: "demo_fallback",
    detail: "Using local JSON fallback store",
  };

  const pool = getPostgresPool();
  if (pool) {
    const t0 = Date.now();
    try {
      await ensurePostgresReady(pool);
      await pool.query("SELECT 1");
      pgStatus.mode = "connected";
      pgStatus.latencyMs = Date.now() - t0;
      pgStatus.detail = "PostgreSQL pool active and schema verified";
    } catch (err) {
      pgStatus.mode = isDemoFallbackAllowed() ? "demo_fallback" : "error";
      pgStatus.detail =
        err instanceof Error ? err.message : "PostgreSQL connection failed";
    }
  }

  const t1 = Date.now();
  try {
    const db = await getMongoDb();
    if (db) {
      await db.command({ ping: 1 });
      mongoStatus.mode = "connected";
      mongoStatus.latencyMs = Date.now() - t1;
      mongoStatus.detail = "MongoDB client connected and indexes verified";
    }
  } catch (err) {
    mongoStatus.mode = isDemoFallbackAllowed() ? "demo_fallback" : "error";
    mongoStatus.detail =
      err instanceof Error ? err.message : "MongoDB connection failed";
  }

  const hasError =
    pgStatus.mode === "error" || mongoStatus.mode === "error";

  return {
    status: hasError ? "degraded" : "healthy",
    timestamp: new Date().toISOString(),
    databases: {
      postgres: pgStatus,
      mongodb: mongoStatus,
    },
  };
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const normalized = email.trim().toLowerCase();
  const pool = await tryPostgres();
  if (pool) {
    const { rows } = await pool.query(
      "SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1",
      [normalized]
    );
    return rows[0] ? mapPgUser(rows[0]) : null;
  }

  const store = loadDemoStore();
  return store.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function listInspectors(): Promise<SessionUser[]> {
  const pool = await tryPostgres();
  if (pool) {
    const { rows } = await pool.query(
      "SELECT id, email, full_name, role, zone, badge_number FROM users ORDER BY full_name ASC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      email: String(r.email),
      fullName: String(r.full_name),
      role: r.role as SessionUser["role"],
      zone: String(r.zone),
      badgeNumber: String(r.badge_number),
    }));
  }

  const store = loadDemoStore();
  return store.users.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    zone: u.zone,
    badgeNumber: u.badgeNumber,
  }));
}

export async function listSampleQrBatches(): Promise<VerifiedQRInfo[]> {
  const pool = await tryPostgres();
  if (pool) {
    const { rows } = await pool.query(`
      SELECT
        b.*,
        v.id AS v_id, v.vendor_code, v.name AS v_name, v.fssai_license, v.irctc_empanelment_id,
        v.base_station, v.zone AS v_zone, v.contact_email, v.status AS v_status, v.compliance_score, v.created_at AS v_created_at,
        t.id AS t_id, t.train_number, t.train_name, t.zone AS t_zone, t.route
      FROM packaging_batches b
      JOIN vendors v ON v.id = b.vendor_id
      JOIN trains t ON t.id = b.train_id
      ORDER BY b.created_at DESC
    `);
    return rows.map((r) => {
      const batch = mapPgBatch(r);
      return {
        qrCode: batch.qrCode,
        isAuthorized: batch.isAuthorized,
        isExpired: isBatchExpired(batch.expiresAt),
        batch,
        vendor: {
          id: String(r.v_id),
          vendorCode: String(r.vendor_code),
          name: String(r.v_name),
          fssaiLicense: String(r.fssai_license),
          irctcEmpanelmentId: String(r.irctc_empanelment_id),
          baseStation: String(r.base_station),
          zone: String(r.v_zone),
          contactEmail: String(r.contact_email),
          status: r.v_status as VendorStatus,
          complianceScore: Number(r.compliance_score),
          createdAt: new Date(String(r.v_created_at)).toISOString(),
        },
        train: {
          id: String(r.t_id),
          trainNumber: String(r.train_number),
          trainName: String(r.train_name),
          zone: String(r.t_zone),
          route: String(r.route),
        },
      };
    });
  }

  const store = loadDemoStore();
  return store.batches
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((batch) => {
      const vendor = store.vendors.find((v) => v.id === batch.vendorId)!;
      const train = store.trains.find((t) => t.id === batch.trainId)!;
      return {
        qrCode: batch.qrCode,
        isAuthorized: batch.isAuthorized,
        isExpired: isBatchExpired(batch.expiresAt),
        batch,
        vendor,
        train,
      };
    });
}

export async function verifyQrCode(
  qrCodeInput: string,
  incrementScan = false
): Promise<VerifiedQRInfo | null> {
  const qrCode = qrCodeInput.trim().toUpperCase();
  const pool = await tryPostgres();

  if (pool) {
    if (incrementScan) {
      await pool.query(
        "UPDATE packaging_batches SET scan_count = scan_count + 1 WHERE UPPER(qr_code) = $1",
        [qrCode]
      );
    }

    const { rows } = await pool.query(
      `SELECT
        b.*,
        v.id AS v_id, v.vendor_code, v.name AS v_name, v.fssai_license, v.irctc_empanelment_id,
        v.base_station, v.zone AS v_zone, v.contact_email, v.status AS v_status, v.compliance_score, v.created_at AS v_created_at,
        t.id AS t_id, t.train_number, t.train_name, t.zone AS t_zone, t.route
      FROM packaging_batches b
      JOIN vendors v ON v.id = b.vendor_id
      JOIN trains t ON t.id = b.train_id
      WHERE UPPER(b.qr_code) = $1
      LIMIT 1`,
      [qrCode]
    );
    const r = rows[0];
    if (!r) return null;
    const batch = mapPgBatch(r);
    return {
      qrCode: batch.qrCode,
      isAuthorized: batch.isAuthorized,
      isExpired: isBatchExpired(batch.expiresAt),
      batch,
      vendor: {
        id: String(r.v_id),
        vendorCode: String(r.vendor_code),
        name: String(r.v_name),
        fssaiLicense: String(r.fssai_license),
        irctcEmpanelmentId: String(r.irctc_empanelment_id),
        baseStation: String(r.base_station),
        zone: String(r.v_zone),
        contactEmail: String(r.contact_email),
        status: r.v_status as VendorStatus,
        complianceScore: Number(r.compliance_score),
        createdAt: new Date(String(r.v_created_at)).toISOString(),
      },
      train: {
        id: String(r.t_id),
        trainNumber: String(r.train_number),
        trainName: String(r.train_name),
        zone: String(r.t_zone),
        route: String(r.route),
      },
    };
  }

  const store = loadDemoStore();
  const batch = store.batches.find((b) => b.qrCode.toUpperCase() === qrCode);
  if (!batch) return null;
  if (incrementScan) {
    batch.scanCount += 1;
    saveDemoStore(store);
  }
  const vendor = store.vendors.find((v) => v.id === batch.vendorId)!;
  const train = store.trains.find((t) => t.id === batch.trainId)!;
  return {
    qrCode: batch.qrCode,
    isAuthorized: batch.isAuthorized,
    isExpired: isBatchExpired(batch.expiresAt),
    batch,
    vendor,
    train,
  };
}

export interface SubmitFeedbackInput {
  qrCode: string;
  passengerName: string;
  passengerPhone: string;
  pnr?: string;
  coach?: string;
  seat?: string;
  ratings: FeedbackRatings;
  hygieneFlags: HygieneFlag[];
  comment: string;
  images: {
    filename: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
  }[];
  scanSource: "CAMERA_QR" | "UPLOAD_QR" | "MANUAL_CODE" | "DIRECT_LINK";
  userAgent?: string;
}

export async function submitPassengerFeedback(
  input: SubmitFeedbackInput
): Promise<{
  ticketNumber: string;
  caseId: string;
  hygieneScore: number;
  severity: AuditSeverity;
}> {
  const verified = await verifyQrCode(input.qrCode, false);
  if (!verified) {
    throw new Error("QR_NOT_FOUND");
  }

  const nowIso = new Date().toISOString();
  const ticketNumber = generateTicketNumber();
  const feedbackDocId = crypto.randomBytes(12).toString("hex");
  const caseId = crypto.randomUUID();
  const actionId = crypto.randomUUID();

  const hygieneScore = calculateHygieneScore(
    input.ratings,
    input.hygieneFlags
  );
  const severity = deriveSeverity(hygieneScore, input.hygieneFlags);
  const initialStatus: AuditStatus =
    severity === "LOW" && input.hygieneFlags.length === 0 ? "RESOLVED" : "OPEN";

  const images: EvidenceImage[] = input.images.map((img, idx) => ({
    id: `ev-${Date.now()}-${idx}`,
    filename: img.filename,
    mimeType: img.mimeType,
    sizeBytes: img.sizeBytes,
    sha256: crypto
      .createHash("sha256")
      .update(img.dataUrl)
      .digest("hex")
      .slice(0, 32),
    dataUrl: img.dataUrl,
    capturedAt: nowIso,
  }));

  const feedbackDoc: PassengerFeedbackDoc = {
    _id: feedbackDocId,
    ticketNumber,
    qrCode: verified.qrCode,
    batchCode: verified.batch.batchCode,
    vendorCode: verified.vendor.vendorCode,
    trainNumber: verified.train.trainNumber,
    passengerName: input.passengerName.trim(),
    passengerPhoneMasked: maskPhone(input.passengerPhone),
    pnrMasked: maskPnr(input.pnr),
    coach: input.coach?.trim().toUpperCase() || undefined,
    seat: input.seat?.trim() || undefined,
    ratings: input.ratings,
    hygieneFlags: input.hygieneFlags,
    comment: input.comment.trim(),
    images,
    deviceMeta: {
      userAgent: input.userAgent,
      scanSource: input.scanSource,
    },
    createdAt: nowIso,
  };

  const resolutionSummary =
    initialStatus === "RESOLVED"
      ? "Positive meal inspection recorded automatically to vendor hygiene score."
      : null;

  const actionNote =
    initialStatus === "RESOLVED"
      ? `Clean audit (${hygieneScore}/100) logged via QR ${verified.qrCode}.`
      : `Complaint ${ticketNumber} opened (${severity}, hygiene score ${hygieneScore}/100) with ${images.length} evidence photo(s).`;

  const mongoDb = await tryMongo();
  const pool = await tryPostgres();

  if (mongoDb && pool) {
    // Write unstructured feedback + media to MongoDB
    const col = getFeedbackCollection(mongoDb);
    await col.insertOne(feedbackDoc);

    // Write transactional case + action log + vendor score update to PostgreSQL
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO audit_cases (
          id, ticket_number, feedback_doc_id, batch_id, qr_code, vendor_id, train_id,
          status, severity, hygiene_score, assigned_inspector_id, resolution_summary, penalty_issued, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          caseId,
          ticketNumber,
          feedbackDocId,
          verified.batch.id,
          verified.qrCode,
          verified.vendor.id,
          verified.train.id,
          initialStatus,
          severity,
          hygieneScore,
          null,
          resolutionSummary,
          false,
          nowIso,
          nowIso,
        ]
      );
      await client.query(
        `INSERT INTO audit_actions (
          id, case_id, actor_id, actor_name, actor_role, action_type, note, previous_status, new_status, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          actionId,
          caseId,
          null,
          "QR Telemetry Engine",
          "SYSTEM",
          "CASE_CREATED",
          actionNote,
          null,
          initialStatus,
          nowIso,
        ]
      );
      // Recalculate vendor compliance score (weighted rolling avg)
      await client.query(
        `UPDATE vendors
         SET compliance_score = LEAST(100, GREATEST(10, ROUND((compliance_score * 0.75) + ($1 * 0.25))))
         WHERE id = $2`,
        [hygieneScore, verified.vendor.id]
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      await col.deleteOne({ _id: feedbackDocId }).catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    return { ticketNumber, caseId, hygieneScore, severity };
  }

  // Fallback demo store (persisted locally)
  const store = loadDemoStore();
  store.feedbacks.unshift(feedbackDoc);
  store.cases.unshift({
    id: caseId,
    ticketNumber,
    feedbackDocId,
    batchId: verified.batch.id,
    qrCode: verified.qrCode,
    vendorId: verified.vendor.id,
    trainId: verified.train.id,
    status: initialStatus,
    severity,
    hygieneScore,
    assignedInspectorId: null,
    resolutionSummary,
    penaltyIssued: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  store.actions.unshift({
    id: actionId,
    caseId,
    actorId: null,
    actorName: "QR Telemetry Engine",
    actorRole: "SYSTEM",
    actionType: "CASE_CREATED",
    note: actionNote,
    previousStatus: null,
    newStatus: initialStatus,
    createdAt: nowIso,
  });
  const vendor = store.vendors.find((v) => v.id === verified.vendor.id);
  if (vendor) {
    vendor.complianceScore = Math.min(
      100,
      Math.max(10, Math.round(vendor.complianceScore * 0.75 + hygieneScore * 0.25))
    );
  }
  saveDemoStore(store);

  return { ticketNumber, caseId, hygieneScore, severity };
}

export async function getTicketStatus(
  ticketNumberInput: string
): Promise<AuditCaseDetail | null> {
  const ticketNumber = ticketNumberInput.trim().toUpperCase();
  const pool = await tryPostgres();
  const mongoDb = await tryMongo();

  if (pool && mongoDb) {
    const { rows } = await pool.query(
      "SELECT id FROM audit_cases WHERE UPPER(ticket_number) = $1 LIMIT 1",
      [ticketNumber]
    );
    if (!rows[0]) return null;
    return getAuditCaseDetail(String(rows[0].id));
  }

  const store = loadDemoStore();
  const c = store.cases.find(
    (item) => item.ticketNumber.toUpperCase() === ticketNumber
  );
  if (!c) return null;
  return getAuditCaseDetail(c.id);
}

export async function listAuditCases(filters?: {
  status?: string;
  severity?: string;
  search?: string;
}): Promise<AuditCaseListItem[]> {
  const pool = await tryPostgres();
  const mongoDb = await tryMongo();

  if (pool && mongoDb) {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (filters?.status && filters.status !== "ALL") {
      values.push(filters.status);
      conditions.push(`c.status = $${values.length}`);
    }
    if (filters?.severity && filters.severity !== "ALL") {
      values.push(filters.severity);
      conditions.push(`c.severity = $${values.length}`);
    }
    if (filters?.search?.trim()) {
      values.push(`%${filters.search.trim().toLowerCase()}%`);
      const idx = values.length;
      conditions.push(
        `(LOWER(c.ticket_number) LIKE $${idx} OR LOWER(c.qr_code) LIKE $${idx} OR LOWER(v.name) LIKE $${idx} OR LOWER(t.train_number) LIKE $${idx} OR LOWER(t.train_name) LIKE $${idx})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const { rows } = await pool.query(
      `SELECT
        c.*,
        v.name AS vendor_name, v.vendor_code, v.status AS vendor_status, v.fssai_license,
        t.train_number, t.train_name, t.zone,
        b.meal_name, b.meal_category, b.batch_code, b.kitchen_unit,
        u.full_name AS assigned_inspector_name
      FROM audit_cases c
      JOIN vendors v ON v.id = c.vendor_id
      JOIN trains t ON t.id = c.train_id
      LEFT JOIN packaging_batches b ON b.id = c.batch_id
      LEFT JOIN users u ON u.id = c.assigned_inspector_id
      ${whereClause}
      ORDER BY c.created_at DESC`,
      values
    );

    const feedbackIds = rows.map((r) => String(r.feedback_doc_id));
    const feedbacks =
      feedbackIds.length > 0
        ? await getFeedbackCollection(mongoDb)
            .find({ _id: { $in: feedbackIds } })
            .toArray()
        : [];
    const fbMap = new Map(feedbacks.map((f) => [f._id, f]));

    return rows.map((r) => {
      const base = mapPgCase(r);
      const fb = fbMap.get(base.feedbackDocId);
      return {
        ...base,
        vendorName: String(r.vendor_name),
        vendorCode: String(r.vendor_code),
        vendorStatus: r.vendor_status as VendorStatus,
        fssaiLicense: String(r.fssai_license),
        trainNumber: String(r.train_number),
        trainName: String(r.train_name),
        zone: String(r.zone),
        mealName: String(r.meal_name ?? "Authorized Meal Packet"),
        mealCategory: (r.meal_category as MealCategory) ?? "Lunch",
        batchCode: String(r.batch_code ?? "N/A"),
        kitchenUnit: String(r.kitchen_unit ?? "Base Kitchen"),
        assignedInspectorName: r.assigned_inspector_name
          ? String(r.assigned_inspector_name)
          : null,
        hygieneFlags: fb?.hygieneFlags ?? [],
        evidenceCount: fb?.images?.length ?? 0,
        passengerComment: fb?.comment ?? "",
        coach: fb?.coach,
      };
    });
  }

  const store = loadDemoStore();
  const fbMap = new Map(store.feedbacks.map((f) => [f._id, f]));
  return store.cases
    .map((c) => {
      const vendor = store.vendors.find((v) => v.id === c.vendorId)!;
      const train = store.trains.find((t) => t.id === c.trainId)!;
      const batch = store.batches.find((b) => b.id === c.batchId) ?? null;
      const inspector =
        store.users.find((u) => u.id === c.assignedInspectorId) ?? null;
      const fb = fbMap.get(c.feedbackDocId);
      return {
        ...c,
        vendorName: vendor.name,
        vendorCode: vendor.vendorCode,
        vendorStatus: vendor.status,
        fssaiLicense: vendor.fssaiLicense,
        trainNumber: train.trainNumber,
        trainName: train.trainName,
        zone: train.zone,
        mealName: batch?.mealName ?? "Authorized Meal Packet",
        mealCategory: batch?.mealCategory ?? "Lunch",
        batchCode: batch?.batchCode ?? "N/A",
        kitchenUnit: batch?.kitchenUnit ?? "Base Kitchen",
        assignedInspectorName: inspector?.fullName ?? null,
        hygieneFlags: fb?.hygieneFlags ?? [],
        evidenceCount: fb?.images?.length ?? 0,
        passengerComment: fb?.comment ?? "",
        coach: fb?.coach,
      };
    })
    .filter((item) => {
      if (filters?.status && filters.status !== "ALL" && item.status !== filters.status)
        return false;
      if (filters?.severity && filters.severity !== "ALL" && item.severity !== filters.severity)
        return false;
      if (filters?.search?.trim()) {
        const q = filters.search.trim().toLowerCase();
        const hay = `${item.ticketNumber} ${item.qrCode} ${item.vendorName} ${item.trainNumber} ${item.trainName} ${item.passengerComment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAuditCaseDetail(
  caseId: string
): Promise<AuditCaseDetail | null> {
  const pool = await tryPostgres();
  const mongoDb = await tryMongo();

  if (pool && mongoDb) {
    const { rows } = await pool.query(
      "SELECT * FROM audit_cases WHERE id = $1 LIMIT 1",
      [caseId]
    );
    if (!rows[0]) return null;
    const auditCase = mapPgCase(rows[0]);

    const [vendorRes, trainRes, batchRes, inspectorRes, actionsRes, feedback] =
      await Promise.all([
        pool.query("SELECT * FROM vendors WHERE id = $1 LIMIT 1", [
          auditCase.vendorId,
        ]),
        pool.query("SELECT * FROM trains WHERE id = $1 LIMIT 1", [
          auditCase.trainId,
        ]),
        auditCase.batchId
          ? pool.query("SELECT * FROM packaging_batches WHERE id = $1 LIMIT 1", [
              auditCase.batchId,
            ])
          : Promise.resolve({ rows: [] }),
        auditCase.assignedInspectorId
          ? pool.query(
              "SELECT id, email, full_name, role, zone, badge_number FROM users WHERE id = $1 LIMIT 1",
              [auditCase.assignedInspectorId]
            )
          : Promise.resolve({ rows: [] }),
        pool.query(
          "SELECT * FROM audit_actions WHERE case_id = $1 ORDER BY created_at DESC",
          [auditCase.id]
        ),
        getFeedbackCollection(mongoDb).findOne({
          _id: auditCase.feedbackDocId,
        }),
      ]);

    const inspRow = inspectorRes.rows[0];
    return {
      auditCase,
      vendor: mapPgVendor(vendorRes.rows[0]),
      train: mapPgTrain(trainRes.rows[0]),
      batch: batchRes.rows[0] ? mapPgBatch(batchRes.rows[0]) : null,
      assignedInspector: inspRow
        ? {
            id: String(inspRow.id),
            email: String(inspRow.email),
            fullName: String(inspRow.full_name),
            role: inspRow.role as SessionUser["role"],
            zone: String(inspRow.zone),
            badgeNumber: String(inspRow.badge_number),
          }
        : null,
      feedback: feedback ?? null,
      actions: actionsRes.rows.map(mapPgAction),
    };
  }

  const store = loadDemoStore();
  const auditCase = store.cases.find((c) => c.id === caseId);
  if (!auditCase) return null;
  const vendor = store.vendors.find((v) => v.id === auditCase.vendorId)!;
  const train = store.trains.find((t) => t.id === auditCase.trainId)!;
  const batch =
    store.batches.find((b) => b.id === auditCase.batchId) ?? null;
  const insp =
    store.users.find((u) => u.id === auditCase.assignedInspectorId) ?? null;
  const feedback =
    store.feedbacks.find((f) => f._id === auditCase.feedbackDocId) ?? null;
  const actions = store.actions
    .filter((a) => a.caseId === auditCase.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    auditCase,
    vendor,
    train,
    batch,
    assignedInspector: insp
      ? {
          id: insp.id,
          email: insp.email,
          fullName: insp.fullName,
          role: insp.role,
          zone: insp.zone,
          badgeNumber: insp.badgeNumber,
        }
      : null,
    feedback,
    actions,
  };
}

export async function updateAuditCase(
  caseId: string,
  actor: SessionUser,
  payload: {
    status?: AuditStatus;
    severity?: AuditSeverity;
    assignedInspectorId?: string | null;
    resolutionSummary?: string;
    penaltyIssued?: boolean;
    actionNote: string;
  }
): Promise<AuditCaseDetail | null> {
  const nowIso = new Date().toISOString();
  const actionId = crypto.randomUUID();
  const pool = await tryPostgres();

  if (pool) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const existingRes = await client.query(
        "SELECT * FROM audit_cases WHERE id = $1 LIMIT 1",
        [caseId]
      );
      if (!existingRes.rows[0]) {
        await client.query("ROLLBACK");
        return null;
      }
      const existing = mapPgCase(existingRes.rows[0]);
      const nextStatus = payload.status ?? existing.status;
      const nextSeverity = payload.severity ?? existing.severity;
      const nextInspector =
        payload.assignedInspectorId !== undefined
          ? payload.assignedInspectorId
          : existing.assignedInspectorId;
      const nextResolution =
        payload.resolutionSummary !== undefined
          ? payload.resolutionSummary
          : existing.resolutionSummary;
      const nextPenalty =
        payload.penaltyIssued !== undefined
          ? payload.penaltyIssued
          : existing.penaltyIssued;

      await client.query(
        `UPDATE audit_cases
         SET status = $1, severity = $2, assigned_inspector_id = $3,
             resolution_summary = $4, penalty_issued = $5, updated_at = $6
         WHERE id = $7`,
        [
          nextStatus,
          nextSeverity,
          nextInspector,
          nextResolution,
          nextPenalty,
          nowIso,
          caseId,
        ]
      );

      await client.query(
        `INSERT INTO audit_actions (
          id, case_id, actor_id, actor_name, actor_role, action_type, note, previous_status, new_status, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          actionId,
          caseId,
          actor.id,
          actor.fullName,
          actor.role,
          nextPenalty && !existing.penaltyIssued
            ? "PENALTY_AND_UPDATE"
            : "INSPECTOR_REVIEW",
          payload.actionNote.trim(),
          existing.status,
          nextStatus,
          nowIso,
        ]
      );

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
    return getAuditCaseDetail(caseId);
  }

  const store = loadDemoStore();
  const c = store.cases.find((item) => item.id === caseId);
  if (!c) return null;
  const previousStatus = c.status;
  if (payload.status) c.status = payload.status;
  if (payload.severity) c.severity = payload.severity;
  if (payload.assignedInspectorId !== undefined)
    c.assignedInspectorId = payload.assignedInspectorId;
  if (payload.resolutionSummary !== undefined)
    c.resolutionSummary = payload.resolutionSummary;
  if (payload.penaltyIssued !== undefined)
    c.penaltyIssued = payload.penaltyIssued;
  c.updatedAt = nowIso;

  store.actions.unshift({
    id: actionId,
    caseId,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: payload.penaltyIssued ? "PENALTY_AND_UPDATE" : "INSPECTOR_REVIEW",
    note: payload.actionNote.trim(),
    previousStatus,
    newStatus: c.status,
    createdAt: nowIso,
  });
  saveDemoStore(store);
  return getAuditCaseDetail(caseId);
}

export async function listVendorsAndTrains(): Promise<{
  vendors: (Vendor & { totalCases: number; openCases: number })[];
  trains: Train[];
}> {
  const pool = await tryPostgres();
  if (pool) {
    const [vendorsRes, trainsRes] = await Promise.all([
      pool.query(`
        SELECT v.*,
          COUNT(c.id)::int AS total_cases,
          COUNT(c.id) FILTER (WHERE c.status IN ('OPEN', 'UNDER_REVIEW'))::int AS open_cases
        FROM vendors v
        LEFT JOIN audit_cases c ON c.vendor_id = v.id
        GROUP BY v.id
        ORDER BY v.compliance_score ASC, v.name ASC
      `),
      pool.query("SELECT * FROM trains ORDER BY train_number ASC"),
    ]);

    return {
      vendors: vendorsRes.rows.map((r) => ({
        ...mapPgVendor(r),
        totalCases: Number(r.total_cases ?? 0),
        openCases: Number(r.open_cases ?? 0),
      })),
      trains: trainsRes.rows.map(mapPgTrain),
    };
  }

  const store = loadDemoStore();
  return {
    vendors: store.vendors
      .map((v) => {
        const vCases = store.cases.filter((c) => c.vendorId === v.id);
        return {
          ...v,
          totalCases: vCases.length,
          openCases: vCases.filter(
            (c) => c.status === "OPEN" || c.status === "UNDER_REVIEW"
          ).length,
        };
      })
      .sort((a, b) => a.complianceScore - b.complianceScore),
    trains: store.trains.slice().sort((a, b) => a.trainNumber.localeCompare(b.trainNumber)),
  };
}

export async function updateVendorStatus(
  vendorId: string,
  status: VendorStatus
): Promise<Vendor | null> {
  const pool = await tryPostgres();
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE vendors SET status = $1 WHERE id = $2 RETURNING *",
      [status, vendorId]
    );
    return rows[0] ? mapPgVendor(rows[0]) : null;
  }

  const store = loadDemoStore();
  const vendor = store.vendors.find((v) => v.id === vendorId);
  if (!vendor) return null;
  vendor.status = status;
  saveDemoStore(store);
  return vendor;
}

export async function createPackagingBatch(input: {
  vendorId: string;
  trainId: string;
  mealName: string;
  mealCategory: MealCategory;
  kitchenUnit: string;
  shelfLifeHours: number;
}): Promise<PackagingBatch> {
  const id = crypto.randomUUID();
  const now = Date.now();
  const preparedAt = new Date(now).toISOString();
  const expiresAt = new Date(
    now + input.shelfLifeHours * 3600_000
  ).toISOString();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const qrCode = `RB-2026-${suffix}-${Math.floor(100 + Math.random() * 900)}`;
  const batchCode = `BK-${suffix}-${Math.floor(1000 + Math.random() * 9000)}`;

  const batch: PackagingBatch = {
    id,
    qrCode,
    batchCode,
    vendorId: input.vendorId,
    trainId: input.trainId,
    mealName: input.mealName.trim(),
    mealCategory: input.mealCategory,
    kitchenUnit: input.kitchenUnit.trim(),
    preparedAt,
    expiresAt,
    isAuthorized: true,
    scanCount: 0,
    createdAt: preparedAt,
  };

  const pool = await tryPostgres();
  if (pool) {
    await pool.query(
      `INSERT INTO packaging_batches (
        id, qr_code, batch_code, vendor_id, train_id, meal_name, meal_category,
        kitchen_unit, prepared_at, expires_at, is_authorized, scan_count, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        batch.id,
        batch.qrCode,
        batch.batchCode,
        batch.vendorId,
        batch.trainId,
        batch.mealName,
        batch.mealCategory,
        batch.kitchenUnit,
        batch.preparedAt,
        batch.expiresAt,
        batch.isAuthorized,
        0,
        batch.createdAt,
      ]
    );
    return batch;
  }

  const store = loadDemoStore();
  store.batches.unshift(batch);
  saveDemoStore(store);
  return batch;
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const [cases, batches, { vendors }] = await Promise.all([
    listAuditCases(),
    listSampleQrBatches(),
    listVendorsAndTrains(),
  ]);

  const totalAudits = cases.length;
  const openCases = cases.filter((c) => c.status === "OPEN").length;
  const underReviewCases = cases.filter(
    (c) => c.status === "UNDER_REVIEW"
  ).length;
  const criticalCases = cases.filter((c) => c.severity === "CRITICAL").length;
  const resolvedCases = cases.filter(
    (c) => c.status === "RESOLVED" || c.status === "ACTION_TAKEN"
  ).length;

  const avgHygieneScore =
    totalAudits > 0
      ? Math.round(
          cases.reduce((sum, c) => sum + c.hygieneScore, 0) / totalAudits
        )
      : 100;

  const slaComplianceRate =
    totalAudits > 0
      ? Math.round(
          ((resolvedCases + underReviewCases) / totalAudits) * 100
        )
      : 100;

  const totalQrBatches = batches.length;
  const totalQrScans = batches.reduce((sum, b) => sum + b.batch.scanCount, 0);
  const flaggedVendors = vendors.filter((v) => v.status !== "ACTIVE").length;

  const flagCounts = new Map<HygieneFlag, number>();
  for (const c of cases) {
    for (const f of c.hygieneFlags) {
      flagCounts.set(f, (flagCounts.get(f) ?? 0) + 1);
    }
  }
  const flagBreakdown = Array.from(flagCounts.entries())
    .map(([flag, count]) => ({
      flag,
      label: HYGIENE_FLAG_LABELS[flag]?.label ?? flag,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const zoneMap = new Map<string, { total: number; hygieneSum: number }>();
  for (const c of cases) {
    const z = zoneMap.get(c.zone) ?? { total: 0, hygieneSum: 0 };
    z.total += 1;
    z.hygieneSum += c.hygieneScore;
    zoneMap.set(c.zone, z);
  }
  const zoneStats = Array.from(zoneMap.entries()).map(([zone, val]) => ({
    zone,
    totalCases: val.total,
    avgHygiene: Math.round(val.hygieneSum / val.total),
  }));

  // Last 5 days trend
  const dailyMap = new Map<string, { total: number; critical: number }>();
  for (let i = 4; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000)
      .toISOString()
      .slice(5, 10);
    dailyMap.set(d, { total: 0, critical: 0 });
  }
  for (const c of cases) {
    const key = c.createdAt.slice(5, 10);
    const existing = dailyMap.get(key);
    if (existing) {
      existing.total += 1;
      if (c.severity === "CRITICAL" || c.severity === "HIGH") {
        existing.critical += 1;
      }
    }
  }
  const dailyTrend = Array.from(dailyMap.entries()).map(([date, v]) => ({
    date,
    total: v.total,
    critical: v.critical,
  }));

  return {
    totalAudits,
    openCases,
    underReviewCases,
    criticalCases,
    resolvedCases,
    avgHygieneScore,
    slaComplianceRate,
    totalQrBatches,
    totalQrScans,
    flaggedVendors,
    flagBreakdown,
    zoneStats,
    dailyTrend,
  };
}
