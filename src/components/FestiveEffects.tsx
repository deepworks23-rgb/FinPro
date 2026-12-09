import { useId, useMemo } from 'react';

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

/**
 * Decorative pine garland with twinkling lights, baubles, and mini gift boxes
 * anchored cleanly to the bottom border of <header>. Non-interactive (pointer-events-none).
 */
export function FestiveHeaderGarland({ enabled }: { enabled: boolean }) {
  const rawPatternId = useId();
  const patternId = `fintrack-garland-${rawPatternId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute left-0 right-0 -bottom-[21px] h-[22px] overflow-hidden z-30"
    >
      <style>{`
        @keyframes fintrack-twinkle-a {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.35; transform: scale(0.88); }
        }
        @keyframes fintrack-twinkle-b {
          0%, 100% { opacity: 0.4; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.06); }
        }
        .fintrack-bulb-a {
          transform-box: fill-box;
          transform-origin: center;
          animation: fintrack-twinkle-a 1.9s ease-in-out infinite;
        }
        .fintrack-bulb-b {
          transform-box: fill-box;
          transform-origin: center;
          animation: fintrack-twinkle-b 2.2s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .fintrack-bulb-a, .fintrack-bulb-b { animation: none; }
        }
      `}</style>
      <svg className="w-full h-[22px] block" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern height="22" id={patternId} patternUnits="userSpaceOnUse" width="180">
            {/* Pine garland swag */}
            <path
              d="M0 2 Q 22 10 45 4 Q 68 10 90 4 Q 112 10 135 4 Q 158 10 180 2"
              fill="none"
              stroke="#15803d"
              strokeLinecap="round"
              strokeWidth="4.5"
            />
            <path
              d="M0 3 Q 22 11 45 5 Q 68 11 90 5 Q 112 11 135 5 Q 158 11 180 3"
              fill="none"
              stroke="#22c55e"
              strokeDasharray="3 5"
              strokeLinecap="round"
              strokeWidth="2.4"
            />

            {/* Mini pine needles */}
            <path d="M14 5 L11 10 M24 7 L24 12 M34 6 L37 11 M58 6 L55 11 M70 7 L70 12 M104 6 L101 11 M116 7 L116 12 M148 6 L145 11 M162 7 L165 11" stroke="#166534" strokeLinecap="round" strokeWidth="1.4" />

            {/* Twinkling Christmas lights */}
            <g className="fintrack-bulb-a">
              <circle cx="18" cy="11" fill="#ef4444" opacity="0.28" r="5" />
              <circle cx="18" cy="11" fill="#ef4444" r="2.7" />
              <circle cx="108" cy="11" fill="#3b82f6" opacity="0.28" r="5" />
              <circle cx="108" cy="11" fill="#3b82f6" r="2.7" />
            </g>
            <g className="fintrack-bulb-b">
              <circle cx="63" cy="11" fill="#f59e0b" opacity="0.3" r="5" />
              <circle cx="63" cy="11" fill="#fbbf24" r="2.7" />
              <circle cx="153" cy="11" fill="#10b981" opacity="0.28" r="5" />
              <circle cx="153" cy="11" fill="#10b981" r="2.7" />
            </g>

            {/* Shiny baubles */}
            <line stroke="#94a3b8" strokeWidth="1" x1="39" x2="39" y1="5" y2="9" />
            <circle cx="39" cy="13" fill="#dc2626" r="4" />
            <circle cx="37.8" cy="11.8" fill="#fecaca" r="1.1" />

            <line stroke="#94a3b8" strokeWidth="1" x1="129" x2="129" y1="5" y2="9" />
            <circle cx="129" cy="13" fill="#eab308" r="4" />
            <circle cx="127.8" cy="11.8" fill="#fef9c3" r="1.1" />

            {/* Mini gift box 1 (red + gold ribbon) */}
            <line stroke="#94a3b8" strokeWidth="1" x1="86" x2="86" y1="4" y2="8" />
            <rect fill="#dc2626" height="9" rx="1.5" width="10" x="81" y="9" />
            <rect fill="#fbbf24" height="9" width="2.2" x="84.9" y="9" />
            <rect fill="#fbbf24" height="2" width="10" x="81" y="12.5" />
            <path d="M86 9 C84 6.5, 81.5 7.5, 84.5 9 M86 9 C88 6.5, 90.5 7.5, 87.5 9" fill="none" stroke="#fbbf24" strokeLinecap="round" strokeWidth="1.3" />

            {/* Mini gift box 2 (emerald/blue + gold ribbon) */}
            <line stroke="#94a3b8" strokeWidth="1" x1="170" x2="170" y1="3" y2="8" />
            <rect fill="#1d4ed8" height="9" rx="1.5" width="10" x="165" y="9" />
            <rect fill="#fbbf24" height="9" width="2.2" x="168.9" y="9" />
            <rect fill="#fbbf24" height="2" width="10" x="165" y="12.5" />
            <path d="M170 9 C168 6.5, 165.5 7.5, 168.5 9 M170 9 C172 6.5, 174.5 7.5, 171.5 9" fill="none" stroke="#fbbf24" strokeLinecap="round" strokeWidth="1.3" />
          </pattern>
        </defs>
        <rect fill={`url(#${patternId})`} height="22" width="100%" />
      </svg>
    </div>
  );
}
