import fs from 'fs';
import path from 'path';
import { parseCasesCsv } from '../services/csvImport';
import type { CaseItem } from '../types';

function loadV13SeedCases(): CaseItem[] {
  const csvPath = path.resolve(__dirname, '../../../sample-data/real_cases_v1_3.csv');
  if (!fs.existsSync(csvPath)) {
    return [];
  }
  const csvText = fs.readFileSync(csvPath, 'utf-8');
  const { cases } = parseCasesCsv(csvText);
  return cases;
}

export const SEED_CASES: CaseItem[] = loadV13SeedCases();
