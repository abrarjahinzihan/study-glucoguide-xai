import { NEAR_MISS_MAX, NEAR_MISS_MIN } from '../config';
import type {
  BlockSurvey,
  CaseItem,
  CaseOutcome,
  CaseResponse,
  NasaTlxScores,
  Participant,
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
  favouriteCount: number;
  surveyCount: number;
}

export type AnswerScoreMode = 'first' | 'final';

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
  const studyResponses = responses.filter((r) => !r.isPractice);

  const byGroup: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  for (const p of participants) {
    byGroup[p.group] += 1;
  }

  const versions: Version[] = ['A', 'B', 'C'];
  const versionStats: VersionStats[] = versions.map((version) => {
    const vResponses = studyResponses.filter((r) => r.version === version);
    const vSurveys = surveys.filter((s) => s.version === version);
    const favCount = participants.filter((p) => p.favouriteVersion === version).length;

    const acc = computeBalancedAccuracy(vResponses, caseMap, mode);

    let agreeCount = 0;
    let confSum = 0;
    let timeSum = 0;
    let nearMissCount = 0;
    let nearMissAgree = 0;

    for (const r of vResponses) {
      const c = caseMap.get(r.caseId);
      const dec = pickDecision(r, mode);
      const conf = pickConfidence(r, mode);
      if (dec === 'agree') agreeCount += 1;
      confSum += conf;
      timeSum += r.timeTakenMs;
      if (c && isNearMiss(c.maxFutureGlucose)) {
        nearMissCount += 1;
        if (dec === 'agree') nearMissAgree += 1;
      }
    }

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

    return {
      version,
      responsesCount: vResponses.length,
      correctCount: acc.correctCount,
      accuracyPct: acc.accuracyPct,
      balancedAccuracyPct: acc.balancedAccuracyPct,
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
      favouriteCount: favCount,
      surveyCount: vSurveys.length,
    };
  });

  const overallAcc = computeBalancedAccuracy(studyResponses, caseMap, mode);

  return {
    answerMode: mode,
    totalParticipants: participants.length,
    completedParticipants: participants.filter((p) => p.stage === 'done').length,
    inProgressParticipants: participants.filter((p) => p.stage !== 'done').length,
    byGroup,
    totalStudyResponses: studyResponses.length,
    overallAccuracyPct: overallAcc.accuracyPct,
    overallBalancedAccuracyPct: overallAcc.balancedAccuracyPct,
    versionStats,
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

export function buildResponsesCsv(cases: CaseItem[], responses: CaseResponse[]): string {
  const caseMap = new Map(cases.map((c) => [c.caseId, c]));
  const headers = [
    'participantId',
    'group',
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
    'group',
    'role',
    'yearOfTraining',
    'glucoseReadFrequency',
    'stage',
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
    return [
      p.participantId,
      p.group,
      p.about?.role ?? '',
      p.about?.yearOfTraining ?? '',
      p.about?.glucoseReadFrequency ?? '',
      p.stage,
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
