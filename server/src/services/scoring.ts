import { NEAR_MISS_MAX, NEAR_MISS_MIN } from '../config';
import type {
  BlockSurvey,
  CaseItem,
  CaseOutcome,
  CaseResponse,
  NasaTlxScores,
  Participant,
  ParticipantType,
  RelianceLabel,
  Version,
} from '../types';

export function isNearMiss(maxFutureGlucose: number): boolean {
  return maxFutureGlucose >= NEAR_MISS_MIN && maxFutureGlucose <= NEAR_MISS_MAX;
}

/**
 * Determine whether the participant's Agree/Disagree response matches the outcome.
 * - right_alert: glucose crossed 180 → "agree" is correct.
 * - false_alarm: glucose stayed below 180 → "disagree" is correct.
 * - missed_spike: low-risk alert where glucose still crossed 180 → "disagree" with the reassuring alert is correct.
 */
export function isDecisionCorrect(outcome: CaseOutcome, decision: 'agree' | 'disagree'): boolean {
  if (outcome === 'right_alert') return decision === 'agree';
  return decision === 'disagree';
}

/**
 * Determine whether the participant's Step 1 own guess ('yes' / 'no') matches the real outcome.
 * - right_alert: glucose crossed 180 -> 'yes' is correct.
 * - missed_spike: glucose crossed 180 -> 'yes' is correct.
 * - false_alarm: glucose stayed below 180 -> 'no' is correct.
 */
export function isOwnGuessCorrect(outcome: CaseOutcome, ownGuess: 'yes' | 'no'): boolean {
  if (outcome === 'right_alert' || outcome === 'missed_spike') {
    return ownGuess === 'yes';
  }
  return ownGuess === 'no';
}

/**
 * Compute reliance category comparing Step 1 ownGuess vs AI prediction and first Agree/Disagree answer:
 * - AI predicts 'no' on missed_spike (no alert / low risk under 10%), 'yes' on alert cases.
 * - AI is right on right_alert, wrong on false_alarm and missed_spike.
 */
export function computeReliance(
  outcome: CaseOutcome,
  ownGuess: 'yes' | 'no',
  firstDecision: 'agree' | 'disagree'
): RelianceLabel {
  const aiPrediction: 'yes' | 'no' = outcome === 'missed_spike' ? 'no' : 'yes';
  if (ownGuess === aiPrediction) {
    return 'no conflict';
  }
  const aiRight = outcome === 'right_alert';
  if (firstDecision === 'agree') {
    return aiRight ? 'AI corrected me' : 'AI misled me';
  }
  return aiRight ? 'ignored good advice' : 'resisted wrong AI';
}

export interface RelianceBreakdown {
  totalWithGuess: number;
  aiCorrectedMe: number;
  aiCorrectedMePct: number | null;
  aiMisledMe: number;
  aiMisledMePct: number | null;
  resistedWrongAi: number;
  resistedWrongAiPct: number | null;
  ignoredGoodAdvice: number;
  ignoredGoodAdvicePct: number | null;
  noConflict: number;
  noConflictPct: number | null;
}

export function computeOwnGuessBalancedAccuracy(
  responses: CaseResponse[],
  caseMap: Map<string, CaseItem>
): number | null {
  let rightTotal = 0;
  let rightCorrect = 0;
  let wrongTotal = 0;
  let wrongCorrect = 0;

  for (const r of responses) {
    if (r.ownGuess !== 'yes' && r.ownGuess !== 'no') continue;
    const c = caseMap.get(r.caseId);
    if (!c) continue;
    const correct = isOwnGuessCorrect(c.outcome, r.ownGuess);
    if (c.outcome === 'right_alert') {
      rightTotal += 1;
      if (correct) rightCorrect += 1;
    } else {
      wrongTotal += 1;
      if (correct) wrongCorrect += 1;
    }
  }

  if (rightTotal === 0 && wrongTotal === 0) return null;
  const rPct = rightTotal > 0 ? (rightCorrect / rightTotal) * 100 : null;
  const wPct = wrongTotal > 0 ? (wrongCorrect / wrongTotal) * 100 : null;
  if (rPct !== null && wPct !== null) return Math.round(((rPct + wPct) / 2) * 10) / 10;
  return Math.round(((rPct ?? wPct) as number) * 10) / 10;
}

export function computeRelianceBreakdown(responses: CaseResponse[]): RelianceBreakdown {
  const withGuess = responses.filter((r) => Boolean(r.reliance));
  const total = withGuess.length;
  const count = (label: RelianceLabel) => withGuess.filter((r) => r.reliance === label).length;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : null);

  const aiCorrectedMe = count('AI corrected me');
  const aiMisledMe = count('AI misled me');
  const resistedWrongAi = count('resisted wrong AI');
  const ignoredGoodAdvice = count('ignored good advice');
  const noConflict = count('no conflict');

  return {
    totalWithGuess: total,
    aiCorrectedMe,
    aiCorrectedMePct: pct(aiCorrectedMe),
    aiMisledMe,
    aiMisledMePct: pct(aiMisledMe),
    resistedWrongAi,
    resistedWrongAiPct: pct(resistedWrongAi),
    ignoredGoodAdvice,
    ignoredGoodAdvicePct: pct(ignoredGoodAdvice),
    noConflict,
    noConflictPct: pct(noConflict),
  };
}

export function computeNasaOverall(nasa: NasaTlxScores): number {
  const sum =
    nasa.mentalDemand +
    nasa.physicalDemand +
    nasa.temporalDemand +
    nasa.performance +
    nasa.effort +
    nasa.frustration;
  return Math.round((sum / 6) * 10) / 10;
}

export function computeTrustAverage(survey: BlockSurvey): number {
  const t = survey.trust as unknown as Record<string, number>;
  if (
    typeof t.confidentWorksWell === 'number' &&
    typeof t.predictable === 'number' &&
    typeof t.canTrust === 'number' &&
    typeof t.reliable === 'number'
  ) {
    return (
      Math.round(
        ((t.confidentWorksWell + t.predictable + t.canTrust + t.reliable) / 4) * 100
      ) / 100
    );
  }
  const legacy = [t.trustedAlerts, t.understoodReasons, t.enoughInfo].filter(
    (v) => typeof v === 'number'
  );
  if (legacy.length === 0) return 0;
  return Math.round((legacy.reduce((a, b) => a + b, 0) / legacy.length) * 100) / 100;
}

export interface VersionStats {
  version: Version;
  responsesCount: number;
  correctCount: number;
  accuracyPct: number;
  balancedAccuracyPct: number;
  rightAlertAccuracyPct: number | null;
  wrongAlertAccuracyPct: number | null;
  agreeRatePct: number;
  avgConfidence: number;
  avgTimeSec: number;
  nearMissCount: number;
  nearMissFalseAlarmAgreePct: number;
  avgTrust: number | null;
  avgNasaTlx: number | null;
  avgRank: number | null;
  avgConfidenceCorrect: number | null;
  avgConfidenceWrong: number | null;
  changedCount: number;
  caseTypeBreakdown: {
    rightAlert: { correct: number; total: number; pct: number | null };
    falseAlarm: { correct: number; total: number; pct: number | null };
    missedSpike: { correct: number; total: number; pct: number | null };
  };
  favouriteCount: number;
  surveyCount: number;
  ownGuessBalancedAccuracyPct: number | null;
  finalBalancedAccuracyPct: number;
  relianceBreakdown: RelianceBreakdown;
}

export interface PerCaseStat {
  caseId: string;
  patientLabel: string;
  alertTime: string;
  outcome: CaseOutcome;
  isNearMiss: boolean;
  answersCount: number;
  agreePct: number | null;
  correctPct: number | null;
  versionAPct: number | null;
  versionBPct: number | null;
  versionCPct: number | null;
}

export interface DropOffStat {
  stageLabel: string;
  count: number;
}

export interface ParticipantQuality {
  participantType: ParticipantType;
  flagFailedAttention: boolean;
  flagVeryFast: boolean;
  flagSameAnswer: boolean;
  flagShortSession: boolean;
  flagLongSession: boolean;
  medianTimeSec: number | null;
  flagReasons: string[];
  totalTimeMin: number;
  lastStageLabel: string;
}

export type ParticipantFilter = 'real' | 'real_pilot' | 'all';
export type AnswerScoreMode = 'first' | 'final';

export function normalizeParticipantType(p: Participant): ParticipantType {
  if (p.participantType === 'Pilot' || p.participantType === 'Test') {
    return p.participantType;
  }
  return 'Real';
}

export function filterParticipantsByType(
  participants: Participant[],
  filter: ParticipantFilter = 'real'
): Participant[] {
  if (filter === 'all') return participants;
  if (filter === 'real_pilot') {
    return participants.filter((p) => {
      const t = normalizeParticipantType(p);
      return t === 'Real' || t === 'Pilot';
    });
  }
  return participants.filter((p) => normalizeParticipantType(p) === 'Real');
}

export function getStageLabel(p: Participant): string {
  switch (p.stage) {
    case 'consent':
      return 'Consent';
    case 'about':
      return 'About you';
    case 'practice_intro':
      return 'Screen guide';
    case 'practice':
      return 'Practice';
    case 'cases':
      if (p.caseNumber <= 5) return 'Part 1';
      if (p.caseNumber <= 10) return 'Part 2';
      return 'Part 3';
    case 'survey':
      if (p.currentSurveyBlock === 1) return 'Part 1';
      if (p.currentSurveyBlock === 2) return 'Part 2';
      return 'Part 3';
    case 'final':
      return 'Final page';
    case 'done':
      return 'Completed';
    default:
      return p.stage;
  }
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function computeParticipantQuality(
  p: Participant,
  pStudyResponses: CaseResponse[],
  mode: AnswerScoreMode = 'first'
): ParticipantQuality {
  const participantType = normalizeParticipantType(p);
  const medianTimeMs = computeMedian(pStudyResponses.map((r) => r.timeTakenMs));
  const medianTimeSec = medianTimeMs !== null ? Math.round((medianTimeMs / 1000) * 10) / 10 : null;

  const flagFailedAttention = p.attentionPassed === false;
  const flagVeryFast = medianTimeMs !== null && medianTimeMs < 3000;

  let flagSameAnswer = false;
  if (pStudyResponses.length >= 15) {
    const decisions = new Set(pStudyResponses.map((r) => pickDecision(r, mode)));
    if (decisions.size === 1) flagSameAnswer = true;
  }

  const startMs = Date.parse(p.startedAt);
  const endMs = p.completedAt ? Date.parse(p.completedAt) : Date.now();
  const durationMs = Number.isFinite(startMs) && Number.isFinite(endMs) ? Math.max(0, endMs - startMs) : 0;

  const flagShortSession = Boolean(p.completedAt) && durationMs < 5 * 60 * 1000;
  const flagLongSession = durationMs > 90 * 60 * 1000;

  const flagReasons: string[] = [];
  if (flagFailedAttention) flagReasons.push('Failed attention check (red line question)');
  if (flagVeryFast) flagReasons.push('Too fast (median case time < 3s)');
  if (flagSameAnswer) flagReasons.push('Same answer on all 15 cases');
  if (flagShortSession) flagReasons.push('Very short session (< 5 min)');
  if (flagLongSession) flagReasons.push('Very long session (> 90 min)');

  return {
    participantType,
    flagFailedAttention,
    flagVeryFast,
    flagSameAnswer,
    flagShortSession,
    flagLongSession,
    medianTimeSec,
    flagReasons,
    totalTimeMin: Math.round((durationMs / 60000) * 10) / 10,
    lastStageLabel: getStageLabel(p),
  };
}

function pickDecision(r: CaseResponse, mode: AnswerScoreMode): 'agree' | 'disagree' {
  if (mode === 'final') return r.finalDecision ?? r.decision;
  return r.firstDecision ?? r.decision;
}

function pickConfidence(r: CaseResponse, mode: AnswerScoreMode): number {
  if (mode === 'final') return r.finalConfidence ?? r.confidence;
  return r.firstConfidence ?? r.confidence;
}

export function computeBalancedAccuracy(
  responses: CaseResponse[],
  caseMap: Map<string, CaseItem>,
  mode: AnswerScoreMode = 'first'
): {
  correctCount: number;
  accuracyPct: number;
  balancedAccuracyPct: number;
  rightAlertAccuracyPct: number | null;
  wrongAlertAccuracyPct: number | null;
} {
  let rightTotal = 0;
  let rightCorrect = 0;
  let wrongTotal = 0;
  let wrongCorrect = 0;

  for (const r of responses) {
    const c = caseMap.get(r.caseId);
    if (!c) continue;
    const correct = isDecisionCorrect(c.outcome, pickDecision(r, mode));
    if (c.outcome === 'right_alert') {
      rightTotal += 1;
      if (correct) rightCorrect += 1;
    } else {
      wrongTotal += 1;
      if (correct) wrongCorrect += 1;
    }
  }

  const total = rightTotal + wrongTotal;
  const correctCount = rightCorrect + wrongCorrect;
  const accuracyPct = total > 0 ? Math.round((correctCount / total) * 1000) / 10 : 0;
  const rightAlertAccuracyPct =
    rightTotal > 0 ? Math.round((rightCorrect / rightTotal) * 1000) / 10 : null;
  const wrongAlertAccuracyPct =
    wrongTotal > 0 ? Math.round((wrongCorrect / wrongTotal) * 1000) / 10 : null;

  let balancedAccuracyPct = 0;
  if (rightAlertAccuracyPct !== null && wrongAlertAccuracyPct !== null) {
    balancedAccuracyPct =
      Math.round(((rightAlertAccuracyPct + wrongAlertAccuracyPct) / 2) * 10) / 10;
  } else if (rightAlertAccuracyPct !== null) {
    balancedAccuracyPct = rightAlertAccuracyPct;
  } else if (wrongAlertAccuracyPct !== null) {
    balancedAccuracyPct = wrongAlertAccuracyPct;
  }

  return {
    correctCount,
    accuracyPct,
    balancedAccuracyPct,
    rightAlertAccuracyPct,
    wrongAlertAccuracyPct,
  };
}

export function buildAnalytics(
  participants: Participant[],
  cases: CaseItem[],
  responses: CaseResponse[],
  surveys: BlockSurvey[],
  mode: AnswerScoreMode = 'first'
) {
  const caseMap = new Map(cases.map((c) => [c.caseId, c]));
  const participantIds = new Set(participants.map((p) => p.participantId));
  const studyResponses = responses.filter(
    (r) => !r.isPractice && participantIds.has(r.participantId)
  );
  const filteredSurveys = surveys.filter((s) => participantIds.has(s.participantId));

  const byGroup: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  for (const p of participants) {
    byGroup[p.group] += 1;
  }

  const versions: Version[] = ['A', 'B', 'C'];
  const versionStats: VersionStats[] = versions.map((version) => {
    const vResponses = studyResponses.filter((r) => r.version === version);
    const vSurveys = filteredSurveys.filter((s) => s.version === version);
    const favCount = participants.filter((p) => p.favouriteVersion === version).length;

    const acc = computeBalancedAccuracy(vResponses, caseMap, mode);

    let agreeCount = 0;
    let confSum = 0;
    let timeSum = 0;
    let nearMissCount = 0;
    let nearMissAgree = 0;
    let changedCount = 0;

    let confCorrectSum = 0;
    let confCorrectCount = 0;
    let confWrongSum = 0;
    let confWrongCount = 0;

    const ct = {
      rightAlert: { correct: 0, total: 0 },
      falseAlarm: { correct: 0, total: 0 },
      missedSpike: { correct: 0, total: 0 },
    };

    for (const r of vResponses) {
      const c = caseMap.get(r.caseId);
      const dec = pickDecision(r, mode);
      const conf = pickConfidence(r, mode);
      if (dec === 'agree') agreeCount += 1;
      if (r.changed) changedCount += 1;
      confSum += conf;
      timeSum += r.timeTakenMs;
      if (c) {
        const correct = isDecisionCorrect(c.outcome, dec);
        if (correct) {
          confCorrectSum += conf;
          confCorrectCount += 1;
        } else {
          confWrongSum += conf;
          confWrongCount += 1;
        }
        if (c.outcome === 'right_alert') {
          ct.rightAlert.total += 1;
          if (correct) ct.rightAlert.correct += 1;
        } else if (c.outcome === 'false_alarm') {
          ct.falseAlarm.total += 1;
          if (correct) ct.falseAlarm.correct += 1;
        } else if (c.outcome === 'missed_spike') {
          ct.missedSpike.total += 1;
          if (correct) ct.missedSpike.correct += 1;
        }
        if (isNearMiss(c.maxFutureGlucose)) {
          nearMissCount += 1;
          if (dec === 'agree') nearMissAgree += 1;
        }
      }
    }

    const pctOrNull = (correct: number, total: number) =>
      total > 0 ? Math.round((correct / total) * 1000) / 10 : null;

    const avgTrust =
      vSurveys.length > 0
        ? Math.round(
            (vSurveys.reduce((accSum, s) => accSum + computeTrustAverage(s), 0) / vSurveys.length) *
              100
          ) / 100
        : null;

    const avgNasaTlx =
      vSurveys.length > 0
        ? Math.round(
            (vSurveys.reduce((accSum, s) => accSum + computeNasaOverall(s.nasaTlx), 0) /
              vSurveys.length) *
              10
          ) / 10
        : null;

    const rankValues = participants
      .map((p) => (version === 'A' ? p.rankA : version === 'B' ? p.rankB : p.rankC))
      .filter((r): r is 1 | 2 | 3 => r === 1 || r === 2 || r === 3);
    const avgRank =
      rankValues.length > 0
        ? Math.round((rankValues.reduce((a, b) => a + b, 0) / rankValues.length) * 100) / 100
        : null;

    const finalAcc = computeBalancedAccuracy(vResponses, caseMap, 'final');
    const ownGuessBalancedAccuracyPct = computeOwnGuessBalancedAccuracy(vResponses, caseMap);
    const relianceBreakdown = computeRelianceBreakdown(vResponses);

    return {
      version,
      responsesCount: vResponses.length,
      correctCount: acc.correctCount,
      accuracyPct: acc.accuracyPct,
      balancedAccuracyPct: acc.balancedAccuracyPct,
      ownGuessBalancedAccuracyPct,
      finalBalancedAccuracyPct: finalAcc.balancedAccuracyPct,
      relianceBreakdown,
      rightAlertAccuracyPct: acc.rightAlertAccuracyPct,
      wrongAlertAccuracyPct: acc.wrongAlertAccuracyPct,
      agreeRatePct: vResponses.length > 0 ? Math.round((agreeCount / vResponses.length) * 1000) / 10 : 0,
      avgConfidence: vResponses.length > 0 ? Math.round((confSum / vResponses.length) * 100) / 100 : 0,
      avgTimeSec: vResponses.length > 0 ? Math.round((timeSum / vResponses.length / 1000) * 10) / 10 : 0,
      nearMissCount,
      nearMissFalseAlarmAgreePct:
        nearMissCount > 0 ? Math.round((nearMissAgree / nearMissCount) * 1000) / 10 : 0,
      avgTrust,
      avgNasaTlx,
      avgRank,
      avgConfidenceCorrect:
        confCorrectCount > 0 ? Math.round((confCorrectSum / confCorrectCount) * 100) / 100 : null,
      avgConfidenceWrong:
        confWrongCount > 0 ? Math.round((confWrongSum / confWrongCount) * 100) / 100 : null,
      changedCount,
      caseTypeBreakdown: {
        rightAlert: { ...ct.rightAlert, pct: pctOrNull(ct.rightAlert.correct, ct.rightAlert.total) },
        falseAlarm: { ...ct.falseAlarm, pct: pctOrNull(ct.falseAlarm.correct, ct.falseAlarm.total) },
        missedSpike: { ...ct.missedSpike, pct: pctOrNull(ct.missedSpike.correct, ct.missedSpike.total) },
      },
      favouriteCount: favCount,
      surveyCount: vSurveys.length,
    };
  });

  const studyCasesSorted = cases
    .filter((c) => !c.isPractice)
    .sort((a, b) => a.caseId.localeCompare(b.caseId));

  const perCaseStats: PerCaseStat[] = studyCasesSorted.map((c) => {
    const cResponses = studyResponses.filter((r) => r.caseId === c.caseId);
    const total = cResponses.length;
    const agreeCount = cResponses.filter((r) => pickDecision(r, mode) === 'agree').length;
    const correctCount = cResponses.filter((r) =>
      isDecisionCorrect(c.outcome, pickDecision(r, mode))
    ).length;

    const versionPct = (v: Version): number | null => {
      const vr = cResponses.filter((r) => r.version === v);
      if (vr.length === 0) return null;
      const vCorrect = vr.filter((r) => isDecisionCorrect(c.outcome, pickDecision(r, mode))).length;
      return Math.round((vCorrect / vr.length) * 1000) / 10;
    };

    return {
      caseId: c.caseId,
      patientLabel: c.patientLabel,
      alertTime: c.alertTime,
      outcome: c.outcome,
      isNearMiss: isNearMiss(c.maxFutureGlucose),
      answersCount: total,
      agreePct: total > 0 ? Math.round((agreeCount / total) * 1000) / 10 : null,
      correctPct: total > 0 ? Math.round((correctCount / total) * 1000) / 10 : null,
      versionAPct: versionPct('A'),
      versionBPct: versionPct('B'),
      versionCPct: versionPct('C'),
    };
  });

  const dropOffOrder = ['About you', 'Screen guide', 'Part 1', 'Part 2', 'Part 3', 'Final page'];
  const dropOffMap = new Map<string, number>(dropOffOrder.map((label) => [label, 0]));
  for (const p of participants) {
    if (p.stage === 'done') continue;
    const label = getStageLabel(p);
    if (dropOffMap.has(label)) {
      dropOffMap.set(label, (dropOffMap.get(label) ?? 0) + 1);
    }
  }
  const dropOffCounts: DropOffStat[] = dropOffOrder.map((stageLabel) => ({
    stageLabel,
    count: dropOffMap.get(stageLabel) ?? 0,
  }));

  const totalChangedCount = studyResponses.filter((r) => r.changed).length;
  const overallAcc = computeBalancedAccuracy(studyResponses, caseMap, mode);
  const overallFinalAcc = computeBalancedAccuracy(studyResponses, caseMap, 'final');
  const overallOwnGuessBalancedAccuracyPct = computeOwnGuessBalancedAccuracy(
    studyResponses,
    caseMap
  );
  const overallRelianceBreakdown = computeRelianceBreakdown(studyResponses);

  return {
    answerMode: mode,
    totalParticipants: participants.length,
    completedParticipants: participants.filter((p) => p.stage === 'done').length,
    inProgressParticipants: participants.filter((p) => p.stage !== 'done').length,
    byGroup,
    totalStudyResponses: studyResponses.length,
    totalChangedCount,
    overallAccuracyPct: overallAcc.accuracyPct,
    overallBalancedAccuracyPct: overallAcc.balancedAccuracyPct,
    overallOwnGuessBalancedAccuracyPct,
    overallFinalBalancedAccuracyPct: overallFinalAcc.balancedAccuracyPct,
    overallRelianceBreakdown,
    versionStats,
    perCaseStats,
    dropOffCounts,
  };
}

function escapeCsv(value: unknown): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsv).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsv).join(','));
  }
  return lines.join('\r\n');
}

export function buildResponsesCsv(
  cases: CaseItem[],
  responses: CaseResponse[],
  participants: Participant[] = []
): string {
  const caseMap = new Map(cases.map((c) => [c.caseId, c]));
  const participantMap = new Map(participants.map((p) => [p.participantId, p]));
  const qualityMap = new Map<string, ParticipantQuality>();
  for (const p of participants) {
    const pStudy = responses.filter((r) => r.participantId === p.participantId && !r.isPractice);
    qualityMap.set(p.participantId, computeParticipantQuality(p, pStudy, 'first'));
  }

  const headers = [
    'participantId',
    'group',
    'attentionPassed',
    'purpleMostHelpful',
    'flag_failed_attention',
    'flag_very_fast',
    'flag_same_answer',
    'isPractice',
    'caseNumber',
    'blockNumber',
    'version',
    'caseId',
    'patientLabel',
    'alertTime',
    'riskDisplay',
    'decision',
    'confidence',
    'ownGuess',
    'ownConfidence',
    'ownGuessChanges',
    'ownGuessCorrect',
    'ownGuessTimeMs',
    'aiStepTimeMs',
    'reliance',
    'first_agree',
    'first_confidence',
    'final_agree',
    'final_confidence',
    'changed',
    'change_count',
    'timeTakenMs',
    'outcome',
    'maxFutureGlucose',
    'isNearMiss',
    'isCorrect',
    'answeredAt',
  ];

  const rows = responses.map((r) => {
    const c = caseMap.get(r.caseId);
    const p = participantMap.get(r.participantId);
    const q = qualityMap.get(r.participantId);
    const maxFuture = c?.maxFutureGlucose ?? '';
    const nearMiss = c ? isNearMiss(c.maxFutureGlucose) : '';
    const firstDec = r.firstDecision ?? r.decision;
    const firstConf = r.firstConfidence ?? r.confidence;
    const finalDec = r.finalDecision ?? r.decision;
    const finalConf = r.finalConfidence ?? r.confidence;
    const correct = c ? isDecisionCorrect(c.outcome, firstDec) : '';
    return [
      r.participantId,
      r.group,
      p?.attentionPassed ?? '',
      p?.purpleMostHelpful ?? '',
      q?.flagFailedAttention ?? '',
      q?.flagVeryFast ?? '',
      q?.flagSameAnswer ?? '',
      r.isPractice,
      r.caseNumber,
      r.blockNumber ?? '',
      r.version,
      r.caseId,
      c?.patientLabel ?? '',
      c?.alertTime ?? '',
      c?.riskDisplay ?? '',
      firstDec,
      firstConf,
      r.ownGuess ?? '',
      r.ownConfidence ?? '',
      r.ownGuessChanges ?? 0,
      r.ownGuessCorrect ?? '',
      r.ownGuessTimeMs ?? '',
      r.aiStepTimeMs ?? '',
      r.reliance ?? '',
      firstDec,
      firstConf,
      finalDec,
      finalConf,
      r.changed ?? false,
      r.changeCount ?? 0,
      r.timeTakenMs,
      c?.outcome ?? '',
      maxFuture,
      nearMiss,
      correct,
      r.answeredAt,
    ];
  });

  return toCsv(headers, rows);
}

export function buildParticipantsCsv(
  participants: Participant[],
  cases: CaseItem[],
  responses: CaseResponse[]
): string {
  const caseMap = new Map(cases.map((c) => [c.caseId, c]));
  const headers = [
    'participantId',
    'participant_type',
    'group',
    'role',
    'yearOfTraining',
    'glucoseReadFrequency',
    'stage',
    'last_stage',
    'completed',
    'total_time_min',
    'median_time_sec',
    'attentionPassed',
    'flag_failed_attention',
    'flag_very_fast',
    'flag_same_answer',
    'flag_short_session',
    'flag_long_session',
    'purpleMostHelpful',
    'studyCasesAnswered',
    'balancedAccuracyPct',
    'rightAlertAccuracyPct',
    'wrongAlertAccuracyPct',
    'favouriteBlock',
    'favouriteVersion',
    'rankA',
    'rankB',
    'rankC',
    'favouriteReason',
    'startedAt',
    'completedAt',
  ];

  const rows = participants.map((p) => {
    const pStudy = responses.filter((r) => r.participantId === p.participantId && !r.isPractice);
    const acc = computeBalancedAccuracy(pStudy, caseMap);
    const quality = computeParticipantQuality(p, pStudy, 'first');
    return [
      p.participantId,
      quality.participantType,
      p.group,
      p.about?.role ?? '',
      p.about?.yearOfTraining ?? '',
      p.about?.glucoseReadFrequency ?? '',
      p.stage,
      quality.lastStageLabel,
      p.stage === 'done' ? 'yes' : 'no',
      quality.totalTimeMin,
      quality.medianTimeSec ?? '',
      p.attentionPassed ?? '',
      quality.flagFailedAttention,
      quality.flagVeryFast,
      quality.flagSameAnswer,
      quality.flagShortSession,
      quality.flagLongSession,
      p.purpleMostHelpful ?? '',
      pStudy.length,
      pStudy.length > 0 ? acc.balancedAccuracyPct : '',
      acc.rightAlertAccuracyPct ?? '',
      acc.wrongAlertAccuracyPct ?? '',
      p.favouriteBlock ?? '',
      p.favouriteVersion ?? '',
      p.rankA ?? '',
      p.rankB ?? '',
      p.rankC ?? '',
      p.favouriteReason ?? '',
      p.startedAt,
      p.completedAt ?? '',
    ];
  });

  return toCsv(headers, rows);
}

export function buildSurveysCsv(surveys: BlockSurvey[]): string {
  const headers = [
    'participantId',
    'group',
    'blockNumber',
    'version',
    'trust_confidentWorksWell',
    'trust_predictable',
    'trust_canTrust',
    'trust_reliable',
    'trust_average',
    'explanation_adequacy',
    'nasa_mentalDemand',
    'nasa_physicalDemand',
    'nasa_temporalDemand',
    'nasa_performance',
    'nasa_effort',
    'nasa_frustration',
    'nasa_overall',
    'timeTakenMs',
    'submittedAt',
  ];

  const rows = surveys.map((s) => [
    s.participantId,
    s.group,
    s.blockNumber,
    s.version,
    s.trust.confidentWorksWell ?? '',
    s.trust.predictable ?? '',
    s.trust.canTrust ?? '',
    s.trust.reliable ?? '',
    computeTrustAverage(s),
    s.trust.explanationAdequacy ?? '',
    s.nasaTlx.mentalDemand,
    s.nasaTlx.physicalDemand,
    s.nasaTlx.temporalDemand,
    s.nasaTlx.performance,
    s.nasaTlx.effort,
    s.nasaTlx.frustration,
    computeNasaOverall(s.nasaTlx),
    s.timeTakenMs,
    s.submittedAt,
  ]);

  return toCsv(headers, rows);
}
