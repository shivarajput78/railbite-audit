import fs from "fs";
import path from "path";
import { buildSeedDataset, SeedDataset } from "@/lib/db/seed-data";

const DATA_DIR = path.join(process.cwd(), ".data");
const DEMO_FILE = path.join(DATA_DIR, "railbite-demo.json");

declare global {
  var __railbiteDemoStore: SeedDataset | undefined;
}

export function isDemoFallbackAllowed(): boolean {
  return process.env.ALLOW_DEMO_FALLBACK !== "false";
}

export function loadDemoStore(): SeedDataset {
  if (globalThis.__railbiteDemoStore) {
    return globalThis.__railbiteDemoStore;
  }

  try {
    if (fs.existsSync(DEMO_FILE)) {
      const raw = fs.readFileSync(DEMO_FILE, "utf8");
      const parsed = JSON.parse(raw) as SeedDataset;
      if (parsed && Array.isArray(parsed.cases) && Array.isArray(parsed.feedbacks)) {
        globalThis.__railbiteDemoStore = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through to re-seed
  }

  const seeded = buildSeedDataset();
  saveDemoStore(seeded);
  return seeded;
}

export function saveDemoStore(data: SeedDataset): void {
  globalThis.__railbiteDemoStore = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DEMO_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Keep in-memory store if filesystem is read-only
  }
}
