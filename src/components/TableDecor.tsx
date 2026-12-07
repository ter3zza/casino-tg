import React from 'react';

export function ChipStack({ amount, size = 'md' }: { amount: number; size?: 'sm' | 'md' | 'lg' }) {
  if (amount <= 0) return null;
  const count = amount >= 1000 ? 5 : amount >= 400 ? 4 : amount >= 150 ? 3 : amount >= 50 ? 2 : 1;
  const palette = [
    { face: '#EF4444', edge: '#991B1B', stripe: '#FCA5A5' },
    { face: '#3B82F6', edge: '#1E40AF', stripe: '#93C5FD' },
    { face: '#10B981', edge: '#065F46', stripe: '#6EE7B7' },
    { face: '#F59E0B', edge: '#92400E', stripe: '#FDE68A' },
    { face: '#A855F7', edge: '#581C87', stripe: '#E9D5FF' },
  ];

  const w = size === 'sm' ? 18 : size === 'lg' ? 28 : 22;
  const h = size === 'sm' ? 11 : size === 'lg' ? 15 : 13;
  const step = size === 'sm' ? 3 : size === 'lg' ? 4.5 : 3.5;
  const svgH = h + (count - 1) * step + 4;

  return (
    <svg
      width={w}
      height={svgH}
      viewBox={`0 0 ${w} ${svgH}`}
      className="shrink-0 drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => {
        const y = svgH - h / 2 - 2 - i * step;
        const c = palette[i % palette.length];
        return (
          <g key={i}>
            <ellipse cx={w / 2} cy={y + 2.2} rx={w / 2 - 1} ry={h / 2 - 1} fill={c.edge} />
            <ellipse
              cx={w / 2}
              cy={y}
              rx={w / 2 - 1}
              ry={h / 2 - 1}
              fill={c.face}
              stroke={c.stripe}
              strokeWidth="1.2"
              strokeDasharray="3 2.5"
            />
            <ellipse
              cx={w / 2}
              cy={y}
              rx={w / 4}
              ry={h / 4}
              fill="none"
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="0.9"
            />
          </g>
        );
      })}
    </svg>
  );
}

export function DealerPuck() {
  return (
    <span
      title="Дилер"
      className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-gradient-to-b from-white to-slate-200 text-slate-950 font-mono-num text-[10px] font-black border border-amber-400 shadow-[0_2px_0_#94A3B8,0_3px_6px_rgba(0,0,0,0.4)] shrink-0"
    >
      D
    </span>
  );
}

export function DeckShoe({ count }: { count?: number }) {
  return (
    <div className="relative w-11 h-16 shrink-0 select-none" aria-hidden="true">
      <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-xl bg-indigo-950 border border-amber-300/30" />
      <div className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-xl bg-indigo-900 border border-amber-300/40" />
      <div
        className="relative w-full h-full rounded-xl bg-gradient-to-br from-indigo-700 via-violet-800 to-slate-900 border-2 border-amber-300/60 shadow-md flex items-center justify-center"
        style={{
          backgroundImage:
            'radial-gradient(circle at 2px 2px, rgba(251,191,36,0.28) 1.5px, transparent 0)',
          backgroundSize: '6px 6px',
        }}
      >
        {typeof count === 'number' ? (
          <span className="px-1.5 py-0.5 rounded-md bg-black/60 text-amber-200 font-mono-num text-[11px] font-bold">
            {count}
          </span>
        ) : (
          <span className="text-amber-300/80 text-xs font-display font-bold">LR</span>
        )}
      </div>
    </div>
  );
}

export function FeltSpotlight({ crestLabel }: { crestLabel?: string }) {
  return (
    <>
      {/* Overhead warm radial light & subtle weave */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 50% 42%, rgba(255,255,255,0.08) 0%, transparent 72%)',
        }}
      />
      {/* Subtle brass inner pinstripe rail */}
      <div className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-[22px] border border-amber-300/18" />
      {crestLabel && (
        <div className="pointer-events-none select-none text-[11px] tracking-[0.22em] uppercase font-display font-bold text-white/14">
          {crestLabel}
        </div>
      )}
    </>
  );
}
