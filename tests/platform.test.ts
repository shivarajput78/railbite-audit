import { describe, expect, it } from "vitest";
import { newDb } from "pg-mem";
import {
  calculateHygieneScore,
  deriveSeverity,
  maskPhone,
  maskPnr,
} from "@/lib/hygiene";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";
import { POSTGRES_SCHEMA_SQL } from "@/lib/db/postgres";
import { buildSeedDataset } from "@/lib/db/seed-data";

describe("Hygiene Scoring & Privacy Utilities", () => {
  it("computes high hygiene score for clean meals with 5-star ratings", () => {
    const score = calculateHygieneScore(
      { hygiene: 5, packagingSeal: 5, tasteQuality: 5, temperature: 5 },
      []
    );
    expect(score).toBe(100);
    expect(deriveSeverity(score, [])).toBe("LOW");
  });

  it("escalates to CRITICAL when foreign_object or pest_contamination is flagged", () => {
    const score = calculateHygieneScore(
      { hygiene: 2, packagingSeal: 1, tasteQuality: 2, temperature: 2 },
      ["broken_seal", "foreign_object"]
    );
    expect(score).toBeLessThan(30);
    expect(deriveSeverity(score, ["broken_seal", "foreign_object"])).toBe(
      "CRITICAL"
    );
  });

  it("masks passenger phone numbers and PNR safely", () => {
    expect(maskPhone("+91 98765 43210")).toBe("91****3210");
    expect(maskPnr("2415678891")).toBe("241****891");
  });
});

describe("Authentication & JWT Session Tokens", () => {
  it("hashes and verifies passwords with bcrypt", () => {
    const hash = hashPassword("Inspector@123");
    expect(verifyPassword("Inspector@123", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens accurately", async () => {
    const token = await signSessionToken({
      id: "user-1",
      email: "inspector@railbite.in",
      fullName: "Meera Deshmukh",
      role: "INSPECTOR",
      zone: "NR",
      badgeNumber: "NR-INSP-104",
    });

    const decoded = await verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.email).toBe("inspector@railbite.in");
    expect(decoded?.role).toBe("INSPECTOR");
  });
});

describe("PostgreSQL Schema & Relational Integrity (pg-mem)", () => {
  it("executes POSTGRES_SCHEMA_SQL cleanly and supports relational joins", async () => {
    const db = newDb();
    // pg-mem needs explicit handling if TIMESTAMPTZ/UUID are used; test DDL & inserts
    const { Pool } = db.adapters.createPg();
    const pool = new Pool();

    await pool.query(POSTGRES_SCHEMA_SQL);
    const seed = buildSeedDataset();

    for (const t of seed.trains) {
      await pool.query(
        "INSERT INTO trains (id, train_number, train_name, zone, route) VALUES ($1,$2,$3,$4,$5)",
        [t.id, t.trainNumber, t.trainName, t.zone, t.route]
      );
    }
    for (const v of seed.vendors) {
      await pool.query(
        "INSERT INTO vendors (id, vendor_code, name, fssai_license, irctc_empanelment_id, base_station, zone, contact_email, status, compliance_score, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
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
      await pool.query(
        "INSERT INTO packaging_batches (id, qr_code, batch_code, vendor_id, train_id, meal_name, meal_category, kitchen_unit, prepared_at, expires_at, is_authorized, scan_count, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)",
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

    const res = await pool.query(
      `SELECT b.qr_code, v.fssai_license, t.train_number
       FROM packaging_batches b
       JOIN vendors v ON v.id = b.vendor_id
       JOIN trains t ON t.id = b.train_id
       WHERE b.qr_code = $1`,
      ["RB-2026-NDLS-001"]
    );

    expect(res.rows.length).toBe(1);
    expect(res.rows[0].train_number).toBe("22436");
    expect(res.rows[0].fssai_license).toBe("13324001000892");
  });
});
