import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { ensurePostgresReady, getPostgresPool } from "./postgres";
import { getMongoDb } from "./mongodb";

async function main() {
  console.log("Seeding RailBite Audit PostgreSQL & MongoDB...");
  const pool = getPostgresPool();
  if (!pool) {
    throw new Error("DATABASE_URL is not configured.");
  }
  await ensurePostgresReady(pool);
  console.log("PostgreSQL schema & seed data verified.");

  const mongoDb = await getMongoDb();
  if (!mongoDb) {
    throw new Error("MONGODB_URI is not configured.");
  }
  console.log("MongoDB collections & seed data verified.");
  await pool.end();
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
