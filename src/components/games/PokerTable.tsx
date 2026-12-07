import React, { useState } from 'react';
import { BookOpen, RotateCcw, Trophy, X } from 'lucide-react';
import type { GameRoomView, PokerState } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { CardVisual } from '../CardVisual.tsx';
import { ChipStack, DealerPuck, DeckShoe, FeltSpotlight } from '../TableDecor.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';

const STREET_LABELS: Record<PokerState['street'], string> = {
  preflop: 'Префлоп',
  flop: 'Флоп',
  turn: 'Тёрн',
  river: 'Ривер',
  showdown: 'Вскрытие',
};

interface ComboGuideItem {
  rank: number;
  name: string;
  desc: string;
  cards: Array<{ label: string; red?: boolean }>;
}

const POKER_COMBOS: ComboGuideItem[] = [
  {
    rank: 1,
    name: 'Роял-флеш',
    desc: 'От 10 до туза одной масти',
    cards: [{ label: '10♠' }, { label: 'J♠' }, { label: 'Q♠' }, { label: 'K♠' }, { label: 'A♠' }],
  },
  {
    rank: 2,
    name: 'Стрит-флеш',
    desc: 'Пять карт по порядку одной масти',
    cards: [
      { label: '5♥', red: true },
      { label: '6♥', red: true },
      { label: '7♥', red: true },
      { label: '8♥', red: true },
      { label: '9♥', red: true },
    ],
  },
  {
    rank: 3,
    name: 'Каре',
    desc: 'Четыре карты одного достоинства',
    cards: [
      { label: 'Q♠' },
      { label: 'Q♥', red: true },
      { label: 'Q♦', red: true },
      { label: 'Q♣' },
      { label: '7♠' },
    ],
  },
  {
    rank: 4,
    name: 'Фулл-хаус',
    desc: 'Тройка и одна пара',
    cards: [
      { label: 'K♠' },
      { label: 'K♥', red: true },
      { label: 'K♣' },
      { label: '9♦', red: true },
      { label: '9♠' },
    ],
  },
  {
    rank: 5,
    name: 'Флеш',
    desc: 'Любые пять карт одной масти',
    cards: [
      { label: '2♦', red: true },
      { label: '6♦', red: true },
      { label: '9♦', red: true },
      { label: 'J♦', red: true },
      { label: 'A♦', red: true },
    ],
  },
  {
    rank: 6,
    name: 'Стрит',
    desc: 'Пять карт по порядку разных мастей',
    cards: [
      { label: '7♣' },
      { label: '8♦', red: true },
      { label: '9♠' },
      { label: '10♥', red: true },
      { label: 'J♣' },
    ],
  },
  {
    rank: 7,
    name: 'Сет',
    desc: 'Три карты одного достоинства',
    cards: [
      { label: '8♠' },
      { label: '8♥', red: true },
      { label: '8♣' },
      { label: 'A♦', red: true },
      { label: '4♠' },
    ],
  },
  {
    rank: 8,
    name: 'Две пары',
    desc: 'Две разные пары карт',
    cards: [
      { label: 'J♠' },
      { label: 'J♥', red: true },
      { label: '5♦', red: true },
      { label: '5♣' },
      { label: 'A♠' },
    ],
  },
  {
    rank: 9,
    name: 'Пара',
    desc: 'Две карты одного достоинства',
    cards: [
      { label: '10♠' },
      { label: '10♦', red: true },
      { label: 'K♣' },
      { label: '7♥', red: true },
      { label: '3♠' },
    ],
  },
  {
    rank: 10,
    name: 'Старшая карта',
    desc: 'Оценивается по самой старшей карте',
    cards: [
      { label: 'A♣' },
      { label: 'J♦', red: true },
      { label: '8♠' },
      { label: '5♥', red: true },
      { label: '2♣' },
    ],
  },
];

export function PokerTable({ room, state }: { room: GameRoomView; state: PokerState }) {
  const { profile, sendWs } = useClub();
  const [raiseMul, setRaiseMul] = useState(1);
  const [guideOpen, setGuideOpen] = useState(false);

  if (!profile) return null;

  const myPlayer = state.players.find((p) => p.playerId === profile.id);
  const opponents = state.players.filter((p) => p.playerId !== profile.id);
  const isMyTurn = myPlayer && state.turnSeat === myPlayer.seatIndex && state.street !== 'showdown';
  const toCall = myPlayer ? Math.max(0, state.currentBet - myPlayer.betThisStreet) : 0;
  const raiseAmount = state.minRaise * raiseMul;
  const iWonShowdown = Boolean(state.street === 'showdown' && myPlayer && state.winnerIds.includes(myPlayer.playerId));

  const act = (move: 'fold' | 'check' | 'call' | 'raise', amount?: number) => {
    playTone(profile.preferences.soundEnabled, move === 'fold' ? 'card' : 'chip');
    triggerHaptic(profile.preferences.hapticsEnabled, 'light');
    sendWs({ type: 'game:action', code: room.code, action: { move, amount } });
  };

  const oppGridClass =
    opponents.length <= 1
      ? 'grid-cols-1 max-w-md mx-auto'
      : opponents.length === 2
      ? 'grid-cols-2 max-w-3xl mx-auto'
      : 'grid-cols-2 sm:grid-cols-3';

  const slotSuits = ['♠', '♥', '♦', '♣', '★'];

  return (
    <div className="flex-1 flex flex-col justify-between gap-2 sm:gap-3">
      {/* Mahogany & Brass Felt Table */}
      <div className="table-felt rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 lg:p-6 text-white overflow-hidden flex-1 flex flex-col justify-between">
        <FeltSpotlight />

        <div className="relative z-10 flex-1 flex flex-col justify-between gap-2 sm:gap-4">
          {/* Top bar inside felt */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-sm font-medium text-emerald-100/90">
              <span>{STREET_LABELS[state.street]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-bold text-amber-300">
                Банк {state.pot.toLocaleString('ru-RU')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="h-7 sm:h-9 px-2 sm:px-3.5 rounded-lg sm:rounded-xl bg-black/30 hover:bg-black/45 border border-amber-300/35 text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span className="sm:hidden">Комбинации</span>
              <span className="hidden sm:inline">Памятка комбинаций</span>
            </button>
          </div>

          {/* Symmetric Opponent Seats */}
          <div className={`grid ${oppGridClass} gap-1.5 sm:gap-3`}>
            {opponents.map((opp, oppIdx) => {
              const seatMeta = room.seats.find((s) => s.playerId === opp.playerId);
              const isTurn = state.turnSeat === opp.seatIndex;
              const isWinner = state.winnerIds.includes(opp.playerId);
              const badgeColors = [
                'from-amber-300 to-orange-500 text-slate-950',
                'from-sky-400 to-indigo-500 text-white',
                'from-rose-400 to-fuchsia-500 text-white',
              ][oppIdx % 3];

              return (
                <div
                  key={opp.playerId}
                  className={`rounded-xl sm:rounded-2xl p-1.5 sm:p-3 border-2 transition-all ${
                    isWinner
                      ? 'bg-emerald-500/25 border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.28)]'
                      : isTurn
                      ? 'bg-white/14 border-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.26)]'
                      : 'bg-black/30 border-white/12'
                  } ${opp.folded ? 'opacity-55' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <div className={`w-6 h-6 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-gradient-to-br ${badgeColors} font-extrabold text-[9px] sm:text-xs flex items-center justify-center shrink-0 shadow-md`}>
                        {seatMeta?.initials ?? 'ИГ'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] sm:text-sm font-bold truncate">
                            {seatMeta?.displayName ?? 'Игрок'}
                          </span>
                          {state.dealerSeat === opp.seatIndex && <DealerPuck />}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-emerald-100/85 font-mono-num truncate">
                          {opp.betThisStreet > 0 && <ChipStack amount={opp.betThisStreet} size="sm" />}
                          <span className="truncate">
                            {opp.folded
                              ? 'Фолд'
                              : opp.payout
                              ? `+${opp.payout}`
                              : opp.betThisStreet > 0
                              ? `${opp.betThisStreet}`
                              : seatMeta?.lastAction ?? 'За столом'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex -space-x-2 sm:space-x-0 sm:gap-1 shrink-0">
                      {opp.holeCards ? (
                        opp.holeCards.map((c) => <CardVisual key={c.id} card={c} size="sm" />)
                      ) : (
                        <>
                          <CardVisual faceDown size="sm" />
                          <CardVisual faceDown size="sm" />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center Oval Poker Felt Inlay + Pot Chips + Deck Shoe */}
          <div className="rounded-2xl sm:rounded-[26px] py-2 px-2 sm:py-4 sm:px-6 bg-black/22 border border-amber-300/22 shadow-[inset_0_2px_20px_rgba(0,0,0,0.38)] flex flex-col items-center gap-2 sm:gap-3.5">
            {/* Pot Pile */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-4">
              <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 sm:px-4 sm:py-2 rounded-xl sm:rounded-2xl bg-black/35 border border-amber-300/30 shadow-sm">
                <ChipStack amount={Math.max(50, state.pot)} size="sm" />
                <div className="text-left">
                  <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-emerald-100/70 leading-none">
                    Банк
                  </div>
                  <div className="font-mono-num text-xs sm:text-base font-extrabold text-amber-300 leading-tight">
                    {state.pot.toLocaleString('ru-RU')}
                  </div>
                </div>
              </div>

              {state.currentBet > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-2 rounded-xl sm:rounded-2xl bg-black/25 border border-white/12 text-[11px] sm:text-xs font-mono-num">
                  <ChipStack amount={state.currentBet} size="sm" />
                  <span>Ставка {state.currentBet}</span>
                </div>
              )}
            </div>

            {/* Community Cards + Deck Shoe (Always 1 crisp row on mobile & desktop) */}
            <div className="flex items-center justify-center gap-3 sm:gap-5 w-full">
              <div className="hidden md:block">
                <DeckShoe />
              </div>

              <div className="flex items-center justify-center gap-1 sm:gap-2.5 flex-nowrap">
                {Array.from({ length: 5 }).map((_, idx) => {
                  const card = state.communityCards[idx];
                  return card ? (
                    <CardVisual key={card.id} card={card} size="md" />
                  ) : (
                    <div
                      key={idx}
                      className="w-[44px] h-[64px] sm:w-14 sm:h-20 rounded-xl border border-amber-200/20 bg-black/20 shadow-[inset_0_2px_8px_rgba(0,0,0,0.35)] flex items-center justify-center text-white/18 font-display text-sm sm:text-lg select-none"
                    >
                      {slotSuits[idx]}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col items-center gap-1">
              {state.street === 'showdown' ? (
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] sm:text-sm font-bold text-center ${
                    iWonShowdown ? 'bg-white text-slate-950 shadow-md' : 'bg-black/35 text-emerald-100'
                  }`}
                >
                  {iWonShowdown && <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />}
                  <span>{state.summaryText}</span>
                </div>
              ) : (
                <p className="text-[11px] sm:text-sm font-medium text-emerald-50/90 text-center">
                  {state.summaryText}
                </p>
              )}
              <div className="hidden sm:block pointer-events-none select-none text-[10px] tracking-[0.24em] uppercase font-display font-bold text-white/18">
                LowRisk · Texas Hold’em
              </div>
            </div>
          </div>

          {/* Balanced Bottom Player Seat */}
          {myPlayer && (
            <div className="pt-2 sm:pt-3.5 border-t border-white/12 flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
                <div className="flex gap-1 sm:gap-2.5 shrink-0">
                  {(myPlayer.holeCards ?? []).map((c) => (
                    <CardVisual key={c.id} card={c} size="lg" highlight={Boolean(isMyTurn)} />
                  ))}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[11px] sm:text-xs text-emerald-100/85">
                    <span className="font-semibold">Вы</span>
                    {state.dealerSeat === myPlayer.seatIndex && <DealerPuck />}
                    {isMyTurn && (
                      <span className="text-amber-300 font-bold">· Ваш ход</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="font-display text-sm sm:text-lg font-extrabold mt-0.5 text-left hover:text-amber-300 transition-colors cursor-pointer truncate max-w-full"
                  >
                    {myPlayer.handName ?? 'Оценка руки'}
                  </button>
                  <div className="text-[11px] sm:text-xs font-mono-num text-emerald-200/90 mt-0.5 flex items-center gap-1.5">
                    <span>В банке: {myPlayer.totalBet}</span>
                    {myPlayer.payout ? <span className="text-amber-300 font-bold">· +{myPlayer.payout}</span> : null}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {myPlayer.totalBet > 0 && state.street !== 'showdown' && (
                  <div className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-black/25 border border-white/12">
                    <ChipStack amount={myPlayer.totalBet} size="md" />
                    <div className="text-xs font-mono-num">
                      <div className="text-[10px] text-emerald-100/70">Ваша ставка</div>
                      <div className="font-bold text-white">{myPlayer.totalBet}</div>
                    </div>
                  </div>
                )}

                {state.street === 'showdown' && (
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'game:action', code: room.code, action: { type: 'new_round' } })}
                    className="h-9 sm:h-12 px-3 sm:px-6 rounded-xl sm:rounded-2xl btn-arcade-white font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>Ещё раз</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Thumb Controls */}
      {isMyTurn && (
        <div className="glass-panel rounded-2xl sm:rounded-3xl p-2 sm:p-3.5 space-y-1.5 sm:space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Повышение</span>
            <div className="flex gap-1.5">
              {[1, 2, 4].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRaiseMul(m)}
                  className={`h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg sm:rounded-xl font-mono-num text-[11px] sm:text-xs font-semibold cursor-pointer ${
                    raiseMul === m
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'bg-black/[0.05] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                  }`}
                >
                  +{state.minRaise * m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => act('fold')}
              className="h-10 sm:h-12 rounded-xl sm:rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25 font-semibold text-xs sm:text-sm cursor-pointer"
            >
              Фолд
            </button>

            {toCall === 0 ? (
              <button
                type="button"
                onClick={() => act('check')}
                className="h-10 sm:h-12 rounded-xl sm:rounded-2xl bg-black/[0.06] dark:bg-white/[0.12] border border-slate-200 dark:border-white/15 font-semibold text-xs sm:text-sm cursor-pointer"
              >
                Чек
              </button>
            ) : (
              <button
                type="button"
                onClick={() => act('call')}
                className="h-10 sm:h-12 rounded-xl sm:rounded-2xl bg-black/[0.06] dark:bg-white/[0.12] border border-slate-200 dark:border-white/15 font-semibold text-xs sm:text-sm font-mono-num cursor-pointer"
              >
                Колл {toCall}
              </button>
            )}

            <button
              type="button"
              onClick={() => act('raise', raiseAmount)}
              className="h-10 sm:h-12 rounded-xl sm:rounded-2xl btn-arcade-white font-bold text-xs sm:text-sm font-mono-num cursor-pointer"
            >
              Рейз +{raiseAmount}
            </button>
          </div>
        </div>
      )}

      {/* Poker Combinations Cheat-Sheet Modal */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-2 sm:p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[86dvh] flex flex-col glass-panel-strong rounded-3xl p-4 sm:p-6 safe-bottom overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Техасский Холдем · от сильной к младшей
                </div>
                <h2 className="text-lg sm:text-xl font-bold mt-0.5">Памятка комбинаций</h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Закрыть памятку"
                className="w-9 h-9 rounded-xl bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/20 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pr-1">
              {POKER_COMBOS.map((combo) => {
                const isMine = myPlayer?.handName === combo.name;
                return (
                  <div
                    key={combo.rank}
                    className={`rounded-2xl p-3 border transition-colors ${
                      isMine
                        ? 'bg-emerald-500/15 border-emerald-500/50 dark:bg-white/12 dark:border-white/40'
                        : 'bg-black/[0.03] dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs text-slate-400 w-5">
                          {String(combo.rank).padStart(2, '0')}
                        </span>
                        <span className="font-semibold text-sm">{combo.name}</span>
                      </div>
                      {isMine && (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Сейчас у вас
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pl-7">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {combo.desc}
                      </span>
                      <div className="flex gap-1">
                        {combo.cards.map((c, idx) => (
                          <span
                            key={idx}
                            className={`px-1.5 py-0.5 rounded-md bg-white text-[11px] font-mono-num font-bold shadow-xs ${
                              c.red ? 'text-red-600' : 'text-slate-900'
                            }`}
                          >
                            {c.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="mt-4 w-full min-h-[46px] rounded-2xl btn-arcade-white font-bold text-sm cursor-pointer shrink-0"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
