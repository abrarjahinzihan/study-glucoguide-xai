import { ChevronRight } from 'lucide-react';
import { StudyHeader } from '../components/StudyHeader';

interface PracticeIntroPageProps {
  participantId: string;
  loading: boolean;
  onStart: () => void;
}

export function PracticeIntroPage({ participantId, loading, onStart }: PracticeIntroPageProps) {
  return (
    <div className="mx-auto w-full max-w-[720px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="Practice introduction" participantId={participantId} />

      <div className="p-4 sm:p-8">
        <div className="mb-2 inline-flex items-center rounded-full bg-[#eaf5f4] px-3 py-1 text-[12px] font-semibold text-[#0c7c73]">
          Before you begin
        </div>
        <h1 className="mt-1 text-xl font-bold text-[#1c2b2d] sm:text-2xl">
          3 practice cases (not scored)
        </h1>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#47595d]">
          First, you will try <strong className="font-semibold text-[#1c2b2d]">3 practice cases</strong>{' '}
          to get comfortable with the screen. Each practice screen shows a different amount of
          information beside the glucose chart.
        </p>

        <div className="mt-5 space-y-2.5 rounded-lg bg-[#eff4f4] p-4 text-[14px] text-[#2c3d40]">
          <p>
            <strong className="font-semibold">What the chart shows:</strong> the last 90 minutes of
            glucose readings, stopping at &ldquo;now&rdquo;. The red line marks{' '}
            <strong>180 mg/dL</strong>.
          </p>
          <p>
            <strong className="font-semibold">What the arrows mean (when shown):</strong> an{' '}
            <span className="font-bold">↑</span> arrow raises the risk; a{' '}
            <span className="font-bold">↓</span> arrow lowers it.
          </p>
          <p>
            <strong className="font-semibold">What to do on each screen:</strong> select{' '}
            <span className="font-semibold text-[#0c7c73]">Agree</span> or{' '}
            <span className="font-semibold text-[#df5333]">Disagree</span>, pick how sure you are
            from <strong>1 to 5</strong>, then click <strong>Next</strong>.
          </p>
        </div>

        <p className="mt-4 text-[13px] text-[#6d7d81]">
          After the 3 practice cases, the 15 study cases will start automatically in three sets of
          5, with a short check-in after each set.
        </p>

        <div className="mt-7 flex justify-end border-t border-[#eef2f3] pt-5">
          <button
            type="button"
            disabled={loading}
            onClick={onStart}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md bg-[#0c7c73] px-6 py-2.5 text-[14.5px] font-semibold text-white transition-all hover:bg-[#09615a] disabled:opacity-60 sm:w-auto"
          >
            {loading ? 'Loading…' : 'Start practice'}
            {!loading && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
