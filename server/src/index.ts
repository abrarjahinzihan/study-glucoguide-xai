import cors from 'cors';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { config } from './config';
import { connectDatabase, getStorageMode } from './db/connection';
import { SEED_CASES } from './db/seedData';
import { store } from './db/store';
import { adminRouter } from './routes/admin';
import { studyRouter } from './routes/study';

async function start() {
  if (!config.adminKey) {
    console.warn(
      '[auth] WARNING: ADMIN_KEY is not set. All /api/admin requests will be refused until ADMIN_KEY is configured.'
    );
  }
  if (!config.googleClientId || !config.participantHashSecret) {
    console.warn(
      '[auth] WARNING: GOOGLE_CLIENT_ID or PARTICIPANT_HASH_SECRET is not set. Google Sign-In is disabled until both are configured.'
    );
  }

  const mode = await connectDatabase();

  // Only auto-seed demo cases in local-json dev mode; never auto-seed MongoDB
  if (mode === 'local-json') {
    const existingCount = await store.getCaseCount();
    if (existingCount === 0) {
      await store.replaceCases(SEED_CASES);
      console.log(`[seed] Auto-seeded ${SEED_CASES.length} cases (3 practice + 15 study).`);
    }
  }

  const app = express();
  app.use(
    cors({
      origin: config.corsOrigin ? config.corsOrigin.split(',').map((s) => s.trim()) : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', async (_req, res) => {
    const caseCount = await store.getCaseCount();
    res.json({
      status: 'ok',
      storageMode: getStorageMode(),
      caseCount,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/study', studyRouter);
  app.use('/api/admin', adminRouter);

  // Serve built React frontend in production if present
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.listen(config.port, () => {
    console.log(
      `[server] study.glucoguide-xai API running at http://localhost:${config.port} (storage: ${mode})`
    );
  });
}

start().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
