import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { GameRoomView, RushState } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { ChipStack, FeltSpotlight } from '../TableDecor.tsx';

export function RushTable({ room, state }: { room: GameRoomView; state: RushState }) {
  const { profile, sendWs } = useClub();
  const [bet, setBet] = useState(room.minBet);
  const [autoCashout, setAutoCashout] = useState<string>('2.0');
  const [showOthers, setShowOthers] = useState(true);

  if (!profile) return null;

  const myBet = state.bets.find((b) => b.playerId === profile.id);
  const canBet = state.phase === 'betting' && !myBet && profile.balance >= bet;
  const canCashout = state.phase === 'flying' && myBet && myBet.cashedOutAt === null;

  const placeBet = () => {
    const autoNum = parseFloat(autoCashout);
    playTone(profile.preferences.soundEnabled, 'chip');
    triggerHaptic(profile.preferences.hapticsEnabled, 'light');
    sendWs({
      type: 'game:action',
      code: room.code,
      action: {
        move: 'bet',
        amount: bet,
        autoCashout: Number.isFinite(autoNum) && autoNum >= 1.1 ? autoNum : null,
      },
    });
  };

  const doCashout = () => {
    playTone(profile.preferences.soundEnabled, 'win');
    triggerHaptic(profile.preferences.hapticsEnabled, 'success');
    sendWs({ type: 'game:action', code: room.code, action: { move: 'cashout' } });
  };

  // Build smooth curve points
  const normX = Math.min(1, state.elapsedMs / 16000);
  const normY = Math.min(1, Math.log(Math.max(1, state.multiplier)) / Math.log(10));
  const endX = 30 + normX * 360;
  const endY = 190 - normY * 155;
  const pathD = `M 30 190 Q ${30 + (endX - 30) * 0.55} 190 ${endX} ${endY}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
      {/* Starry Curve Stage */}
      <div className="lg:col-span-2 table-felt-indigo rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 text-white overflow-hidden">
        <FeltSpotlight />
        <div className="relative z-10 flex flex-col justify-between h-full">
          {/* Recent multipliers strip + Others toggle */}
          <div className="flex items-center justify-between gap-2 pb-1">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar text-[11px] sm:text-xs font-mono-num min-w-0">
              <span className="text-indigo-200/70 shrink-0">История:</span>
              {state.historyMultipliers.map((m, idx) => (
                <span
                  key={idx}
                  className={`shrink-0 font-bold ${
                    m >= 2 ? 'text-emerald-300' : 'text-amber-200/80'
                  }`}
                >
                  ×{m.toFixed(2)}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowOthers((v) => !v)}
              title={showOthers ? 'Скрыть метки игроков' : 'Показать метки игроков'}
              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                showOthers
                  ? 'bg-white/15 border-white/25 text-white'
                  : 'bg-black/30 border-white/10 text-indigo-200/60'
              }`}
            >
              {showOthers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span className="hidden sm:inline">Игроки</span>
            </button>
          </div>

          {/* SVG Graph */}
          <div className="relative my-1 rounded-2xl bg-black/30 border border-amber-300/20 shadow-[inset_0_2px_18px_rgba(0,0,0,0.45)] overflow-hidden">
            <svg viewBox="0 0 420 220" className="w-full h-36 sm:h-56">
              <circle cx="54" cy="42" r="2" fill="rgba(255,255,255,0.45)" />
              <circle cx="145" cy="28" r="1.5" fill="rgba(253,224,71,0.55)" />
              <circle cx="290" cy="48" r="2" fill="rgba(165,180,252,0.55)" />
              <circle cx="365" cy="95" r="1.5" fill="rgba(255,255,255,0.4)" />
              <circle cx="220" cy="70" r="1.3" fill="rgba(253,224,71,0.35)" />

              {[
                { y: 60, label: '×5.0' },
                { y: 105, label: '×2.5' },
                { y: 150, label: '×1.5' },
              ].map((guide) => (
                <g key={guide.y}>
                  <line
                    x1="36"
                    y1={guide.y}
                    x2="404"
                    y2={guide.y}
                    stroke="rgba(255,255,255,0.09)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x="10"
                    y={guide.y + 3}
                    fill="rgba(199,210,254,0.55)"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {guide.label}
                  </text>
                </g>
              ))}

              {/* Launchpad baseline */}
              <line x1="24" y1="194" x2="404" y2="194" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />

              {state.phase !== 'betting' && (
                <>
                  <path
                    d={`${pathD} L ${endX} 194 L 30 194 Z`}
                    fill={state.phase === 'crashed' ? 'rgba(244,63,94,0.18)' : 'rgba(52,211,153,0.18)'}
                  />
                  <path
                    d={pathD}
                    fill="none"
                    stroke={state.phase === 'crashed' ? '#F43F5E' : '#34D399'}
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  {/* Muted Ghost Cashout Markers for Other Players */}
                  {showOthers &&
                    state.bets
                      .filter((b) => b.cashedOutAt !== null && b.playerId !== profile.id)
                      .slice(0, 4)
                      .map((b) => {
                        const cm = b.cashedOutAt!;
                        const estMs = Math.log(Math.max(1, cm)) / 0.085 * 1000;
                        const gx = 30 + Math.min(1, estMs / 16000) * 360;
                        const gy = 190 - Math.min(1, Math.log(Math.max(1, cm)) / Math.log(10)) * 155;
                        const initials = b.displayName.slice(0, 2).toUpperCase();
                        return (
                          <g key={b.playerId} opacity={0.68}>
                            <circle cx={gx} cy={gy} r="4.5" fill="#7DD3FC" stroke="#0F172A" strokeWidth="1" />
                            <text
                              x={gx}
                              y={Math.max(18, gy - 8)}
                              textAnchor="middle"
                              fill="#BAE6FD"
                              fontSize="8"
                              fontFamily="JetBrains Mono, monospace"
                              fontWeight="700"
                            >
                              {initials} ×{cm.toFixed(1)}
                            </text>
                          </g>
                        );
                      })}

                  {/* Stylized Rocket Marker + Flame */}
                  <g transform={`translate(${endX} ${endY}) rotate(-32)`}>
                    {state.phase === 'flying' && (
                      <polygon
                        points="-6,-4 -20,0 -6,4"
                        fill="#F97316"
                        opacity="0.9"
                      />
                    )}
                    <circle
                      cx="0"
                      cy="0"
                      r="11"
                      fill={state.phase === 'crashed' ? 'rgba(244,63,94,0.35)' : 'rgba(251,191,36,0.35)'}
                    />
                    <path
                      d="M 10 0 L -7 -7 L -4 0 L -7 7 Z"
                      fill={state.phase === 'crashed' ? '#F43F5E' : '#FBBF24'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </g>
                </>
              )}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              {state.phase === 'betting' ? (
                <>
                  <div className="text-xs text-emerald-100/75">Старт раунда #{state.roundNumber}</div>
                  <div className="font-mono-num text-4xl font-bold mt-1">
                    {(state.countdownMs / 1000).toFixed(1)} с
                  </div>
                </>
              ) : (
                <>
                  <div
                    className={`font-mono-num text-4xl sm:text-5xl font-bold drop-shadow ${
                      state.phase === 'crashed' ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    ×{state.multiplier.toFixed(2)}
                  </div>
                  <div className="text-xs text-emerald-100/80 mt-1">
                    {state.phase === 'crashed' ? 'Раунд остановлен' : 'Множитель растёт'}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Room bets */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-emerald-100/75 mb-1.5">
              <span>Ставки ({state.bets.length})</span>
              <span className="hidden sm:inline pointer-events-none select-none text-[10px] tracking-[0.22em] uppercase font-display font-bold text-white/16">
                LowRisk · Rush
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              {state.bets.slice(0, 4).map((b) => (
                <div
                  key={b.playerId}
                  className="rounded-lg sm:rounded-xl px-2 py-1.5 sm:px-3 sm:py-2 bg-black/25 border border-white/12 flex items-center justify-between gap-1.5 text-[11px] sm:text-xs"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ChipStack amount={b.bet} size="sm" />
                    <span className="truncate font-medium">{b.displayName}</span>
                  </div>
                  <span className="font-mono-num shrink-0">
                    {b.cashedOutAt
                      ? `×${b.cashedOutAt.toFixed(1)} (+${b.payout})`
                      : `${b.bet}`}
                  </span>
                </div>
              ))}
            </div>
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

          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Авто-кэшаут (множитель)
            </div>
            <input
              type="number"
              step="0.1"
              min="1.1"
              value={autoCashout}
              onChange={(e) => setAutoCashout(e.target.value)}
              placeholder="Например, 2.0"
              className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm"
            />
          </div>

          {myBet && (
            <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 bg-emerald-500/10 border border-emerald-500/25 text-[11px] sm:text-xs">
              <div className="font-semibold">Ваша ставка: {myBet.bet} фишек</div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
                {myBet.cashedOutAt
                  ? `Забрано на ×${myBet.cashedOutAt.toFixed(2)} (+${myBet.payout})`
                  : state.phase === 'crashed'
                  ? 'Не успели забрать'
                  : `Сейчас: ${Math.round(myBet.bet * state.multiplier)} фишек`}
              </div>
            </div>
          )}
        </div>

        {canCashout && myBet ? (
          <button
            type="button"
            onClick={doCashout}
            className="w-full min-h-[46px] sm:min-h-[54px] rounded-2xl btn-arcade-white font-bold text-sm sm:text-base font-mono-num cursor-pointer"
          >
            Забрать +{Math.round(myBet.bet * state.multiplier)}
          </button>
        ) : (
          <button
            type="button"
            disabled={!canBet}
            onClick={placeBet}
            className="w-full min-h-[46px] sm:min-h-[54px] rounded-2xl btn-arcade-white disabled:opacity-45 font-bold text-xs sm:text-sm cursor-pointer"
          >
            {myBet
              ? 'Ставка принята'
              : state.phase === 'betting'
              ? `Поставить (${bet})`
              : 'Ожидайте следующий раунд'}
          </button>
        )}
      </div>
    </div>
  );
}
