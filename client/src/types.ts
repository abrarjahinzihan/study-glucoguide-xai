export type LayoutKind = 'alert_only' | 'alert_why' | 'alert_why_evidence';

export type StudyStage =
  | 'consent'
  | 'signin'
  | 'about'
  | 'practice_intro'
  | 'practice'
  | 'section_intro'
  | 'cases'
  | 'survey'
  | 'final'
  | 'done';

export interface GlucosePoint {
  time: string;
  glucose: number;
}

export interface ShapReason {
  direction: 'up' | 'down';
  text: string;
}

/** Safe participant-facing case payload (no hidden outcomes, no A/B/C label). */
export interface ParticipantCasePayload {
  caseId: string;
  isPractice: boolean;
  displayNumber: number;
  totalInPhase: number;
  patientLabel: string;
  alertTime: string;
  riskDisplay: string;
  glucoseHistory: GlucosePoint[];
  topReasons?: ShapReason[];
  usualDays?: string[];
  trackRecord?: string;
  cannotConclude?: string;
  showWhyPanel: boolean;
  showEvidencePanels: boolean;
  isLowRiskNoAlert?: boolean;
  layoutKind: LayoutKind;
  blockNumber: 1 | 2 | 3;
  caseInBlock: number;
  totalInBlock: number;
  isFirstInBlock: boolean;
  canGoBack: boolean;
  savedOwnGuess?: 'yes' | 'no';
  savedOwnConfidence?: 1 | 2 | 3 | 4 | 5;
  savedOwnGuessChanges?: number;
  savedDecision?: 'agree' | 'disagree';
  savedConfidence?: 1 | 2 | 3 | 4 | 5;
}

export interface PublicParticipant {
  participantId: string;
  group: 1 | 2 | 3;
  stage: StudyStage;
  about?: {
    role: string;
    yearOfTraining: string;
    glucoseReadFrequency: string;
  };
  practiceIndex: number;
  caseNumber: number;
  currentSurveyBlock: 1 | 2 | 3 | null;
  totalPractice: number;
  totalCases: number;
  completedAt?: string;
  favouriteBlock?: 1 | 2 | 3;
}

export interface SectionIntro {
  blockNumber: 1 | 2 | 3;
  caseRange: string;
  description: string;
  layoutKind: LayoutKind;
}

export interface BlockOption {
  blockNumber: 1 | 2 | 3;
  caseRange: string;
  description: string;
  layoutKind: LayoutKind;
}

export interface SessionState {
  sessionToken?: string;
  participant: PublicParticipant;
  currentCase: ParticipantCasePayload | null;
  sectionIntro?: SectionIntro;
  blockOptions?: BlockOption[];
}

export interface TrustScores {
  confidentWorksWell: number;
  predictable: number;
  canTrust: number;
  reliable: number;
  explanationAdequacy: number;
}

export interface NasaTlxScores {
  mentalDemand: number;
  physicalDemand: number;
  temporalDemand: number;
  performance: number;
  effort: number;
  frustration: number;
}

// --- Researcher Admin types ---
export type Version = 'A' | 'B' | 'C';
export type CaseOutcome = 'right_alert' | 'false_alarm' | 'missed_spike';
export type ParticipantType = 'Real' | 'Pilot' | 'Test';
export type ParticipantFilter = 'real' | 'real_pilot' | 'all';

export interface CaseTypeCountPct {
  correct: number;
  total: number;
  pct: number | null;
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

export interface VersionStats {
  version: Version;
  responsesCount: number;
  correctCount: number;
  accuracyPct: number;
  balancedAccuracyPct: number;
  ownGuessBalancedAccuracyPct: number | null;
  finalBalancedAccuracyPct: number;
  relianceBreakdown: RelianceBreakdown;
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
    rightAlert: CaseTypeCountPct;
    falseAlarm: CaseTypeCountPct;
    missedSpike: CaseTypeCountPct;
  };
  favouriteCount: number;
  surveyCount: number;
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
  flagFailedAttention?: boolean;
  flagVeryFast: boolean;
  flagSameAnswer: boolean;
  flagShortSession: boolean;
  flagLongSession: boolean;
  medianTimeSec?: number | null;
  flagReasons: string[];
  totalTimeMin: number;
  lastStageLabel: string;
}

export interface AdminParticipantSummary {
  participantId: string;
  participantType: ParticipantType;
  group: 1 | 2 | 3;
  stage: StudyStage;
  about?: {
    role: string;
    yearOfTraining: string;
    glucoseReadFrequency: string;
  };
  studyCasesAnswered: number;
  accuracyPct: number | null;
  balancedAccuracyPct: number | null;
  surveysCompleted: number;
  favouriteVersion: Version | null;
  favouriteReason: string;
  signedIn?: boolean;
  quality: ParticipantQuality;
  startedAt: string;
  completedAt: string | null;
}

export interface AdminOverview {
  storageMode: 'mongodb' | 'local-json';
  participantFilter?: ParticipantFilter;
  realByGroup?: Record<'1' | '2' | '3', number>;
  caseCounts: {
    total: number;
    practice: number;
    study: number;
  };
  analytics: {
    answerMode?: 'first' | 'final';
    totalParticipants: number;
    completedParticipants: number;
    inProgressParticipants: number;
    byGroup: Record<'1' | '2' | '3', number>;
    totalStudyResponses: number;
    totalChangedCount: number;
    overallAccuracyPct: number;
    overallBalancedAccuracyPct: number;
    overallOwnGuessBalancedAccuracyPct: number | null;
    overallFinalBalancedAccuracyPct: number;
    overallRelianceBreakdown: RelianceBreakdown;
    versionStats: VersionStats[];
    perCaseStats: PerCaseStat[];
    dropOffCounts: DropOffStat[];
  };
  participants: AdminParticipantSummary[];
}

export interface AdminCaseItem {
  caseId: string;
  isPractice: boolean;
  orderIndex: number;
  practiceVersion?: Version;
  patientLabel: string;
  alertTime: string;
  riskDisplay: string;
  glucoseHistory: GlucosePoint[];
  topReasons: ShapReason[];
  usualDays: string[];
  trackRecord: string;
  cannotConclude: string;
  outcome: CaseOutcome;
  maxFutureGlucose: number;
  fairStudyCase: boolean;
  isNearMiss: boolean;
  researcherNote?: string;
}

export interface AdminParticipantDetail {
  participant: PublicParticipant & {
    favouriteVersion?: Version;
    favouriteReason?: string;
    startedAt: string;
    completedAt?: string;
  };
  responses: Array<{
    id: string;
    isPractice: boolean;
    caseNumber: number;
    blockNumber: 1 | 2 | 3 | null;
    version: Version;
    caseId: string;
    patientLabel: string;
    alertTime: string;
    riskDisplay: string;
    decision: 'agree' | 'disagree';
    confidence: number;
    timeTakenMs: number;
    outcome: CaseOutcome;
    maxFutureGlucose: number | null;
    isNearMiss: boolean;
    isCorrect: boolean;
    answeredAt: string;
  }>;
  surveys: Array<{
    id: string;
    blockNumber: 1 | 2 | 3;
    version: Version;
    trust: TrustScores;
    trustAverage: number;
    nasaTlx: NasaTlxScores;
    nasaOverall: number;
    timeTakenMs: number;
    submittedAt: string;
  }>;
}
