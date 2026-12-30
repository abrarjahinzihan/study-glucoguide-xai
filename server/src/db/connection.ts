import mongoose from 'mongoose';
import { config } from '../config';

export type StorageMode = 'mongodb' | 'local-json';

let currentMode: StorageMode = 'local-json';

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 5000;

export function getStorageMode(): StorageMode {
  return currentMode;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function connectDatabase(): Promise<StorageMode> {
  if (!config.mongodbUri) {
    console.log('[db] MONGODB_URI not set. Using persistent local JSON store at', config.localDbPath);
    currentMode = 'local-json';
    return currentMode;
  }

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      await mongoose.connect(config.mongodbUri, {
        serverSelectionTimeoutMS: 30000,
        connectTimeoutMS: 30000,
      });
      currentMode = 'mongodb';
      console.log('[db] Connected to MongoDB');
      return currentMode;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[db] MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed: ${message}`);
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
      }
    }
  }

  console.error('[db] All MongoDB connection attempts failed. Exiting so the process can restart.');
  process.exit(1);
}

export async function disconnectDatabase(): Promise<void> {
  if (currentMode === 'mongodb') {
    await mongoose.disconnect();
  }
}
