import mongoose, { Schema, type Document } from 'mongoose';
import type {
  BlockSurvey,
  CaseItem,
  CaseResponse,
  Participant,
} from '../types';

const GlucosePointSchema = new Schema(
  {
    time: { type: String, required: true },
    glucose: { type: Number, required: true },
  },
  { _id: false }
);

const ShapReasonSchema = new Schema(
  {
    direction: { type: String, enum: ['up', 'down'], required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

const CaseSchema = new Schema<CaseItem & Document>(
  {
    caseId: { type: String, required: true, unique: true, index: true },
    isPractice: { type: Boolean, required: true, default: false },
    orderIndex: { type: Number, required: true },
    practiceVersion: { type: String, enum: ['A', 'B', 'C'], required: false },
    patientLabel: { type: String, required: true },
    alertTime: { type: String, required: true },
    riskDisplay: { type: String, required: true },
    glucoseHistory: { type: [GlucosePointSchema], required: true },
    topReasons: { type: [ShapReasonSchema], required: true, default: [] },
    usualDays: { type: [String], required: true, default: [] },
    trackRecord: { type: String, required: true, default: '' },
    cannotConclude: { type: String, required: true, default: '' },
    outcome: {
      type: String,
      enum: ['right_alert', 'false_alarm', 'missed_spike'],
      required: true,
    },
    maxFutureGlucose: { type: Number, required: true },
    fairStudyCase: { type: Boolean, required: true, default: true },
    researcherNote: { type: String, required: false },
  },
  { timestamps: true }
);

const ParticipantSchema = new Schema<Participant & Document>(
  {
    participantId: { type: String, required: true, unique: true, index: true },
    participantNum: { type: Number, required: true, unique: true },
    sessionToken: { type: String, required: true, unique: true, index: true },
    participantKey: { type: String, required: false, unique: true, sparse: true, index: true },
    group: { type: Number, enum: [1, 2, 3], required: true },
    participantType: {
      type: String,
      enum: ['Real', 'Pilot', 'Test'],
      required: true,
      default: 'Real',
    },
    consentedAt: { type: String, required: true },
    about: {
      role: String,
      yearOfTraining: String,
      glucoseReadFrequency: String,
    },
    stage: {
      type: String,
      enum: [
        'consent',
        'signin',
        'about',
        'practice_intro',
        'practice',
        'section_intro',
        'cases',
        'survey',
        'final',
        'done',
      ],
      required: true,
      default: 'about',
    },
    practiceIndex: { type: Number, required: true, default: 0 },
    caseNumber: { type: Number, required: true, default: 1 },
    caseOrder: { type: [String], required: false },
    currentSurveyBlock: { type: Number, enum: [1, 2, 3, null], default: null },
    favouriteBlock: { type: Number, enum: [1, 2, 3], required: false },
    favouriteVersion: { type: String, enum: ['A', 'B', 'C'], required: false },
    favouriteReason: { type: String, required: false },
    rankA: { type: Number, enum: [1, 2, 3], required: false },
    rankB: { type: Number, enum: [1, 2, 3], required: false },
    rankC: { type: Number, enum: [1, 2, 3], required: false },
    attentionAnswer: { type: Number, required: false },
    attentionPassed: { type: Boolean, required: false },
    purpleMostHelpful: { type: String, required: false },
    startedAt: { type: String, required: true },
    completedAt: { type: String, required: false },
  },
  { timestamps: true }
);

const ResponseSchema = new Schema<CaseResponse & Document>(
  {
    id: { type: String, required: true, unique: true, index: true },
    participantId: { type: String, required: true, index: true },
    group: { type: Number, enum: [1, 2, 3], required: true },
    caseId: { type: String, required: true },
    isPractice: { type: Boolean, required: true, default: false },
    caseNumber: { type: Number, required: true },
    blockNumber: { type: Number, enum: [1, 2, 3, null], default: null },
    version: { type: String, enum: ['A', 'B', 'C'], required: true },
    ownGuess: { type: String, enum: ['yes', 'no'], required: false },
    ownConfidence: { type: Number, min: 1, max: 5, required: false },
    ownGuessChanges: { type: Number, required: false, default: 0 },
    ownGuessCorrect: { type: Boolean, required: false },
    ownGuessTimeMs: { type: Number, required: false },
    aiStepTimeMs: { type: Number, required: false },
    reliance: {
      type: String,
      enum: [
        'AI corrected me',
        'AI misled me',
        'ignored good advice',
        'resisted wrong AI',
        'no conflict',
      ],
      required: false,
    },
    decision: { type: String, enum: ['agree', 'disagree'], required: true },
    confidence: { type: Number, min: 1, max: 5, required: true },
    firstDecision: { type: String, enum: ['agree', 'disagree'], required: false },
    firstConfidence: { type: Number, min: 1, max: 5, required: false },
    finalDecision: { type: String, enum: ['agree', 'disagree'], required: false },
    finalConfidence: { type: Number, min: 1, max: 5, required: false },
    changed: { type: Boolean, required: false, default: false },
    changeCount: { type: Number, required: false, default: 0 },
    timeTakenMs: { type: Number, required: true },
    answeredAt: { type: String, required: true },
  },
  { timestamps: true }
);

ResponseSchema.index({ participantId: 1, caseId: 1, isPractice: 1 }, { unique: true });

const BlockSurveySchema = new Schema<BlockSurvey & Document>(
  {
    id: { type: String, required: true, unique: true, index: true },
    participantId: { type: String, required: true, index: true },
    group: { type: Number, enum: [1, 2, 3], required: true },
    blockNumber: { type: Number, enum: [1, 2, 3], required: true },
    version: { type: String, enum: ['A', 'B', 'C'], required: true },
    trust: {
      confidentWorksWell: { type: Number, min: 1, max: 5, required: true },
      predictable: { type: Number, min: 1, max: 5, required: true },
      canTrust: { type: Number, min: 1, max: 5, required: true },
      reliable: { type: Number, min: 1, max: 5, required: true },
      explanationAdequacy: { type: Number, min: 1, max: 5, required: true },
    },
    nasaTlx: {
      mentalDemand: { type: Number, min: 0, max: 100, required: true },
      physicalDemand: { type: Number, min: 0, max: 100, required: true },
      temporalDemand: { type: Number, min: 0, max: 100, required: true },
      performance: { type: Number, min: 0, max: 100, required: true },
      effort: { type: Number, min: 0, max: 100, required: true },
      frustration: { type: Number, min: 0, max: 100, required: true },
    },
    timeTakenMs: { type: Number, required: true },
    submittedAt: { type: String, required: true },
  },
  { timestamps: true }
);

BlockSurveySchema.index({ participantId: 1, blockNumber: 1 }, { unique: true });

interface CounterDoc extends Document {
  key: string;
  value: number;
}

const CounterSchema = new Schema<CounterDoc>({
  key: { type: String, required: true, unique: true },
  value: { type: Number, required: true, default: 0 },
});

export const CaseModel = mongoose.model<CaseItem & Document>('Case', CaseSchema);
export const ParticipantModel = mongoose.model<Participant & Document>('Participant', ParticipantSchema);
export const ResponseModel = mongoose.model<CaseResponse & Document>('CaseResponse', ResponseSchema);
export const BlockSurveyModel = mongoose.model<BlockSurvey & Document>('BlockSurvey', BlockSurveySchema);
export const CounterModel = mongoose.model<CounterDoc>('Counter', CounterSchema);
