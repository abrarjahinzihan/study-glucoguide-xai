import type {
  AdminCaseItem,
  AdminOverview,
  AdminParticipantDetail,
  NasaTlxScores,
  ParticipantFilter,
  ParticipantType,
  SessionState,
  TrustScores,
} from './types';

const SESSION_KEY = 'glucoguide_session_token';
const COMPLETED_KEY = 'glucoguide_completed';
const ADMIN_KEY_STORAGE = 'glucoguide_admin_key';

export interface CompletedFlag {
  participantId: string;
  date: string;
}

export function getCompletedFlag(): CompletedFlag | null {
  try {
    const raw = localStorage.getItem(COMPLETED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CompletedFlag;
    if (parsed && parsed.participantId) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveCompletedFlag(participantId: string): void {
  const payload: CompletedFlag = {
    participantId,
    date: new Date().toISOString(),
  };
  localStorage.setItem(COMPLETED_KEY, JSON.stringify(payload));
}

export function getSavedSessionToken(): string {
  return localStorage.getItem(SESSION_KEY) ?? '';
}

export function saveSessionToken(token: string): void {
  localStorage.setItem(SESSION_KEY, token);
}

export function clearSessionToken(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function getSavedAdminKey(): string {
  return sessionStorage.getItem(ADMIN_KEY_STORAGE) ?? '';
}

export function saveAdminKey(key: string): void {
  sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
}

export function clearAdminKey(): void {
  sessionStorage.removeItem(ADMIN_KEY_STORAGE);
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // Ignore non-JSON body
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const studyApi = {
  getConfig(): Promise<{ googleClientId: string | null; googleSignInEnabled: boolean }> {
    return apiFetch('/api/study/config');
  },

  start(isTest = false): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/start', {
      method: 'POST',
      body: JSON.stringify({ isTest }),
    });
  },

  googleSignIn(
    idToken: string
  ): Promise<
    | { status: 'already_done' }
    | ({ status: 'resume' | 'new'; sessionToken: string } & SessionState)
  > {
    return apiFetch('/api/study/google-signin', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  },

  reconsent(token: string): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/reconsent', {
      method: 'POST',
      headers: { 'x-session-token': token },
    });
  },

  getSession(token: string): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/session', {
      headers: { 'x-session-token': token },
    });
  },

  submitAbout(
    token: string,
    payload: { role: string; yearOfTraining: string; glucoseReadFrequency: string }
  ): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/about', {
      method: 'POST',
      headers: { 'x-session-token': token },
      body: JSON.stringify(payload),
    });
  },

  beginPractice(token: string): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/begin-practice', {
      method: 'POST',
      headers: { 'x-session-token': token },
    });
  },

  goBack(token: string): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/back', {
      method: 'POST',
      headers: { 'x-session-token': token },
    });
  },

  submitAnswer(
    token: string,
    payload: {
      caseId: string;
      decision: 'agree' | 'disagree';
      confidence: 1 | 2 | 3 | 4 | 5;
      timeTakenMs: number;
      ownGuess?: 'yes' | 'no';
      ownConfidence?: 1 | 2 | 3 | 4 | 5;
      ownGuessChanges?: number;
      ownGuessTimeMs?: number;
      aiStepTimeMs?: number;
    }
  ): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/answer', {
      method: 'POST',
      headers: { 'x-session-token': token },
      body: JSON.stringify(payload),
    });
  },

  submitSurvey(
    token: string,
    payload: {
      trust: TrustScores;
      nasaTlx: NasaTlxScores;
      timeTakenMs: number;
      attentionAnswer?: number;
    }
  ): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/survey', {
      method: 'POST',
      headers: { 'x-session-token': token },
      body: JSON.stringify(payload),
    });
  },

  finish(
    token: string,
    payload: {
      ranksByVersion: Record<'A' | 'B' | 'C', 1 | 2 | 3>;
      favouriteReason?: string;
      purpleMostHelpful?: string;
    }
  ): Promise<SessionState> {
    return apiFetch<SessionState>('/api/study/finish', {
      method: 'POST',
      headers: { 'x-session-token': token },
      body: JSON.stringify(payload),
    });
  },
};

export const adminApi = {
  getOverview(
    key: string,
    answerMode: 'first' | 'final' = 'first',
    participantFilter: ParticipantFilter = 'real'
  ): Promise<AdminOverview> {
    return apiFetch<AdminOverview>(
      `/api/admin/overview?answerMode=${answerMode}&participantFilter=${participantFilter}`,
      {
        headers: { 'x-admin-key': key },
      }
    );
  },

  updateParticipantType(
    key: string,
    participantId: string,
    participantType: ParticipantType
  ): Promise<{ ok: boolean; participantId: string; participantType: ParticipantType }> {
    return apiFetch(`/api/admin/participants/${participantId}/type`, {
      method: 'PATCH',
      headers: { 'x-admin-key': key },
      body: JSON.stringify({ participantType }),
    });
  },

  getParticipantDetail(key: string, participantId: string): Promise<AdminParticipantDetail> {
    return apiFetch<AdminParticipantDetail>(`/api/admin/participants/${participantId}`, {
      headers: { 'x-admin-key': key },
    });
  },

  deleteParticipant(key: string, participantId: string): Promise<{ ok: boolean }> {
    return apiFetch<{ ok: boolean }>(`/api/admin/participants/${participantId}`, {
      method: 'DELETE',
      headers: { 'x-admin-key': key },
    });
  },

  resetParticipantSignIn(
    key: string,
    participantId: string
  ): Promise<{ ok: boolean; participantId: string }> {
    return apiFetch(`/api/admin/participants/${participantId}/reset-signin`, {
      method: 'POST',
      headers: { 'x-admin-key': key },
    });
  },

  deleteAllParticipants(key: string): Promise<{ ok: boolean; deleted: number }> {
    return apiFetch<{ ok: boolean; deleted: number }>('/api/admin/participants', {
      method: 'DELETE',
      headers: { 'x-admin-key': key },
    });
  },

  getCases(key: string): Promise<{ cases: AdminCaseItem[] }> {
    return apiFetch<{ cases: AdminCaseItem[] }>('/api/admin/cases', {
      headers: { 'x-admin-key': key },
    });
  },

  importCasesCsv(
    key: string,
    csvText: string,
    mode: 'replace' | 'upsert'
  ): Promise<{ imported: number; mode: string; errors: string[] }> {
    return apiFetch('/api/admin/import-cases-csv', {
      method: 'POST',
      headers: { 'x-admin-key': key },
      body: JSON.stringify({ csvText, mode }),
    });
  },

  resetSeed(key: string): Promise<{ ok: boolean; count: number }> {
    return apiFetch('/api/admin/reset-seed', {
      method: 'POST',
      headers: { 'x-admin-key': key },
    });
  },

  async downloadFile(key: string, path: string, filename: string): Promise<void> {
    const res = await fetch(path, {
      headers: { 'x-admin-key': key },
    });
    if (!res.ok) {
      throw new Error(`Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
