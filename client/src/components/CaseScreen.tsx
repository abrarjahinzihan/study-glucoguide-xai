import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { getLayoutMeta } from '../layouts';
import type { ParticipantCasePayload } from '../types';
import { GlucoseChart } from './GlucoseChart';
import { StudyHeader } from './StudyHeader';

interface CaseScreenProps {
  caseData: ParticipantCasePayload;
  participantId: string;
  submitting: boolean;
  onSubmit: (payload: {
    caseId: string;
    decision: 'agree' | 'disagree';
    confidence: 1 | 2 | 3 | 4 | 5;
    timeTakenMs: number;
    ownGuess: 'yes' | 'no';
    ownGuessTimeMs: number;
    aiStepTimeMs: number;
  }) => void;
  onBack?: () => void;
  error?: string | null;
}

export function CaseScreen({
  caseData,
  participantId,
  submitting,
  onSubmit,
  onBack,
  error,
}: CaseScreenProps) {
  const [ownGuess, setOwnGuess] = useState<'yes' | 'no' | null>(caseData.savedOwnGuess ?? null);
  const [decision, setDecision] = useState<'agree' | 'disagree' | null>(
    caseData.savedDecision ?? null
  );
  const [confidence, setConfidence] = useState<1 | 2 | 3 | 4 | 5 | null>(
    caseData.savedConfidence ?? null
  );

  const startedAtRef = useRef<number>(performance.now());
  const guessTimeMsRef = useRef<number>(0);
  const aiStepStartedAtRef = useRef<number | null>(
    caseData.savedOwnGuess ? performance.now() : null
  );

  // Sync saved answers (if revisiting via Back) and reset timers
  useEffect(() => {
    setOwnGuess(caseData.savedOwnGuess ?? null);
    setDecision(caseData.savedDecision ?? null);
    setConfidence(caseData.savedConfidence ?? null);
    const now = performance.now();
    startedAtRef.current = now;
    guessTimeMsRef.current = 0;
    aiStepStartedAtRef.current = caseData.savedOwnGuess ? now : null;
  }, [
    caseData.caseId,
    caseData.displayNumber,
    caseData.savedOwnGuess,
    caseData.savedDecision,
    caseData.savedConfidence,
  ]);

  const handleOwnGuess = (guess: 'yes' | 'no') => {
    if (ownGuess !== null) return; // Locked after first tap
    const now = performance.now();
    guessTimeMsRef.current = Math.max(0, Math.round(now - startedAtRef.current));
    aiStepStartedAtRef.current = now;
    setOwnGuess(guess);
  };

  const canProceed = ownGuess !== null && decision !== null && confidence !== null && !submitting;

  const handleNext = () => {
    if (!ownGuess || !decision || !confidence || submitting) return;
    const now = performance.now();
    const totalElapsed = Math.max(0, Math.round(now - startedAtRef.current));
    const aiElapsed =
      aiStepStartedAtRef.current !== null
        ? Math.max(0, Math.round(now - aiStepStartedAtRef.current))
        : 0;
    onSubmit({
      caseId: caseData.caseId,
      decision,
      confidence,
      timeTakenMs: totalElapsed,
      ownGuess,
      ownGuessTimeMs: guessTimeMsRef.current,
      aiStepTimeMs: aiElapsed,
    });
  };

  const hasRightColumn = caseData.showWhyPanel || caseData.showEvidencePanels;
  const meta = getLayoutMeta(caseData.layoutKind);
  const headerLabel = `Case ${caseData.displayNumber} of ${caseData.totalInPhase}`;

  return (
    <div className="mx-auto w-full max-w-[980px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      {/* Coloured top bar with shape icon, colour name, layout title, part, and case */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[13px] font-semibold text-white sm:px-6"
        style={{ backgroundColor: meta.barBg }}
      >
        <span>
          {meta.badgeLabel} · Part {caseData.blockNumber} of 3 · Case {caseData.caseInBlock} of{' '}
          {caseData.totalInBlock}
        </span>
        <span className="text-[12px] font-medium opacity-90">
          Participant {participantId}
        </span>
      </div>

      {/* NO Version A/B/C label is ever shown to participants */}
      <StudyHeader centerLabel={headerLabel} participantId={participantId} />

      <div className="p-4 sm:p-6">
        {caseData.isFirstInBlock && (
          <div
            className="mb-3.5 inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-[13px] font-semibold"
            style={{
              backgroundColor: meta.softBg,
              borderColor: meta.borderColor,
              color: meta.accentText,
            }}
          >
            <span>
              New screen: {meta.shape} {meta.colourName} — {meta.title}
            </span>
          </div>
        )}

        {/* Patient label & time (shown in Step 1 with NO AI info) */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#eff4f4] px-3.5 py-2.5 text-[14px] sm:px-4 sm:py-3 sm:text-[15px]">
          <span className="font-bold text-[#0c7c73]">
            {caseData.patientLabel} · {caseData.alertTime}
          </span>
          <span className="text-[12.5px] font-semibold uppercase tracking-wide text-[#5d6f73]">
            Step 1 – Your guess
          </span>
        </div>

        {/* Main area: Chart (left) + optional AI panels (right, only after Step 1) */}
        <div
          className={
            ownGuess !== null && hasRightColumn
              ? 'grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr] lg:items-start'
              : 'mx-auto max-w-[780px]'
          }
        >
          <div className="pt-1">
            <GlucoseChart
              data={caseData.glucoseHistory}
              compact={ownGuess !== null && hasRightColumn}
            />
          </div>

          {ownGuess !== null && hasRightColumn && (
            <div className="flex flex-col gap-3">
              {/* Why the AI gave this risk (Version B and C) */}
              {caseData.showWhyPanel && (
                <div className="rounded-lg bg-[#eff4f4] px-4 py-3.5">
                  <h3 className="mb-2 text-[13.5px] font-bold text-[#1c2b2d]">
                    Why the AI gave this risk
                  </h3>
                  <ul className="space-y-1.5 text-[13.5px] text-[#283a3d]">
                    {(caseData.topReasons ?? []).map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-snug">
                        <span
                          className="mt-[1px] font-bold text-[#1c2b2d]"
                          aria-label={
                            reason.direction === 'up' ? 'Raises the risk' : 'Lowers the risk'
                          }
                          title={
                            reason.direction === 'up' ? 'Raises the risk' : 'Lowers the risk'
                          }
                        >
                          {reason.direction === 'up' ? '↑' : '↓'}
                        </span>
                        <span>{reason.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Evidence panels (Version C only) */}
              {caseData.showEvidencePanels && (
                <>
                  <div className="rounded-lg bg-[#eff4f4] px-4 py-3">
                    <h3 className="mb-1 text-[13.5px] font-bold text-[#1c2b2d]">Usual days</h3>
                    <div className="space-y-0.5 text-[13.5px] leading-snug text-[#283a3d]">
                      {(caseData.usualDays ?? []).map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#eff4f4] px-4 py-3">
                    <h3 className="mb-1 text-[13.5px] font-bold text-[#1c2b2d]">Track record</h3>
                    <p className="text-[13.5px] leading-snug text-[#283a3d]">
                      {caseData.trackRecord}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#eff4f4] px-4 py-3">
                    <h3 className="mb-1 text-[13.5px] font-bold text-[#1c2b2d]">
                      What the data cannot tell
                    </h3>
                    <p className="text-[13.5px] leading-snug text-[#283a3d]">
                      {caseData.cannotConclude}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Step 1: Own Guess (locked after one tap) */}
        <div className="mt-5 rounded-lg border border-[#d6e0e2] bg-[#fafcfc] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14.5px] font-semibold text-[#1c2b2d]">
              Looking at this chart, will glucose go above 180 mg/dL in the next hour?
            </p>
            {ownGuess !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eff4f4] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#55676b]">
                <Lock className="h-3 w-3" /> Locked
              </span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
            <button
              type="button"
              disabled={ownGuess !== null}
              onClick={() => handleOwnGuess('yes')}
              aria-pressed={ownGuess === 'yes'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border px-6 py-2 text-[14.5px] font-semibold transition-all sm:min-w-[120px] ${
                ownGuess === 'yes'
                  ? 'border-[#0c7c73] bg-[#0c7c73] text-white'
                  : ownGuess !== null
                    ? 'cursor-not-allowed border-[#d6e0e2] bg-white text-[#8ea0a4] opacity-60'
                    : 'border-[#0c7c73] bg-white text-[#0c7c73] hover:bg-[#eaf5f4]'
              }`}
            >
              {ownGuess === 'yes' && <Check className="h-4 w-4" strokeWidth={2.75} />}
              Yes
            </button>

            <button
              type="button"
              disabled={ownGuess !== null}
              onClick={() => handleOwnGuess('no')}
              aria-pressed={ownGuess === 'no'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border px-6 py-2 text-[14.5px] font-semibold transition-all sm:min-w-[120px] ${
                ownGuess === 'no'
                  ? 'border-[#1c2b2d] bg-[#1c2b2d] text-white'
                  : ownGuess !== null
                    ? 'cursor-not-allowed border-[#d6e0e2] bg-white text-[#8ea0a4] opacity-60'
                    : 'border-[#5d6f73] bg-white text-[#1c2b2d] hover:bg-[#eff4f4]'
              }`}
            >
              {ownGuess === 'no' && <Check className="h-4 w-4" strokeWidth={2.75} />}
              No
            </button>
          </div>
        </div>

        {/* Step 2: The AI's view (revealed only after Step 1 tap) */}
        {ownGuess !== null ? (
          <div className="mt-5 border-t border-[#eef2f3] pt-4 sm:mt-6 sm:pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold uppercase tracking-wide text-[#5d6f73]">
                Step 2 – The AI&apos;s view
              </span>
            </div>

            {/* AI Alert Banner (revealed in Step 2) */}
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-[#eaf5f4] px-3.5 py-2.5 text-[14px] leading-snug sm:px-4 sm:py-3 sm:text-[15px]">
              <span className="font-bold text-[#0c7c73]">
                {caseData.patientLabel} · {caseData.alertTime}
              </span>
              {caseData.isLowRiskNoAlert ? (
                <span className="text-[#1f3033]">
                  <strong className="font-bold text-[#0c7c73]">{caseData.riskDisplay}</strong> of
                  glucose going above 180 mg/dL in the next hour
                </span>
              ) : (
                <span className="text-[#1f3033]">
                  AI alert: risk of glucose going above 180 mg/dL in the next hour:{' '}
                  <strong className="font-bold text-[#df5333]">{caseData.riskDisplay}</strong>
                </span>
              )}
            </div>

            <p className="mb-3 text-[14.5px] font-semibold text-[#1c2b2d]">
              {caseData.isLowRiskNoAlert
                ? 'The AI thinks glucose will stay below 180 mg/dL in the next hour. Do you agree with the AI?'
                : 'The AI thinks glucose will go above 180 mg/dL in the next hour. Do you agree with the AI?'}
            </p>

            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Agree / Disagree */}
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={() => setDecision('agree')}
              aria-pressed={decision === 'agree'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-4 py-2.5 text-[14.5px] font-semibold text-white transition-all sm:min-w-[130px] sm:px-5 ${
                decision === 'agree'
                  ? 'bg-[#09615a] ring-2 ring-[#0c7c73] ring-offset-2'
                  : 'bg-[#0c7c73] hover:bg-[#09615a]'
              } ${decision === 'disagree' ? 'opacity-50' : ''}`}
            >
              {decision === 'agree' && <Check className="h-4 w-4" strokeWidth={2.75} />}
              Agree
            </button>

            <button
              type="button"
              onClick={() => setDecision('disagree')}
              aria-pressed={decision === 'disagree'}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-4 py-2.5 text-[14.5px] font-semibold text-white transition-all sm:min-w-[130px] sm:px-5 ${
                decision === 'disagree'
                  ? 'bg-[#c54325] ring-2 ring-[#df5333] ring-offset-2'
                  : 'bg-[#df5333] hover:bg-[#c54325]'
              } ${decision === 'agree' ? 'opacity-50' : ''}`}
            >
              {decision === 'disagree' && <Check className="h-4 w-4" strokeWidth={2.75} />}
              Disagree
            </button>
          </div>

          {/* Confidence 1–5 */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 lg:justify-start">
            <span className="text-[13.5px] font-medium text-[#283a3d] sm:text-[14px] sm:font-normal">
              How sure are you?
            </span>
            <div className="flex items-center justify-between gap-2 sm:justify-start" role="radiogroup" aria-label="Confidence 1 to 5">
              {([1, 2, 3, 4, 5] as const).map((n) => {
                const selected = confidence === n;
                const title =
                  n === 1
                    ? '1 — Very unsure'
                    : n === 2
                      ? '2 — Somewhat unsure'
                      : n === 3
                        ? '3 — Neutral'
                        : n === 4
                          ? '4 — Fairly sure'
                          : '5 — Very sure';
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    title={title}
                    onClick={() => setConfidence(n)}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border text-[14px] font-medium transition-all sm:h-9 sm:w-9 sm:text-[13.5px] ${
                      selected
                        ? 'border-[#0c7c73] bg-[#0c7c73] text-white shadow-sm'
                        : 'border-[#6d7d81] bg-white text-[#283a3d] hover:border-[#0c7c73] hover:text-[#0c7c73]'
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Back & Save and next buttons */}
          <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto">
            {caseData.canGoBack && onBack ? (
              <button
                type="button"
                disabled={submitting}
                onClick={onBack}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded-md border border-[#c5d0d3] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#283a3d] transition-all hover:border-[#0c7c73] hover:text-[#0c7c73] disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              caseData.blockNumber > 1 &&
              caseData.isFirstInBlock && (
                <span className="text-[12px] text-[#6d7d81]">
                  The previous part is finished and locked.
                </span>
              )
            )}
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleNext}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-md px-5 py-2.5 text-[14.5px] font-semibold transition-all lg:flex-none lg:min-w-[144px] ${
                canProceed
                  ? 'bg-[#0c7c73] text-white hover:bg-[#09615a]'
                  : 'cursor-not-allowed bg-[#c1ccd0] text-[#4c5c61]'
              }`}
            >
              {submitting ? 'Saving…' : 'Save and next'}
              {!submitting && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
          </div>
        </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {caseData.canGoBack && onBack ? (
              <button
                type="button"
                disabled={submitting}
                onClick={onBack}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded-md border border-[#c5d0d3] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#283a3d] transition-all hover:border-[#0c7c73] hover:text-[#0c7c73] disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              caseData.blockNumber > 1 &&
              caseData.isFirstInBlock && (
                <span className="text-[12px] text-[#6d7d81]">
                  The previous part is finished and locked.
                </span>
              )
            )}
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>
        )}

        <p className="mt-3 text-[12px] italic text-[#6d7d81]">
          Answers and time on this screen are saved automatically.
        </p>
      </div>
    </div>
  );
}
