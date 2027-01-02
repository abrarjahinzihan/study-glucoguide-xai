import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import {
  clearSessionToken,
  getCompletedFlag,
  getSavedSessionToken,
  saveCompletedFlag,
  saveSessionToken,
  studyApi,
} from './api';
import { CaseScreen } from './components/CaseScreen';
import { ThemeSelector } from './components/ThemeSelector';
import { AboutYouPage } from './pages/AboutYouPage';
import { AdminPage } from './pages/AdminPage';
import { BlockSurveyPage } from './pages/BlockSurveyPage';
import { FinalPage } from './pages/FinalPage';
import { PracticeIntroPage } from './pages/PracticeIntroPage';
import { SignInPage } from './pages/SignInPage';
import { WelcomePage } from './pages/WelcomePage';
import { applyTheme, getSavedTheme, type ThemeId } from './theme';
import type { NasaTlxScores, SessionState, TrustScores } from './types';

function StudyApp({
  theme,
  onThemeChange,
}: {
  theme: ThemeId;
  onThemeChange: (t: ThemeId) => void;
}) {
  const [token, setToken] = useState<string>(() => getSavedSessionToken());
  const [session, setSession] = useState<SessionState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [navNotice, setNavNotice] = useState<string | null>(null);
  const isTestMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('test') === '1';
  const [completedOnDevice, setCompletedOnDevice] = useState<boolean>(() =>
    Boolean(getCompletedFlag())
  );
  const alreadyCompletedOnDevice = !isTestMode && completedOnDevice;
  const [hasSavedToken, setHasSavedToken] = useState(() => Boolean(getSavedSessionToken()));
  const [showSignIn, setShowSignIn] = useState(false);
  const [googleAlreadyDone, setGoogleAlreadyDone] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const lastStepKeyRef = useRef<string>('');

  // Always start on the Welcome page; silently check if a previous session can be resumed
  useEffect(() => {
    const saved = getSavedSessionToken();
    if (!saved) return;
    studyApi
      .getSession(saved)
      .then((state) => {
        if (state.participant.stage !== 'done') {
          setHasSavedToken(true);
        } else {
          clearSessionToken();
          setToken('');
          setHasSavedToken(false);
        }
      })
      .catch(() => {
        clearSessionToken();
        setToken('');
        setHasSavedToken(false);
      });
  }, []);

  const handleStartNew = async () => {
    if (alreadyCompletedOnDevice) return;
    setError(null);
    if (token && session?.participant.stage === 'consent') {
      setLoading(true);
      try {
        const state = await studyApi.reconsent(token);
        setSession(state);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not continue study session.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // ?test=1 skips Google Sign-In and marks participant type as Test
    if (isTestMode) {
      setLoading(true);
      try {
        const state = await studyApi.start(true);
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
      return;
    }

    // Normal participants go to Google Sign-In page after Consent
    setSignInError(null);
    setGoogleAlreadyDone(false);
    setShowSignIn(true);
  };

  const handleGoogleCredential = useCallback(async (credential: string) => {
    setLoading(true);
    setSignInError(null);
    try {
      const result = await studyApi.googleSignIn(credential);
      if (result.status === 'already_done') {
        setGoogleAlreadyDone(true);
        return;
      }
      if (result.sessionToken) {
        saveSessionToken(result.sessionToken);
        setToken(result.sessionToken);
        setHasSavedToken(true);
      }
      setShowSignIn(false);
      setSession({
        participant: result.participant,
        currentCase: result.currentCase,
        sectionIntro: result.sectionIntro,
        blockOptions: result.blockOptions,
      });
    } catch {
      setSignInError('Sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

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

  const handleBack = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    setNavNotice(null);
    try {
      const state = await studyApi.goBack(token);
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not go back.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Push a history entry whenever the study step changes so browser Back is intercepted
  useEffect(() => {
    if (!session) return;
    const stepKey = `${session.participant.stage}:${session.participant.caseNumber}:${session.participant.currentSurveyBlock ?? ''}`;
    if (lastStepKeyRef.current !== stepKey) {
      lastStepKeyRef.current = stepKey;
      window.history.pushState({ studyStep: stepKey }, '', window.location.pathname);
    }
    setNavNotice(null);
  }, [session]);

  // Handle browser Back arrow via popstate
  useEffect(() => {
    if (!session || session.participant.stage === 'consent' || session.participant.stage === 'done') {
      return;
    }

    const onPopState = () => {
      const stepKey = `${session.participant.stage}:${session.participant.caseNumber}:${session.participant.currentSurveyBlock ?? ''}`;
      window.history.pushState({ studyStep: stepKey }, '', window.location.pathname);

      const stage = session.participant.stage;
      const canGoBackHere =
        stage === 'about' ||
        stage === 'practice_intro' ||
        stage === 'survey' ||
        (stage === 'cases' && Boolean(session.currentCase?.canGoBack));

      if (canGoBackHere) {
        void handleBack();
      } else {
        setNavNotice("You can't go back from this page.");
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [session, handleBack]);

  // Warn before closing or refreshing tab while study is active
  useEffect(() => {
    if (!session || session.participant.stage === 'consent' || session.participant.stage === 'done') {
      return;
    }

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Leave the study? Your progress is saved.';
      return 'Leave the study? Your progress is saved.';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [session]);

  const handleCaseAnswer = async (payload: {
    caseId: string;
    decision: 'agree' | 'disagree';
    confidence: 1 | 2 | 3 | 4 | 5;
    timeTakenMs: number;
    ownGuess?: 'yes' | 'no';
    ownConfidence?: 1 | 2 | 3 | 4 | 5;
    ownGuessChanges?: number;
    ownGuessTimeMs?: number;
    aiStepTimeMs?: number;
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
    attentionAnswer?: number;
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
    ranksByVersion: Record<'A' | 'B' | 'C', 1 | 2 | 3>;
    favouriteReason?: string;
    purpleMostHelpful?: string;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const state = await studyApi.finish(token, payload);
      if (state.participant.stage === 'done') {
        saveCompletedFlag(state.participant.participantId);
        setCompletedOnDevice(true);
      }
      setSession(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete the study.');
    } finally {
      setLoading(false);
    }
  };

  const renderStage = () => {
    if (showSignIn && (!session || session.participant.stage === 'consent')) {
      return (
        <SignInPage
          onCredential={(cred) => void handleGoogleCredential(cred)}
          loading={loading}
          alreadyDone={googleAlreadyDone}
          error={signInError}
          onRetry={() => setSignInError(null)}
          onBack={() => {
            setShowSignIn(false);
            setSignInError(null);
            setGoogleAlreadyDone(false);
          }}
        />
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
          alreadyCompletedOnDevice={alreadyCompletedOnDevice}
        />
      );
    }

    const { participant, currentCase } = session;

    switch (participant.stage) {
      case 'about':
        return (
          <AboutYouPage
            participantId={participant.participantId}
            initialAbout={participant.about}
            submitting={loading}
            onSubmit={(p) => void handleAboutSubmit(p)}
            onBack={() => void handleBack()}
            error={error}
          />
        );
      case 'practice_intro':
        return (
          <PracticeIntroPage
            participantId={participant.participantId}
            loading={loading}
            onStart={() => void handleBeginPractice()}
            onBack={() => void handleBack()}
          />
        );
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
            onBack={() => void handleBack()}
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
            onBack={() => void handleBack()}
            error={error}
          />
        );
      case 'final':
        return (
          <FinalPage
            participantId={participant.participantId}
            isDone={false}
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
      <div className="mx-auto mb-3 flex w-full max-w-[980px] items-center justify-between gap-2">
        <div>
          {navNotice && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-[13px] font-medium text-amber-800">
              {navNotice}
            </div>
          )}
        </div>
        <ThemeSelector theme={theme} onChange={onThemeChange} />
      </div>

      <main className="my-auto w-full">{renderStage()}</main>

      <footer className="mx-auto mt-6 flex w-full max-w-[980px] flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[#7a8b8f] sm:mt-8">
        <span>study.glucoguide-xai · Confidential research prototype</span>
        <Link to="/admin" className="hover:text-[#0c7c73] hover:underline">
          Researcher dashboard
        </Link>
      </footer>
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => getSavedTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleThemeChange = (next: ThemeId) => {
    setTheme(next);
    applyTheme(next);
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<StudyApp theme={theme} onThemeChange={handleThemeChange} />}
        />
        <Route
          path="/admin"
          element={<AdminPage theme={theme} onThemeChange={handleThemeChange} />}
        />
        <Route
          path="*"
          element={<StudyApp theme={theme} onThemeChange={handleThemeChange} />}
        />
      </Routes>
    </BrowserRouter>
  );
}
