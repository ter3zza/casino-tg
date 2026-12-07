import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Flame, Play, Repeat, Sparkles, X } from 'lucide-react';
import type { SlotMachineTheme, SlotWinLine } from '../types/club.ts';
import { useClub } from '../context/ClubContext.tsx';
import { playTone } from '../lib/sound.ts';
import { triggerHaptic } from '../lib/telegram.ts';
import { SLOT_PAYLINE_DIVISOR } from '../../server/slots.ts';

function SlotSymbolArt({ id }: { id: string }) {
  switch (id) {
    case 'cherry':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <path d="M34 14 C36 22, 24 30, 20 38" stroke="#4ADE80" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M34 14 C40 22, 46 30, 44 38" stroke="#22C55E" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="38" cy="14" rx="8" ry="4" fill="#4ADE80" transform="rotate(-18 38 14)" />
          <circle cx="20" cy="43" r="12" fill="#F43F5E" stroke="#881337" strokeWidth="2.5" />
          <circle cx="43" cy="45" r="12" fill="#E11D48" stroke="#881337" strokeWidth="2.5" />
          <circle cx="16" cy="39" r="3.5" fill="#FDA4AF" />
          <circle cx="39" cy="41" r="3.5" fill="#FDA4AF" />
        </svg>
      );
    case 'lemon':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <ellipse cx="32" cy="34" rx="20" ry="15" fill="#FACC15" stroke="#A16207" strokeWidth="2.5" transform="rotate(-20 32 34)" />
          <ellipse cx="26" cy="28" rx="7" ry="3.5" fill="#FEF08A" transform="rotate(-20 26 28)" />
          <ellipse cx="44" cy="16" rx="7" ry="4" fill="#4ADE80" transform="rotate(25 44 16)" />
        </svg>
      );
    case 'melon':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <path d="M12 28 A20 20 0 0 0 52 28 Z" fill="#16A34A" stroke="#14532D" strokeWidth="2.5" />
          <path d="M16 28 A16 16 0 0 0 48 28 Z" fill="#F43F5E" />
          <circle cx="25" cy="34" r="1.8" fill="#0F172A" />
          <circle cx="32" cy="38" r="1.8" fill="#0F172A" />
          <circle cx="39" cy="34" r="1.8" fill="#0F172A" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <path d="M32 10 C20 10, 18 24, 16 38 L12 45 L52 45 L48 38 C46 24, 44 10, 32 10 Z" fill="#FBBF24" stroke="#92400E" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="32" cy="48" r="5" fill="#D97706" stroke="#78350F" strokeWidth="2" />
          <path d="M25 18 C23 23, 22 29, 21 35" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'star':
    case 'nova':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <polygon
            points="32,8 39,23 55,25 43,36 46,52 32,44 18,52 21,36 9,25 25,23"
            fill={id === 'nova' ? '#38BDF8' : '#FDE047'}
            stroke={id === 'nova' ? '#1E3A8A' : '#B45309'}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="32" r="5" fill="#FFFFFF" opacity="0.7" />
        </svg>
      );
    case 'seven':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <rect x="8" y="10" width="48" height="44" rx="12" fill="#EF4444" stroke="#FEF08A" strokeWidth="3" />
          <text x="32" y="42" textAnchor="middle" fill="#FFFFFF" fontSize="30" fontWeight="900" fontFamily="Rubik, sans-serif">
            7
          </text>
        </svg>
      );
    case 'clover':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <circle cx="24" cy="24" r="10" fill="#22C55E" stroke="#14532D" strokeWidth="2.2" />
          <circle cx="40" cy="24" r="10" fill="#22C55E" stroke="#14532D" strokeWidth="2.2" />
          <circle cx="24" cy="38" r="10" fill="#16A34A" stroke="#14532D" strokeWidth="2.2" />
          <circle cx="40" cy="38" r="10" fill="#16A34A" stroke="#14532D" strokeWidth="2.2" />
          <path d="M32 36 L34 54" stroke="#4ADE80" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'coin':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <circle cx="32" cy="32" r="20" fill="#FBBF24" stroke="#92400E" strokeWidth="3" />
          <circle cx="32" cy="32" r="13" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.5" />
          <text x="32" y="38" textAnchor="middle" fill="#FFFBEB" fontSize="18" fontWeight="900" fontFamily="JetBrains Mono, monospace">
            $
          </text>
        </svg>
      );
    case 'bar':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <rect x="7" y="18" width="50" height="28" rx="9" fill="#0F172A" stroke="#FBBF24" strokeWidth="3" />
          <text x="32" y="38" textAnchor="middle" fill="#FDE68A" fontSize="16" fontWeight="900" fontFamily="Rubik, sans-serif">
            BAR
          </text>
        </svg>
      );
    case 'diamond':
    case 'crystal':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <polygon
            points="18,16 46,16 56,28 32,54 8,28"
            fill={id === 'crystal' ? '#A855F7' : '#22D3EE'}
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polyline points="8,28 56,28" stroke="rgba(255,255,255,0.65)" strokeWidth="2" />
          <polyline points="24,16 32,54 40,16" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.8" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <polygon points="10,46 12,20 24,32 32,14 40,32 52,20 54,46" fill="#FBBF24" stroke="#92400E" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="10" y="45" width="44" height="7" rx="3" fill="#D97706" />
          <circle cx="32" cy="14" r="3.5" fill="#F43F5E" />
          <circle cx="12" cy="20" r="3" fill="#38BDF8" />
          <circle cx="52" cy="20" r="3" fill="#38BDF8" />
        </svg>
      );
    case 'jade':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <circle cx="32" cy="32" r="19" fill="#10B981" stroke="#FDE68A" strokeWidth="3" />
          <circle cx="32" cy="32" r="7" fill="#064E3B" stroke="#FDE68A" strokeWidth="2" />
        </svg>
      );
    case 'lantern':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <rect x="24" y="10" width="16" height="6" rx="2" fill="#FBBF24" />
          <ellipse cx="32" cy="32" rx="16" ry="18" fill="#EF4444" stroke="#FBBF24" strokeWidth="2.5" />
          <line x1="32" y1="14" x2="32" y2="50" stroke="#FCA5A5" strokeWidth="2" />
          <rect x="25" y="48" width="14" height="5" rx="2" fill="#FBBF24" />
        </svg>
      );
    case 'fan':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <path d="M10 38 A24 24 0 0 1 54 38 L32 48 Z" fill="#FB7185" stroke="#FEF08A" strokeWidth="2.5" />
          <line x1="32" y1="48" x2="22" y2="18" stroke="#FEF08A" strokeWidth="1.6" />
          <line x1="32" y1="48" x2="32" y2="14" stroke="#FEF08A" strokeWidth="1.6" />
          <line x1="32" y1="48" x2="42" y2="18" stroke="#FEF08A" strokeWidth="1.6" />
        </svg>
      );
    case 'egg':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <ellipse cx="32" cy="33" rx="16" ry="21" fill="#F97316" stroke="#FDE68A" strokeWidth="2.5" />
          <path d="M20 28 L28 33 L36 27 L44 33" fill="none" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'pearl':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <path d="M10 38 C12 20, 52 20, 54 38 Z" fill="#EC4899" stroke="#FDE68A" strokeWidth="2.5" />
          <circle cx="32" cy="36" r="10" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="29" cy="33" r="3" fill="#FFFFFF" />
        </svg>
      );
    case 'dragon':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <circle cx="32" cy="32" r="21" fill="#991B1B" stroke="#FBBF24" strokeWidth="3" />
          <path d="M20 38 C20 22, 36 16, 44 24 C40 27, 36 27, 35 31 C40 31, 44 36, 42 44 C34 48, 22 44, 20 38 Z" fill="#FBBF24" />
          <circle cx="35" cy="24" r="2.2" fill="#0F172A" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <polygon points="36,8 16,35 30,35 26,56 48,27 34,27" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case 'planet':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <circle cx="32" cy="32" r="14" fill="#A855F7" stroke="#E9D5FF" strokeWidth="2" />
          <ellipse cx="32" cy="32" rx="26" ry="7" fill="none" stroke="#FDE047" strokeWidth="3.5" transform="rotate(-22 32 32)" />
        </svg>
      );
    case 'rocket':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <path d="M32 10 C42 20, 44 36, 38 46 L26 46 C20 36, 22 20, 32 10 Z" fill="#F8FAFC" stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx="32" cy="28" r="5" fill="#38BDF8" />
          <polygon points="26,46 32,57 38,46" fill="#F97316" />
        </svg>
      );
    case 'ufo':
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10 drop-shadow-md" aria-hidden="true">
          <ellipse cx="32" cy="28" rx="13" ry="10" fill="#67E8F9" />
          <ellipse cx="32" cy="35" rx="24" ry="8" fill="#6366F1" stroke="#E0E7FF" strokeWidth="2" />
          <circle cx="20" cy="35" r="2.2" fill="#FDE047" />
          <circle cx="32" cy="37" r="2.2" fill="#FDE047" />
          <circle cx="44" cy="35" r="2.2" fill="#FDE047" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="w-7 h-7 sm:w-10 sm:h-10" aria-hidden="true">
          <circle cx="32" cy="32" r="18" fill="#FBBF24" />
        </svg>
      );
  }
}

const MACHINE_CABINET_STYLE: Record<SlotMachineTheme, { frame: string; reelBg: string; badge: string; heroSymbol: string }> = {
  fruit: {
    frame: 'from-rose-900 via-orange-950 to-slate-950 border-amber-400/50',
    reelBg: 'bg-gradient-to-b from-amber-950/85 via-orange-950/90 to-rose-950/90',
    badge: 'bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950',
    heroSymbol: 'seven',
  },
  royal: {
    frame: 'from-emerald-900 via-teal-950 to-slate-950 border-emerald-400/50',
    reelBg: 'bg-gradient-to-b from-emerald-950/90 via-teal-950/90 to-slate-950/95',
    badge: 'bg-gradient-to-r from-emerald-400 to-amber-300 text-slate-950',
    heroSymbol: 'crown',
  },
  dragon: {
    frame: 'from-red-950 via-rose-950 to-slate-950 border-amber-400/55',
    reelBg: 'bg-gradient-to-b from-red-950/90 via-stone-950/95 to-red-950/90',
    badge: 'bg-gradient-to-r from-red-500 to-amber-400 text-white',
    heroSymbol: 'dragon',
  },
  cosmic: {
    frame: 'from-indigo-950 via-violet-950 to-slate-950 border-fuchsia-400/50',
    reelBg: 'bg-gradient-to-b from-indigo-950/90 via-purple-950/90 to-slate-950/95',
    badge: 'bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-950',
    heroSymbol: 'ufo',
  },
};

export function SlotsView() {
  const { profile, slotMachines, spinSlots, notifyWin } = useClub();
  const [selectedId, setSelectedId] = useState<SlotMachineTheme>('fruit');
  const [bet, setBet] = useState(100);
  const [spinningCols, setSpinningCols] = useState<boolean[]>([false, false, false, false, false]);
  const [grid, setGrid] = useState<string[][]>([
    ['cherry', 'seven', 'lemon'],
    ['lemon', 'seven', 'melon'],
    ['bell', 'seven', 'star'],
    ['cherry', 'bell', 'melon'],
    ['star', 'cherry', 'seven'],
  ]);
  const [winLines, setWinLines] = useState<SlotWinLine[]>([]);
  const [lastResult, setLastResult] = useState<{ payout: number; multiplier: number } | null>(null);
  const [autoSpin, setAutoSpin] = useState(false);
  const [paytableOpen, setPaytableOpen] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const busyRef = useRef(false);

  const activeMachine = useMemo(
    () => slotMachines.find((m) => m.id === selectedId) ?? slotMachines[0],
    [selectedId, slotMachines],
  );

  // Sync initial showcase symbols when switching machine
  useEffect(() => {
    if (!activeMachine) return;
    const syms = activeMachine.symbols.map((s) => s.id);
    setGrid(
      Array.from({ length: 5 }, (_, c) =>
        Array.from({ length: 3 }, (_, r) => syms[(c + r * 2) % syms.length]),
      ),
    );
    setWinLines([]);
    setLastResult(null);
  }, [activeMachine]);

  const isSpinning = spinningCols.some(Boolean);

  const winningCellSet = useMemo(() => {
    const s = new Set<string>();
    for (const line of winLines) {
      for (const [col, row] of line.coords) {
        s.add(`${col}-${row}`);
      }
    }
    return s;
  }, [winLines]);

  const handleSpin = async () => {
    if (!profile || !activeMachine || busyRef.current || profile.balance < bet) {
      if (autoSpin) setAutoSpin(false);
      return;
    }
    busyRef.current = true;
    setWinLines([]);
    setLastResult(null);
    setSpinningCols([true, true, true, true, true]);
    playTone(profile.preferences.soundEnabled, 'tap');
    triggerHaptic(profile.preferences.hapticsEnabled, 'light');

    const res = await spinSlots({ machineId: activeMachine.id, bet });
    if (!res.ok || !res.grid) {
      setSpinningCols([false, false, false, false, false]);
      setAutoSpin(false);
      busyRef.current = false;
      return;
    }

    const nextGrid = res.grid;
    const delays = [240, 380, 520, 660, 800];
    delays.forEach((ms, colIdx) => {
      setTimeout(() => {
        setGrid((prev) => prev.map((col, idx) => (idx === colIdx ? nextGrid[colIdx] : col)));
        setSpinningCols((prev) => prev.map((s, idx) => (idx === colIdx ? false : s)));
        playTone(profile.preferences.soundEnabled, 'card');

        if (colIdx === 4) {
          const payout = res.payout ?? 0;
          const mult = res.multiplier ?? 0;
          setWinLines(res.winLines ?? []);
          setLastResult({ payout, multiplier: mult });
          if (payout > 0) {
            playTone(profile.preferences.soundEnabled, 'win');
            triggerHaptic(profile.preferences.hapticsEnabled, 'success');
            if (payout >= bet) {
              notifyWin(`${activeMachine.title} ×${mult}`, payout, 'Выигрыш по линиям');
            }
          }
          busyRef.current = false;
        }
      }, ms);
    });
  };

  useEffect(() => {
    if (!autoSpin || isSpinning) return;
    const t = setTimeout(() => {
      void handleSpin();
    }, 650);
    return () => clearTimeout(t);
  });

  if (!profile || !activeMachine) return null;
  const style = MACHINE_CABINET_STYLE[activeMachine.id];

  const scrollCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto px-2.5 sm:px-6 py-2.5 sm:py-5 space-y-2.5 sm:space-y-4">
      {/* Horizontal Swipeable Cartoon Slots Selector */}
      <section className="space-y-1.5 sm:space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <h1 className="font-display text-sm sm:text-xl font-extrabold">Мультяшные слоты</h1>
          </div>
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Листать влево"
              className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Листать вправо"
              className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-2 sm:gap-3 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory w-full max-w-full"
        >
          {slotMachines.map((m) => {
            const selected = m.id === activeMachine.id;
            const mStyle = MACHINE_CABINET_STYLE[m.id];
            return (
              <button
                key={m.id}
                type="button"
                disabled={isSpinning}
                onClick={() => {
                  setAutoSpin(false);
                  setSelectedId(m.id);
                }}
                className={`snap-start shrink-0 w-[178px] sm:w-[235px] text-left rounded-xl sm:rounded-2xl p-2 sm:p-3 border-2 transition-all flex items-center gap-2.5 cursor-pointer ${
                  selected
                    ? 'bg-gradient-to-br ' + mStyle.frame + ' text-white shadow-lg scale-[1.01]'
                    : 'glass-panel border-transparent hover:border-white/25'
                }`}
              >
                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-br ${m.accentGradient} flex items-center justify-center shrink-0 shadow-md`}>
                  <SlotSymbolArt id={mStyle.heroSymbol} />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-xs sm:text-sm font-extrabold truncate">{m.title}</div>
                  <div className={`text-[10px] sm:text-[11px] mt-0.5 truncate ${selected ? 'text-amber-200/90' : 'text-slate-500 dark:text-slate-400'}`}>
                    {m.volatility}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Slot Machine Cabinet */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
        <div className={`lg:col-span-2 relative rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 border-2 sm:border-4 bg-gradient-to-b ${style.frame} text-white shadow-2xl overflow-hidden flex flex-col justify-between`}>
          {/* Overhead Arcade Marquee */}
          <div className="flex items-center justify-between gap-2 mb-2 sm:mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider shrink-0 ${style.badge}`}>
                5 линий
              </span>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-lg font-extrabold truncate leading-tight">
                  {activeMachine.title}
                </div>
                <div className="text-[10px] sm:text-[11px] text-white/75 truncate">{activeMachine.subtitle}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPaytableOpen(true)}
              className="h-7 sm:h-9 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-black/35 hover:bg-black/50 border border-amber-300/35 text-[11px] sm:text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Выплаты</span>
            </button>
          </div>

          {/* 5x3 Cartoon Reels */}
          <div className={`rounded-xl sm:rounded-[22px] p-1.5 sm:p-3.5 border-2 border-amber-300/35 shadow-[inset_0_4px_24px_rgba(0,0,0,0.6)] ${style.reelBg}`}>
            <div className="grid grid-cols-5 gap-1 sm:gap-2.5">
              {grid.map((col, colIdx) => {
                const colSpinning = spinningCols[colIdx];
                return (
                  <div
                    key={colIdx}
                    className={`rounded-lg sm:rounded-2xl bg-black/35 border border-white/10 p-1 sm:p-1.5 flex flex-col gap-1 sm:gap-2 overflow-hidden transition-transform ${
                      colSpinning ? 'animate-pulse scale-[0.98]' : ''
                    }`}
                  >
                    {col.map((symId, rowIdx) => {
                      const isWinning = !colSpinning && winningCellSet.has(`${colIdx}-${rowIdx}`);
                      const displaySym = colSpinning
                        ? activeMachine.symbols[(colIdx + rowIdx + Math.floor(Date.now() / 80)) % activeMachine.symbols.length].id
                        : symId;

                      return (
                        <div
                          key={rowIdx}
                          className={`aspect-square rounded-md sm:rounded-xl flex items-center justify-center transition-all duration-200 ${
                            isWinning
                              ? 'bg-amber-400/30 border-2 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.55)] scale-105'
                              : 'bg-white/[0.06] border border-white/8'
                          } ${colSpinning ? 'blur-[1.5px] opacity-80' : ''}`}
                        >
                          <SlotSymbolArt id={displaySym} />
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Result Status Footer */}
          <div className="mt-2 sm:mt-3 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
            <div className="flex items-center gap-1.5 text-amber-200/90 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {isSpinning
                  ? 'Барабаны вращаются...'
                  : lastResult && lastResult.payout > 0
                  ? `Победа! ×${lastResult.multiplier} · +${lastResult.payout.toLocaleString('ru-RU')} фишек`
                  : lastResult
                  ? 'Попробуйте ещё раз — удача близко'
                  : 'Выберите ставку и нажмите «Крутить»'}
              </span>
            </div>
            <span className="hidden sm:inline font-mono-num text-white/40 uppercase text-[10px] tracking-[0.2em]">
              LowRisk · Slots
            </span>
          </div>
        </div>

        {/* Controls (CTA on top on mobile for instant reach) */}
        <div className="glass-panel rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col-reverse lg:flex-col justify-between gap-2.5 sm:gap-4">
          <div className="space-y-2.5 sm:space-y-4">
            <div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Ставка за спин</div>
              <div className="grid grid-cols-4 gap-1.5 mb-1.5">
                {[50, 100, 250, 500].map((v) => (
                  <button
                    key={v}
                    type="button"
                    disabled={isSpinning}
                    onClick={() => setBet(v)}
                    className={`min-h-[34px] sm:min-h-[38px] rounded-xl font-mono-num text-xs font-semibold cursor-pointer ${
                      bet === v
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-black/[0.04] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <input
                type="number"
                disabled={isSpinning}
                min={10}
                max={profile.balance}
                value={bet}
                onChange={(e) => setBet(Math.max(10, Number(e.target.value) || 10))}
                className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm"
              />
            </div>

            <div className="hidden sm:block rounded-2xl p-3 bg-black/[0.03] dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Активных линий</span>
                <span className="font-mono-num font-semibold">5 линий</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Последний приз</span>
                <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                  {lastResult && lastResult.payout > 0 ? `+${lastResult.payout}` : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={isSpinning || profile.balance < bet}
              onClick={handleSpin}
              className="flex-1 min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-40 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isSpinning ? 'Крутим...' : `Крутить (${bet})`}</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoSpin((v) => !v)}
              aria-label="Авто-спин"
              title="Авто-вращение"
              className={`min-h-[46px] sm:min-h-[52px] px-3.5 sm:px-4 rounded-2xl border font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                autoSpin
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-black/[0.05] dark:bg-white/[0.10] border-slate-200 dark:border-white/15'
              }`}
            >
              <Repeat className="w-4 h-4" />
              <span>Авто</span>
            </button>
          </div>
        </div>
      </div>

      {/* Paytable Modal */}
      {paytableOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-2 sm:p-4"
          onClick={() => setPaytableOpen(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[86dvh] flex flex-col glass-panel-strong rounded-3xl p-4 sm:p-5 safe-bottom overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{activeMachine.title}</div>
                <h2 className="font-display text-base sm:text-lg font-bold">Таблица символов</h2>
              </div>
              <button
                type="button"
                onClick={() => setPaytableOpen(false)}
                aria-label="Закрыть"
                className="w-9 h-9 rounded-xl bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/20 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pr-1">
              {activeMachine.symbols.map((sym) => (
                <div
                  key={sym.id}
                  className="rounded-2xl p-2 sm:p-2.5 bg-black/[0.04] dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
                      <SlotSymbolArt id={sym.id} />
                    </div>
                    <span className="font-semibold text-xs sm:text-sm truncate">{sym.label}</span>
                  </div>
                  <div className="font-mono-num text-[11px] sm:text-xs text-amber-500 dark:text-amber-300 font-bold text-right shrink-0">
                    <div>3× {Math.round((sym.mult3 / SLOT_PAYLINE_DIVISOR) * 10) / 10}x · 4× {Math.round((sym.mult4 / SLOT_PAYLINE_DIVISOR) * 10) / 10}x</div>
                    <div className="text-emerald-600 dark:text-emerald-400">5× {Math.round((sym.mult5 / SLOT_PAYLINE_DIVISOR) * 10) / 10}x</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
