export type Version = 'A' | 'B' | 'C';
export type GroupNumber = 1 | 2 | 3;
export type CaseOutcome = 'right_alert' | 'false_alarm' | 'missed_spike';
export type ReasonDirection = 'up' | 'down';

export interface GlucosePoint {
  time: string; // e.g. "15:50"
  glucose: number; // mg/dL
}

export interface ShapReason {
  direction: ReasonDirection;
  text: string;
}

/**
 * Full case item stored in the database (includes hidden scoring fields).
 * NEVER return this directly from public participant endpoints.
 */
export interface CaseItem {
  caseId: string;
  isPractice: boolean;
  /** For practice cases: 1..3. For study cases: 1..15 */
  orderIndex: number;
  /** For practice cases, fixed version A/B/C so participants see one of each. */
  practiceVersion?: Version;
  /** Anonymized label shown on screen, e.g. "Patient 02" */
  patientLabel: string;
  /** Alert time shown on screen, e.g. "17:20" */
  alertTime: string;
  /** Plain-word risk display from alerts.csv (risk_display), e.g. "about 30%" */
  riskDisplay: string;
  /** Last 90 minutes before alert (inclusive of "now"), 5-min steps */
  glucoseHistory: GlucosePoint[];
  /** Top 3 reasons from shap_reasons.csv / alerts.csv (top_reasons) */
  topReasons: ShapReason[];
  /** Normal days summary from patient file + day_flags.csv */
  usualDays: string[];
  /** Reliability badge from patient_reliability.csv (badge_text) */
  trackRecord: string;
  /** Data completeness note from data_completeness.csv (cannot_conclude) */
  cannotConclude: string;

  // --- Hidden scoring fields (NEVER sent to participants) ---
  outcome: CaseOutcome;
  maxFutureGlucose: number;
  fairStudyCase: boolean;
  /** Optional internal note for researcher only */
  researcherNote?: string;
}

/**
 * Safe case projection sent to participants.
 * Strips all hidden fields AND only includes panels allowed for the assigned version.
 */
export interface ParticipantCasePayload {
  caseId: string;
  isPractice: boolean;
  displayNumber: number;
  totalInPhase: number;
  patientLabel: string;
  alertTime: string;
  riskDisplay: string;
  glucoseHistory: GlucosePoint[];
  /** Present only for Version B and C */
  topReasons?: ShapReason[];
  /** Present only for Version C */
  usualDays?: string[];
  /** Present only for Version C */
  trackRecord?: string;
  /** Present only for Version C */
  cannotConclude?: string;
  /** Layout control flags (so client renders exact layout without displaying A/B/C label) */
  layoutKind: LayoutKind;
  blockNumber: 1 | 2 | 3;
  caseInBlock: number; // 1..5
  totalInBlock: number; // 5
  isFirstInBlock: boolean;
  canGoBack: boolean;
  savedOwnGuess?: 'yes' | 'no';
  savedOwnConfidence?: 1 | 2 | 3 | 4 | 5;
  savedOwnGuessChanges?: number;
  savedDecision?: 'agree' | 'disagree';
  savedConfidence?: 1 | 2 | 3 | 4 | 5;
  showWhyPanel: boolean;
  showEvidencePanels: boolean;
  /** True when the AI issued no high-risk alert (low risk under 10%), so the prompt asks if they agree glucose will stay below 180 */
  isLowRiskNoAlert: boolean;
}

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

export interface ParticipantAbout {
  role: string;
  yearOfTraining: string;
  glucoseReadFrequency: string;
}

export type ParticipantType = 'Real' | 'Pilot' | 'Test';

export interface Participant {
  participantId: string; // e.g. "P05"
  participantNum: number; // e.g. 5
  sessionToken: string; // opaque token stored in browser to resume safely
  /** HMAC-SHA256(googleSub, PARTICIPANT_HASH_SECRET) — never store email/name/photo */
  participantKey?: string;
  group: GroupNumber;
  participantType: ParticipantType;
  consentedAt: string;
  about?: ParticipantAbout;
  stage: StudyStage;
  practiceIndex: number; // 0..2
  caseNumber: number; // 1..15
  /** Shuffled caseId order per block (length 15) so each participant sees cases within each block in randomized order */
  caseOrder?: string[];
  currentSurveyBlock: 1 | 2 | 3 | null;
  favouriteBlock?: 1 | 2 | 3;
  favouriteVersion?: Version;
  favouriteReason?: string;
  /** Ranking 1..3 (1 = most helpful, 3 = least helpful) for each version */
  rankA?: 1 | 2 | 3;
  rankB?: 1 | 2 | 3;
  rankC?: 1 | 2 | 3;
  /** Attention check after Part 1 (red line = 180 mg/dL) */
  attentionAnswer?: number;
  attentionPassed?: boolean;
  /** Optional question on final page about PURPLE screen */
  purpleMostHelpful?: string;
  startedAt: string;
  completedAt?: string;
}

export type RelianceLabel =
  | 'AI corrected me'
  | 'AI misled me'
  | 'ignored good advice'
  | 'resisted wrong AI'
  | 'no conflict';

export interface CaseResponse {
  id: string;
  participantId: string;
  group: GroupNumber;
  caseId: string;
  isPractice: boolean;
  caseNumber: number; // 1..3 for practice, 1..15 for study
  blockNumber: 1 | 2 | 3 | null; // null for practice
  version: Version;
  ownGuess?: 'yes' | 'no';
  ownConfidence?: 1 | 2 | 3 | 4 | 5;
  ownGuessChanges?: number;
  ownGuessCorrect?: boolean;
  ownGuessTimeMs?: number;
  aiStepTimeMs?: number;
  reliance?: RelianceLabel;
  decision: 'agree' | 'disagree';
  confidence: 1 | 2 | 3 | 4 | 5;
  firstDecision: 'agree' | 'disagree';
  firstConfidence: 1 | 2 | 3 | 4 | 5;
  finalDecision: 'agree' | 'disagree';
  finalConfidence: 1 | 2 | 3 | 4 | 5;
  changed: boolean;
  changeCount: number;
  timeTakenMs: number;
  answeredAt: string;
}

export interface NasaTlxScores {
  mentalDemand: number; // 0..100
  physicalDemand: number; // 0..100
  temporalDemand: number; // 0..100
  performance: number; // 0..100
  effort: number; // 0..100
  frustration: number; // 0..100
}

export interface TrustScores {
  // 4 items adapted from Hoffman et al. (2018), Trust Scale for XAI (1–5)
  confidentWorksWell: number;
  predictable: number;
  canTrust: number;
  reliable: number;
  // 5th item kept separately as explanation adequacy (1–5)
  explanationAdequacy: number;
}

export interface BlockSurvey {
  id: string;
  participantId: string;
  group: GroupNumber;
  blockNumber: 1 | 2 | 3;
  version: Version;
  trust: TrustScores;
  nasaTlx: NasaTlxScores;
  timeTakenMs: number;
  submittedAt: string;
}

export interface DatabaseSnapshot {
  nextParticipantNum: number;
  cases: CaseItem[];
  participants: Participant[];
  responses: CaseResponse[];
  surveys: BlockSurvey[];
}
