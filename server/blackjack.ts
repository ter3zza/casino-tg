import type { BlackjackSeatState, BlackjackState, PlayingCard, RoomSeat } from '../src/types/club.ts';
import { createShuffledDeck } from './catalog.ts';

export interface InternalBlackjackData {
  deck: PlayingCard[];
  dealerHole: PlayingCard[];
  state: BlackjackState;
}

export function scoreBlackjackHand(cards: PlayingCard[]): { score: number; isSoft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 14) {
      aces += 1;
      total += 11;
    } else if (c.rank >= 10) {
      total += 10;
    } else {
      total += c.rank;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { score: total, isSoft: aces > 0 };
}

export function initBlackjackRound(
  seats: RoomSeat[],
  minBet: number,
  roundNumber: number,
  deductChips: (playerId: string, amount: number) => number,
  creditChips: (playerId: string, amount: number, title: string) => void,
): InternalBlackjackData {
  const deck = [...createShuffledDeck(2), ...createShuffledDeck(2)];
  const dealerHole = [deck.pop()!, deck.pop()!];
  const dealerVisibleEval = scoreBlackjackHand([dealerHole[0]]);

  const bjSeats: BlackjackSeatState[] = seats.map((s) => {
    const bet = deductChips(s.playerId, minBet);
    const cards = [deck.pop()!, deck.pop()!];
    const evalHand = scoreBlackjackHand(cards);
    const isBj = evalHand.score === 21;
    return {
      playerId: s.playerId,
      seatIndex: s.seatIndex,
      cards,
      score: evalHand.score,
      isSoft: evalHand.isSoft,
      bet,
      doubled: false,
      stood: isBj,
      busted: false,
      blackjack: isBj,
      payout: 0,
    };
  });

  const firstPending = bjSeats.find((s) => !s.stood && !s.busted);
  const data: InternalBlackjackData = {
    deck,
    dealerHole,
    state: {
      kind: 'blackjack',
      roundNumber,
      phase: firstPending ? 'player_turns' : 'dealer_turn',
      turnSeat: firstPending ? firstPending.seatIndex : null,
      dealerCards: [dealerHole[0]],
      dealerHidden: true,
      dealerScore: dealerVisibleEval.score,
      seats: bjSeats,
      summaryText: firstPending ? 'Выберите действие: Ещё, Хватит или Удвоить' : 'Дилер открывает карты',
    },
  };

  if (!firstPending) {
    settleBlackjackDealer(data, creditChips);
  }
  return data;
}

export function settleBlackjackDealer(
  data: InternalBlackjackData,
  creditChips: (playerId: string, amount: number, title: string) => void,
): void {
  const { state, dealerHole, deck } = data;
  state.dealerHidden = false;
  state.dealerCards = [...dealerHole];
  let dealerEval = scoreBlackjackHand(state.dealerCards);

  const anyLive = state.seats.some((s) => !s.busted && !s.blackjack);
  while (anyLive && dealerEval.score < 17 && deck.length > 0) {
    state.dealerCards.push(deck.pop()!);
    dealerEval = scoreBlackjackHand(state.dealerCards);
  }
  state.dealerScore = dealerEval.score;
  state.phase = 'settled';
  state.turnSeat = null;

  const dealerBj = dealerHole.length === 2 && scoreBlackjackHand(dealerHole).score === 21;

  for (const seat of state.seats) {
    if (seat.busted) {
      seat.outcome = 'lose';
      seat.payout = 0;
    } else if (seat.blackjack && !dealerBj) {
      seat.outcome = 'blackjack';
      seat.payout = Math.floor(seat.bet * 2.25);
    } else if (dealerBj && !seat.blackjack) {
      seat.outcome = 'lose';
      seat.payout = 0;
    } else if (dealerEval.score > 21 || seat.score > dealerEval.score) {
      seat.outcome = 'win';
      seat.payout = Math.floor(seat.bet * 1.8);
    } else if (seat.score === dealerEval.score) {
      seat.outcome = 'push';
      seat.payout = seat.bet;
    } else {
      seat.outcome = 'lose';
      seat.payout = 0;
    }

    if (seat.payout > 0) {
      creditChips(
        seat.playerId,
        seat.payout,
        seat.outcome === 'push' ? 'Возврат в Блэкджеке' : 'Выигрыш в Блэкджеке (комиссия 10%)',
      );
    }
  }

  state.summaryText =
    dealerEval.score > 21
      ? `У дилера перебор (${dealerEval.score}) · Комиссия 10%`
      : `У дилера ${dealerEval.score} · Раунд завершён (комиссия 10%)`;
}

export function applyBlackjackAction(
  data: InternalBlackjackData,
  playerId: string,
  move: 'hit' | 'stand' | 'double',
  deductChips: (playerId: string, amount: number) => number,
  creditChips: (playerId: string, amount: number, title: string) => void,
): { ok: boolean; error?: string; actionLabel?: string } {
  const { state, deck } = data;
  if (state.phase !== 'player_turns' || state.turnSeat === null) {
    return { ok: false, error: 'Сейчас нельзя сделать ход' };
  }

  const seat = state.seats.find((s) => s.playerId === playerId);
  if (!seat || seat.seatIndex !== state.turnSeat) {
    return { ok: false, error: 'Сейчас не ваш ход' };
  }

  let actionLabel = '';
  if (move === 'hit') {
    const card = deck.pop()!;
    seat.cards.push(card);
    const evalHand = scoreBlackjackHand(seat.cards);
    seat.score = evalHand.score;
    seat.isSoft = evalHand.isSoft;
    if (seat.score > 21) {
      seat.busted = true;
      seat.stood = true;
    } else if (seat.score === 21) {
      seat.stood = true;
    }
    actionLabel = 'Ещё';
  } else if (move === 'stand') {
    seat.stood = true;
    actionLabel = 'Хватит';
  } else if (move === 'double') {
    if (seat.cards.length !== 2) {
      return { ok: false, error: 'Удвоение доступно только на первых двух картах' };
    }
    const extra = deductChips(playerId, seat.bet);
    if (extra <= 0) {
      return { ok: false, error: 'Недостаточно фишек для удвоения' };
    }
    seat.bet += extra;
    seat.doubled = true;
    seat.cards.push(deck.pop()!);
    const evalHand = scoreBlackjackHand(seat.cards);
    seat.score = evalHand.score;
    seat.isSoft = evalHand.isSoft;
    if (seat.score > 21) seat.busted = true;
    seat.stood = true;
    actionLabel = 'Удвоение';
  } else {
    return { ok: false, error: 'Неизвестный ход' };
  }

  if (seat.stood || seat.busted) {
    const nextSeat = state.seats.find((s) => s.seatIndex > seat.seatIndex && !s.stood && !s.busted);
    if (nextSeat) {
      state.turnSeat = nextSeat.seatIndex;
    } else {
      settleBlackjackDealer(data, creditChips);
    }
  }

  return { ok: true, actionLabel };
}

export function chooseBlackjackBotMove(
  data: InternalBlackjackData,
  botId: string,
): 'hit' | 'stand' | 'double' {
  const seat = data.state.seats.find((s) => s.playerId === botId);
  if (!seat) return 'stand';
  if (seat.cards.length === 2 && (seat.score === 10 || seat.score === 11)) {
    return Math.random() < 0.5 ? 'double' : 'hit';
  }
  if (seat.score < 17 || (seat.isSoft && seat.score === 17)) {
    return 'hit';
  }
  return 'stand';
}
