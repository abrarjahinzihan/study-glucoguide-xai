import { connectDatabase, disconnectDatabase } from './db/connection';
import { SEED_CASES } from './db/seedData';
import { store } from './db/store';

async function main() {
  const mode = await connectDatabase();
  await store.replaceCases(SEED_CASES);
  console.log(`[seed] Seeded ${SEED_CASES.length} cases (3 practice + 15 study) into ${mode} store.`);
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
