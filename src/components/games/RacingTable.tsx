import React, { useState } from 'react';
import { Eye, EyeOff, Flag, Play, Trophy } from 'lucide-react';
import type { GameRoomView, RacingState } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { ChipStack, FeltSpotlight } from '../TableDecor.tsx';

export function RacingTable({ room, state }: { room: GameRoomView; state: RacingState }) {
  const { profile, sendWs } = useClub();
  const [selectedHorse, setSelectedHorse] = useState<number>(1);
  const [bet, setBet] = useState(room.minBet);
  const [showOthers, setShowOthers] = useState(true);

  if (!profile) return null;

  const myBet = state.bets.find((b) => b.playerId === profile.id);

  const placeBet = () => {
    playTone(profile.preferences.soundEnabled, 'chip');
    triggerHaptic(profile.preferences.hapticsEnabled, 'light');
    sendWs({
      type: 'game:action',
      code: room.code,
      action: { move: 'bet', horseId: selectedHorse, amount: bet },
    });
  };

  const startNow = () => {
    playTone(profile.preferences.soundEnabled, 'tap');
    sendWs({ type: 'game:action', code: room.code, action: { move: 'start_now' } });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
      {/* Track Felt Table */}
      <div className="lg:col-span-2 table-felt rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 text-white overflow-hidden">
        <FeltSpotlight />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2 sm:mb-3">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-emerald-100/85">
              <ChipStack amount={myBet?.amount ?? bet} size="sm" />
              <span>
                Забег #{state.roundNumber} ·{' '}
                {state.phase === 'betting'
                  ? `${(state.countdownMs / 1000).toFixed(1)} с`
                  : state.phase === 'running'
                  ? 'Бег'
                  : 'Финиш'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowOthers((v) => !v)}
                title={showOthers ? 'Скрыть ставки других игроков' : 'Показать ставки других игроков'}
                className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-lg sm:rounded-xl border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  showOthers
                    ? 'bg-white/15 border-white/25 text-white'
                    : 'bg-black/30 border-white/10 text-emerald-100/60'
                }`}
              >
                {showOthers ? <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <EyeOff className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
                <span className="hidden sm:inline">Игроки</span>
              </button>
              {state.phase === 'betting' && (
                <button
                  type="button"
                  onClick={startNow}
                  className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg sm:rounded-xl bg-white/15 hover:bg-white/25 text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                  <span>Старт</span>
                </button>
              )}
            </div>
          </div>

          {/* 5 Horse Lanes */}
          <div className="space-y-1.5 sm:space-y-2">
            {state.horses.map((horse) => {
              const isPicked = (myBet?.horseId ?? selectedHorse) === horse.id;
              const isWinner = state.winningHorseId === horse.id;
              const laneBets = state.bets.filter(
                (b) => b.horseId === horse.id && (b.playerId === profile.id || showOthers),
              );
              return (
                <div
                  key={horse.id}
                  onClick={() => state.phase === 'betting' && setSelectedHorse(horse.id)}
                  className={`rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 border-2 transition-colors ${
                    isWinner
                      ? 'bg-amber-400/25 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                      : isPicked
                      ? 'bg-white/14 border-emerald-400/75'
                      : 'bg-black/28 border-white/12'
                  } ${state.phase === 'betting' ? 'cursor-pointer hover:bg-white/10' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs mb-1">
                    <div className="flex items-center gap-1.5 font-bold min-w-0">
                      <span
                        className="w-5 h-5 rounded-md text-[10px] font-mono-num font-extrabold text-white flex items-center justify-center shrink-0 shadow-sm"
                        style={{ backgroundColor: horse.color }}
                      >
                        #{horse.id}
                      </span>
                      <span className="truncate">{horse.name}</span>
                      {isWinner && <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {laneBets.slice(0, 2).map((b) => {
                        const mine = b.playerId === profile.id;
                        return (
                          <span
                            key={b.playerId}
                            title={`${b.displayName}: ${b.amount}`}
                            className={`px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-mono-num font-bold ${
                              mine
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-white/12 text-sky-100/80'
                            }`}
                          >
                            {mine ? 'Вы' : b.displayName.slice(0, 5)}
                          </span>
                        );
                      })}
                      <div className="font-mono-num font-bold text-amber-200 ml-1">
                        {horse.finishRank ? `#${horse.finishRank} · ` : ''}×{horse.odds}
                      </div>
                    </div>
                  </div>

                  {/* Track Bar with Starting Gate & Turf Stripes */}
                  <div
                    className="relative h-5 sm:h-6 rounded-lg sm:rounded-xl bg-black/45 border border-white/12 overflow-hidden flex items-center px-1"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 14px, transparent 14px, transparent 28px)',
                    }}
                  >
                    <div
                      className="w-1.5 h-4 rounded-sm bg-white/15 border border-white/25 mr-1 shrink-0"
                      aria-hidden="true"
                    />
                    <div
                      className="h-4 sm:h-5 rounded-md sm:rounded-lg flex items-center justify-end pr-1.5 shadow-sm transition-all duration-150"
                      style={{
                        width: `${Math.max(12, horse.progress * 0.92)}%`,
                        backgroundColor: horse.color,
                      }}
                    >
                      <span className="text-[10px] font-extrabold text-white font-mono-num drop-shadow">
                        #{horse.id}
                      </span>
                    </div>
                    <div
                      className="ml-auto h-full w-2.5 opacity-75 shrink-0"
                      style={{
                        backgroundImage:
                          'repeating-conic-gradient(#FFFFFF 0% 25%, #0F172A 0% 50%)',
                        backgroundSize: '6px 6px',
                      }}
                    />
                    <Flag className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 ml-1 shrink-0" />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-2 sm:mt-3 flex flex-col items-center gap-0.5">
            <p className="text-[11px] sm:text-sm text-emerald-100/90 text-center">{state.summaryText}</p>
            <span className="hidden sm:inline pointer-events-none select-none text-[10px] tracking-[0.22em] uppercase font-display font-bold text-white/16">
              LowRisk · Дерби
            </span>
          </div>
        </div>
      </div>

      {/* Betting Panel */}
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col-reverse lg:flex-col justify-between gap-2.5 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-4">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Выбранный скакун
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {state.horses.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  disabled={state.phase !== 'betting'}
                  onClick={() => setSelectedHorse(h.id)}
                  className={`min-h-[36px] sm:min-h-[42px] rounded-xl font-mono-num text-xs font-bold border cursor-pointer disabled:opacity-50 ${
                    selectedHorse === h.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                      : 'bg-black/[0.04] dark:bg-white/[0.08] border-slate-200 dark:border-white/10'
                  }`}
                >
                  #{h.id}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Ставка</div>
            <div className="grid grid-cols-4 gap-1.5">
              {[50, 100, 250, 500].map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={state.phase !== 'betting'}
                  onClick={() => setBet(v)}
                  className={`min-h-[34px] sm:min-h-[38px] rounded-xl font-mono-num text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                    bet === v
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                      : 'bg-black/[0.04] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Room Bets */}
          <div className="hidden sm:block pt-2 border-t border-slate-200/70 dark:border-white/10">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Ставки участников ({state.bets.length})
            </div>
            <div className="space-y-1.5 text-xs">
              {state.bets.slice(0, 4).map((b) => (
                <div key={b.playerId} className="flex justify-between font-mono-num">
                  <span className="truncate text-slate-600 dark:text-slate-300">{b.displayName}</span>
                  <span>
                    #{b.horseId} · {b.amount}
                    {b.payout > 0 ? ` → +${b.payout}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={state.phase !== 'betting' || profile.balance < bet}
          onClick={placeBet}
          className="w-full min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-45 font-bold text-xs sm:text-sm cursor-pointer"
        >
          {myBet ? `Изменить ставку на #${selectedHorse}` : `Поставить ${bet} на #${selectedHorse}`}
        </button>
      </div>
    </div>
  );
}
