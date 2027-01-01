import dotenv from 'dotenv';
import path from 'path';
import type { GroupNumber, Version } from './types';

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  mongodbUri: process.env.MONGODB_URI || '',
  adminKey: (process.env.ADMIN_KEY || '').trim(),
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  participantHashSecret: (process.env.PARTICIPANT_HASH_SECRET || '').trim(),
  corsOrigin: process.env.CORS_ORIGIN || '',
  localDbPath: path.resolve(__dirname, '../data/local-db.json'),
};

export const GROUP_VERSION_ORDER: Record<GroupNumber, [Version, Version, Version]> = {
  1: ['A', 'B', 'C'],
  2: ['B', 'C', 'A'],
  3: ['C', 'A', 'B'],
};

export const TOTAL_PRACTICE_CASES = 3;
export const TOTAL_STUDY_CASES = 15;
export const CASES_PER_BLOCK = 5;
export const HIGH_LIMIT_MGDL = 180;
export const NEAR_MISS_MIN = 170;
export const NEAR_MISS_MAX = 179;

export function getVersionForBlock(group: GroupNumber, blockNumber: 1 | 2 | 3): Version {
  return GROUP_VERSION_ORDER[group][blockNumber - 1];
}

export function getBlockForCaseNumber(caseNumber: number): 1 | 2 | 3 {
  if (caseNumber <= 5) return 1;
  if (caseNumber <= 10) return 2;
  return 3;
}
