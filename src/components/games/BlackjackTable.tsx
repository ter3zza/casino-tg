import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { BlackjackState, GameRoomView } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { CardVisual } from '../CardVisual.tsx';
import { ChipStack, DeckShoe, FeltSpotlight } from '../TableDecor.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';

const OUTCOME_LABELS: Record<string, string> = {
  blackjack: 'Блэкджек 3:2',
  win: 'Победа',
  push: 'Ничья (Возврат)',
  lose: 'Проигрыш',
};

export function BlackjackTable({ room, state }: { room: GameRoomView; state: BlackjackState }) {
  const { profile, sendWs } = useClub();
  if (!profile) return null;

  const mySeat = state.seats.find((s) => s.playerId === profile.id);
  const isMyTurn = state.phase === 'player_turns' && mySeat && state.turnSeat === mySeat.seatIndex;
  const seatsGridClass =
    state.seats.length <= 1
      ? 'grid-cols-1 max-w-md mx-auto'
      : state.seats.length === 2
      ? 'grid-cols-2 max-w-3xl mx-auto'
      : 'grid-cols-2 sm:grid-cols-3';

  const act = (move: 'hit' | 'stand' | 'double') => {
    playTone(profile.preferences.soundEnabled, move === 'double' ? 'chip' : 'card');
    triggerHaptic(profile.preferences.hapticsEnabled, 'light');
    sendWs({ type: 'game:action', code: room.code, action: { move } });
  };

  return (
    <div className="flex-1 flex flex-col justify-between gap-2 sm:gap-3">
      <div className="table-felt rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 text-white overflow-hidden flex-1 flex flex-col justify-between">
        <FeltSpotlight />

        <div className="relative z-10 flex-1 flex flex-col justify-between gap-2 sm:gap-4">
          {/* Dealer + Shoe */}
          <div className="pb-2.5 sm:pb-4 border-b border-amber-300/20 flex flex-col items-center">
            <div className="flex items-center gap-6 justify-center">
              <div className="flex flex-col items-center">
                <div className="text-[11px] sm:text-xs text-emerald-100/85 mb-1.5 flex items-center gap-1.5">
                  <span>Дилер</span>
                  <span className="font-mono-num font-extrabold text-xs sm:text-sm px-2 py-0.5 rounded-lg bg-black/35 border border-white/15 text-amber-300">
                    {state.dealerScore}{state.dealerHidden ? ' + ?' : ''}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {state.dealerCards.map((c) => (
                    <CardVisual key={c.id} card={c} size="md" />
                  ))}
                  {state.dealerHidden && <CardVisual faceDown size="md" />}
                </div>
              </div>
              <div className="hidden sm:block">
                <DeckShoe />
              </div>
            </div>

            <div className="mt-1.5 sm:mt-2.5 text-center space-y-0.5">
              <p className="text-[11px] sm:text-sm font-medium text-emerald-50/90">{state.summaryText}</p>
              <div className="hidden sm:block pointer-events-none select-none text-[10px] tracking-[0.24em] uppercase font-display font-bold text-white/18">
                Blackjack pays 3 to 2 · LowRisk
              </div>
            </div>
          </div>

          {/* Symmetric Player Seats */}
          <div className={`grid ${seatsGridClass} gap-1.5 sm:gap-3.5`}>
            {state.seats.map((seat, seatIdx) => {
              const seatMeta = room.seats.find((s) => s.playerId === seat.playerId);
              const isMe = seat.playerId === profile.id;
              const active = state.turnSeat === seat.seatIndex;
              const badgeColor = isMe
                ? 'from-emerald-400 to-teal-500 text-slate-950'
                : ['from-amber-300 to-orange-500 text-slate-950', 'from-sky-400 to-indigo-500 text-white'][seatIdx % 2];

              return (
                <div
                  key={seat.playerId}
                  className={`rounded-xl sm:rounded-2xl p-2 sm:p-3.5 border-2 transition-colors ${
                    seat.outcome === 'win' || seat.outcome === 'blackjack'
                      ? 'bg-emerald-500/25 border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.28)]'
                      : active
                      ? 'bg-white/14 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                      : 'bg-black/28 border-white/12'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1.5">
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-br ${badgeColor} font-extrabold text-[9px] sm:text-[11px] flex items-center justify-center shrink-0`}>
                        {seatMeta?.initials ?? 'ИГ'}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] sm:text-sm font-bold truncate">
                          {seatMeta?.displayName ?? 'Игрок'}
                          {isMe ? ' (Вы)' : ''}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-mono-num text-emerald-100/80">
                          <ChipStack amount={seat.bet} size="sm" />
                          <span>{seat.bet}</span>
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-num text-xs sm:text-base font-extrabold px-1.5 sm:px-2 py-0.5 rounded-lg bg-black/35 border border-white/15 shrink-0">
                      {seat.score}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 sm:gap-1.5">
                    {seat.cards.map((c) => (
                      <CardVisual key={c.id} card={c} size="md" />
                    ))}
                  </div>

                  {seat.outcome && (
                    <div className="mt-1.5 text-[10px] sm:text-xs font-bold font-mono-num text-amber-300">
                      {OUTCOME_LABELS[seat.outcome]}
                      {seat.payout > 0 ? ` · +${seat.payout}` : ''}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {state.phase === 'settled' && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => sendWs({ type: 'game:action', code: room.code, action: { type: 'new_round' } })}
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-xl sm:rounded-2xl btn-arcade-white font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ещё раз</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      {isMyTurn && mySeat && (
        <div className="glass-panel rounded-2xl sm:rounded-3xl p-2 sm:p-3.5 grid grid-cols-3 gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => act('hit')}
            className="h-10 sm:h-12 rounded-xl sm:rounded-2xl btn-arcade-white font-bold text-xs sm:text-sm cursor-pointer"
          >
            Ещё
          </button>
          <button
            type="button"
            onClick={() => act('stand')}
            className="h-10 sm:h-12 rounded-xl sm:rounded-2xl bg-black/[0.06] dark:bg-white/[0.12] border border-slate-200 dark:border-white/15 font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Хватит
          </button>
          <button
            type="button"
            disabled={mySeat.cards.length !== 2 || profile.balance < mySeat.bet}
            onClick={() => act('double')}
            className="h-10 sm:h-12 rounded-xl sm:rounded-2xl bg-black/[0.06] dark:bg-white/[0.12] border border-slate-200 dark:border-white/15 disabled:opacity-40 font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Удвоить
          </button>
        </div>
      )}
    </div>
  );
}
