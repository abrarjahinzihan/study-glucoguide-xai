import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, RefreshCw, ShieldCheck } from 'lucide-react';
import { studyApi } from '../api';
import { StudyHeader } from '../components/StudyHeader';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'continue_with';
              shape?: 'rectangular' | 'pill';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

interface SignInPageProps {
  onCredential: (credential: string) => void;
  loading: boolean;
  alreadyDone: boolean;
  error?: string | null;
  onRetry: () => void;
  onBack?: () => void;
}

export function SignInPage({
  onCredential,
  loading,
  alreadyDone,
  error,
  onRetry,
  onBack,
}: SignInPageProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';
  const [clientId, setClientId] = useState<string>(envClientId);
  const [configLoaded, setConfigLoaded] = useState<boolean>(Boolean(envClientId));
  const [configError, setConfigError] = useState<boolean>(false);
  const [scriptReady, setScriptReady] = useState(false);

  const loadRuntimeConfig = useCallback(async () => {
    if (envClientId) {
      setClientId(envClientId);
      setConfigLoaded(true);
      setConfigError(false);
      return;
    }
    setConfigError(false);
    try {
      const cfg = await studyApi.getConfig();
      if (cfg.googleClientId && cfg.googleSignInEnabled) {
        setClientId(cfg.googleClientId);
      } else {
        setClientId('');
      }
    } catch {
      setConfigError(true);
    } finally {
      setConfigLoaded(true);
    }
  }, [envClientId]);

  useEffect(() => {
    if (alreadyDone || envClientId) return;
    void loadRuntimeConfig();
  }, [alreadyDone, envClientId, loadRuntimeConfig]);

  const initButton = useCallback(() => {
    if (!clientId || !window.google?.accounts?.id || !buttonRef.current) return false;
    buttonRef.current.innerHTML = '';
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (resp) => {
        if (resp.credential) {
          onCredential(resp.credential);
        } else {
          onRetry();
        }
      },
    });
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'rectangular',
      width: 280,
    });
    return true;
  }, [clientId, onCredential, onRetry]);

  useEffect(() => {
    if (alreadyDone || !clientId) return;
    if (initButton()) {
      setScriptReady(true);
      return;
    }
    const timer = window.setInterval(() => {
      if (initButton()) {
        setScriptReady(true);
        window.clearInterval(timer);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [alreadyDone, clientId, initButton]);

  if (alreadyDone) {
    return (
      <div className="mx-auto w-full max-w-[600px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
        <StudyHeader centerLabel="Sign in" />
        <div className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#eaf5f4] text-[#0c7c73]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#1c2b2d]">
            You have already taken part. Thank you!
          </h1>
          <p className="mx-auto mt-3 max-w-[440px] text-[14.5px] leading-relaxed text-[#4f6165]">
            Our confidential check shows that this Google account has already completed the study.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[620px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="Sign in" />

      <div className="p-6 sm:p-8">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#eaf5f4] px-3 py-1 text-[12px] font-semibold text-[#0c7c73]">
          <ShieldCheck className="h-3.5 w-3.5" /> Confidential verification
        </div>

        <h1 className="text-xl font-bold text-[#1c2b2d] sm:text-2xl">Sign in to continue</h1>

        <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#47595d]">
          We use Google sign-in only to make sure each person takes part once. Your email is never
          stored and is never linked to your answers.
        </p>

        <div className="mt-7 flex flex-col items-center justify-center gap-4 rounded-xl border border-[#e0e8ea] bg-[#fafcfc] p-6">
          {!configLoaded ? (
            <p className="text-[13px] text-[#6d7d81]">Loading sign-in settings…</p>
          ) : configError ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-[13.5px] text-[#1c2b2d]">
                Could not load sign-in settings. Please check your connection and try again.
              </p>
              <button
                type="button"
                onClick={() => void loadRuntimeConfig()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#c5d0d3] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#1c2b2d] hover:border-[#0c7c73]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          ) : !clientId ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-[14px] font-semibold text-[#1c2b2d]">
                Google Sign-In is not set up on this server yet.
              </p>
              <p className="max-w-[430px] text-[13px] leading-relaxed text-[#55676b]">
                The researcher needs to set <code>GOOGLE_CLIENT_ID</code> and{' '}
                <code>PARTICIPANT_HASH_SECRET</code> in the server environment settings (and{' '}
                <code>VITE_GOOGLE_CLIENT_ID</code> for the client), then redeploy.
              </p>
              <button
                type="button"
                onClick={() => void loadRuntimeConfig()}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#c5d0d3] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#1c2b2d] hover:border-[#0c7c73]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          ) : (
            <>
              <div ref={buttonRef} className={loading ? 'pointer-events-none opacity-60' : ''} />
              {!scriptReady && (
                <p className="text-[12.5px] text-[#6d7d81]">Loading Google sign-in button…</p>
              )}
              {loading && (
                <p className="text-[13px] font-medium text-[#0c7c73]">Checking your session…</p>
              )}
            </>
          )}

          {error && (
            <div className="flex w-full max-w-[360px] flex-col items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-center text-[13.5px] text-red-700">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  onRetry();
                  initButton();
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-red-700 hover:bg-red-50"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          )}
        </div>

        {onBack && (
          <div className="mt-6 flex justify-start border-t border-[#eef2f3] pt-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-[#c5d0d3] bg-white px-4 py-2 text-[13.5px] font-semibold text-[#283a3d] transition-all hover:border-[#0c7c73] hover:text-[#0c7c73]"
            >
              <ChevronLeft className="h-4 w-4" /> Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
