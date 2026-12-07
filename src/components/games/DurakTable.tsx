import React, { useMemo, useState } from 'react';
import { RotateCcw, ArrowRightLeft } from 'lucide-react';
import type { DurakState, GameRoomView, PlayingCard, Suit } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { CardVisual, formatSuit } from '../CardVisual.tsx';
import { ChipStack, DeckShoe, FeltSpotlight } from '../TableDecor.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';

function canBeat(attack: PlayingCard, defense: PlayingCard, trump: Suit): boolean {
  if (defense.suit === attack.suit) return defense.rank > attack.rank;
  return defense.suit === trump && attack.suit !== trump;
}

export function DurakTable({ room, state }: { room: GameRoomView; state: DurakState }) {
  const { profile, sendWs } = useClub();
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  if (!profile) return null;

  const myPlayer = state.players.find((p) => p.playerId === profile.id);
  const opponents = state.players.filter((p) => p.playerId !== profile.id);
  const myCards = useMemo(() => myPlayer?.cards ?? [], [myPlayer?.cards]);
  const isDefender = myPlayer?.seatIndex === state.defenderSeat;
  const isInitialAttacker = myPlayer?.seatIndex === state.attackerSeat;

  const undefendedIndex = state.tablePairs.findIndex((p) => !p.defense);
  const allDefended = state.tablePairs.length > 0 && undefendedIndex === -1;

  const validRanksOnTable = useMemo(() => {
    const s = new Set<number>();
    for (const pair of state.tablePairs) {
      s.add(pair.attack.rank);
      if (pair.defense) s.add(pair.defense.rank);
    }
    return s;
  }, [state.tablePairs]);

  const canTransferWithSelected = useMemo(() => {
    if (!isDefender || state.defenderTaking || state.tablePairs.length === 0) return false;
    if (state.tablePairs.some((p) => p.defense !== null)) return false;
    const card = myCards.find((c) => c.id === selectedCardId);
    return Boolean(card && card.rank === state.tablePairs[0].attack.rank);
  }, [isDefender, myCards, selectedCardId, state.defenderTaking, state.tablePairs]);

  const isCardPlayable = (card: PlayingCard): boolean => {
    if (state.phase === 'finished' || !myPlayer || myPlayer.finishedPlace !== null) return false;
    if (isDefender) {
      if (state.defenderTaking) return false;
      const target = state.tablePairs.find((p) => !p.defense);
      if (!target) return false;
      const canTransfer =
        state.tablePairs.every((p) => !p.defense) && card.rank === state.tablePairs[0].attack.rank;
      return canBeat(target.attack, card, state.trumpSuit) || canTransfer;
    }
    if (state.tablePairs.length === 0) return isInitialAttacker;
    if (state.tablePairs.length >= 6) return false;
    return validRanksOnTable.has(card.rank);
  };

  const handleCardClick = (card: PlayingCard) => {
    if (state.phase === 'finished') return;
    playTone(profile.preferences.soundEnabled, 'card');
    triggerHaptic(profile.preferences.hapticsEnabled, 'light');

    if (isDefender) {
      if (state.defenderTaking) return;
      const targetIdx = state.tablePairs.findIndex((p) => !p.defense);
      if (targetIdx === -1) return;
      const target = state.tablePairs[targetIdx];

      const canTransfer =
        state.tablePairs.every((p) => !p.defense) && card.rank === state.tablePairs[0].attack.rank;
      if (canTransfer && !canBeat(target.attack, card, state.trumpSuit)) {
        sendWs({
          type: 'game:action',
          code: room.code,
          action: { move: 'transfer', cardId: card.id },
        });
        setSelectedCardId(null);
        return;
      }

      if (canTransfer && selectedCardId !== card.id) {
        setSelectedCardId(card.id);
        return;
      }

      if (canBeat(target.attack, card, state.trumpSuit)) {
        sendWs({
          type: 'game:action',
          code: room.code,
          action: { move: 'defend', cardId: card.id, pairIndex: targetIdx },
        });
        setSelectedCardId(null);
      }
      return;
    }

    // Attacker click
    if (!isCardPlayable(card)) return;
    sendWs({
      type: 'game:action',
      code: room.code,
      action: { move: 'attack', cardId: card.id },
    });
  };

  const handleMove = (move: 'take' | 'pass' | 'transfer') => {
    playTone(profile.preferences.soundEnabled, 'tap');
    triggerHaptic(profile.preferences.hapticsEnabled, 'light');
    sendWs({
      type: 'game:action',
      code: room.code,
      action: move === 'transfer' ? { move, cardId: selectedCardId } : { move },
    });
    setSelectedCardId(null);
  };

  const oppGridClass =
    opponents.length <= 1
      ? 'grid-cols-1'
      : opponents.length === 2
      ? 'grid-cols-2'
      : 'grid-cols-2 sm:grid-cols-3';

  return (
    <div className="flex-1 flex flex-col justify-between gap-2 sm:gap-3">
      <div className="table-felt-crimson rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 lg:p-6 text-white overflow-hidden flex-1 flex flex-col justify-between">
        <FeltSpotlight />

        <div className="relative z-10 flex-1 flex flex-col justify-between gap-2 sm:gap-4">
          {/* Top Row: Compact Opponents + Trump & Deck */}
          <div className="flex items-stretch justify-between gap-1.5 sm:gap-3">
            <div className={`grid ${oppGridClass} gap-1.5 sm:gap-2.5 flex-1 min-w-0`}>
              {opponents.map((opp, idx) => {
                const seatMeta = room.seats.find((s) => s.playerId === opp.playerId);
                const role =
                  opp.seatIndex === state.defenderSeat
                    ? 'Бьёт'
                    : opp.seatIndex === state.attackerSeat
                    ? 'Ходит'
                    : 'В игре';
                const badgeColor = [
                  'from-amber-300 to-orange-500 text-slate-950',
                  'from-sky-400 to-indigo-500 text-white',
                  'from-emerald-400 to-teal-500 text-slate-950',
                ][idx % 3];
                const fanCount = Math.min(4, Math.max(0, opp.cardCount));

                return (
                  <div
                    key={opp.playerId}
                    className={`rounded-xl sm:rounded-2xl px-2 py-1.5 sm:px-3.5 sm:py-2.5 border-2 flex items-center justify-between gap-1.5 min-w-0 ${
                      opp.seatIndex === state.defenderSeat
                        ? 'bg-amber-400/18 border-amber-300/70'
                        : opp.seatIndex === state.attackerSeat
                        ? 'bg-white/12 border-emerald-400/60'
                        : 'bg-black/30 border-white/12'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-br ${badgeColor} font-extrabold text-[9px] sm:text-[11px] flex items-center justify-center shrink-0`}>
                        {seatMeta?.initials ?? 'ИГ'}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] sm:text-xs font-bold truncate">{seatMeta?.displayName}</div>
                        <div className="text-[10px] sm:text-[11px] text-rose-100/85 font-mono-num truncate">
                          {opp.finishedPlace ? `#${opp.finishedPlace}` : `${role} · ${opp.cardCount} к.`}
                        </div>
                      </div>
                    </div>

                    {fanCount > 0 && (
                      <div className="hidden md:flex items-center pr-1 shrink-0" aria-hidden="true">
                        {Array.from({ length: fanCount }).map((_, ci) => (
                          <div
                            key={ci}
                            className="w-3.5 h-5 -ml-1.5 first:ml-0 rounded-[4px] bg-gradient-to-br from-indigo-600 to-slate-900 border border-amber-300/60 shadow-sm"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Compact Trump & Deck Block */}
            <div className="shrink-0 flex items-center gap-1.5 sm:gap-3 rounded-xl sm:rounded-2xl px-2 py-1 sm:px-3.5 sm:py-2 bg-black/35 border border-amber-300/25 shadow-inner">
              <div className="text-center">
                <div className="text-[8px] sm:text-[10px] uppercase tracking-wider text-rose-100/70 leading-none">
                  Козырь
                </div>
                <div className="text-base sm:text-xl font-bold leading-none mt-0.5 text-amber-300">
                  {formatSuit(state.trumpSuit)}
                </div>
                <div className="sm:hidden text-[9px] font-mono-num text-amber-100/80 mt-0.5">
                  {state.deckCount} к.
                </div>
              </div>
              {state.trumpCard && <CardVisual card={state.trumpCard} size="sm" />}
              <div className="hidden sm:block">
                <DeckShoe count={state.deckCount} />
              </div>
            </div>
          </div>

          {/* Center Battle Zone */}
          <div className="flex-1 min-h-[100px] sm:min-h-[155px] max-h-[185px] sm:max-h-none overflow-y-auto rounded-2xl sm:rounded-[26px] bg-black/25 border border-amber-300/22 shadow-[inset_0_2px_20px_rgba(0,0,0,0.4)] p-2.5 sm:p-5 flex flex-col items-center justify-center gap-1.5 sm:gap-3">
            {state.tablePairs.length === 0 ? (
              <div className="text-center space-y-1">
                <div className="text-xl sm:text-2xl text-white/25 font-display leading-none">{formatSuit(state.trumpSuit)}</div>
                <p className="text-[11px] sm:text-sm text-rose-50/90 max-w-md">
                  {isInitialAttacker
                    ? 'Ваш ход: нажмите на карту ниже для атаки'
                    : isDefender
                    ? 'Соперник делает первый ход...'
                    : state.summaryText}
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-5">
                {state.tablePairs.map((pair, idx) => (
                  <div key={pair.attack.id + idx} className="relative flex items-center">
                    <CardVisual card={pair.attack} size="md" />
                    {pair.defense && (
                      <div className="-ml-5 sm:-ml-7 mt-2 sm:mt-3">
                        <CardVisual card={pair.defense} size="md" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col items-center gap-0.5">
              <p className="text-[11px] sm:text-xs font-medium text-rose-100/90 text-center">{state.summaryText}</p>
              <span className="hidden sm:inline pointer-events-none select-none text-[10px] tracking-[0.24em] uppercase font-display font-bold text-white/16">
                LowRisk · Дурак
              </span>
            </div>
          </div>

          {/* Player Hand + Docked Action Controls */}
          {myPlayer && (
            <div className="pt-2 sm:pt-3 border-t border-white/12">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-emerald-100/90">
                  <ChipStack amount={room.minBet} size="sm" />
                  <span className="font-semibold">
                    Рука ({myCards.length}) ·{' '}
                    <span className="text-amber-300">
                      {isDefender ? 'Отбивайтесь' : isInitialAttacker ? 'Ваш ход' : 'Подкидывайте'}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
                  {state.phase === 'playing' && myPlayer.finishedPlace === null && isDefender && !state.defenderTaking && state.tablePairs.some((p) => !p.defense) && (
                    <>
                      {canTransferWithSelected && (
                        <button
                          type="button"
                          onClick={() => handleMove('transfer')}
                          className="h-8 sm:h-10 px-2.5 sm:px-4 rounded-lg sm:rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 font-semibold text-[11px] sm:text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>Перевести</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleMove('take')}
                        className="h-8 sm:h-10 px-3 sm:px-5 rounded-lg sm:rounded-xl btn-arcade-white font-bold text-[11px] sm:text-sm cursor-pointer"
                      >
                        Беру
                      </button>
                    </>
                  )}

                  {state.phase === 'playing' && myPlayer.finishedPlace === null && !isDefender && state.tablePairs.length > 0 && (allDefended || state.defenderTaking) && (
                    <button
                      type="button"
                      onClick={() => handleMove('pass')}
                      className="h-8 sm:h-10 px-3.5 sm:px-6 rounded-lg sm:rounded-xl btn-arcade-white font-bold text-[11px] sm:text-sm cursor-pointer"
                    >
                      {state.defenderTaking ? 'Отдать' : 'Бито'}
                    </button>
                  )}

                  {state.phase === 'finished' && (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'game:action', code: room.code, action: { type: 'new_round' } })}
                      className="h-8 sm:h-10 px-3 sm:px-4 rounded-lg sm:rounded-xl btn-arcade-white font-bold text-[11px] sm:text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Ещё раз</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Single-row crisp cards */}
              <div
                className={`flex items-end pt-2 pb-1 overflow-x-auto no-scrollbar ${
                  myCards.length <= 6
                    ? 'justify-center -space-x-1 sm:space-x-0 sm:gap-2'
                    : 'justify-start sm:justify-center -space-x-2.5 sm:-space-x-1.5 px-1'
                }`}
              >
                {myCards.map((card) => {
                  const playable = isCardPlayable(card);
                  return (
                    <CardVisual
                      key={card.id}
                      card={card}
                      size="lg"
                      selected={selectedCardId === card.id}
                      highlight={playable}
                      dimmed={state.phase === 'playing' && !playable}
                      onClick={() => handleCardClick(card)}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
