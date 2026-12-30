import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import {
  clearSessionToken,
  getSavedSessionToken,
  saveSessionToken,
  studyApi,
} from './api';
import { CaseScreen } from './components/CaseScreen';
import { AboutYouPage } from './pages/AboutYouPage';
import { AdminPage } from './pages/AdminPage';
import { BlockSurveyPage } from './pages/BlockSurveyPage';
import { FinalPage } from './pages/FinalPage';
import { PracticeIntroPage } from './pages/PracticeIntroPage';
import { SectionIntroPage } from './pages/SectionIntroPage';
import { WelcomePage } from './pages/WelcomePage';
import { applyTheme, getSavedTheme, type ThemeId } from './theme';
import type { NasaTlxScores, SessionState, TrustScores } from './types';

function StudyApp() {
  const [token, setToken] = useState<string>(() => getSavedSessionToken());
  const [session, setSession] = useState<SessionState | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSavedToken, setHasSavedToken] = useState(() => Boolean(getSavedSessionToken()));

  // Auto-resume only if user clicks Resume, or silently check validity
  useEffect(() => {
    const saved = getSavedSessionToken();
    if (!saved) return;
    setInitializing(true);
    studyApi
      .getSession(saved)
      .then((state) => {
        // Keep session resumable on Welcome if not started yet, or jump straight back into active study
        if (state.participant.stage !== 'consent' && state.participant.stage !== 'done') {
          setSession(state);
          setToken(saved);
        } else {
          setHasSavedToken(true);
        }
      })
      .catch(() => {
        clearSessionToken();
        setToken('');
        setHasSavedToken(false);
      })
      .finally(() => setInitializing(false));
  }, []);

  const handleStartNew = async () => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.start();
      if (state.sessionToken) {
        saveSessionToken(state.sessionToken);
        setToken(state.sessionToken);
        setHasSavedToken(true);
      }
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start study session.');
    } finally {
      setLoading(false);
    }
  };

  const handleResume = async () => {
    const saved = getSavedSessionToken();
    if (!saved) return;
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.getSession(saved);
      setToken(saved);
      setSession(state);
    } catch (err) {
      clearSessionToken();
      setHasSavedToken(false);
      setError(err instanceof Error ? err.message : 'Previous session could not be resumed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetForNewParticipant = () => {
    clearSessionToken();
    setToken('');
    setSession(null);
    setHasSavedToken(false);
    setError(null);
  };

  const handleAboutSubmit = async (payload: {
    role: string;
    yearOfTraining: string;
    glucoseReadFrequency: string;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.submitAbout(token, payload);
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save background details.');
    } finally {
      setLoading(false);
    }
  };

  const handleBeginPractice = async () => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.beginPractice(token);
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start practice cases.');
    } finally {
      setLoading(false);
    }
  };

  const handleBeginSection = async () => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.beginSection(token);
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start section.');
    } finally {
      setLoading(false);
    }
  };

  const handleCaseAnswer = async (payload: {
    caseId: string;
    decision: 'agree' | 'disagree';
    confidence: 1 | 2 | 3 | 4 | 5;
    timeTakenMs: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.submitAnswer(token, payload);
      setSession(state);
    } catch (err) {
      // Attempt session sync in case of stale caseId
      try {
        const refreshed = await studyApi.getSession(token);
        setSession(refreshed);
      } catch {
        // Ignore
      }
      setError(err instanceof Error ? err.message : 'Could not save your answer.');
    } finally {
      setLoading(false);
    }
  };

  const handleSurveySubmit = async (payload: {
    trust: TrustScores;
    nasaTlx: NasaTlxScores;
    timeTakenMs: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.submitSurvey(token, payload);
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save survey responses.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = async (payload: {
    ranksByBlock: Record<1 | 2 | 3, 1 | 2 | 3>;
    favouriteReason?: string;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.finish(token, payload);
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete the study.');
    } finally {
      setLoading(false);
    }
  };

  const renderStage = () => {
    if (initializing) {
      return (
        <div className="mx-auto max-w-[420px] rounded-xl border border-[#dce4e6] bg-white p-8 text-center text-[14.5px] text-[#55676b] shadow-sm">
          Loading study session…
        </div>
      );
    }

    if (!session || session.participant.stage === 'consent') {
      return (
        <WelcomePage
          onAgree={() => void handleStartNew()}
          loading={loading}
          error={error}
          hasResumeSession={hasSavedToken}
          onResume={() => void handleResume()}
        />
      );
    }

    const { participant, currentCase, sectionIntro, blockOptions } = session;

    switch (participant.stage) {
      case 'about':
        return (
          <AboutYouPage
            participantId={participant.participantId}
            submitting={loading}
            onSubmit={(p) => void handleAboutSubmit(p)}
            error={error}
          />
        );
      case 'practice_intro':
        return (
          <PracticeIntroPage
            participantId={participant.participantId}
            loading={loading}
            onStart={() => void handleBeginPractice()}
          />
        );
      case 'section_intro':
        if (!sectionIntro) return null;
        return (
          <SectionIntroPage
            participantId={participant.participantId}
            sectionIntro={sectionIntro}
            loading={loading}
            onStart={() => void handleBeginSection()}
            error={error}
          />
        );
      case 'practice':
      case 'cases':
        if (!currentCase) {
          return (
            <div className="mx-auto max-w-[520px] rounded-xl border border-[#dce4e6] bg-white p-8 text-center shadow-sm">
              <p className="text-[15px] text-[#2c3d40]">No case is available for this step.</p>
            </div>
          );
        }
        return (
          <CaseScreen
            caseData={currentCase}
            participantId={participant.participantId}
            submitting={loading}
            onSubmit={(p) => void handleCaseAnswer(p)}
            error={error}
          />
        );
      case 'survey':
        return (
          <BlockSurveyPage
            participantId={participant.participantId}
            blockNumber={participant.currentSurveyBlock ?? 1}
            submitting={loading}
            onSubmit={(p) => void handleSurveySubmit(p)}
            error={error}
          />
        );
      case 'final':
        return (
          <FinalPage
            participantId={participant.participantId}
            isDone={false}
            blockOptions={blockOptions}
            submitting={loading}
            onFinish={(p) => void handleFinish(p)}
            error={error}
          />
        );
      case 'done':
        return (
          <FinalPage
            participantId={participant.participantId}
            isDone={true}
            submitting={false}
            onFinish={() => {}}
            onStartNew={handleResetForNewParticipant}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="theme-page flex min-h-screen flex-col justify-between px-3 py-4 sm:px-6 sm:py-8">
      <main className="my-auto w-full">{renderStage()}</main>

      <footer className="mx-auto mt-6 flex w-full max-w-[980px] flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[#7a8b8f] sm:mt-8">
        <span>study.glucoguide-xai · Anonymous research prototype</span>
        <Link to="/admin" className="hover:text-[#0c7c73] hover:underline">
          Researcher dashboard
        </Link>
      </footer>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  const [adminTheme, setAdminTheme] = useState<ThemeId>(() => getSavedTheme());
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (isAdminRoute) {
      applyTheme(adminTheme);
    } else {
      // Keep a single fixed theme for all participants to avoid visual confounding
      document.documentElement.setAttribute('data-theme', 'paper');
    }
  }, [isAdminRoute, adminTheme]);

  const handleAdminThemeChange = (next: ThemeId) => {
    setAdminTheme(next);
    applyTheme(next);
  };

  return (
    <Routes>
      <Route path="/" element={<StudyApp />} />
      <Route
        path="/admin"
        element={<AdminPage theme={adminTheme} onThemeChange={handleAdminThemeChange} />}
      />
      <Route path="*" element={<StudyApp />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
