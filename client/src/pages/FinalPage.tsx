import { useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { LayoutPreview } from '../components/LayoutPreview';
import { StudyHeader } from '../components/StudyHeader';
import { LAYOUT_META_LIST } from '../layouts';
import type { Version } from '../types';

interface FinalPageProps {
  participantId: string;
  isDone: boolean;
  submitting: boolean;
  onFinish: (payload: {
    ranksByVersion: Record<Version, 1 | 2 | 3>;
    favouriteReason?: string;
    purpleMostHelpful?: string;
  }) => void;
  onStartNew?: () => void;
  error?: string | null;
}

const RANK_LABELS: Record<1 | 2 | 3, string> = {
  1: '1 (Most helpful)',
  2: '2',
  3: '3 (Least helpful)',
};

const PURPLE_PART_OPTIONS = [
  'Usual days',
  'Track record',
  'What the data cannot tell',
  'None of them',
] as const;

export function FinalPage({
  participantId,
  isDone,
  submitting,
  onFinish,
  onStartNew,
  error,
}: FinalPageProps) {
  const [ranks, setRanks] = useState<Partial<Record<Version, 1 | 2 | 3>>>({});
  const [reason, setReason] = useState('');
  const [purpleMostHelpful, setPurpleMostHelpful] = useState('');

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
            saved under your confidential participant ID:{' '}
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

  const handleSelectRank = (version: Version, rank: 1 | 2 | 3) => {
    setRanks((prev) => {
      const next: Partial<Record<Version, 1 | 2 | 3>> = { ...prev };
      // Each rank (1, 2, 3) can only be used once
      for (const v of ['A', 'B', 'C'] as const) {
        if (v !== version && next[v] === rank) {
          delete next[v];
        }
      }
      next[version] = rank;
      return next;
    });
  };

  const rA = ranks.A;
  const rB = ranks.B;
  const rC = ranks.C;
  const allRanked =
    rA !== undefined &&
    rB !== undefined &&
    rC !== undefined &&
    new Set([rA, rB, rC]).size === 3;

  return (
    <div className="mx-auto w-full max-w-[980px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="Final question" participantId={participantId} />

      <div className="p-4 sm:p-8">
        <h1 className="text-xl font-bold text-[#1c2b2d] sm:text-2xl">
          Rank the three screens
        </h1>
        <p className="mt-1.5 text-[14.5px] text-[#55676b]">
          Rank the three screens from{' '}
          <strong className="font-semibold text-[#1c2b2d]">most helpful (1)</strong> to{' '}
          <strong className="font-semibold text-[#1c2b2d]">least helpful (3)</strong>. Use each
          number once.
        </p>

        {/* Fixed order: BLUE, GREEN, PURPLE — equal size cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {LAYOUT_META_LIST.map((meta) => {
            const chosenRank = ranks[meta.version];
            return (
              <div
                key={meta.version}
                className="flex flex-col justify-between rounded-xl border p-4 transition-all"
                style={{
                  borderColor: chosenRank !== undefined ? meta.barBg : meta.borderColor,
                  backgroundColor: meta.softBg,
                }}
              >
                <div>
                  <div
                    className="mb-3 rounded-md px-2.5 py-1.5 text-[13px] font-bold text-white"
                    style={{ backgroundColor: meta.barBg }}
                  >
                    {meta.badgeLabel}
                  </div>

                  <div className="mb-3 flex justify-center">
                    <LayoutPreview layoutKind={meta.layoutKind} size="sm" />
                  </div>

                  <p className="text-[13.5px] leading-snug text-[#2c3d40]">{meta.description}</p>
                </div>

                <div className="mt-4 border-t border-black/10 pt-3">
                  <div className="mb-1.5 text-[12px] font-semibold text-[#47595d]">
                    Choose rank:
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 2, 3] as const).map((rank) => {
                      const active = chosenRank === rank;
                      return (
                        <button
                          key={rank}
                          type="button"
                          onClick={() => handleSelectRank(meta.version, rank)}
                          aria-pressed={active}
                          className={`min-h-[38px] rounded-md border px-2 py-1.5 text-[12px] font-semibold transition-all ${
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
          <p className="mb-2 text-[13.5px] font-semibold text-[#1c2b2d]">
            In the PURPLE screen, which part helped you most? (optional)
          </p>
          <div className="flex flex-wrap gap-2">
            {PURPLE_PART_OPTIONS.map((opt) => {
              const active = purpleMostHelpful === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPurpleMostHelpful(active ? '' : opt)}
                  className={`min-h-[38px] rounded-md border px-3.5 py-1.5 text-[13px] font-medium transition-all ${
                    active
                      ? 'border-[#0c7c73] bg-[#0c7c73] text-white'
                      : 'border-[#c5d0d3] bg-white text-[#283a3d] hover:border-[#0c7c73] hover:text-[#0c7c73]'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6">
          <label
            htmlFor="fav-reason"
            className="mb-1.5 block text-[13.5px] font-semibold text-[#1c2b2d]"
          >
            Why? (optional)
          </label>
          <textarea
            id="fav-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What made your top-ranked screen easier or more useful?"
            className="w-full rounded-lg border border-[#d6e0e2] px-3.5 py-2.5 text-[14px] text-[#1c2b2d] placeholder:text-[#8ea0a4] focus:border-[#0c7c73] focus:outline-none focus:ring-1 focus:ring-[#0c7c73]"
          />
        </div>

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>
        )}

        <div className="mt-7 flex flex-col gap-3 border-t border-[#eef2f3] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[12.5px] italic text-[#6d7d81]">
            {allRanked
              ? 'All three screens ranked.'
              : 'Please assign 1, 2, and 3 (once each) to finish.'}
          </span>
          <button
            type="button"
            disabled={!allRanked || submitting}
            onClick={() =>
              allRanked &&
              onFinish({
                ranksByVersion: {
                  A: rA!,
                  B: rB!,
                  C: rC!,
                },
                favouriteReason: reason.trim() || undefined,
                purpleMostHelpful: purpleMostHelpful || undefined,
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
