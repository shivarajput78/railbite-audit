import { Pool } from "pg";
import { buildSeedDataset } from "@/lib/db/seed-data";

export const POSTGRES_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'INSPECTOR', 'SUPERVISOR')),
  zone TEXT NOT NULL,
  badge_number TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trains (
  id UUID PRIMARY KEY,
  train_number TEXT NOT NULL UNIQUE,
  train_name TEXT NOT NULL,
  zone TEXT NOT NULL,
  route TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendors (
  id UUID PRIMARY KEY,
  vendor_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  fssai_license TEXT NOT NULL,
  irctc_empanelment_id TEXT NOT NULL,
  base_station TEXT NOT NULL,
  zone TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'WATCHLIST', 'SUSPENDED')),
  compliance_score INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS packaging_batches (
  id UUID PRIMARY KEY,
  qr_code TEXT NOT NULL UNIQUE,
  batch_code TEXT NOT NULL,
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  train_id UUID NOT NULL REFERENCES trains(id) ON DELETE CASCADE,
  meal_name TEXT NOT NULL,
  meal_category TEXT NOT NULL,
  kitchen_unit TEXT NOT NULL,
  prepared_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  is_authorized BOOLEAN NOT NULL DEFAULT TRUE,
  scan_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_cases (
  id UUID PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  feedback_doc_id TEXT NOT NULL,
  batch_id UUID REFERENCES packaging_batches(id) ON DELETE SET NULL,
  qr_code TEXT NOT NULL,
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  train_id UUID NOT NULL REFERENCES trains(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'ACTION_TAKEN', 'RESOLVED', 'DISMISSED')),
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  hygiene_score INTEGER NOT NULL,
  assigned_inspector_id UUID REFERENCES users(id) ON DELETE SET NULL,
  resolution_summary TEXT,
  penalty_issued BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_actions (
  id UUID PRIMARY KEY,
  case_id UUID NOT NULL REFERENCES audit_cases(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action_type TEXT NOT NULL,
  note TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_batches_qr_code ON packaging_batches(qr_code);
CREATE INDEX IF NOT EXISTS idx_cases_status_severity ON audit_cases(status, severity);
CREATE INDEX IF NOT EXISTS idx_cases_vendor_id ON audit_cases(vendor_id);
CREATE INDEX IF NOT EXISTS idx_cases_created_at ON audit_cases(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_actions_case_id ON audit_actions(case_id, created_at DESC);
`;

declare global {
  var __railbitePgPool: Pool | undefined;
  var __railbitePgInitialized: Promise<void> | undefined;
}

export function getPostgresPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  if (!globalThis.__railbitePgPool) {
    globalThis.__railbitePgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    });
  }
  return globalThis.__railbitePgPool;
}

export async function ensurePostgresReady(pool: Pool): Promise<void> {
  if (!globalThis.__railbitePgInitialized) {
    globalThis.__railbitePgInitialized = (async () => {
      await pool.query(POSTGRES_SCHEMA_SQL);
      const { rows } = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM users"
      );
      if (Number(rows[0]?.count ?? 0) === 0) {
        await seedPostgres(pool);
      }
    })().catch((err) => {
      globalThis.__railbitePgInitialized = undefined;
      throw err;
    });
  }
  return globalThis.__railbitePgInitialized;
}

export async function seedPostgres(pool: Pool): Promise<void> {
  const seed = buildSeedDataset();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const u of seed.users) {
      await client.query(
        `INSERT INTO users (id, email, full_name, role, zone, badge_number, password_hash, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          u.id,
          u.email,
          u.fullName,
          u.role,
          u.zone,
          u.badgeNumber,
          u.passwordHash,
          u.createdAt,
        ]
      );
    }

    for (const t of seed.trains) {
      await client.query(
        `INSERT INTO trains (id, train_number, train_name, zone, route)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [t.id, t.trainNumber, t.trainName, t.zone, t.route]
      );
    }

    for (const v of seed.vendors) {
      await client.query(
        `INSERT INTO vendors (id, vendor_code, name, fssai_license, irctc_empanelment_id, base_station, zone, contact_email, status, compliance_score, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO NOTHING`,
        [
          v.id,
          v.vendorCode,
          v.name,
          v.fssaiLicense,
          v.irctcEmpanelmentId,
          v.baseStation,
          v.zone,
          v.contactEmail,
          v.status,
          v.complianceScore,
          v.createdAt,
        ]
      );
    }

    for (const b of seed.batches) {
      await client.query(
        `INSERT INTO packaging_batches (id, qr_code, batch_code, vendor_id, train_id, meal_name, meal_category, kitchen_unit, prepared_at, expires_at, is_authorized, scan_count, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (id) DO NOTHING`,
        [
          b.id,
          b.qrCode,
          b.batchCode,
          b.vendorId,
          b.trainId,
          b.mealName,
          b.mealCategory,
          b.kitchenUnit,
          b.preparedAt,
          b.expiresAt,
          b.isAuthorized,
          b.scanCount,
          b.createdAt,
        ]
      );
    }

    for (const c of seed.cases) {
      await client.query(
        `INSERT INTO audit_cases (id, ticket_number, feedback_doc_id, batch_id, qr_code, vendor_id, train_id, status, severity, hygiene_score, assigned_inspector_id, resolution_summary, penalty_issued, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         ON CONFLICT (id) DO NOTHING`,
        [
          c.id,
          c.ticketNumber,
          c.feedbackDocId,
          c.batchId,
          c.qrCode,
          c.vendorId,
          c.trainId,
          c.status,
          c.severity,
          c.hygieneScore,
          c.assignedInspectorId,
          c.resolutionSummary,
          c.penaltyIssued,
          c.createdAt,
          c.updatedAt,
        ]
      );
    }

    for (const a of seed.actions) {
      await client.query(
        `INSERT INTO audit_actions (id, case_id, actor_id, actor_name, actor_role, action_type, note, previous_status, new_status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          a.id,
          a.caseId,
          a.actorId,
          a.actorName,
          a.actorRole,
          a.actionType,
          a.note,
          a.previousStatus,
          a.newStatus,
          a.createdAt,
        ]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
