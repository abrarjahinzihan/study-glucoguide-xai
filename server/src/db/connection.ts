import mongoose from 'mongoose';
import { config } from '../config';

export type StorageMode = 'mongodb' | 'local-json';

let currentMode: StorageMode = 'local-json';

export function getStorageMode(): StorageMode {
  return currentMode;
}

export async function connectDatabase(): Promise<StorageMode> {
  if (!config.mongodbUri) {
    console.log('[db] MONGODB_URI not set. Using persistent local JSON store at', config.localDbPath);
    currentMode = 'local-json';
    return currentMode;
  }

  try {
    await mongoose.connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 2500,
      connectTimeoutMS: 2500,
    });
    currentMode = 'mongodb';
    console.log('[db] Connected to MongoDB:', config.mongodbUri);
    return currentMode;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[db] Could not connect to MongoDB (${message}). Falling back to persistent local JSON store at ${config.localDbPath}`
    );
    currentMode = 'local-json';
    return currentMode;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (currentMode === 'mongodb') {
    await mongoose.disconnect();
  }
}
