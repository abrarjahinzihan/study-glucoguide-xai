import { ChevronRight } from 'lucide-react';
import { LayoutPreview } from '../components/LayoutPreview';
import { StudyHeader } from '../components/StudyHeader';
import type { SectionIntro } from '../types';

interface SectionIntroPageProps {
  participantId: string;
  sectionIntro: SectionIntro;
  loading: boolean;
  onStart: () => void;
  error?: string | null;
}

export function SectionIntroPage({
  participantId,
  sectionIntro,
  loading,
  onStart,
  error,
}: SectionIntroPageProps) {
  return (
    <div className="mx-auto w-full max-w-[740px] overflow-hidden rounded-xl border border-[#dce4e6] bg-white shadow-[0_2px_12px_rgba(16,42,46,0.06)]">
      <StudyHeader
        centerLabel={`Section ${sectionIntro.blockNumber} of 3 (${sectionIntro.caseRange})`}
        participantId={participantId}
      />

      <div className="p-4 sm:p-8">
        <div className="mb-2 inline-flex items-center rounded-full bg-[#eaf5f4] px-3 py-1 text-[12px] font-semibold text-[#0c7c73]">
          {sectionIntro.caseRange}
        </div>

        <h1 className="mt-1 text-xl font-bold text-[#1c2b2d] sm:text-2xl">
          Section {sectionIntro.blockNumber} of 3
        </h1>

        <p className="mt-2.5 text-[15px] leading-relaxed text-[#47595d]">
          {sectionIntro.description}
        </p>

        <div className="mt-5 flex justify-center rounded-xl border border-[#e0e8ea] bg-[#fafcfc] p-4 sm:p-5">
          <LayoutPreview layoutKind={sectionIntro.layoutKind} size="md" />
        </div>

        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>
        )}

        <div className="mt-6 flex justify-end border-t border-[#eef2f3] pt-5">
          <button
            type="button"
            disabled={loading}
            onClick={onStart}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md bg-[#0c7c73] px-6 py-2.5 text-[14.5px] font-semibold text-white transition-all hover:bg-[#09615a] disabled:opacity-60 sm:w-auto"
          >
            {loading ? 'Loading…' : `Start section ${sectionIntro.blockNumber}`}
            {!loading && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
