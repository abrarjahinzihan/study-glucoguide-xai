import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import {
  CASES_PER_BLOCK,
  TOTAL_PRACTICE_CASES,
  TOTAL_STUDY_CASES,
  config,
  getBlockForCaseNumber,
  getVersionForBlock,
} from '../config';
import { store } from '../db/store';
import { verifyGoogleSignInAndHash } from '../services/googleAuth';
import { computeReliance, isOwnGuessCorrect } from '../services/scoring';
import type {
  BlockSurvey,
  CaseItem,
  GroupNumber,
  LayoutKind,
  Participant,
  ParticipantCasePayload,
  Version,
} from '../types';

export const studyRouter = Router();

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffles case order INSIDE each block of 5 cases (1-5, 6-10, 11-15)
 * so every participant sees the same 5 cases per block in randomized order.
 */
function buildShuffledCaseOrder(studyCases: CaseItem[]): string[] {
  const ids = studyCases.map((c) => c.caseId);
  const result: string[] = [];
  for (let start = 0; start < ids.length; start += CASES_PER_BLOCK) {
    const slice = ids.slice(start, start + CASES_PER_BLOCK);
    result.push(...shuffleArray(slice));
  }
  return result;
}

function resolveStudyCaseForNumber(
  studyCases: CaseItem[],
  participant: Participant,
  caseNumber: number
): CaseItem | undefined {
  const caseId = participant.caseOrder?.[caseNumber - 1];
  if (caseId) {
    const found = studyCases.find((c) => c.caseId === caseId);
    if (found) return found;
  }
  return studyCases[caseNumber - 1];
}

/**
 * Strict projection: strips ALL hidden scoring fields (outcome, maxFutureGlucose,
 * fairStudyCase, researcherNote) and includes ONLY the panels allowed for `version`.
 * Also omits the A/B/C label so participants never see which version they are in.
 */
function toParticipantCasePayload(
  item: CaseItem,
  version: Version,
  displayNumber: number,
  totalInPhase: number,
  options?: {
    blockNumber?: 1 | 2 | 3;
    caseInBlock?: number;
    savedOwnGuess?: 'yes' | 'no';
    savedOwnConfidence?: 1 | 2 | 3 | 4 | 5;
    savedOwnGuessChanges?: number;
    savedDecision?: 'agree' | 'disagree';
    savedConfidence?: 1 | 2 | 3 | 4 | 5;
  }
): ParticipantCasePayload {
  const showWhyPanel = version === 'B' || version === 'C';
  const showEvidencePanels = version === 'C';
  const isLowRiskNoAlert =
    item.outcome === 'missed_spike' ||
    item.riskDisplay.toLowerCase().includes('no alert') ||
    item.riskDisplay.toLowerCase().includes('under 10%');

  const blockNumber = options?.blockNumber ?? 1;
  const caseInBlock = options?.caseInBlock ?? displayNumber;

  const payload: ParticipantCasePayload = {
    caseId: item.caseId,
    isPractice: item.isPractice,
    displayNumber,
    totalInPhase,
    patientLabel: item.patientLabel,
    alertTime: item.alertTime,
    riskDisplay: item.riskDisplay,
    glucoseHistory: item.glucoseHistory,
    layoutKind: versionToLayoutKind(version),
    blockNumber,
    caseInBlock,
    totalInBlock: CASES_PER_BLOCK,
    isFirstInBlock: caseInBlock === 1,
    canGoBack: !item.isPractice && (caseInBlock > 1 || blockNumber === 1),
    savedOwnGuess: options?.savedOwnGuess,
    savedOwnConfidence: options?.savedOwnConfidence,
    savedOwnGuessChanges: options?.savedOwnGuessChanges,
    savedDecision: options?.savedDecision,
    savedConfidence: options?.savedConfidence,
    showWhyPanel,
    showEvidencePanels,
    isLowRiskNoAlert,
  };

  if (showWhyPanel) {
    payload.topReasons = item.topReasons.slice(0, 3);
  }
  if (showEvidencePanels) {
    payload.usualDays = item.usualDays;
    payload.trackRecord = item.trackRecord;
    payload.cannotConclude = item.cannotConclude;
  }

  return payload;
}

/**
 * Safe participant view sent to browser (hides session-internal version ordering).
 */
function toPublicParticipant(p: Participant) {
  return {
    participantId: p.participantId,
    group: p.group,
    stage: p.stage,
    about: p.about,
    practiceIndex: p.practiceIndex,
    caseNumber: p.caseNumber,
    currentSurveyBlock: p.currentSurveyBlock,
    totalPractice: TOTAL_PRACTICE_CASES,
    totalCases: TOTAL_STUDY_CASES,
    completedAt: p.completedAt,
    favouriteBlock: p.favouriteBlock,
  };
}

function versionToLayoutKind(v: Version): LayoutKind {
  if (v === 'A') return 'alert_only';
  if (v === 'B') return 'alert_why';
  return 'alert_why_evidence';
}

function describeLayout(v: Version): string {
  if (v === 'A') return 'Each screen shows only the AI alert and the glucose chart.';
  if (v === 'B')
    return "Each screen shows the AI alert, the glucose chart, and the reasons for the AI's risk.";
  return 'Each screen shows the AI alert, the glucose chart, the reasons, and extra evidence: usual days, track record, and what the data cannot tell.';
}

/**
 * Helper to load the current active screen payload for a participant.
 */
async function buildSessionState(p: Participant) {
  let currentCase: ParticipantCasePayload | null = null;
  let sectionIntro:
    | {
        blockNumber: 1 | 2 | 3;
        caseRange: string;
        description: string;
        layoutKind: LayoutKind;
      }
    | undefined;
  let blockSummaryForFinal:
    | {
        blockNumber: 1 | 2 | 3;
        caseRange: string;
        description: string;
        layoutKind: LayoutKind;
      }[]
    | undefined;

  if (p.stage === 'cases') {
    const studyCases = await store.getCases({ isPractice: false });
    const item = resolveStudyCaseForNumber(studyCases, p, p.caseNumber);
    if (item) {
      const block = getBlockForCaseNumber(p.caseNumber);
      const version = getVersionForBlock(p.group, block);
      const caseInBlock = ((p.caseNumber - 1) % CASES_PER_BLOCK) + 1;
      const existingList = await store.getResponses(p.participantId);
      const existing = existingList.find((r) => !r.isPractice && r.caseId === item.caseId);
      currentCase = toParticipantCasePayload(item, version, p.caseNumber, TOTAL_STUDY_CASES, {
        blockNumber: block,
        caseInBlock,
        savedOwnGuess: existing?.ownGuess,
        savedOwnConfidence: existing?.ownConfidence,
        savedOwnGuessChanges: existing?.ownGuessChanges,
        savedDecision: existing ? existing.finalDecision ?? existing.decision : undefined,
        savedConfidence: existing ? existing.finalConfidence ?? existing.confidence : undefined,
      });
    }
  } else if (p.stage === 'final') {
    blockSummaryForFinal = ([1, 2, 3] as const).map((block) => {
      const version = getVersionForBlock(p.group, block);
      return {
        blockNumber: block,
        caseRange:
          block === 1 ? 'Cases 1–5' : block === 2 ? 'Cases 6–10' : 'Cases 11–15',
        description: describeLayout(version),
        layoutKind: versionToLayoutKind(version),
      };
    });
  }

  return {
    participant: toPublicParticipant(p),
    currentCase,
    sectionIntro,
    blockOptions: blockSummaryForFinal,
  };
}

function getSessionToken(req: Request): string {
  const header = req.headers['x-session-token'];
  if (typeof header === 'string' && header.trim()) return header.trim();
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim()) return queryToken.trim();
  return '';
}

async function requireParticipant(req: Request, res: Response): Promise<Participant | null> {
  const token = getSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Missing participant session token.' });
    return null;
  }
  const participant = await store.getParticipantByToken(token);
  if (!participant) {
    res.status(404).json({ error: 'Participant session not found.' });
    return null;
  }
  return participant;
}

/**
 * GET /api/study/config
 * Returns public client configuration (Google OAuth Client ID only, never secrets).
 * Allows the frontend to render Google Sign-In even if VITE_GOOGLE_CLIENT_ID was not
 * baked in at build time.
 */
studyRouter.get('/config', (_req: Request, res: Response) => {
  res.json({
    googleClientId: config.googleClientId || null,
    googleSignInEnabled: Boolean(config.googleClientId && config.participantHashSecret),
  });
});

/**
 * POST /api/study/google-signin
 * Verifies a Google ID token using google-auth-library, hashes payload.sub via HMAC-SHA256,
 * and never reads/stores/logs email, name, picture, raw token, sub, or key.
 */
studyRouter.post('/google-signin', async (req: Request, res: Response) => {
  const idToken = String(req.body?.idToken || req.body?.credential || '').trim();
  if (!idToken) {
    res.status(400).json({ error: 'Missing Google sign-in token.' });
    return;
  }

  let participantKey: string;
  try {
    participantKey = await verifyGoogleSignInAndHash(idToken);
  } catch {
    res.status(401).json({ error: 'Sign-in failed. Please try again.' });
    return;
  }

  try {
    const existing = await store.getParticipantByKey(participantKey);
    if (existing) {
      if (existing.stage === 'done') {
        res.json({ status: 'already_done' });
        return;
      }
      const state = await buildSessionState(existing);
      res.json({
        status: 'resume',
        sessionToken: existing.sessionToken,
        ...state,
      });
      return;
    }

    const num = await store.getNextParticipantNumber();
    const participantId = `P${String(num).padStart(2, '0')}`;
    const realCount = await store.getRealParticipantCount();
    const group = ((realCount % 3) + 1) as GroupNumber;
    const now = new Date().toISOString();
    const sessionToken = crypto.randomBytes(24).toString('hex');
    const studyCases = await store.getCases({ isPractice: false });
    const caseOrder = buildShuffledCaseOrder(studyCases);

    const participant: Participant = {
      participantId,
      participantNum: num,
      sessionToken,
      participantKey,
      group,
      participantType: 'Real',
      consentedAt: now,
      stage: 'about',
      practiceIndex: 0,
      caseNumber: 1,
      caseOrder,
      currentSurveyBlock: null,
      startedAt: now,
    };

    await store.createParticipant(participant);
    const state = await buildSessionState(participant);
    res.status(201).json({ status: 'new', sessionToken, ...state });
  } catch {
    res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

/**
 * POST /api/study/start
 * Creates a new anonymous participant after consent ("I agree").
 * Auto-assigns participant ID (P01, P02, ...) and counterbalanced group (1, 2, or 3).
 */
studyRouter.post('/start', async (req: Request, res: Response) => {
  try {
    const num = await store.getNextParticipantNumber();
    const participantId = `P${String(num).padStart(2, '0')}`;
    const realCount = await store.getRealParticipantCount();
    const group = ((realCount % 3) + 1) as GroupNumber;
    const now = new Date().toISOString();
    const sessionToken = crypto.randomBytes(24).toString('hex');
    const participantType = req.body?.isTest === true ? 'Test' : 'Real';

    const studyCases = await store.getCases({ isPractice: false });
    const caseOrder = buildShuffledCaseOrder(studyCases);

    const participant: Participant = {
      participantId,
      participantNum: num,
      sessionToken,
      group,
      participantType,
      consentedAt: now,
      stage: 'about',
      practiceIndex: 0,
      caseNumber: 1,
      caseOrder,
      currentSurveyBlock: null,
      startedAt: now,
    };

    await store.createParticipant(participant);
    const state = await buildSessionState(participant);
    res.status(201).json({ sessionToken, ...state });
  } catch (err) {
    console.error('[study/start]', err);
    res.status(500).json({ error: 'Could not start study session.' });
  }
});

/**
 * GET /api/study/session
 * Resumes the participant's exact current screen on refresh.
 */
studyRouter.get('/session', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;
  try {
    const state = await buildSessionState(p);
    res.json(state);
  } catch (err) {
    console.error('[study/session]', err);
    res.status(500).json({ error: 'Could not load study session.' });
  }
});

/**
 * POST /api/study/about
 * Saves role, year of training, and how often they read glucose data.
 */
studyRouter.post('/about', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;

  const { role, yearOfTraining, glucoseReadFrequency } = req.body ?? {};
  if (!role || !yearOfTraining || !glucoseReadFrequency) {
    res.status(400).json({ error: 'Please complete all three background questions.' });
    return;
  }

  const updated = await store.updateParticipant(p.participantId, {
    about: {
      role: String(role).trim().slice(0, 120),
      yearOfTraining: String(yearOfTraining).trim().slice(0, 120),
      glucoseReadFrequency: String(glucoseReadFrequency).trim().slice(0, 120),
    },
    stage: 'practice_intro',
  });

  if (!updated) {
    res.status(404).json({ error: 'Participant not found.' });
    return;
  }
  const state = await buildSessionState(updated);
  res.json(state);
});

/**
 * POST /api/study/begin-practice
 * Moves from the Screen Guide (practice_intro) straight to Study Case 1 (practice cases removed).
 */
studyRouter.post('/begin-practice', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;

  const updated = await store.updateParticipant(p.participantId, {
    stage: 'cases',
    caseNumber: 1,
  });
  if (!updated) {
    res.status(404).json({ error: 'Participant not found.' });
    return;
  }
  const state = await buildSessionState(updated);
  res.json(state);
});

/**
 * POST /api/study/reconsent
 * Returns an existing participant from consent back to about without creating a new participant.
 */
studyRouter.post('/reconsent', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;

  const updated = await store.updateParticipant(p.participantId, { stage: 'about' });
  const state = await buildSessionState(updated!);
  res.json(state);
});

/**
 * POST /api/study/back
 * Goes back one step within the allowed scope:
 * - about -> consent (same participant, never creates a new one)
 * - practice_intro (Screen Guide) -> about
 * - cases (caseNumber === 1) -> practice_intro (Screen Guide)
 * - cases (caseInBlock > 1) -> previous case in the CURRENT part of 5 only
 * - survey -> Case 5 of the current part (before survey is submitted)
 */
studyRouter.post('/back', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;

  if (p.stage === 'about') {
    const updated = await store.updateParticipant(p.participantId, { stage: 'consent' });
    const state = await buildSessionState(updated!);
    res.json(state);
    return;
  }

  if (p.stage === 'practice_intro') {
    const updated = await store.updateParticipant(p.participantId, { stage: 'about' });
    const state = await buildSessionState(updated!);
    res.json(state);
    return;
  }

  if (p.stage === 'cases') {
    if (p.caseNumber === 1) {
      const updated = await store.updateParticipant(p.participantId, { stage: 'practice_intro' });
      const state = await buildSessionState(updated!);
      res.json(state);
      return;
    }
    const caseInBlock = ((p.caseNumber - 1) % CASES_PER_BLOCK) + 1;
    if (caseInBlock <= 1) {
      res.status(400).json({ error: 'The previous part is finished and locked.' });
      return;
    }
    const updated = await store.updateParticipant(p.participantId, {
      caseNumber: p.caseNumber - 1,
    });
    const state = await buildSessionState(updated!);
    res.json(state);
    return;
  }

  if (p.stage === 'survey' && p.currentSurveyBlock) {
    const updated = await store.updateParticipant(p.participantId, {
      stage: 'cases',
      caseNumber: p.currentSurveyBlock * CASES_PER_BLOCK,
      currentSurveyBlock: null,
    });
    const state = await buildSessionState(updated!);
    res.json(state);
    return;
  }

  res.status(400).json({ error: 'Cannot go back from this screen.' });
});

/**
 * POST /api/study/answer
 * Saves Agree/Disagree, confidence (1–5), and time taken (ms) for current case or practice case.
 */
studyRouter.post('/answer', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;

  const {
    caseId,
    decision,
    confidence,
    timeTakenMs,
    ownGuess,
    ownConfidence,
    ownGuessChanges,
    ownGuessTimeMs,
    aiStepTimeMs,
  } = req.body ?? {};
  if (decision !== 'agree' && decision !== 'disagree') {
    res.status(400).json({ error: 'Decision must be "agree" or "disagree".' });
    return;
  }
  const confNum = Number(confidence);
  if (!Number.isInteger(confNum) || confNum < 1 || confNum > 5) {
    res.status(400).json({ error: 'Confidence must be an integer from 1 to 5.' });
    return;
  }
  const elapsed = Math.max(0, Math.round(Number(timeTakenMs) || 0));
  const guessElapsed = Math.max(0, Math.round(Number(ownGuessTimeMs) || 0));
  const aiElapsed = Math.max(0, Math.round(Number(aiStepTimeMs) || 0));

  if (p.stage === 'cases') {
    const studyCases = await store.getCases({ isPractice: false });
    const current = resolveStudyCaseForNumber(studyCases, p, p.caseNumber);
    if (!current || current.caseId !== caseId) {
      res.status(409).json({ error: 'Case mismatch. Refreshing your current step.' });
      return;
    }
    const block = getBlockForCaseNumber(p.caseNumber);
    const version = getVersionForBlock(p.group, block);

    const existingList = await store.getResponses(p.participantId);
    const existing = existingList.find((r) => !r.isPractice && r.caseId === current.caseId);

    // Step 1 own guess and confidence are locked once saved
    const lockedOwnGuess: 'yes' | 'no' | undefined =
      existing?.ownGuess ?? (ownGuess === 'yes' || ownGuess === 'no' ? ownGuess : undefined);
    const parsedOwnConf = Number(ownConfidence);
    const lockedOwnConfidence: (1 | 2 | 3 | 4 | 5) | undefined =
      existing?.ownConfidence ??
      (Number.isInteger(parsedOwnConf) && parsedOwnConf >= 1 && parsedOwnConf <= 5
        ? (parsedOwnConf as 1 | 2 | 3 | 4 | 5)
        : undefined);
    const lockedOwnGuessChanges =
      existing?.ownGuessChanges ?? Math.max(0, Math.round(Number(ownGuessChanges) || 0));
    const ownGuessCorrect =
      lockedOwnGuess !== undefined ? isOwnGuessCorrect(current.outcome, lockedOwnGuess) : undefined;
    const savedOwnGuessTimeMs = existing?.ownGuessTimeMs ?? (guessElapsed || undefined);
    const savedAiStepTimeMs = (existing?.aiStepTimeMs ?? 0) + aiElapsed || undefined;

    const firstDecision = existing ? existing.firstDecision ?? existing.decision : decision;
    const firstConfidence = existing
      ? existing.firstConfidence ?? existing.confidence
      : (confNum as 1 | 2 | 3 | 4 | 5);
    const reliance =
      existing?.reliance ??
      (lockedOwnGuess !== undefined
        ? computeReliance(current.outcome, lockedOwnGuess, firstDecision)
        : undefined);

    const prevFinalDecision = existing ? existing.finalDecision ?? existing.decision : null;
    const prevFinalConfidence = existing ? existing.finalConfidence ?? existing.confidence : null;
    const didChangeThisVisit =
      existing !== undefined &&
      (prevFinalDecision !== decision || prevFinalConfidence !== confNum);
    const changeCount = (existing?.changeCount ?? 0) + (didChangeThisVisit ? 1 : 0);
    const changed = changeCount > 0;
    const totalTimeTakenMs = (existing?.timeTakenMs ?? 0) + elapsed;

    await store.saveResponse({
      id: `${p.participantId}-case-${p.caseNumber}`,
      participantId: p.participantId,
      group: p.group,
      caseId: current.caseId,
      isPractice: false,
      caseNumber: p.caseNumber,
      blockNumber: block,
      version,
      ownGuess: lockedOwnGuess,
      ownConfidence: lockedOwnConfidence,
      ownGuessChanges: lockedOwnGuessChanges,
      ownGuessCorrect,
      ownGuessTimeMs: savedOwnGuessTimeMs,
      aiStepTimeMs: savedAiStepTimeMs,
      reliance,
      decision: firstDecision,
      confidence: firstConfidence,
      firstDecision,
      firstConfidence,
      finalDecision: decision,
      finalConfidence: confNum as 1 | 2 | 3 | 4 | 5,
      changed,
      changeCount,
      timeTakenMs: totalTimeTakenMs,
      answeredAt: new Date().toISOString(),
    });

    const isEndOfBlock = p.caseNumber % CASES_PER_BLOCK === 0;
    const patch: Partial<Participant> = isEndOfBlock
      ? { stage: 'survey', currentSurveyBlock: block }
      : { caseNumber: p.caseNumber + 1 };

    const updated = await store.updateParticipant(p.participantId, patch);
    const state = await buildSessionState(updated!);
    res.json(state);
    return;
  }

  res.status(400).json({ error: 'Not currently on a case screen.' });
});

/**
 * POST /api/study/survey
 * Saves the 3 trust questions (1–5) and NASA-TLX (0–100) after each block of 5 cases.
 */
studyRouter.post('/survey', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;

  if (p.stage !== 'survey' || !p.currentSurveyBlock) {
    res.status(400).json({ error: 'Not currently on a post-section survey screen.' });
    return;
  }

  const { trust, nasaTlx, timeTakenMs, attentionAnswer } = req.body ?? {};
  const validTrust = (v: unknown) => {
    if (v === null || v === undefined || v === '') return false;
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 5;
  };
  const validTlx = (v: unknown) => {
    if (v === null || v === undefined || v === '') return false;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 100;
  };

  if (
    !trust ||
    !validTrust(trust.confidentWorksWell) ||
    !validTrust(trust.predictable) ||
    !validTrust(trust.canTrust) ||
    !validTrust(trust.reliable) ||
    !validTrust(trust.explanationAdequacy)
  ) {
    res.status(400).json({ error: 'Please answer all 5 trust and adequacy questions (1–5).' });
    return;
  }

  if (
    !nasaTlx ||
    !validTlx(nasaTlx.mentalDemand) ||
    !validTlx(nasaTlx.physicalDemand) ||
    !validTlx(nasaTlx.temporalDemand) ||
    !validTlx(nasaTlx.performance) ||
    !validTlx(nasaTlx.effort) ||
    !validTlx(nasaTlx.frustration)
  ) {
    res.status(400).json({ error: 'Please complete all 6 NASA-TLX workload ratings (0–100).' });
    return;
  }

  const block = p.currentSurveyBlock;
  const version = getVersionForBlock(p.group, block);

  // Attention check required on the check-in page after Part 1 (do not reveal the right answer)
  let attentionPatch: Partial<Participant> = {};
  if (block === 1) {
    const ans = Number(attentionAnswer);
    if (ans !== 100 && ans !== 180 && ans !== 250) {
      res.status(400).json({ error: 'Please answer all questions to continue.' });
      return;
    }
    attentionPatch = {
      attentionAnswer: ans,
      attentionPassed: ans === 180,
    };
  }

  const survey: BlockSurvey = {
    id: `${p.participantId}-block-${block}`,
    participantId: p.participantId,
    group: p.group,
    blockNumber: block,
    version,
    trust: {
      confidentWorksWell: Number(trust.confidentWorksWell),
      predictable: Number(trust.predictable),
      canTrust: Number(trust.canTrust),
      reliable: Number(trust.reliable),
      explanationAdequacy: Number(trust.explanationAdequacy),
    },
    nasaTlx: {
      mentalDemand: Math.round(Number(nasaTlx.mentalDemand)),
      physicalDemand: Math.round(Number(nasaTlx.physicalDemand)),
      temporalDemand: Math.round(Number(nasaTlx.temporalDemand)),
      performance: Math.round(Number(nasaTlx.performance)),
      effort: Math.round(Number(nasaTlx.effort)),
      frustration: Math.round(Number(nasaTlx.frustration)),
    },
    timeTakenMs: Math.max(0, Math.round(Number(timeTakenMs) || 0)),
    submittedAt: new Date().toISOString(),
  };

  await store.saveSurvey(survey);

  const nextPatch: Partial<Participant> =
    block === 3
      ? { stage: 'final', currentSurveyBlock: null }
      : {
          stage: 'cases',
          currentSurveyBlock: null,
          caseNumber: block * CASES_PER_BLOCK + 1,
          ...attentionPatch,
        };

  const updated = await store.updateParticipant(p.participantId, nextPatch);
  const state = await buildSessionState(updated!);
  res.json(state);
});

/**
 * POST /api/study/finish
 * Saves 1..3 layout rankings (each rank used once, 1 = most helpful) and completes study.
 */
studyRouter.post('/finish', async (req: Request, res: Response) => {
  const p = await requireParticipant(req, res);
  if (!p) return;

  if (p.stage !== 'final') {
    res.status(400).json({ error: 'Not currently on the final screen.' });
    return;
  }

  let rankA: 1 | 2 | 3 = 1;
  let rankB: 1 | 2 | 3 = 2;
  let rankC: 1 | 2 | 3 = 3;
  let favouriteBlock: 1 | 2 | 3 = 1;

  const ranksByVersion = req.body?.ranksByVersion;
  const ranksByBlock = req.body?.ranksByBlock;
  const validSet = new Set([1, 2, 3]);

  if (ranksByVersion && typeof ranksByVersion === 'object') {
    const rA = Number(ranksByVersion.A);
    const rB = Number(ranksByVersion.B);
    const rC = Number(ranksByVersion.C);
    if (!validSet.has(rA) || !validSet.has(rB) || !validSet.has(rC) || new Set([rA, rB, rC]).size !== 3) {
      res.status(400).json({ error: 'Each rank (1, 2, and 3) must be used once.' });
      return;
    }
    rankA = rA as 1 | 2 | 3;
    rankB = rB as 1 | 2 | 3;
    rankC = rC as 1 | 2 | 3;
    const topVersion: Version = rankA === 1 ? 'A' : rankB === 1 ? 'B' : 'C';
    favouriteBlock = ([1, 2, 3] as const).find(
      (b) => getVersionForBlock(p.group, b) === topVersion
    ) ?? 1;
  } else if (ranksByBlock && typeof ranksByBlock === 'object') {
    const r1 = Number(ranksByBlock[1] ?? ranksByBlock['1']);
    const r2 = Number(ranksByBlock[2] ?? ranksByBlock['2']);
    const r3 = Number(ranksByBlock[3] ?? ranksByBlock['3']);
    if (!validSet.has(r1) || !validSet.has(r2) || !validSet.has(r3) || new Set([r1, r2, r3]).size !== 3) {
      res.status(400).json({ error: 'Each rank (1, 2, and 3) must be used once.' });
      return;
    }
    const blockRankMap: Record<1 | 2 | 3, 1 | 2 | 3> = {
      1: r1 as 1 | 2 | 3,
      2: r2 as 1 | 2 | 3,
      3: r3 as 1 | 2 | 3,
    };
    ([1, 2, 3] as const).forEach((block) => {
      const version = getVersionForBlock(p.group, block);
      const rank = blockRankMap[block];
      if (version === 'A') rankA = rank;
      if (version === 'B') rankB = rank;
      if (version === 'C') rankC = rank;
      if (rank === 1) favouriteBlock = block;
    });
  } else {
    res.status(400).json({ error: 'Please rank all three layouts from 1 to 3.' });
    return;
  }

  const reason =
    typeof req.body?.favouriteReason === 'string'
      ? req.body.favouriteReason.trim().slice(0, 1000)
      : undefined;

  const allowedPurple = new Set([
    'Usual days',
    'Track record',
    'What the data cannot tell',
    'None of them',
  ]);
  const purpleRaw =
    typeof req.body?.purpleMostHelpful === 'string' ? req.body.purpleMostHelpful.trim() : '';
  const purpleMostHelpful = allowedPurple.has(purpleRaw) ? purpleRaw : undefined;

  const favouriteVersion = getVersionForBlock(p.group, favouriteBlock);
  const updated = await store.updateParticipant(p.participantId, {
    favouriteBlock,
    favouriteVersion,
    favouriteReason: reason,
    rankA,
    rankB,
    rankC,
    purpleMostHelpful,
    stage: 'done',
    completedAt: new Date().toISOString(),
  });

  const state = await buildSessionState(updated!);
  res.json(state);
});
