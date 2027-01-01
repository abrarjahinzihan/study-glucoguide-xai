import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LayoutPreview } from '../components/LayoutPreview';
import { StudyHeader } from '../components/StudyHeader';
import { LAYOUT_META_LIST } from '../layouts';

interface PracticeIntroPageProps {
  participantId: string;
  loading: boolean;
  onStart: () => void;
  onBack?: () => void;
}

export function PracticeIntroPage({
  participantId,
  loading,
  onStart,
  onBack,
}: PracticeIntroPageProps) {
  return (
    <div className="mx-auto w-full max-w-[980px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader centerLabel="Screen guide" participantId={participantId} />

      <div className="p-4 sm:p-8">
        <h1 className="text-xl font-bold text-[#1c2b2d] sm:text-2xl">
          The three screens you will see
        </h1>

        <p className="mt-2 text-[14.5px] leading-relaxed text-[#47595d]">
          You will review 15 cases in 3 parts of 5. Each part uses one of these screens. The
          coloured bar at the top of each case tells you which screen you are using.
        </p>

        {/* Three layouts side by side with equal size (fixed order: BLUE, GREEN, PURPLE) */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {LAYOUT_META_LIST.map((meta) => (
            <div
              key={meta.version}
              className="flex flex-col rounded-xl border p-3.5"
              style={{
                borderColor: meta.borderColor,
                backgroundColor: meta.softBg,
              }}
            >
              <div
                className="mb-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-bold text-white"
                style={{ backgroundColor: meta.barBg }}
              >
                {meta.badgeLabel}
              </div>

              <div className="mb-3 flex justify-center">
                <LayoutPreview layoutKind={meta.layoutKind} size="sm" />
              </div>

              <p className="text-[13.5px] leading-snug text-[#2c3d40]">{meta.description}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-2 rounded-lg bg-[#eff4f4] p-4 text-[14px] text-[#2c3d40]">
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
            from <strong>1 to 5</strong>, then click <strong>Save and next</strong>.
          </p>
        </div>

        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#eef2f3] pt-5 sm:flex-row sm:items-center sm:justify-between">
          {onBack ? (
            <button
              type="button"
              disabled={loading}
              onClick={onBack}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-[#c5d0d3] bg-white px-5 py-2.5 text-[14px] font-semibold text-[#283a3d] transition-all hover:border-[#0c7c73] hover:text-[#0c7c73] disabled:opacity-50 sm:w-auto"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            disabled={loading}
            onClick={onStart}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md bg-[#0c7c73] px-6 py-2.5 text-[14.5px] font-semibold text-white transition-all hover:bg-[#09615a] disabled:opacity-60 sm:w-auto"
          >
            {loading ? 'Loading…' : 'Start the cases'}
            {!loading && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
