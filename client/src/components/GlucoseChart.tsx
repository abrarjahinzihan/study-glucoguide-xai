import { useState } from 'react';
import type { GlucosePoint } from '../types';

interface GlucoseChartProps {
  data: GlucosePoint[];
  compact?: boolean;
}

const Y_MIN = 0;
const Y_MAX = 250;
const Y_TICKS = [0, 50, 100, 150, 200, 250];
const HIGH_LIMIT = 180;

export function GlucoseChart({ data, compact = false }: GlucoseChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = compact ? 520 : 620;
  const height = compact ? 275 : 285;
  const padTop = 26;
  const padRight = 22;
  const padBottom = 48;
  const padLeft = 44;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const xAt = (idx: number) => {
    if (data.length <= 1) return padLeft;
    return padLeft + (idx / (data.length - 1)) * innerW;
  };

  const yAt = (val: number) => {
    const clamped = Math.max(Y_MIN, Math.min(Y_MAX, val));
    return padTop + innerH - ((clamped - Y_MIN) / (Y_MAX - Y_MIN)) * innerH;
  };

  const linePath = data
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(pt.glucose).toFixed(1)}`)
    .join(' ');

  const highLimitY = yAt(HIGH_LIMIT);

  // Pick 4 clean ticks spanning the 90-min window (start, 30m, 60m, now)
  const xTickIndices: number[] = [];
  if (data.length > 0) {
    const last = data.length - 1;
    const candidates = [0, Math.round(last / 3), Math.round((last * 2) / 3), last];
    for (const idx of candidates) {
      if (!xTickIndices.includes(idx)) xTickIndices.push(idx);
    }
  }

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="flex flex-col items-center">
      <div className="mb-1 text-[13.5px] font-medium text-[#2c3d40]">
        Last 90 minutes (future hidden)
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Glucose readings for the last 90 minutes before the alert"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Subtle horizontal reference gridlines */}
          {Y_TICKS.map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                {tick !== 0 && (
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke="var(--chart-grid)"
                    strokeWidth={1}
                  />
                )}
                <line
                  x1={padLeft - 5}
                  x2={padLeft}
                  y1={y}
                  y2={y}
                  stroke="var(--chart-axis)"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="12.5"
                  fill="var(--chart-label)"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line
            x1={padLeft}
            x2={padLeft}
            y1={padTop}
            y2={padTop + innerH}
            stroke="var(--chart-axis)"
            strokeWidth={1.1}
          />
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={padTop + innerH}
            y2={padTop + innerH}
            stroke="var(--chart-axis)"
            strokeWidth={1.1}
          />

          {/* X-axis ticks */}
          {xTickIndices.map((idx) => {
            const x = xAt(idx);
            const isNow = idx === data.length - 1;
            return (
              <g key={idx}>
                <line
                  x1={x}
                  x2={x}
                  y1={padTop + innerH}
                  y2={padTop + innerH + 5}
                  stroke="var(--chart-axis)"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={padTop + innerH + 21}
                  textAnchor={idx === 0 ? 'start' : isNow ? 'end' : 'middle'}
                  fontSize="12.5"
                  fill="var(--chart-label)"
                  fontWeight={isNow ? 600 : 400}
                >
                  {data[idx].time}
                </text>
                {isNow && (
                  <text
                    x={x}
                    y={padTop + innerH + 36}
                    textAnchor="end"
                    fontSize="11.5"
                    fill="var(--text-subtle)"
                  >
                    now
                  </text>
                )}
              </g>
            );
          })}

          {/* High limit 180 line */}
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={highLimitY}
            y2={highLimitY}
            stroke="#df5333"
            strokeWidth={2.4}
            strokeLinecap="round"
          />

          {/* Glucose curve */}
          {data.length > 0 && (
            <path
              d={linePath}
              fill="none"
              stroke="#0c7c73"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Hover vertical guideline and dot */}
          {hovered !== null && hoveredIdx !== null && (
            <g>
              <line
                x1={xAt(hoveredIdx)}
                x2={xAt(hoveredIdx)}
                y1={padTop}
                y2={padTop + innerH}
                stroke="#0c7c73"
                strokeWidth={1}
                strokeDasharray="3 3"
                opacity={0.45}
              />
              <circle
                cx={xAt(hoveredIdx)}
                cy={yAt(hovered.glucose)}
                r={4.5}
                fill="#0c7c73"
                stroke="#ffffff"
                strokeWidth={2}
              />
            </g>
          )}

          {/* Invisible hit zones for smooth mouse & touch inspection */}
          {data.map((pt, idx) => {
            const x = xAt(idx);
            const stepW = data.length > 1 ? innerW / (data.length - 1) : innerW;
            return (
              <rect
                key={`${pt.time}-${idx}`}
                x={Math.max(padLeft, x - stepW / 2)}
                y={padTop}
                width={stepW}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(idx)}
                onTouchStart={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx((prev) => (prev === idx ? null : idx))}
              />
            );
          })}
        </svg>

        {/* Subtle tooltip */}
        {hovered !== null && hoveredIdx !== null && (
          <div
            className="pointer-events-none absolute top-1 rounded-md border border-[#d6e0e2] bg-white/95 px-2.5 py-1 text-[12px] text-[#1c2b2d] shadow-sm"
            style={{
              left: `${Math.min(Math.max((xAt(hoveredIdx) / width) * 100, 12), 82)}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <span className="font-semibold text-[#0c7c73]">{hovered.glucose} mg/dL</span>
            <span className="ml-1.5 text-[#6d7d81]">at {hovered.time}</span>
          </div>
        )}
      </div>

      {/* Legend matching PDF screenshot */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-6 text-[12.5px] text-[#3a4b4f]">
        <div className="flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-6 rounded bg-[#0c7c73]" />
          <span>Glucose (mg/dL)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-[2.5px] w-6 rounded bg-[#df5333]" />
          <span>High limit 180</span>
        </div>
      </div>
    </div>
  );
}
