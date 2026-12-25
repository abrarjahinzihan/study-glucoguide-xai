import { useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { StudyHeader } from '../components/StudyHeader';
import type { BlockOption } from '../types';

interface FinalPageProps {
  participantId: string;
  isDone: boolean;
  blockOptions?: BlockOption[];
  submitting: boolean;
  onFinish: (payload: { favouriteBlock: 1 | 2 | 3; favouriteReason?: string }) => void;
  onStartNew?: () => void;
  error?: string | null;
}

export function FinalPage({
  participantId,
  isDone,
  blockOptions = [],
  submitting,
  onFinish,
  onStartNew,
  error,
}: FinalPageProps) {
  const [selectedBlock, setSelectedBlock] = useState<1 | 2 | 3 | null>(null);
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
            All of your answers, times, trust ratings, and workload ratings have been saved under
            your anonymous participant ID:{' '}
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

  return (
    <div className="mx-auto w-full max-w-[740px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="Final question" participantId={participantId} />

      <div className="p-4 sm:p-8">
        <h1 className="text-xl font-bold text-[#1c2b2d] sm:text-2xl">
          Which screen version did you prefer?
        </h1>
        <p className="mt-1.5 text-[14.5px] text-[#55676b]">
          You reviewed 15 cases across three different screen layouts. Please choose the one that
          was most helpful to you.
        </p>

        <div className="mt-6 space-y-3">
          {blockOptions.map((opt) => {
            const active = selectedBlock === opt.blockNumber;
            return (
              <button
                key={opt.blockNumber}
                type="button"
                onClick={() => setSelectedBlock(opt.blockNumber)}
                className={`w-full rounded-lg border p-4 text-left transition-all ${
                  active
                    ? 'border-[#0c7c73] bg-[#eaf5f4] ring-1 ring-[#0c7c73]'
                    : 'border-[#d6e0e2] bg-white hover:border-[#0c7c73]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-[#1c2b2d]">
                    Section {opt.blockNumber} ({opt.caseRange})
                  </span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                      active ? 'border-[#0c7c73] bg-[#0c7c73]' : 'border-[#8ea0a4]'
                    }`}
                  >
                    {active && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="mt-1 text-[13.5px] text-[#47595d]">{opt.description}</p>
              </button>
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
            placeholder="What made that layout easier or more useful?"
            className="w-full rounded-lg border border-[#d6e0e2] px-3.5 py-2.5 text-[14px] text-[#1c2b2d] placeholder:text-[#8ea0a4] focus:border-[#0c7c73] focus:outline-none focus:ring-1 focus:ring-[#0c7c73]"
          />
        </div>

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>
        )}

        <div className="mt-7 flex justify-end border-t border-[#eef2f3] pt-5">
          <button
            type="button"
            disabled={!selectedBlock || submitting}
            onClick={() =>
              selectedBlock &&
              onFinish({
                favouriteBlock: selectedBlock,
                favouriteReason: reason.trim() || undefined,
              })
            }
            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md px-6 py-2.5 text-[14.5px] font-semibold transition-all sm:w-auto ${
              selectedBlock && !submitting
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
