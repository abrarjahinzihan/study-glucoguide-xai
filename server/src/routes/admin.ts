import { Router, type NextFunction, type Request, type Response } from 'express';
import { config } from '../config';
import { getStorageMode } from '../db/connection';
import { SEED_CASES } from '../db/seedData';
import { store } from '../db/store';
import { parseCasesCsv } from '../services/csvImport';
import {
  buildAnalytics,
  buildParticipantsCsv,
  buildResponsesCsv,
  buildSurveysCsv,
  computeBalancedAccuracy,
  computeNasaOverall,
  computeParticipantQuality,
  computeTrustAverage,
  filterParticipantsByType,
  isDecisionCorrect,
  isNearMiss,
  type ParticipantFilter,
} from '../services/scoring';
import type { ParticipantType } from '../types';

export const adminRouter = Router();

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!config.adminKey) {
    console.warn('[auth] Refusing /api/admin request because ADMIN_KEY is not set.');
    res.status(503).json({
      error: 'Researcher dashboard is disabled: ADMIN_KEY is not configured on the server.',
    });
    return;
  }

  const headerKey = req.headers['x-admin-key'];
  const queryKey = req.query.key;
  const provided = typeof headerKey === 'string' ? headerKey : typeof queryKey === 'string' ? queryKey : '';

  if (!provided || provided !== config.adminKey) {
    res.status(401).json({ error: 'Invalid researcher admin key.' });
    return;
  }
  next();
}

adminRouter.use(requireAdmin);

/**
 * GET /api/admin/overview
 * Summary metrics, per-version accuracy/trust/NASA-TLX, participant list, and storage mode.
 */
adminRouter.get('/overview', async (req: Request, res: Response) => {
  const answerMode = req.query.answerMode === 'final' ? 'final' : 'first';
  const filterRaw = String(req.query.participantFilter || 'real');
  const participantFilter: ParticipantFilter =
    filterRaw === 'real_pilot' || filterRaw === 'all' ? filterRaw : 'real';

  const [participants, cases, responses, surveys] = await Promise.all([
    store.getAllParticipants(),
    store.getCases(),
    store.getResponses(),
    store.getSurveys(),
  ]);

  const filteredParticipants = filterParticipantsByType(participants, participantFilter);
  const analytics = buildAnalytics(
    filteredParticipants,
    cases,
    responses,
    surveys,
    answerMode
  );
  const caseMap = new Map(cases.map((c) => [c.caseId, c]));

  const participantSummaries = participants.map((p) => {
    const pStudyResponses = responses.filter((r) => r.participantId === p.participantId && !r.isPractice);
    const pSurveys = surveys.filter((s) => s.participantId === p.participantId);
    const acc = computeBalancedAccuracy(pStudyResponses, caseMap, answerMode);
    const quality = computeParticipantQuality(p, pStudyResponses, answerMode);
    return {
      participantId: p.participantId,
      participantType: quality.participantType,
      group: p.group,
      stage: p.stage,
      about: p.about,
      studyCasesAnswered: pStudyResponses.length,
      accuracyPct: pStudyResponses.length > 0 ? acc.accuracyPct : null,
      balancedAccuracyPct: pStudyResponses.length > 0 ? acc.balancedAccuracyPct : null,
      surveysCompleted: pSurveys.length,
      favouriteVersion: p.favouriteVersion ?? null,
      favouriteReason: p.favouriteReason ?? '',
      signedIn: Boolean(p.participantKey),
      quality,
      startedAt: p.startedAt,
      completedAt: p.completedAt ?? null,
    };
  });

  const realByGroup: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  for (const p of participants) {
    if (!p.participantType || p.participantType === 'Real') {
      realByGroup[p.group] += 1;
    }
  }

  res.json({
    storageMode: getStorageMode(),
    participantFilter,
    realByGroup,
    caseCounts: {
      total: cases.length,
      practice: cases.filter((c) => c.isPractice).length,
      study: cases.filter((c) => !c.isPractice).length,
    },
    analytics,
    participants: participantSummaries,
  });
});

/**
 * PATCH /api/admin/participants/:id/type
 * Update a participant's type ('Real' | 'Pilot' | 'Test').
 */
adminRouter.patch('/participants/:id/type', async (req: Request, res: Response) => {
  const nextType = req.body?.participantType as ParticipantType;
  if (nextType !== 'Real' && nextType !== 'Pilot' && nextType !== 'Test') {
    res.status(400).json({ error: 'participantType must be Real, Pilot, or Test.' });
    return;
  }
  const updated = await store.updateParticipant(req.params.id, { participantType: nextType });
  if (!updated) {
    res.status(404).json({ error: 'Participant not found.' });
    return;
  }
  res.json({ ok: true, participantId: updated.participantId, participantType: updated.participantType });
});

/**
 * GET /api/admin/participants/:id
 * Detailed scored breakdown for a single participant (researcher only).
 */
adminRouter.get('/participants/:id', async (req: Request, res: Response) => {
  const id = req.params.id;
  const participant = await store.getParticipantById(id);
  if (!participant) {
    res.status(404).json({ error: 'Participant not found.' });
    return;
  }

  const [cases, responses, surveys] = await Promise.all([
    store.getCases(),
    store.getResponses(id),
    store.getSurveys(id),
  ]);
  const caseMap = new Map(cases.map((c) => [c.caseId, c]));

  const detailedResponses = responses
    .sort((a, b) => {
      if (a.isPractice !== b.isPractice) return a.isPractice ? -1 : 1;
      return a.caseNumber - b.caseNumber;
    })
    .map((r) => {
      const c = caseMap.get(r.caseId);
      return {
        ...r,
        patientLabel: c?.patientLabel ?? '',
        alertTime: c?.alertTime ?? '',
        riskDisplay: c?.riskDisplay ?? '',
        outcome: c?.outcome ?? '',
        maxFutureGlucose: c?.maxFutureGlucose ?? null,
        isNearMiss: c ? isNearMiss(c.maxFutureGlucose) : false,
        isCorrect: c ? isDecisionCorrect(c.outcome, r.decision) : false,
      };
    });

  const detailedSurveys = surveys.map((s) => ({
    ...s,
    trustAverage: computeTrustAverage(s),
    nasaOverall: computeNasaOverall(s.nasaTlx),
  }));

  res.json({
    participant: {
      ...participant,
      sessionToken: undefined,
      participantKey: undefined,
      signedIn: Boolean(participant.participantKey),
    },
    responses: detailedResponses,
    surveys: detailedSurveys,
  });
});

/**
 * POST /api/admin/participants/:id/reset-signin
 * Deletes that participant's participantKey so researchers can re-test with their Google account.
 */
adminRouter.post('/participants/:id/reset-signin', async (req: Request, res: Response) => {
  const updated = await store.resetParticipantSignIn(req.params.id);
  if (!updated) {
    res.status(404).json({ error: 'Participant not found.' });
    return;
  }
  res.json({ ok: true, participantId: updated.participantId });
});

/**
 * DELETE /api/admin/participants
 * Clears all participants, responses, and surveys (e.g. before starting real data collection).
 */
adminRouter.delete('/participants', async (_req: Request, res: Response) => {
  const deleted = await store.deleteAllParticipants();
  res.json({ ok: true, deleted });
});

/**
 * DELETE /api/admin/participants/:id
 * Remove a test participant and their responses/surveys.
 */
adminRouter.delete('/participants/:id', async (req: Request, res: Response) => {
  const deleted = await store.deleteParticipant(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Participant not found.' });
    return;
  }
  res.json({ ok: true });
});

/**
 * GET /api/admin/cases
 * Returns full case bank INCLUDING hidden scoring fields (researcher only).
 */
adminRouter.get('/cases', async (_req: Request, res: Response) => {
  const cases = await store.getCases();
  const annotated = cases.map((c) => ({
    ...c,
    isNearMiss: isNearMiss(c.maxFutureGlucose),
  }));
  res.json({ cases: annotated });
});

/**
 * POST /api/admin/import-cases-csv
 * Imports prepared study cases from CSV text (replaces or upserts).
 */
adminRouter.post('/import-cases-csv', async (req: Request, res: Response) => {
  const { csvText, mode } = req.body ?? {};
  if (typeof csvText !== 'string' || !csvText.trim()) {
    res.status(400).json({ error: 'csvText is required.' });
    return;
  }

  const { cases, errors } = parseCasesCsv(csvText);
  if (cases.length === 0) {
    res.status(400).json({ error: 'No valid cases found in CSV.', errors });
    return;
  }

  if (mode === 'replace') {
    await store.replaceCases(cases);
  } else {
    await store.upsertCases(cases);
  }

  res.json({ imported: cases.length, mode: mode === 'replace' ? 'replace' : 'upsert', errors });
});

/**
 * POST /api/admin/reset-seed
 * Restores default 3 practice + 15 realistic study cases.
 */
adminRouter.post('/reset-seed', async (_req: Request, res: Response) => {
  await store.replaceCases(SEED_CASES);
  res.json({ ok: true, count: SEED_CASES.length });
});

/**
 * GET /api/admin/export/responses.csv
 */
adminRouter.get('/export/responses.csv', async (_req: Request, res: Response) => {
  const [participants, cases, responses] = await Promise.all([
    store.getAllParticipants(),
    store.getCases(),
    store.getResponses(),
  ]);
  const csv = buildResponsesCsv(cases, responses, participants);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="glucoguide-responses.csv"');
  res.send(csv);
});

/**
 * GET /api/admin/export/participants.csv
 */
adminRouter.get('/export/participants.csv', async (_req: Request, res: Response) => {
  const [participants, cases, responses] = await Promise.all([
    store.getAllParticipants(),
    store.getCases(),
    store.getResponses(),
  ]);
  const csv = buildParticipantsCsv(participants, cases, responses);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="glucoguide-participants.csv"');
  res.send(csv);
});

/**
 * GET /api/admin/export/surveys.csv
 */
adminRouter.get('/export/surveys.csv', async (_req: Request, res: Response) => {
  const surveys = await store.getSurveys();
  const csv = buildSurveysCsv(surveys);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="glucoguide-surveys.csv"');
  res.send(csv);
});

/**
 * GET /api/admin/export/full.json
 */
adminRouter.get('/export/full.json', async (_req: Request, res: Response) => {
  const [participants, cases, responses, surveys] = await Promise.all([
    store.getAllParticipants(),
    store.getCases(),
    store.getResponses(),
    store.getSurveys(),
  ]);
  const payload = {
    exportedAt: new Date().toISOString(),
    analytics: buildAnalytics(participants, cases, responses, surveys),
    participants: participants.map((p) => ({
      ...p,
      sessionToken: undefined,
      participantKey: undefined,
      signedIn: Boolean(p.participantKey),
    })),
    cases,
    responses,
    surveys,
  };
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="glucoguide-study-export.json"');
  res.json(payload);
});
