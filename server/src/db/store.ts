import fs from 'fs';
import path from 'path';
import { config } from '../config';
import { getStorageMode } from './connection';
import {
  BlockSurveyModel,
  CaseModel,
  CounterModel,
  ParticipantModel,
  ResponseModel,
} from './models';
import type {
  BlockSurvey,
  CaseItem,
  CaseResponse,
  DatabaseSnapshot,
  Participant,
} from '../types';

function emptySnapshot(): DatabaseSnapshot {
  return {
    nextParticipantNum: 1,
    cases: [],
    participants: [],
    responses: [],
    surveys: [],
  };
}

let cachedLocal: DatabaseSnapshot | null = null;

function readLocal(): DatabaseSnapshot {
  if (cachedLocal) return cachedLocal;
  const dir = path.dirname(config.localDbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(config.localDbPath)) {
    cachedLocal = emptySnapshot();
    writeLocal(cachedLocal);
    return cachedLocal;
  }
  try {
    const raw = fs.readFileSync(config.localDbPath, 'utf-8');
    cachedLocal = JSON.parse(raw) as DatabaseSnapshot;
    return cachedLocal;
  } catch {
    cachedLocal = emptySnapshot();
    writeLocal(cachedLocal);
    return cachedLocal;
  }
}

function writeLocal(data: DatabaseSnapshot): void {
  const dir = path.dirname(config.localDbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${config.localDbPath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, config.localDbPath);
  cachedLocal = data;
}

function stripMongoFields<T>(doc: unknown): T {
  const obj = { ...(doc as Record<string, unknown>) };
  delete obj._id;
  delete obj.__v;
  delete obj.createdAt;
  delete obj.updatedAt;
  return obj as T;
}

export const store = {
  async getCases(filter?: { isPractice?: boolean }): Promise<CaseItem[]> {
    if (getStorageMode() === 'mongodb') {
      const query = filter?.isPractice !== undefined ? { isPractice: filter.isPractice } : {};
      const docs = await CaseModel.find(query).sort({ isPractice: -1, orderIndex: 1 }).lean();
      return docs.map((d) => stripMongoFields<CaseItem>(d));
    }
    const db = readLocal();
    let list = db.cases;
    if (filter?.isPractice !== undefined) {
      list = list.filter((c) => c.isPractice === filter.isPractice);
    }
    return [...list].sort((a, b) => {
      if (a.isPractice !== b.isPractice) return a.isPractice ? -1 : 1;
      return a.orderIndex - b.orderIndex;
    });
  },

  async replaceCases(cases: CaseItem[]): Promise<void> {
    if (getStorageMode() === 'mongodb') {
      await CaseModel.deleteMany({});
      if (cases.length > 0) {
        await CaseModel.insertMany(cases);
      }
      return;
    }
    const db = readLocal();
    db.cases = cases;
    writeLocal(db);
  },

  async upsertCases(cases: CaseItem[]): Promise<number> {
    if (getStorageMode() === 'mongodb') {
      for (const item of cases) {
        await CaseModel.findOneAndUpdate({ caseId: item.caseId }, item, { upsert: true, new: true });
      }
      return cases.length;
    }
    const db = readLocal();
    for (const item of cases) {
      const idx = db.cases.findIndex((c) => c.caseId === item.caseId);
      if (idx >= 0) {
        db.cases[idx] = item;
      } else {
        db.cases.push(item);
      }
    }
    writeLocal(db);
    return cases.length;
  },

  async getCaseCount(): Promise<number> {
    if (getStorageMode() === 'mongodb') {
      return CaseModel.countDocuments();
    }
    return readLocal().cases.length;
  },

  async getNextParticipantNumber(): Promise<number> {
    if (getStorageMode() === 'mongodb') {
      const updated = await CounterModel.findOneAndUpdate(
        { key: 'participantNum' },
        { $inc: { value: 1 } },
        { upsert: true, new: true }
      ).lean();
      return updated.value;
    }
    const db = readLocal();
    const num = db.nextParticipantNum;
    db.nextParticipantNum = num + 1;
    writeLocal(db);
    return num;
  },

  async getRealParticipantCount(): Promise<number> {
    if (getStorageMode() === 'mongodb') {
      return ParticipantModel.countDocuments({
        $or: [{ participantType: 'Real' }, { participantType: { $exists: false } }],
      });
    }
    return readLocal().participants.filter(
      (p) => !p.participantType || p.participantType === 'Real'
    ).length;
  },

  async createParticipant(participant: Participant): Promise<Participant> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ParticipantModel.create(participant);
      return stripMongoFields<Participant>(doc.toObject());
    }
    const db = readLocal();
    db.participants.push(participant);
    writeLocal(db);
    return participant;
  },

  async getParticipantByToken(token: string): Promise<Participant | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ParticipantModel.findOne({ sessionToken: token }).lean();
      return doc ? stripMongoFields<Participant>(doc) : null;
    }
    const db = readLocal();
    return db.participants.find((p) => p.sessionToken === token) ?? null;
  },

  async getParticipantByKey(participantKey: string): Promise<Participant | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ParticipantModel.findOne({ participantKey }).lean();
      return doc ? stripMongoFields<Participant>(doc) : null;
    }
    const db = readLocal();
    return db.participants.find((p) => p.participantKey === participantKey) ?? null;
  },

  async resetParticipantSignIn(participantId: string): Promise<Participant | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ParticipantModel.findOneAndUpdate(
        { participantId },
        { $unset: { participantKey: 1 } },
        { new: true }
      ).lean();
      return doc ? stripMongoFields<Participant>(doc) : null;
    }
    const db = readLocal();
    const idx = db.participants.findIndex((p) => p.participantId === participantId);
    if (idx < 0) return null;
    const copy = { ...db.participants[idx] };
    delete copy.participantKey;
    db.participants[idx] = copy;
    writeLocal(db);
    return copy;
  },

  async getParticipantById(participantId: string): Promise<Participant | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ParticipantModel.findOne({ participantId }).lean();
      return doc ? stripMongoFields<Participant>(doc) : null;
    }
    const db = readLocal();
    return db.participants.find((p) => p.participantId === participantId) ?? null;
  },

  async updateParticipant(participantId: string, patch: Partial<Participant>): Promise<Participant | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ParticipantModel.findOneAndUpdate(
        { participantId },
        { $set: patch },
        { new: true }
      ).lean();
      return doc ? stripMongoFields<Participant>(doc) : null;
    }
    const db = readLocal();
    const idx = db.participants.findIndex((p) => p.participantId === participantId);
    if (idx < 0) return null;
    db.participants[idx] = { ...db.participants[idx], ...patch };
    writeLocal(db);
    return db.participants[idx];
  },

  async getAllParticipants(): Promise<Participant[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await ParticipantModel.find().sort({ participantNum: 1 }).lean();
      return docs.map((d) => stripMongoFields<Participant>(d));
    }
    return [...readLocal().participants].sort((a, b) => a.participantNum - b.participantNum);
  },

  async deleteParticipant(participantId: string): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const res = await ParticipantModel.deleteOne({ participantId });
      await ResponseModel.deleteMany({ participantId });
      await BlockSurveyModel.deleteMany({ participantId });
      return res.deletedCount > 0;
    }
    const db = readLocal();
    const before = db.participants.length;
    db.participants = db.participants.filter((p) => p.participantId !== participantId);
    db.responses = db.responses.filter((r) => r.participantId !== participantId);
    db.surveys = db.surveys.filter((s) => s.participantId !== participantId);
    writeLocal(db);
    return db.participants.length < before;
  },

  async deleteAllParticipants(): Promise<number> {
    if (getStorageMode() === 'mongodb') {
      const res = await ParticipantModel.deleteMany({});
      await ResponseModel.deleteMany({});
      await BlockSurveyModel.deleteMany({});
      await CounterModel.findOneAndUpdate(
        { key: 'participantNum' },
        { $set: { value: 0 } },
        { upsert: true }
      );
      return res.deletedCount ?? 0;
    }
    const db = readLocal();
    const count = db.participants.length;
    db.participants = [];
    db.responses = [];
    db.surveys = [];
    db.nextParticipantNum = 1;
    writeLocal(db);
    return count;
  },

  async saveResponse(response: CaseResponse): Promise<CaseResponse> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ResponseModel.findOneAndUpdate(
        {
          participantId: response.participantId,
          caseId: response.caseId,
          isPractice: response.isPractice,
        },
        response,
        { upsert: true, new: true }
      ).lean();
      return stripMongoFields<CaseResponse>(doc);
    }
    const db = readLocal();
    const idx = db.responses.findIndex(
      (r) =>
        r.participantId === response.participantId &&
        r.caseId === response.caseId &&
        r.isPractice === response.isPractice
    );
    if (idx >= 0) {
      db.responses[idx] = response;
    } else {
      db.responses.push(response);
    }
    writeLocal(db);
    return response;
  },

  async getResponses(participantId?: string): Promise<CaseResponse[]> {
    if (getStorageMode() === 'mongodb') {
      const query = participantId ? { participantId } : {};
      const docs = await ResponseModel.find(query).sort({ answeredAt: 1 }).lean();
      return docs.map((d) => stripMongoFields<CaseResponse>(d));
    }
    const list = readLocal().responses;
    return participantId ? list.filter((r) => r.participantId === participantId) : [...list];
  },

  async saveSurvey(survey: BlockSurvey): Promise<BlockSurvey> {
    if (getStorageMode() === 'mongodb') {
      const doc = await BlockSurveyModel.findOneAndUpdate(
        { participantId: survey.participantId, blockNumber: survey.blockNumber },
        survey,
        { upsert: true, new: true }
      ).lean();
      return stripMongoFields<BlockSurvey>(doc);
    }
    const db = readLocal();
    const idx = db.surveys.findIndex(
      (s) => s.participantId === survey.participantId && s.blockNumber === survey.blockNumber
    );
    if (idx >= 0) {
      db.surveys[idx] = survey;
    } else {
      db.surveys.push(survey);
    }
    writeLocal(db);
    return survey;
  },

  async getSurveys(participantId?: string): Promise<BlockSurvey[]> {
    if (getStorageMode() === 'mongodb') {
      const query = participantId ? { participantId } : {};
      const docs = await BlockSurveyModel.find(query).sort({ blockNumber: 1 }).lean();
      return docs.map((d) => stripMongoFields<BlockSurvey>(d));
    }
    const list = readLocal().surveys;
    return participantId ? list.filter((s) => s.participantId === participantId) : [...list];
  },
};
