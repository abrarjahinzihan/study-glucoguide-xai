import { getLayoutMeta } from '../layouts';
import type { LayoutKind } from '../types';

interface LayoutPreviewProps {
  layoutKind: LayoutKind;
  size?: 'sm' | 'md';
}

/**
 * Miniature layout screenshot matching the actual case screen
 * (no Version A/B/C label is ever shown).
 */
export function LayoutPreview({ layoutKind, size = 'md' }: LayoutPreviewProps) {
  const showWhy = layoutKind === 'alert_why' || layoutKind === 'alert_why_evidence';
  const showEvidence = layoutKind === 'alert_why_evidence';
  const isSmall = size === 'sm';
  const meta = getLayoutMeta(layoutKind);

  return (
    <div
      className={`overflow-hidden rounded-lg border bg-white shadow-sm select-none ${
        isSmall ? 'w-full max-w-[230px]' : 'w-full max-w-[440px]'
      }`}
      style={{ borderColor: meta.borderColor }}
      aria-hidden="true"
    >
      {/* Coloured top bar */}
      <div
        className={`font-semibold text-white ${
          isSmall ? 'px-2 py-1 text-[7.5px]' : 'px-3 py-1.5 text-[10px]'
        }`}
        style={{ backgroundColor: meta.barBg }}
      >
        {meta.badgeLabel}
      </div>

      <div className={isSmall ? 'p-2' : 'p-3'}>
        {/* Top alert banner */}
        <div
          className={`flex items-center justify-between rounded bg-[#eaf5f4] ${
            isSmall ? 'mb-1.5 px-2 py-1 text-[8px]' : 'mb-2.5 px-2.5 py-1.5 text-[10.5px]'
          }`}
        >
          <span className="font-bold text-[#0c7c73]">Patient XX · 17:20</span>
          <span className="font-medium text-[#1f3033]">
            Risk: <strong className="text-[#df5333]">about 55%</strong>
          </span>
        </div>

      {/* Main area: Chart + optional right column */}
      <div
        className={`grid gap-2 ${
          showWhy ? 'grid-cols-[1.35fr_1fr] items-stretch' : 'grid-cols-1'
        }`}
      >
        {/* Mini SVG glucose chart */}
        <div className="flex flex-col justify-between rounded border border-[#eef2f3] bg-[#fafcfc] p-1.5">
          <svg viewBox="0 0 180 86" className="h-auto w-full">
            {/* Y-axis & X-axis */}
            <line x1="16" y1="8" x2="16" y2="74" stroke="#9eb0b4" strokeWidth="1" />
            <line x1="16" y1="74" x2="172" y2="74" stroke="#9eb0b4" strokeWidth="1" />
            {/* 180 mg/dL red threshold */}
            <line
              x1="16"
              y1="26"
              x2="172"
              y2="26"
              stroke="#df5333"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Glucose curve */}
            <path
              d="M 18 66 L 44 62 L 70 57 L 96 53 L 122 51 L 146 42 L 169 34"
              fill="none"
              stroke="#0c7c73"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x="169" y="83" textAnchor="end" fontSize="7.5" fill="#5d6f73">
              now
            </text>
          </svg>
        </div>

        {/* Right-hand panels */}
        {showWhy && (
          <div className="flex flex-col gap-1.5">
            <div
              className={`rounded bg-[#eff4f4] ${
                isSmall ? 'p-1.5 text-[7px]' : 'p-2 text-[9px]'
              }`}
            >
              <div className="mb-0.5 font-bold text-[#1c2b2d]">Why the AI gave this risk</div>
              <div className="space-y-0.5 text-[#3a4b4f]">
                <div>↑ Glucose trend, 15 min</div>
                <div>↑ Glucose variability</div>
                <div>↓ Current glucose level</div>
              </div>
            </div>

            {showEvidence && (
              <>
                <div
                  className={`rounded bg-[#eff4f4] ${
                    isSmall ? 'p-1.5 text-[7px]' : 'p-2 text-[9px]'
                  }`}
                >
                  <div className="font-bold text-[#1c2b2d]">Usual days</div>
                  <div className="text-[#47595d]">Usually ~110 · 4/12 days &gt;180</div>
                </div>
                <div
                  className={`rounded bg-[#eff4f4] ${
                    isSmall ? 'p-1.5 text-[7px]' : 'p-2 text-[9px]'
                  }`}
                >
                  <div className="font-bold text-[#1c2b2d]">Track record</div>
                  <div className="text-[#47595d]">About 6 in 10 alerts right</div>
                </div>
                <div
                  className={`rounded bg-[#eff4f4] ${
                    isSmall ? 'p-1.5 text-[7px]' : 'p-2 text-[9px]'
                  }`}
                >
                  <div className="font-bold text-[#1c2b2d]">What the data cannot tell</div>
                  <div className="text-[#47595d]">Sleep not recorded</div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom buttons preview */}
      <div className={`flex items-center justify-between ${isSmall ? 'mt-1.5 gap-1' : 'mt-2.5 gap-2'}`}>
        <div className="flex gap-1">
          <span
            className={`rounded bg-[#0c7c73] font-semibold text-white ${
              isSmall ? 'px-1.5 py-0.5 text-[7px]' : 'px-2.5 py-1 text-[9px]'
            }`}
          >
            Agree
          </span>
          <span
            className={`rounded bg-[#df5333] font-semibold text-white ${
              isSmall ? 'px-1.5 py-0.5 text-[7px]' : 'px-2.5 py-1 text-[9px]'
            }`}
          >
            Disagree
          </span>
        </div>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              className={`flex items-center justify-center rounded-full border border-[#8ea0a4] text-[#4d5f63] ${
                isSmall ? 'h-3 w-3 text-[6.5px]' : 'h-4 w-4 text-[8px]'
              }`}
            >
              {n}
            </span>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}
