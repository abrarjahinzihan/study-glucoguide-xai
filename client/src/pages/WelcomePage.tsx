import { useState } from 'react';
import { ShieldCheck, Clock, FileCheck2, ArrowRight } from 'lucide-react';
import { StudyHeader } from '../components/StudyHeader';

interface WelcomePageProps {
  onAgree: () => void;
  loading: boolean;
  error?: string | null;
  hasResumeSession?: boolean;
  onResume?: () => void;
  alreadyCompletedOnDevice?: boolean;
}

export function WelcomePage({
  onAgree,
  loading,
  error,
  hasResumeSession,
  onResume,
  alreadyCompletedOnDevice = false,
}: WelcomePageProps) {
  const [checked, setChecked] = useState(false);

  return (
    <div className="mx-auto w-full max-w-[760px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="Welcome & Consent" />

      <div className="p-4 sm:p-8">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#eaf5f4] px-3 py-1 text-[12px] font-semibold text-[#0c7c73]">
          Clinical AI Decision Study
        </div>

        <h1 className="mt-1 text-xl font-bold tracking-tight text-[#1c2b2d] sm:text-[28px]">
          Evaluating Glucose Spike Alerts
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#47595d]">
          Thank you for taking part in this short study. You will review real glucose cases where an
          AI system gives a 60-minute risk alert about glucose rising above{' '}
          <strong className="font-semibold text-[#1c2b2d]">180 mg/dL</strong>. For each case, you
          decide whether you agree or disagree with the alert and rate how sure you are.
        </p>

        {/* Three quick study facts */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-[#eff4f4] p-4">
            <Clock className="mb-2 h-4 w-4 text-[#0c7c73]" />
            <div className="text-[13.5px] font-semibold text-[#1c2b2d]">About 20 minutes</div>
            <p className="mt-1 text-[12.5px] text-[#55676b]">
              About 20 minutes · 15 short cases · confidential.
            </p>
          </div>
          <div className="rounded-lg bg-[#eff4f4] p-4">
            <FileCheck2 className="mb-2 h-4 w-4 text-[#0c7c73]" />
            <div className="text-[13.5px] font-semibold text-[#1c2b2d]">3 short check-ins</div>
            <p className="mt-1 text-[12.5px] text-[#55676b]">
              After each part of 5 cases: trust questions and a brief workload form.
            </p>
          </div>
          <div className="rounded-lg bg-[#eff4f4] p-4">
            <ShieldCheck className="mb-2 h-4 w-4 text-[#0c7c73]" />
            <div className="text-[13.5px] font-semibold text-[#1c2b2d]">Confidential study</div>
            <p className="mt-1 text-[12.5px] text-[#55676b]">
              You receive a confidential ID (e.g. P05). Your answers are saved automatically.
            </p>
          </div>
        </div>

        {alreadyCompletedOnDevice ? (
          <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-5 text-[14.5px] font-medium leading-relaxed text-amber-900">
            This study has already been completed on this device. If you think this is a mistake,
            please contact the researcher.
          </div>
        ) : (
          <>
            {/* Consent box */}
            <div className="mt-6 rounded-lg border border-[#d6e0e2] bg-[#fafcfc] p-4 text-[13.5px] leading-relaxed text-[#3a4b4f]">
              <h2 className="mb-1.5 font-semibold text-[#1c2b2d]">
                Participant information & consent
              </h2>
              <ul className="list-disc space-y-1 pl-5">
                <li>Participation is voluntary. You may stop at any time without penalty.</li>
                <li>
                  We automatically record your confidential participant number, group, own guesses,
                  Agree/Disagree choices, confidence ratings (1–5), time taken per screen, trust and
                  workload ratings, and your layout rankings.
                </li>
                <li>
                  You sign in with Google only so that each person takes part once. Your email is
                  not stored and is never linked to your answers.
                </li>
                <li>
                  Answers without any personal details may be shared publicly for research.
                </li>
                <li>This study was approved by [APPROVAL REFERENCE].</li>
                <li>
                  This study is for research purposes only and not for clinical patient care.
                </li>
              </ul>

              <label className="mt-4 flex cursor-pointer items-start gap-2.5 select-none">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#8fa1a5] accent-[#0c7c73]"
                />
                <span className="text-[14px] font-medium text-[#1c2b2d]">
                  I have read the study information above and agree to participate.
                </span>
              </label>
            </div>

            {error && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">
                {error}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-center sm:text-left">
                {hasResumeSession && onResume && (
                  <button
                    type="button"
                    onClick={onResume}
                    className="text-[13.5px] font-medium text-[#0c7c73] underline underline-offset-2 hover:text-[#09615a]"
                  >
                    Resume my previous session
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={!checked || loading}
                onClick={onAgree}
                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-6 py-2.5 text-[15px] font-semibold transition-all sm:w-auto ${
                  checked && !loading
                    ? 'bg-[#0c7c73] text-white hover:bg-[#09615a]'
                    : 'cursor-not-allowed bg-[#c1ccd0] text-[#4c5c61]'
                }`}
              >
                {loading ? 'Starting…' : 'I agree'}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
