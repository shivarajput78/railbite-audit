import { Collection, Db, MongoClient } from "mongodb";
import { buildSeedDataset } from "@/lib/db/seed-data";
import { PassengerFeedbackDoc } from "@/types/audit";

declare global {
  var __railbiteMongoClient: Promise<MongoClient> | undefined;
  var __railbiteMongoInitialized: Promise<void> | undefined;
}

export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  if (!globalThis.__railbiteMongoClient) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000,
    });
    globalThis.__railbiteMongoClient = client.connect().catch((err) => {
      globalThis.__railbiteMongoClient = undefined;
      throw err;
    });
  }

  const client = await globalThis.__railbiteMongoClient;
  const db = client.db();
  await ensureMongoReady(db);
  return db;
}

export async function ensureMongoReady(db: Db): Promise<void> {
  if (!globalThis.__railbiteMongoInitialized) {
    globalThis.__railbiteMongoInitialized = (async () => {
      const feedbacks = db.collection<PassengerFeedbackDoc>(
        "passenger_feedbacks"
      );
      await feedbacks.createIndex({ ticketNumber: 1 }, { unique: true });
      await feedbacks.createIndex({ qrCode: 1 });
      await feedbacks.createIndex({ vendorCode: 1 });
      await feedbacks.createIndex({ createdAt: -1 });

      const count = await feedbacks.estimatedDocumentCount();
      if (count === 0) {
        const seed = buildSeedDataset();
        if (seed.feedbacks.length > 0) {
          await feedbacks.insertMany(seed.feedbacks);
        }
      }
    })().catch((err) => {
      globalThis.__railbiteMongoInitialized = undefined;
      throw err;
    });
  }
  return globalThis.__railbiteMongoInitialized;
}

export function getFeedbackCollection(
  db: Db
): Collection<PassengerFeedbackDoc> {
  return db.collection<PassengerFeedbackDoc>("passenger_feedbacks");
}
