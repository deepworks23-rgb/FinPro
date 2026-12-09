import { useMemo } from 'react';

interface FestiveEffectsProps {
  enabled: boolean;
}

interface FlakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
}

/**
 * Lightweight, non-blocking festive snowfall overlay (SVG + CSS).
 * Respects reduced-motion preferences and never intercepts pointer events.
 */
export function FestiveEffects({ enabled }: FestiveEffectsProps) {
  const flakes = useMemo<FlakeSpec[]>(
    () => [
      { id: 1, leftPct: 6, sizePx: 12, durationSec: 11, delaySec: 0, opacity: 0.38 },
      { id: 2, leftPct: 14, sizePx: 9, durationSec: 14, delaySec: 2.2, opacity: 0.28 },
      { id: 3, leftPct: 23, sizePx: 13, durationSec: 12.5, delaySec: 1.1, opacity: 0.34 },
      { id: 4, leftPct: 34, sizePx: 10, durationSec: 15, delaySec: 4.5, opacity: 0.25 },
      { id: 5, leftPct: 45, sizePx: 14, durationSec: 10.5, delaySec: 0.8, opacity: 0.36 },
      { id: 6, leftPct: 57, sizePx: 9, durationSec: 13.5, delaySec: 3.1, opacity: 0.26 },
      { id: 7, leftPct: 68, sizePx: 12, durationSec: 11.8, delaySec: 1.7, opacity: 0.32 },
      { id: 8, leftPct: 78, sizePx: 10, durationSec: 14.5, delaySec: 5.0, opacity: 0.28 },
      { id: 9, leftPct: 87, sizePx: 13, durationSec: 12.2, delaySec: 2.6, opacity: 0.34 },
      { id: 10, leftPct: 94, sizePx: 11, durationSec: 13.0, delaySec: 0.4, opacity: 0.3 },
    ],
    []
  );

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[55] overflow-hidden select-none motion-reduce:hidden"
    >
      <style>{`
        @keyframes fintrack-snowfall {
          0% { transform: translate3d(0, -24px, 0) rotate(0deg); }
          50% { transform: translate3d(14px, 50vh, 0) rotate(120deg); }
          100% { transform: translate3d(-10px, 105vh, 0) rotate(240deg); }
        }
      `}</style>
      {flakes.map((f) => (
        <svg
          key={f.id}
          className="absolute -top-6 text-primary/45"
          fill="none"
          height={f.sizePx}
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.6"
          style={{
            left: `${f.leftPct}%`,
            opacity: f.opacity,
            animation: `fintrack-snowfall ${f.durationSec}s linear ${f.delaySec}s infinite`,
          }}
          viewBox="0 0 24 24"
          width={f.sizePx}
        >
          <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
        </svg>
      ))}
    </div>
  );
}

export function FestiveBadge({ label = 'Boas Festas' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-[10.5px] font-bold">
      <svg
        aria-hidden="true"
        className="w-3 h-3 text-rose-700 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" />
      </svg>
      <span>{label}</span>
    </span>
  );
}
