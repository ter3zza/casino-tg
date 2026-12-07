import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { GameRoomView, SoloTablePresence } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { ChipStack, FeltSpotlight } from '../TableDecor.tsx';
import { PLINKO_MULTIPLIERS as MULTIPLIERS } from '../../../server/rushAndRacing.ts';

interface ActiveBall {
  id: number;
  path: Array<'L' | 'R'>;
  slotIndex: number;
  multiplier: number;
  payout: number;
  startTime: number;
  isGhost?: boolean;
  initials?: string;
}

export function PlinkoTable({ room, state }: { room: GameRoomView; state: SoloTablePresence | null }) {
  const { profile, dropPlinko, notifyWin } = useClub();
  const [bet, setBet] = useState(room.minBet);
  const [rows, setRows] = useState<8 | 12 | 16>(12);
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');
  const [showOthers, setShowOthers] = useState(true);
  const [balls, setBalls] = useState<ActiveBall[]>([]);
  const ballsRef = useRef<ActiveBall[]>([]);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const [now, setNow] = useState(performance.now());
  const [lastSlotHit, setLastSlotHit] = useState<{ index: number; mult: number; payout: number; bet: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const ballIdRef = useRef(1);

  const slots = MULTIPLIERS[rows][risk];
  const stepMs = rows === 8 ? 115 : rows === 12 ? 95 : 80;

  // Spawn muted ghost balls when other players/bots in the room drop
  useEffect(() => {
    if (!state?.lastEvents || !profile) return;
    let added = false;
    for (const ev of state.lastEvents.slice(0, 4)) {
      if (seenEventIdsRef.current.has(ev.id)) continue;
      seenEventIdsRef.current.add(ev.id);
      if (ev.playerId === profile.id) continue;
      if (!showOthers || !ev.path || typeof ev.slotIndex !== 'number') continue;
      if (ev.rows && ev.rows !== rows) continue;
      if (Date.now() - ev.timestamp > 8000) continue;

      const id = ballIdRef.current++;
      ballsRef.current = [
        ...ballsRef.current,
        {
          id,
          path: ev.path,
          slotIndex: ev.slotIndex,
          multiplier: ev.multiplier,
          payout: ev.payout,
          startTime: performance.now(),
          isGhost: true,
          initials: ev.initials,
        },
      ];
      added = true;
    }
    if (added) {
      setBalls(ballsRef.current);
    }
  }, [profile, rows, showOthers, state?.lastEvents]);

  const otherSlotMarks = useMemo(() => {
    const map = new Map<number, string[]>();
    if (!showOthers || !state?.lastEvents || !profile) return map;
    for (const ev of state.lastEvents.slice(0, 8)) {
      if (ev.playerId === profile.id || typeof ev.slotIndex !== 'number') continue;
      if (ev.rows && ev.rows !== rows) continue;
      const list = map.get(ev.slotIndex) ?? [];
      if (list.length < 2 && !list.includes(ev.initials)) {
        list.push(ev.initials);
        map.set(ev.slotIndex, list);
      }
    }
    return map;
  }, [profile, rows, showOthers, state?.lastEvents]);

  useEffect(() => {
    if (balls.length === 0) return;
    let raf = 0;
    const tick = () => {
      const ts = performance.now();
      setNow(ts);

      const current = ballsRef.current;
      const remaining: ActiveBall[] = [];
      const finished: ActiveBall[] = [];
      for (const b of current) {
        const totalDuration = b.path.length * stepMs + 220;
        if (ts - b.startTime >= totalDuration) {
          finished.push(b);
        } else {
          remaining.push(b);
        }
      }

      if (finished.length > 0) {
        ballsRef.current = remaining;
        setBalls(remaining);
        for (const b of finished) {
          if (b.isGhost) continue;
          setLastSlotHit({ index: b.slotIndex, mult: b.multiplier, payout: b.payout, bet });
          if (profile) {
            playTone(profile.preferences.soundEnabled, b.multiplier >= 1.5 ? 'win' : 'chip');
            triggerHaptic(profile.preferences.hapticsEnabled, b.multiplier >= 1.5 ? 'success' : 'light');
          }
          if (b.multiplier >= 1.2 && b.payout > 0) {
            notifyWin(`Плинко ×${b.multiplier}`, b.payout, 'Выплата за бросок');
          }
        }
      }

      if (remaining.length > 0) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [balls.length, bet, notifyWin, profile, stepMs]);

  if (!profile) return null;

  const handleDrop = async () => {
    if (busy || profile.balance < bet) return;
    setBusy(true);
    playTone(profile.preferences.soundEnabled, 'tap');
    const res = await dropPlinko({ bet, rows, risk });
    setBusy(false);
    if (res.ok && res.path && typeof res.slotIndex === 'number') {
      const id = ballIdRef.current++;
      const nextBall: ActiveBall = {
        id,
        path: res.path,
        slotIndex: res.slotIndex,
        multiplier: res.multiplier ?? 1,
        payout: res.payout ?? 0,
        startTime: performance.now(),
      };
      ballsRef.current = [...ballsRef.current, nextBall];
      setBalls(ballsRef.current);
    }
  };

  // Compute SVG geometry
  const width = 460;
  const height = 340;
  const topPad = 24;
  const bottomPad = 48;
  const usableH = height - topPad - bottomPad;
  const rowGap = usableH / rows;
  const colSpacing = Math.min(28, (width - 60) / (rows + 2));

  const getBallPos = (b: ActiveBall) => {
    const elapsed = Math.max(0, now - b.startTime);
    const stepFloat = Math.min(b.path.length, elapsed / stepMs);
    const stepIdx = Math.floor(stepFloat);
    const frac = stepFloat - stepIdx;

    let offset = 0;
    for (let i = 0; i < stepIdx; i++) {
      offset += b.path[i] === 'R' ? 0.5 : -0.5;
    }
    const nextDelta = stepIdx < b.path.length ? (b.path[stepIdx] === 'R' ? 0.5 : -0.5) : 0;
    const smoothOffset = offset + nextDelta * frac;
    const arcY = stepIdx < b.path.length ? Math.sin(frac * Math.PI) * -5 : 0;

    return {
      x: width / 2 + smoothOffset * colSpacing,
      y: topPad + stepFloat * rowGap + arcY,
    };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
      {/* Royal Violet Plinko Arcade Board */}
      <div className="lg:col-span-2 table-felt-indigo rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 text-white overflow-hidden">
        <FeltSpotlight />
        <div className="relative z-10 flex flex-col justify-between h-full">
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-indigo-100/85 mb-1">
            <span>Плинко · {rows} рядов</span>
            <div className="flex items-center gap-2">
              {lastSlotHit && (
                <div className="flex items-center gap-1 font-mono-num font-bold text-amber-300">
                  <ChipStack amount={lastSlotHit.payout} size="sm" />
                  <span>
                    ×{lastSlotHit.mult} (+{lastSlotHit.payout})
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowOthers((v) => !v)}
                title={showOthers ? 'Скрыть шары других игроков' : 'Показать шары других игроков'}
                className={`h-7 px-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  showOthers
                    ? 'bg-white/15 border-white/25 text-white'
                    : 'bg-black/30 border-white/10 text-indigo-200/60'
                }`}
              >
                {showOthers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>Игроки</span>
              </button>
            </div>
          </div>

          <div className="w-full overflow-hidden flex items-center justify-center">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[480px] max-h-[220px] sm:max-h-[330px] h-auto select-none">
              <defs>
                <linearGradient id="chuteGold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
              </defs>

              {/* Brass Ball Drop Chute at Apex */}
              <g>
                <rect
                  x={width / 2 - 18}
                  y={2}
                  width={36}
                  height={8}
                  rx={4}
                  fill="url(#chuteGold)"
                  stroke="#78350F"
                  strokeWidth={1}
                />
                <polygon
                  points={`${width / 2 - 12},10 ${width / 2 + 12},10 ${width / 2 + 7},17 ${width / 2 - 7},17`}
                  fill="#B45309"
                  stroke="#FDE68A"
                  strokeWidth={0.9}
                />
              </g>

              {/* Subtle Pyramid Side Guide Rails */}
              <line
                x1={width / 2 - colSpacing * 1.4}
                y1={topPad - 2}
                x2={width / 2 - ((rows + 2.3) / 2) * colSpacing}
                y2={height - 44}
                stroke="rgba(253,224,71,0.22)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              <line
                x1={width / 2 + colSpacing * 1.4}
                y1={topPad - 2}
                x2={width / 2 + ((rows + 2.3) / 2) * colSpacing}
                y2={height - 44}
                stroke="rgba(253,224,71,0.22)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />

              {/* Pegs */}
              {Array.from({ length: rows }).map((_, r) => {
                const count = r + 3;
                const y = topPad + r * rowGap;
                return Array.from({ length: count }).map((__, c) => {
                  const x = width / 2 + (c - (count - 1) / 2) * colSpacing;
                  return (
                    <g key={`${r}-${c}`}>
                      <circle
                        cx={x}
                        cy={y}
                        r={rows === 16 ? 3 : 3.8}
                        fill="#FDE68A"
                        stroke="#78350F"
                        strokeWidth={0.8}
                      />
                    </g>
                  );
                });
              })}

            {/* Colorful Rainbow Multiplier Slots */}
            {slots.map((mult, idx) => {
              const slotW = colSpacing - 3;
              const x = width / 2 + (idx - (slots.length - 1) / 2) * colSpacing - slotW / 2;
              const y = height - 42;
              const isHit = lastSlotHit?.index === idx;
              const othersHere = otherSlotMarks.get(idx);
              const distFromCenter = Math.abs(idx - (slots.length - 1) / 2) / ((slots.length - 1) / 2);
              const fillColor = isHit
                ? '#10B981'
                : distFromCenter > 0.72
                ? '#F43F5E'
                : distFromCenter > 0.45
                ? '#F59E0B'
                : mult >= 1
                ? '#6366F1'
                : '#312E81';
              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={y}
                    width={slotW}
                    height={26}
                    rx={7}
                    fill={fillColor}
                    stroke={isHit ? '#FFFFFF' : othersHere ? 'rgba(148,163,184,0.65)' : 'rgba(255,255,255,0.3)'}
                    strokeWidth={isHit ? 2 : 1}
                  />
                  <text
                    x={x + slotW / 2}
                    y={y + 16.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={rows === 16 ? 8 : 9.5}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {mult >= 10 ? mult : `${mult}×`}
                  </text>
                  {othersHere && othersHere.length > 0 && (
                    <text
                      x={x + slotW / 2}
                      y={y + 36}
                      textAnchor="middle"
                      fill="rgba(186,230,253,0.72)"
                      fontSize="7.5"
                      fontFamily="Manrope, sans-serif"
                      fontWeight="700"
                    >
                      {othersHere.join(' ')}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Animated Cartoon Balls (Player + Muted Ghost Drops) */}
            {balls
              .filter((b) => !b.isGhost || showOthers)
              .map((b) => {
                const pos = getBallPos(b);
                if (b.isGhost) {
                  return (
                    <g key={b.id} opacity={0.58}>
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={rows === 16 ? 4.2 : 5.4}
                        fill="#7DD3FC"
                        stroke="rgba(255,255,255,0.7)"
                        strokeWidth={1.1}
                      />
                      {b.initials && (
                        <text
                          x={pos.x}
                          y={pos.y - 8}
                          textAnchor="middle"
                          fill="rgba(224,242,254,0.85)"
                          fontSize="7.5"
                          fontWeight="800"
                        >
                          {b.initials}
                        </text>
                      )}
                    </g>
                  );
                }
                return (
                  <g key={b.id}>
                    <circle cx={pos.x} cy={pos.y} r={rows === 16 ? 7.5 : 9} fill="rgba(251,191,36,0.28)" />
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={rows === 16 ? 5 : 6.4}
                      fill="#FBBF24"
                      stroke="#FFFFFF"
                      strokeWidth={1.8}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="hidden sm:block text-center mt-1 pointer-events-none select-none text-[10px] tracking-[0.22em] uppercase font-display font-bold text-white/16">
            LowRisk · Plinko
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col-reverse lg:flex-col justify-between gap-2.5 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-4">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Ставка</div>
            <div className="grid grid-cols-4 gap-1.5 mb-1.5">
              {[50, 100, 250, 500].map((v) => (
                <button
                  key={v}
                  type="button"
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
              min={10}
              max={profile.balance}
              value={bet}
              onChange={(e) => setBet(Math.max(10, Number(e.target.value) || 10))}
              className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 sm:gap-3">
            <div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Ряды</div>
              <div className="grid grid-cols-3 gap-1">
                {([8, 12, 16] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRows(r)}
                    className={`min-h-[34px] sm:min-h-[38px] rounded-xl font-mono-num text-xs font-semibold cursor-pointer ${
                      rows === r
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                        : 'bg-black/[0.04] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Риск</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'low', label: 'Низк.' },
                    { id: 'medium', label: 'Сред.' },
                    { id: 'high', label: 'Выс.' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRisk(opt.id)}
                    className={`min-h-[34px] sm:min-h-[38px] rounded-xl text-[11px] sm:text-xs font-semibold cursor-pointer ${
                      risk === opt.id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                        : 'bg-black/[0.04] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {state?.lastEvents && state.lastEvents.length > 0 && (
            <div className="hidden sm:block pt-3 border-t border-slate-200/70 dark:border-white/10">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Броски в комнате
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto text-xs">
                {state.lastEvents.slice(0, 4).map((ev) => (
                  <div key={ev.id} className="flex justify-between font-mono-num">
                    <span className="truncate text-slate-600 dark:text-slate-300">{ev.playerName}</span>
                    <span className={ev.multiplier >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                      ×{ev.multiplier} (+{ev.payout})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={busy || profile.balance < bet}
          onClick={handleDrop}
          className="w-full min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-40 font-bold text-xs sm:text-sm cursor-pointer"
        >
          Бросить шарик ({bet})
        </button>
      </div>
    </div>
  );
}
