import type { PlayingCard, PokerPlayerState, PokerState, RoomSeat } from '../src/types/club.ts';
import { createShuffledDeck } from './catalog.ts';

export interface InternalPokerData {
  deck: PlayingCard[];
  holeMap: Record<string, PlayingCard[]>;
  state: PokerState;
}

interface HandScore {
  category: number; // 0..8
  tiebreakers: number[];
  nameRu: string;
}

const CATEGORY_NAMES = [
  'Старшая карта',
  'Пара',
  'Две пары',
  'Сет',
  'Стрит',
  'Флеш',
  'Фулл-хаус',
  'Каре',
  'Стрит-флеш',
];

function evaluate5(cards: PlayingCard[]): HandScore {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);

  const uniqueRanks = Array.from(new Set(ranks));
  let isStraight = false;
  let straightHigh = 0;

  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      isStraight = true;
      straightHigh = uniqueRanks[0];
    } else if (
      uniqueRanks[0] === 14 &&
      uniqueRanks[1] === 5 &&
      uniqueRanks[2] === 4 &&
      uniqueRanks[3] === 3 &&
      uniqueRanks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  const counts = new Map<number, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  if (isFlush && isStraight) {
    return { category: 8, tiebreakers: [straightHigh], nameRu: straightHigh === 14 ? 'Роял-флеш' : CATEGORY_NAMES[8] };
  }
  if (groups[0][1] === 4) {
    return { category: 7, tiebreakers: [groups[0][0], groups[1][0]], nameRu: CATEGORY_NAMES[7] };
  }
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return { category: 6, tiebreakers: [groups[0][0], groups[1][0]], nameRu: CATEGORY_NAMES[6] };
  }
  if (isFlush) {
    return { category: 5, tiebreakers: ranks, nameRu: CATEGORY_NAMES[5] };
  }
  if (isStraight) {
    return { category: 4, tiebreakers: [straightHigh], nameRu: CATEGORY_NAMES[4] };
  }
  if (groups[0][1] === 3) {
    return {
      category: 3,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      nameRu: CATEGORY_NAMES[3],
    };
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return {
      category: 2,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      nameRu: CATEGORY_NAMES[2],
    };
  }
  if (groups[0][1] === 2) {
    return {
      category: 1,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0], groups[3][0]],
      nameRu: CATEGORY_NAMES[1],
    };
  }
  return { category: 0, tiebreakers: ranks, nameRu: CATEGORY_NAMES[0] };
}

function compareHandScores(a: HandScore, b: HandScore): number {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const av = a.tiebreakers[i] ?? 0;
    const bv = b.tiebreakers[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

export function evaluateBestHand(cards: PlayingCard[]): HandScore {
  if (cards.length < 5) {
    const counts = new Map<number, number>();
    for (const c of cards) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
    const maxCount = Math.max(0, ...Array.from(counts.values()));
    const pairCount = Array.from(counts.values()).filter((v) => v === 2).length;
    if (maxCount >= 4) return { category: 7, tiebreakers: [], nameRu: 'Каре' };
    if (maxCount === 3 && pairCount >= 1) return { category: 6, tiebreakers: [], nameRu: 'Фулл-хаус' };
    if (maxCount === 3) return { category: 3, tiebreakers: [], nameRu: 'Сет' };
    if (pairCount >= 2) return { category: 2, tiebreakers: [], nameRu: 'Две пары' };
    if (maxCount === 2) return { category: 1, tiebreakers: [], nameRu: 'Пара' };
    return { category: 0, tiebreakers: [], nameRu: 'Старшая карта' };
  }

  let best: HandScore | null = null;
  const n = cards.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        for (let l = k + 1; l < n; l++) {
          for (let m = l + 1; m < n; m++) {
            const score = evaluate5([cards[i], cards[j], cards[k], cards[l], cards[m]]);
            if (!best || compareHandScores(score, best) > 0) {
              best = score;
            }
          }
        }
      }
    }
  }
  return best ?? { category: 0, tiebreakers: [], nameRu: 'Старшая карта' };
}

export function initPokerRound(
  seats: RoomSeat[],
  minBet: number,
  roundNumber: number,
  getBalance: (playerId: string) => number,
  deductChips: (playerId: string, amount: number) => number,
): InternalPokerData {
  const deck = createShuffledDeck(2);
  const holeMap: Record<string, PlayingCard[]> = {};
  const activeSeats = seats.filter((s) => s.isBot || getBalance(s.playerId) >= Math.max(20, Math.floor(minBet / 2)));
  const ordered = activeSeats.length >= 2 ? activeSeats : seats;
  const dealerIdx = (roundNumber - 1) % ordered.length;
  const smallBlindIdx = (dealerIdx + 1) % ordered.length;
  const bigBlindIdx = (dealerIdx + 2) % ordered.length;
  const sbAmount = Math.max(10, Math.floor(minBet / 2));
  const bbAmount = minBet;

  let pot = 0;
  const players: PokerPlayerState[] = ordered.map((seat, idx) => {
    const c1 = deck.pop()!;
    const c2 = deck.pop()!;
    holeMap[seat.playerId] = [c1, c2];

    let blind = 0;
    if (idx === smallBlindIdx) blind = deductChips(seat.playerId, sbAmount);
    else if (idx === bigBlindIdx) blind = deductChips(seat.playerId, bbAmount);
    pot += blind;

    return {
      playerId: seat.playerId,
      seatIndex: seat.seatIndex,
      holeCards: null,
      holeCount: 2,
      betThisStreet: blind,
      totalBet: blind,
      folded: false,
      allIn: !seat.isBot && getBalance(seat.playerId) === 0,
      actedThisStreet: false,
    };
  });

  const firstTurnIdx = (bigBlindIdx + 1) % players.length;

  return {
    deck,
    holeMap,
    state: {
      kind: 'poker',
      roundNumber,
      street: 'preflop',
      pot,
      currentBet: bbAmount,
      minRaise: bbAmount,
      dealerSeat: ordered[dealerIdx].seatIndex,
      turnSeat: players[firstTurnIdx].seatIndex,
      communityCards: [],
      players,
      winnerIds: [],
      summaryText: 'Префлоп: сделайте ставку или уравняйте блайнд',
    },
  };
}

function nextActiveSeat(players: PokerPlayerState[], afterSeatIndex: number): number | null {
  const startPos = players.findIndex((p) => p.seatIndex === afterSeatIndex);
  if (startPos === -1) return null;
  for (let step = 1; step <= players.length; step++) {
    const candidate = players[(startPos + step) % players.length];
    if (!candidate.folded && !candidate.allIn) {
      return candidate.seatIndex;
    }
  }
  return null;
}

function resolvePokerShowdown(
  data: InternalPokerData,
  creditChips: (playerId: string, amount: number, title: string) => void,
): void {
  const { state, holeMap, deck } = data;
  while (state.communityCards.length < 5 && deck.length > 0) {
    state.communityCards.push(deck.pop()!);
  }
  state.street = 'showdown';
  state.turnSeat = null;

  // Return any uncalled overbet above the second-highest totalBet before applying 10% commission
  const sortedByBet = [...state.players].sort((a, b) => b.totalBet - a.totalBet);
  const topBet = sortedByBet[0]?.totalBet ?? 0;
  const secondBet = sortedByBet[1]?.totalBet ?? 0;
  let uncalledExcess = 0;
  let uncalledPlayer: PokerPlayerState | undefined;
  if (topBet > secondBet && sortedByBet[0]) {
    uncalledExcess = topBet - secondBet;
    uncalledPlayer = sortedByBet[0];
  }

  const matchedPot = Math.max(0, state.pot - uncalledExcess);
  const commission = Math.floor(matchedPot * 0.1);
  const netPot = Math.max(0, matchedPot - commission);

  if (uncalledExcess > 0 && uncalledPlayer) {
    creditChips(uncalledPlayer.playerId, uncalledExcess, 'Возврат неуравненной ставки в Покере');
  }

  const contenders = state.players.filter((p) => !p.folded);
  if (contenders.length === 1) {
    const winner = contenders[0];
    const totalReturn = netPot + (uncalledPlayer?.playerId === winner.playerId ? uncalledExcess : 0);
    winner.payout = totalReturn;
    state.winnerIds = [winner.playerId];
    if (netPot > 0) {
      creditChips(winner.playerId, netPot, 'Победа в Покере (фолд соперников, комиссия 10%)');
    }
    state.summaryText = `Банк ${netPot} фишек забран без вскрытия (комиссия 10%)`;
    return;
  }

  let bestScore: HandScore | null = null;
  let winners: PokerPlayerState[] = [];

  for (const p of contenders) {
    const hole = holeMap[p.playerId] ?? [];
    const evalRes = evaluateBestHand([...hole, ...state.communityCards]);
    p.handName = evalRes.nameRu;
    if (!bestScore) {
      bestScore = evalRes;
      winners = [p];
    } else {
      const cmp = compareHandScores(evalRes, bestScore);
      if (cmp > 0) {
        bestScore = evalRes;
        winners = [p];
      } else if (cmp === 0) {
        winners.push(p);
      }
    }
  }

  const share = Math.floor(netPot / winners.length);
  const remainder = netPot - share * winners.length;
  state.winnerIds = winners.map((w) => w.playerId);

  winners.forEach((w, idx) => {
    const prize = share + (idx === 0 ? remainder : 0);
    w.payout = prize + (uncalledPlayer?.playerId === w.playerId ? uncalledExcess : 0);
    if (prize > 0) {
      creditChips(w.playerId, prize, `Выигрыш в Покере (${w.handName ?? 'Шоудаун'}, комиссия 10%)`);
    }
  });

  state.summaryText =
    winners.length > 1
      ? `Ничья: банк ${netPot} поделён (${bestScore?.nameRu ?? ''}, комиссия 10%)`
      : `Вскрытие: победа с комбинацией «${bestScore?.nameRu ?? ''}» (+${netPot}, комиссия 10%)`;
}

export function applyPokerAction(
  data: InternalPokerData,
  playerId: string,
  action: { move: 'fold' | 'check' | 'call' | 'raise'; amount?: number },
  getBalance: (playerId: string) => number,
  deductChips: (playerId: string, amount: number) => number,
  creditChips: (playerId: string, amount: number, title: string) => void,
): { ok: boolean; error?: string; actionLabel?: string } {
  const { state } = data;
  if (state.street === 'showdown' || state.turnSeat === null) {
    return { ok: false, error: 'Раздача уже завершена' };
  }

  const player = state.players.find((p) => p.playerId === playerId);
  if (!player || player.seatIndex !== state.turnSeat) {
    return { ok: false, error: 'Сейчас не ваш ход' };
  }

  let actionLabel = '';
  const toCall = Math.max(0, state.currentBet - player.betThisStreet);

  if (action.move === 'fold') {
    player.folded = true;
    player.actedThisStreet = true;
    actionLabel = 'Фолд';
  } else if (action.move === 'check') {
    if (toCall > 0) {
      return { ok: false, error: 'Нельзя чекнуть при активной ставке' };
    }
    player.actedThisStreet = true;
    actionLabel = 'Чек';
  } else if (action.move === 'call') {
    const paid = deductChips(playerId, toCall);
    player.betThisStreet += paid;
    player.totalBet += paid;
    state.pot += paid;
    player.actedThisStreet = true;
    if (paid < toCall || getBalance(playerId) === 0) {
      player.allIn = true;
    }
    actionLabel = toCall === 0 ? 'Чек' : `Колл ${paid}`;
  } else if (action.move === 'raise') {
    const raiseSize = Math.max(state.minRaise, Math.floor(Number(action.amount) || state.minRaise));
    const needed = toCall + raiseSize;
    const paid = deductChips(playerId, needed);
    if (paid <= toCall) {
      player.betThisStreet += paid;
      player.totalBet += paid;
      state.pot += paid;
      player.actedThisStreet = true;
      if (getBalance(playerId) === 0) player.allIn = true;
      actionLabel = `Олл-ин ${paid}`;
    } else {
      player.betThisStreet += paid;
      player.totalBet += paid;
      state.pot += paid;
      state.currentBet = player.betThisStreet;
      state.minRaise = Math.max(state.minRaise, paid - toCall);
      for (const other of state.players) {
        if (other.playerId !== playerId && !other.folded && !other.allIn) {
          other.actedThisStreet = false;
        }
      }
      player.actedThisStreet = true;
      if (getBalance(playerId) === 0) player.allIn = true;
      actionLabel = `Рейз до ${state.currentBet}`;
    }
  } else {
    return { ok: false, error: 'Неизвестное действие' };
  }

  const remaining = state.players.filter((p) => !p.folded);
  if (remaining.length <= 1) {
    resolvePokerShowdown(data, creditChips);
    return { ok: true, actionLabel };
  }

  const canAct = remaining.filter((p) => !p.allIn);
  const allMatched = remaining.every((p) => p.allIn || (p.actedThisStreet && p.betThisStreet === state.currentBet));

  if (allMatched || canAct.length === 0) {
    if (state.street === 'river' || canAct.length <= 1) {
      resolvePokerShowdown(data, creditChips);
      return { ok: true, actionLabel };
    }
    // Advance street
    for (const p of state.players) {
      p.betThisStreet = 0;
      p.actedThisStreet = false;
    }
    state.currentBet = 0;

    if (state.street === 'preflop') {
      state.street = 'flop';
      state.communityCards.push(data.deck.pop()!, data.deck.pop()!, data.deck.pop()!);
      state.summaryText = 'Флоп открыт';
    } else if (state.street === 'flop') {
      state.street = 'turn';
      state.communityCards.push(data.deck.pop()!);
      state.summaryText = 'Тёрн открыт';
    } else if (state.street === 'turn') {
      state.street = 'river';
      state.communityCards.push(data.deck.pop()!);
      state.summaryText = 'Ривер: финальный круг торгов';
    }

    state.turnSeat = nextActiveSeat(state.players, state.dealerSeat);
    if (state.turnSeat === null) {
      resolvePokerShowdown(data, creditChips);
    }
    return { ok: true, actionLabel };
  }

  state.turnSeat = nextActiveSeat(state.players, player.seatIndex);
  if (state.turnSeat === null) {
    resolvePokerShowdown(data, creditChips);
  }
  return { ok: true, actionLabel };
}

export function choosePokerBotMove(
  data: InternalPokerData,
  botId: string,
): { move: 'fold' | 'check' | 'call' | 'raise'; amount?: number } {
  const { state, holeMap } = data;
  const bot = state.players.find((p) => p.playerId === botId);
  if (!bot) return { move: 'check' };
  const toCall = Math.max(0, state.currentBet - bot.betThisStreet);
  const hole = holeMap[botId] ?? [];
  const score = evaluateBestHand([...hole, ...state.communityCards]);
  const highCard = Math.max(...hole.map((c) => c.rank), 2);

  if (toCall === 0) {
    if (score.category >= 2 || (score.category >= 1 && Math.random() < 0.45) || (highCard >= 13 && Math.random() < 0.25)) {
      return { move: 'raise', amount: state.minRaise };
    }
    return { move: 'check' };
  }

  if (score.category >= 2 || (score.category === 1 && toCall <= state.minRaise * 3) || (highCard >= 12 && toCall <= state.minRaise * 2)) {
    if (score.category >= 3 && Math.random() < 0.4) {
      return { move: 'raise', amount: state.minRaise };
    }
    return { move: 'call' };
  }

  if (toCall <= state.minRaise && Math.random() < 0.45) {
    return { move: 'call' };
  }
  return { move: 'fold' };
}

export function projectPokerForViewer(data: InternalPokerData, viewerId: string): PokerState {
  const { state, holeMap } = data;
  const isShowdown = state.street === 'showdown';
  return {
    ...state,
    communityCards: [...state.communityCards],
    players: state.players.map((p) => ({
      ...p,
      holeCards: p.playerId === viewerId || (isShowdown && !p.folded) ? [...(holeMap[p.playerId] ?? [])] : null,
      handName:
        p.playerId === viewerId
          ? evaluateBestHand([...(holeMap[p.playerId] ?? []), ...state.communityCards]).nameRu
          : isShowdown && !p.folded
          ? p.handName
          : undefined,
    })),
  };
}
