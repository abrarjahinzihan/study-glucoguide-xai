import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { StudyHeader } from '../components/StudyHeader';
import type { NasaTlxScores, TrustScores } from '../types';

interface BlockSurveyPageProps {
  participantId: string;
  blockNumber: 1 | 2 | 3;
  submitting: boolean;
  onSubmit: (payload: {
    trust: TrustScores;
    nasaTlx: NasaTlxScores;
    timeTakenMs: number;
    attentionAnswer?: number;
  }) => void;
  onBack?: () => void;
  error?: string | null;
}

const TRUST_QUESTIONS: Array<{
  key: keyof TrustScores;
  label: string;
}> = [
  {
    key: 'confidentWorksWell',
    label: '1. I am confident in the AI. I feel that it works well.',
  },
  {
    key: 'predictable',
    label: '2. The outputs of the AI are very predictable.',
  },
  {
    key: 'canTrust',
    label: '3. I can trust the AI.',
  },
  {
    key: 'reliable',
    label: '4. The AI is reliable.',
  },
  {
    key: 'explanationAdequacy',
    label: '5. The information shown was enough to decide whether to agree.',
  },
];

const TLX_ITEMS: Array<{
  key: keyof NasaTlxScores;
  title: string;
  prompt: string;
  lowLabel: string;
  highLabel: string;
}> = [
  {
    key: 'mentalDemand',
    title: 'Mental Demand',
    prompt: 'How mentally demanding was reviewing these 5 cases?',
    lowLabel: 'Very Low',
    highLabel: 'Very High',
  },
  {
    key: 'physicalDemand',
    title: 'Physical Demand',
    prompt: 'How physically demanding was the task?',
    lowLabel: 'Very Low',
    highLabel: 'Very High',
  },
  {
    key: 'temporalDemand',
    title: 'Temporal Demand',
    prompt: 'How hurried or rushed was the pace of the task?',
    lowLabel: 'Very Low',
    highLabel: 'Very High',
  },
  {
    key: 'performance',
    title: 'Performance',
    prompt: 'How successful were you in accomplishing what you were asked to do?',
    lowLabel: 'Perfect',
    highLabel: 'Failure',
  },
  {
    key: 'effort',
    title: 'Effort',
    prompt: 'How hard did you have to work to decide on your answers?',
    lowLabel: 'Very Low',
    highLabel: 'Very High',
  },
  {
    key: 'frustration',
    title: 'Frustration',
    prompt: 'How insecure, discouraged, irritated, stressed, or annoyed were you?',
    lowLabel: 'Very Low',
    highLabel: 'Very High',
  },
];

export function BlockSurveyPage({
  participantId,
  blockNumber,
  submitting,
  onSubmit,
  onBack,
  error,
}: BlockSurveyPageProps) {
  const [trust, setTrust] = useState<Partial<TrustScores>>({});
  const [nasaTlx, setNasaTlx] = useState<Partial<NasaTlxScores>>({});
  const [attentionAnswer, setAttentionAnswer] = useState<number | null>(null);
  const startedAtRef = useRef<number>(performance.now());

  useEffect(() => {
    setTrust({});
    setNasaTlx({});
    setAttentionAnswer(null);
    startedAtRef.current = performance.now();
  }, [blockNumber]);

  const caseRange =
    blockNumber === 1 ? 'Cases 1–5' : blockNumber === 2 ? 'Cases 6–10' : 'Cases 11–15';

  const trustComplete =
    trust.confidentWorksWell !== undefined &&
    trust.predictable !== undefined &&
    trust.canTrust !== undefined &&
    trust.reliable !== undefined &&
    trust.explanationAdequacy !== undefined;

  const tlxComplete =
    nasaTlx.mentalDemand !== undefined &&
    nasaTlx.physicalDemand !== undefined &&
    nasaTlx.temporalDemand !== undefined &&
    nasaTlx.performance !== undefined &&
    nasaTlx.effort !== undefined &&
    nasaTlx.frustration !== undefined;

  const attentionComplete = blockNumber !== 1 || attentionAnswer !== null;
  const allComplete = trustComplete && tlxComplete && attentionComplete;
  const canSubmit = allComplete && !submitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allComplete || submitting) return;
    onSubmit({
      trust: trust as TrustScores,
      nasaTlx: nasaTlx as NasaTlxScores,
      timeTakenMs: Math.max(0, Math.round(performance.now() - startedAtRef.current)),
      ...(blockNumber === 1 && attentionAnswer !== null ? { attentionAnswer } : {}),
    });
  };

  return (
    <div className="mx-auto w-full max-w-[820px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader
        centerLabel={`Short check-in after ${caseRange}`}
        participantId={participantId}
      />

      <form onSubmit={handleSubmit} className="p-4 sm:p-8">
        <h1 className="text-xl font-bold text-[#1c2b2d] sm:text-2xl">
          Section {blockNumber} complete ({caseRange})
        </h1>
        <p className="mt-1.5 text-[14px] text-[#55676b]">
          Before continuing, please answer the 5 trust and clarity questions and rate how demanding
          this section felt (NASA-TLX).
        </p>

        {/* Part 1: Trust & explanation adequacy questions */}
        <section className="mt-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#1c2b2d]">Trust & clarity questions</h2>
            <span className="text-[12.5px] text-[#6d7d81]">
              1 = Strongly disagree · 5 = Strongly agree
            </span>
          </div>

          <div className="space-y-3">
            {TRUST_QUESTIONS.map((q) => {
              const selected = trust[q.key];
              return (
                <div
                  key={q.key}
                  className="flex flex-col gap-3 rounded-lg bg-[#eff4f4] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-[14px] font-medium text-[#1c2b2d]">{q.label}</p>
                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-start">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setTrust((prev) => ({ ...prev, [q.key]: n }))}
                        className={`flex h-10 w-10 items-center justify-center rounded-full border text-[14px] font-medium transition-all sm:h-9 sm:w-9 sm:text-[13.5px] ${
                          selected === n
                            ? 'border-[#0c7c73] bg-[#0c7c73] text-white'
                            : 'border-[#7c8e92] bg-white text-[#283a3d] hover:border-[#0c7c73]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Part 2: NASA-TLX */}
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#1c2b2d]">Workload form (NASA-TLX)</h2>
            <span className="text-[12.5px] text-[#6d7d81]">
              Click or drag each slider from 0 to 100
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {TLX_ITEMS.map((item) => {
              const currentValue = nasaTlx[item.key];
              const isAnswered = currentValue !== undefined;
              return (
                <div
                  key={item.key}
                  className="rounded-lg border border-[#e0e8ea] bg-[#fafcfc] p-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-[#1c2b2d]">{item.title}</h3>
                    <span
                      className={`rounded px-2 py-0.5 text-[12px] font-bold ${
                        isAnswered
                          ? 'bg-[#eaf5f4] text-[#0c7c73]'
                          : 'bg-[#eef2f3] text-[#6d7d81]'
                      }`}
                    >
                      {isAnswered ? currentValue : '–'}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-[#55676b]">{item.prompt}</p>
                  <div className="mt-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={currentValue ?? 50}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setNasaTlx((prev) => ({ ...prev, [item.key]: val }));
                      }}
                      onClick={(e) => {
                        const val = Number(e.currentTarget.value);
                        setNasaTlx((prev) => ({ ...prev, [item.key]: val }));
                      }}
                      className={`tlx-slider ${isAnswered ? '' : 'tlx-slider-empty'}`}
                      aria-label={item.title}
                    />
                    <div className="mt-1 flex justify-between text-[11.5px] text-[#6d7d81]">
                      <span>{item.lowLabel}</span>
                      <span>{item.highLabel}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {blockNumber === 1 && (
          <section className="mt-8 rounded-lg border border-[#dce4e6] bg-[#eff4f4] p-4">
            <h2 className="text-[14.5px] font-bold text-[#1c2b2d]">Quick check</h2>
            <p className="mt-1 text-[14px] text-[#1c2b2d]">
              On every case chart, what does the red line show?
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {[100, 180, 250].map((val) => {
                const selected = attentionAnswer === val;
                return (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAttentionAnswer(val)}
                    className={`min-h-[40px] rounded-md border px-4 py-2 text-[14px] font-semibold transition-all ${
                      selected
                        ? 'border-[#0c7c73] bg-[#0c7c73] text-white'
                        : 'border-[#7c8e92] bg-white text-[#283a3d] hover:border-[#0c7c73]'
                    }`}
                  >
                    {val} mg/dL
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>
        )}

        <div className="mt-7 flex flex-col gap-3 border-t border-[#eef2f3] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5 text-[12.5px] text-[#6d7d81]">
            <p className="font-semibold text-[#1c2b2d]">
              After you continue, you cannot change answers in this part.
            </p>
            <p className="italic">
              {allComplete
                ? 'Answers are saved automatically when you continue.'
                : 'Please answer all questions to continue.'}
            </p>
          </div>
          <div className="flex w-full flex-col-reverse gap-2.5 sm:w-auto sm:flex-row sm:items-center">
            {onBack && (
              <button
                type="button"
                disabled={submitting}
                onClick={onBack}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1 rounded-md border border-[#c5d0d3] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#283a3d] transition-all hover:border-[#0c7c73] hover:text-[#0c7c73] disabled:opacity-50 sm:w-auto"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            )}
            <button
              type="submit"
              disabled={!canSubmit}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md px-6 py-2.5 text-[14.5px] font-semibold transition-all sm:w-auto ${
                canSubmit
                  ? 'bg-[#0c7c73] text-white hover:bg-[#09615a]'
                  : 'cursor-not-allowed bg-[#c1ccd0] text-[#4c5c61]'
              }`}
            >
              {submitting
                ? 'Saving…'
                : blockNumber === 3
                  ? 'Continue to final question'
                  : `Continue to part ${blockNumber + 1}`}
              {!submitting && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
