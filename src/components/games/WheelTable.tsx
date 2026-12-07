import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { GameRoomView, SoloTablePresence, WheelRisk } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { WHEEL_MULTIPLIERS } from '../../../server/arcadeGames.ts';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { FeltSpotlight } from '../TableDecor.tsx';

const WEDGE_COLORS = [
  '#334155',
  '#10B981',
  '#0EA5E9',
  '#64748B',
  '#8B5CF6',
  '#F59E0B',
  '#EC4899',
  '#14B8A6',
  '#3B82F6',
  '#F43F5E',
  '#475569',
  '#FBBF24',
];

export function WheelTable({ room, state }: { room: GameRoomView; state: SoloTablePresence | null }) {
  const { profile, spinWheel, notifyWin } = useClub();
  const [bet, setBet] = useState(room.minBet);
  const [risk, setRisk] = useState<WheelRisk>('medium');
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [showOthers, setShowOthers] = useState(true);
  const [lastResult, setLastResult] = useState<{ mult: number; payout: number } | null>(null);

  if (!profile) return null;

  const multipliers = WHEEL_MULTIPLIERS[risk];
  const otherEvents = showOthers
    ? (state?.lastEvents ?? []).filter((e) => e.playerId !== profile.id && typeof e.wheelSegment === 'number').slice(0, 6)
    : [];

  const handleSpin = async () => {
    if (spinning || profile.balance < bet) return;
    setSpinning(true);
    setLastResult(null);
    playTone(profile.preferences.soundEnabled, 'chip');
    triggerHaptic(profile.preferences.hapticsEnabled, 'medium');

    const res = await spinWheel({ bet, risk });
    if (!res.ok || typeof res.segmentIndex !== 'number') {
      setSpinning(false);
      return;
    }

    const seg = res.segmentIndex;
    const targetMod = (360 - seg * 30) % 360;
    setRotation((prev) => {
      const currentMod = ((prev % 360) + 360) % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      return prev + 360 * 5 + delta;
    });

    const mult = res.multiplier ?? 0;
    const payout = res.payout ?? 0;
    setTimeout(() => {
      setSpinning(false);
      setLastResult({ mult, payout });
      if (payout >= bet && payout > 0) {
        playTone(profile.preferences.soundEnabled, 'win');
        triggerHaptic(profile.preferences.hapticsEnabled, 'success');
        notifyWin(`Колесо фортуны ×${mult}`, payout, `Ставка ${bet} · +${payout - bet} чистыми`);
      } else if (payout > 0) {
        playTone(profile.preferences.soundEnabled, 'card');
      } else {
        playTone(profile.preferences.soundEnabled, 'lose');
      }
    }, 2600);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
      {/* Wheel Arena */}
      <div className="lg:col-span-2 table-felt-indigo rounded-2xl sm:rounded-[30px] p-3 sm:p-5 text-white overflow-hidden flex flex-col justify-between">
        <FeltSpotlight />
        <div className="relative z-10 flex items-center justify-between gap-2 mb-1.5">
          <div className="text-[11px] sm:text-xs font-semibold text-indigo-100/85">
            Колесо · Риск:{' '}
            <span className="text-amber-300 font-bold">
              {risk === 'low' ? 'Низкий' : risk === 'medium' ? 'Средний' : 'Высокий'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowOthers((v) => !v)}
            className={`h-7 px-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
              showOthers
                ? 'bg-white/15 border-white/25 text-white'
                : 'bg-black/30 border-white/10 text-indigo-200/60'
            }`}
          >
            {showOthers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span>Игроки</span>
          </button>
        </div>

        {/* Spinning SVG Wheel */}
        <div className="relative z-10 flex flex-col items-center justify-center my-0.5 sm:my-1">
          <div className="relative w-52 h-52 sm:w-72 sm:h-72">
            {/* Top golden flapper pointer */}
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]">
              <svg width="30" height="32" viewBox="0 0 34 36">
                <polygon points="17,34 3,4 31,4" fill="#FDE047" stroke="#78350F" strokeWidth="3" strokeLinejoin="round" />
              </svg>
            </div>

            <div
              className="w-full h-full"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 2600ms cubic-bezier(0.12, 0.88, 0.18, 1)' : 'none',
              }}
            >
              <svg viewBox="-120 -120 240 240" className="w-full h-full drop-shadow-[0_14px_30px_rgba(0,0,0,0.55)]">
                <circle r="114" fill="#1E1B4B" stroke="#FBBF24" strokeWidth="6" />
                {multipliers.map((mult, idx) => {
                  const startAngle = ((idx * 30 - 90 - 15) * Math.PI) / 180;
                  const endAngle = ((idx * 30 - 90 + 15) * Math.PI) / 180;
                  const x1 = Math.cos(startAngle) * 105;
                  const y1 = Math.sin(startAngle) * 105;
                  const x2 = Math.cos(endAngle) * 105;
                  const y2 = Math.sin(endAngle) * 105;
                  const midAngle = idx * 30;
                  const bg = mult === 0 ? '#1E293B' : mult >= 5 ? '#F43F5E' : WEDGE_COLORS[idx % WEDGE_COLORS.length];
                  const hasOther = otherEvents.find((e) => e.wheelSegment === idx);
                  return (
                    <g key={idx}>
                      <path
                        d={`M 0 0 L ${x1} ${y1} A 105 105 0 0 1 ${x2} ${y2} Z`}
                        fill={bg}
                        stroke="#0F172A"
                        strokeWidth="2"
                      />
                      <g transform={`rotate(${midAngle})`}>
                        <text
                          x="0"
                          y="-72"
                          textAnchor="middle"
                          fill={mult === 0 ? '#94A3B8' : '#FFFFFF'}
                          fontSize="11.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="800"
                        >
                          ×{mult}
                        </text>
                        {hasOther && (
                          <g transform="translate(0 -92)">
                            <circle r="8" fill="rgba(56,189,248,0.85)" stroke="#0F172A" strokeWidth="1.2" />
                            <text y="3" textAnchor="middle" fill="#0F172A" fontSize="6.5" fontWeight="900">
                              {hasOther.initials}
                            </text>
                          </g>
                        )}
                      </g>
                    </g>
                  );
                })}
                {Array.from({ length: 12 }).map((_, i) => {
                  const a = ((i * 30 - 75) * Math.PI) / 180;
                  return <circle key={i} cx={Math.cos(a) * 112} cy={Math.sin(a) * 112} r="3" fill="#FEF08A" />;
                })}
                <circle r="24" fill="#FBBF24" stroke="#78350F" strokeWidth="3.5" />
                <text x="0" y="4" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="900">
                  LR
                </text>
              </svg>
            </div>
          </div>

          {/* Result / Other Players strip */}
          <div className="mt-1.5 sm:mt-2 min-h-[28px] flex flex-wrap items-center justify-center gap-2">
            {lastResult ? (
              <div
                className={`px-3 py-1 rounded-xl text-[11px] sm:text-xs font-mono-num font-bold border ${
                  lastResult.payout >= bet
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-white/10 border-white/15 text-slate-200'
                }`}
              >
                Выпало ×{lastResult.mult} · {lastResult.payout > 0 ? `+${lastResult.payout} фишек` : 'мимо'}
              </div>
            ) : (
              <span className="text-[11px] sm:text-xs text-indigo-100/70">Нажмите «Крутить колесо»</span>
            )}
          </div>
        </div>

        {otherEvents.length > 0 && (
          <div className="relative z-10 hidden sm:flex flex-wrap gap-1.5 justify-center pt-1">
            {otherEvents.slice(0, 4).map((ev) => (
              <span
                key={ev.id}
                className="px-2 py-0.5 rounded-lg bg-sky-400/15 border border-sky-300/25 text-[10px] font-mono-num text-sky-100"
              >
                {ev.initials} · ×{ev.multiplier}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col-reverse lg:flex-col justify-between gap-2.5 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-3">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Ставка</div>
            <div className="grid grid-cols-4 gap-1.5 mb-1.5">
              {[50, 100, 250, 500].map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={spinning}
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
              disabled={spinning}
              value={bet}
              onChange={(e) => setBet(Math.max(10, Number(e.target.value) || 10))}
              className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm"
            />
          </div>

          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Риск</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'low', label: 'Низкий' },
                  { id: 'medium', label: 'Средний' },
                  { id: 'high', label: 'Высокий' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={spinning}
                  onClick={() => setRisk(r.id)}
                  className={`min-h-[34px] sm:min-h-[38px] rounded-xl text-xs font-bold cursor-pointer ${
                    risk === r.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'bg-black/[0.04] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={spinning || profile.balance < bet}
          onClick={handleSpin}
          className="w-full min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-45 font-bold text-xs sm:text-base cursor-pointer"
        >
          {spinning ? 'Колесо крутится...' : `Крутить колесо (${bet})`}
        </button>
      </div>
    </div>
  );
}
