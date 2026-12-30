import { useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { LayoutPreview } from '../components/LayoutPreview';
import { StudyHeader } from '../components/StudyHeader';
import type { BlockOption } from '../types';

interface FinalPageProps {
  participantId: string;
  isDone: boolean;
  blockOptions?: BlockOption[];
  submitting: boolean;
  onFinish: (payload: {
    ranksByBlock: Record<1 | 2 | 3, 1 | 2 | 3>;
    favouriteReason?: string;
  }) => void;
  onStartNew?: () => void;
  error?: string | null;
}

const RANK_LABELS: Record<1 | 2 | 3, string> = {
  1: '1 (Most helpful)',
  2: '2',
  3: '3 (Least helpful)',
};

export function FinalPage({
  participantId,
  isDone,
  blockOptions = [],
  submitting,
  onFinish,
  onStartNew,
  error,
}: FinalPageProps) {
  const [ranks, setRanks] = useState<Partial<Record<1 | 2 | 3, 1 | 2 | 3>>>({});
  const [reason, setReason] = useState('');

  if (isDone) {
    return (
      <div className="mx-auto w-full max-w-[680px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
        <StudyHeader centerLabel="Study complete" participantId={participantId} />
        <div className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#eaf5f4] text-[#0c7c73]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#1c2b2d]">Thank you for participating!</h1>
          <p className="mx-auto mt-3 max-w-[460px] text-[15px] leading-relaxed text-[#4f6165]">
            All of your answers, times, trust ratings, workload ratings, and rankings have been
            saved under your anonymous participant ID:{' '}
            <strong className="font-bold text-[#0c7c73]">{participantId}</strong>.
          </p>
          <p className="mx-auto mt-3 max-w-[460px] text-[13.5px] text-[#6d7d81]">
            No names were saved. You may now close this tab or speak with the researcher for the
            brief follow-up chat.
          </p>

          {onStartNew && (
            <div className="mt-8 border-t border-[#eef2f3] pt-5">
              <button
                type="button"
                onClick={onStartNew}
                className="text-[13px] font-medium text-[#6d7d81] underline underline-offset-2 hover:text-[#0c7c73]"
              >
                Start a new participant session on this device
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleSelectRank = (blockNumber: 1 | 2 | 3, rank: 1 | 2 | 3) => {
    setRanks((prev) => {
      const next: Partial<Record<1 | 2 | 3, 1 | 2 | 3>> = { ...prev };
      // Ensure each rank (1, 2, 3) is used only once
      for (const b of [1, 2, 3] as const) {
        if (b !== blockNumber && next[b] === rank) {
          delete next[b];
        }
      }
      next[blockNumber] = rank;
      return next;
    });
  };

  const r1 = ranks[1];
  const r2 = ranks[2];
  const r3 = ranks[3];
  const allRanked =
    r1 !== undefined &&
    r2 !== undefined &&
    r3 !== undefined &&
    new Set([r1, r2, r3]).size === 3;

  return (
    <div className="mx-auto w-full max-w-[820px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="Final question" participantId={participantId} />

      <div className="p-4 sm:p-8">
        <h1 className="text-xl font-bold text-[#1c2b2d] sm:text-2xl">
          Rank the three screen layouts
        </h1>
        <p className="mt-1.5 text-[14.5px] text-[#55676b]">
          Please rank the three layouts you saw from{' '}
          <strong className="font-semibold text-[#1c2b2d]">1 (most helpful)</strong> to{' '}
          <strong className="font-semibold text-[#1c2b2d]">3 (least helpful)</strong>. Use each
          rank once.
        </p>

        <div className="mt-6 space-y-4">
          {blockOptions.map((opt) => {
            const chosenRank = ranks[opt.blockNumber];
            return (
              <div
                key={opt.blockNumber}
                className={`flex flex-col gap-4 rounded-xl border p-4 transition-all sm:flex-row sm:items-center sm:justify-between ${
                  chosenRank !== undefined
                    ? 'border-[#0c7c73] bg-[#eaf5f4]/50'
                    : 'border-[#d6e0e2] bg-white'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="shrink-0">
                    <LayoutPreview layoutKind={opt.layoutKind} size="sm" />
                  </div>
                  <div>
                    <div className="text-[15px] font-bold text-[#1c2b2d]">
                      Section {opt.blockNumber} ({opt.caseRange})
                    </div>
                    <p className="mt-1 text-[13.5px] leading-snug text-[#47595d]">
                      {opt.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <span className="text-[12px] font-semibold text-[#5d6f73]">Rank:</span>
                  <div className="flex items-center gap-1.5">
                    {([1, 2, 3] as const).map((rank) => {
                      const active = chosenRank === rank;
                      return (
                        <button
                          key={rank}
                          type="button"
                          onClick={() => handleSelectRank(opt.blockNumber, rank)}
                          aria-pressed={active}
                          className={`min-h-[38px] rounded-md border px-2.5 py-1.5 text-[12.5px] font-semibold transition-all ${
                            active
                              ? 'border-[#0c7c73] bg-[#0c7c73] text-white shadow-sm'
                              : 'border-[#c5d0d3] bg-white text-[#283a3d] hover:border-[#0c7c73] hover:text-[#0c7c73]'
                          }`}
                        >
                          {RANK_LABELS[rank]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6">
          <label
            htmlFor="fav-reason"
            className="mb-1.5 block text-[13.5px] font-semibold text-[#1c2b2d]"
          >
            Optional: briefly tell us why
          </label>
          <textarea
            id="fav-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What made your top-ranked layout easier or more useful?"
            className="w-full rounded-lg border border-[#d6e0e2] px-3.5 py-2.5 text-[14px] text-[#1c2b2d] placeholder:text-[#8ea0a4] focus:border-[#0c7c73] focus:outline-none focus:ring-1 focus:ring-[#0c7c73]"
          />
        </div>

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>
        )}

        <div className="mt-7 flex flex-col gap-3 border-t border-[#eef2f3] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[12.5px] italic text-[#6d7d81]">
            {allRanked
              ? 'All three layouts ranked.'
              : 'Please assign ranks 1, 2, and 3 (once each) to finish.'}
          </span>
          <button
            type="button"
            disabled={!allRanked || submitting}
            onClick={() =>
              allRanked &&
              onFinish({
                ranksByBlock: {
                  1: r1!,
                  2: r2!,
                  3: r3!,
                },
                favouriteReason: reason.trim() || undefined,
              })
            }
            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md px-6 py-2.5 text-[14.5px] font-semibold transition-all sm:w-auto ${
              allRanked && !submitting
                ? 'bg-[#0c7c73] text-white hover:bg-[#09615a]'
                : 'cursor-not-allowed bg-[#c1ccd0] text-[#4c5c61]'
            }`}
          >
            {submitting ? 'Saving…' : 'Finish study'}
            {!submitting && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
