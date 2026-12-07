import type { DurakPlayerState, DurakState, PlayingCard, RoomSeat, Suit } from '../src/types/club.ts';
import { createShuffledDeck } from './catalog.ts';

export interface InternalDurakData {
  deck: PlayingCard[];
  hands: Record<string, PlayingCard[]>;
  actualPot: number;
  state: DurakState;
}

export function canBeatCard(attack: PlayingCard, defense: PlayingCard, trump: Suit): boolean {
  if (defense.suit === attack.suit) {
    return defense.rank > attack.rank;
  }
  return defense.suit === trump && attack.suit !== trump;
}

export function initDurakRound(
  seats: RoomSeat[],
  minBet: number,
  roundNumber: number,
  deductChips: (playerId: string, amount: number) => number,
): InternalDurakData {
  const deck = createShuffledDeck(6); // 36 cards (6..14)
  const trumpCard = deck[0]; // bottom card
  const trumpSuit = trumpCard.suit;

  const hands: Record<string, PlayingCard[]> = {};
  let actualPot = 0;
  const players: DurakPlayerState[] = seats.map((s) => {
    actualPot += deductChips(s.playerId, minBet);
    const hand: PlayingCard[] = [];
    for (let i = 0; i < 6; i++) {
      const card = deck.pop();
      if (card) hand.push(card);
    }
    hands[s.playerId] = hand;
    return {
      playerId: s.playerId,
      seatIndex: s.seatIndex,
      cards: null,
      cardCount: hand.length,
      passed: false,
      finishedPlace: null,
    };
  });

  // Player with lowest trump starts as attacker
  let attackerIdx = 0;
  let lowestTrump = 99;
  players.forEach((p, idx) => {
    for (const c of hands[p.playerId]) {
      if (c.suit === trumpSuit && c.rank < lowestTrump) {
        lowestTrump = c.rank;
        attackerIdx = idx;
      }
    }
  });
  const defenderIdx = (attackerIdx + 1) % players.length;

  return {
    deck,
    hands,
    actualPot,
    state: {
      kind: 'durak',
      roundNumber,
      trumpSuit,
      trumpCard,
      deckCount: deck.length,
      discardCount: 0,
      tablePairs: [],
      attackerSeat: players[attackerIdx].seatIndex,
      defenderSeat: players[defenderIdx].seatIndex,
      defenderTaking: false,
      phase: 'playing',
      players,
      loserId: null,
      winnerIds: [],
      betPerPlayer: minBet,
      summaryText: 'Атакуйте картой с руки',
    },
  };
}

function getNextActivePlayerIndex(players: DurakPlayerState[], fromIndex: number): number {
  for (let step = 1; step <= players.length; step++) {
    const idx = (fromIndex + step) % players.length;
    if (players[idx].finishedPlace === null) return idx;
  }
  return fromIndex;
}

function syncCountsAndCheckFinish(
  data: InternalDurakData,
  creditChips: (playerId: string, amount: number, title: string) => void,
): boolean {
  const { state, hands, deck } = data;
  let finishedCount = state.players.filter((p) => p.finishedPlace !== null).length;

  for (const p of state.players) {
    p.cardCount = hands[p.playerId].length;
    if (deck.length === 0 && p.cardCount === 0 && p.finishedPlace === null) {
      finishedCount += 1;
      p.finishedPlace = finishedCount;
    }
  }

  const stillPlaying = state.players.filter((p) => p.finishedPlace === null);
  if (stillPlaying.length <= 1) {
    state.phase = 'finished';
    const grossPot = data.actualPot;
    const commission = Math.floor(grossPot * 0.1);
    const netPot = Math.max(0, grossPot - commission);
    if (stillPlaying.length === 1) {
      state.loserId = stillPlaying[0].playerId;
      const winners = state.players.filter((p) => p.playerId !== state.loserId);
      state.winnerIds = winners.map((w) => w.playerId);
      const share = winners.length > 0 ? Math.floor(netPot / winners.length) : netPot;
      winners.forEach((w, i) => {
        const extra = i === 0 ? netPot - share * winners.length : 0;
        creditChips(w.playerId, share + extra, 'Победа в Дураке (комиссия 10%)');
      });
      state.summaryText = `Партия завершена · Банк ${netPot} распределён (комиссия 10%)`;
    } else {
      state.winnerIds = state.players.map((p) => p.playerId);
      const share = Math.floor(netPot / state.players.length);
      const remainder = netPot - share * state.players.length;
      state.players.forEach((p, i) =>
        creditChips(p.playerId, share + (i === 0 ? remainder : 0), 'Ничья в Дураке (комиссия 10%)'),
      );
      state.summaryText = `Ничья — все вышли без карт (комиссия 10%, выплачено ${netPot})`;
    }
    return true;
  }
  return false;
}

function endDurakBout(
  data: InternalDurakData,
  defenderTook: boolean,
  creditChips: (playerId: string, amount: number, title: string) => void,
): void {
  const { state, hands, deck } = data;
  const defender = state.players.find((p) => p.seatIndex === state.defenderSeat)!;
  const attackerIdx = state.players.findIndex((p) => p.seatIndex === state.attackerSeat);

  if (defenderTook) {
    for (const pair of state.tablePairs) {
      hands[defender.playerId].push(pair.attack);
      if (pair.defense) hands[defender.playerId].push(pair.defense);
    }
  } else {
    state.discardCount += state.tablePairs.reduce((sum, p) => sum + (p.defense ? 2 : 1), 0);
  }
  state.tablePairs = [];
  state.defenderTaking = false;

  // Refill hands up to 6 starting from attacker clockwise, defender last
  const drawOrder: DurakPlayerState[] = [];
  for (let step = 0; step < state.players.length; step++) {
    const p = state.players[(attackerIdx + step) % state.players.length];
    if (p.playerId !== defender.playerId && p.finishedPlace === null) drawOrder.push(p);
  }
  if (defender.finishedPlace === null) drawOrder.push(defender);

  for (const p of drawOrder) {
    while (hands[p.playerId].length < 6 && deck.length > 0) {
      const card = deck.pop();
      if (card) hands[p.playerId].push(card);
    }
    p.passed = false;
  }
  state.deckCount = deck.length;
  if (deck.length === 0) state.trumpCard = null;

  if (syncCountsAndCheckFinish(data, creditChips)) return;

  const defIdx = state.players.findIndex((p) => p.seatIndex === state.defenderSeat);
  let nextAttackerIdx: number;
  if (defenderTook) {
    nextAttackerIdx = getNextActivePlayerIndex(state.players, defIdx);
  } else {
    nextAttackerIdx =
      state.players[defIdx].finishedPlace === null
        ? defIdx
        : getNextActivePlayerIndex(state.players, defIdx);
  }
  const nextDefenderIdx = getNextActivePlayerIndex(state.players, nextAttackerIdx);

  state.attackerSeat = state.players[nextAttackerIdx].seatIndex;
  state.defenderSeat = state.players[nextDefenderIdx].seatIndex;
  state.summaryText = defenderTook ? 'Защитник забрал карты · Новый ход' : 'Бито · Переход хода';
}

export function applyDurakAction(
  data: InternalDurakData,
  playerId: string,
  action: { move: 'attack' | 'defend' | 'transfer' | 'take' | 'pass'; cardId?: string; pairIndex?: number },
  creditChips: (playerId: string, amount: number, title: string) => void,
): { ok: boolean; error?: string; actionLabel?: string } {
  const { state, hands } = data;
  if (state.phase === 'finished') return { ok: false, error: 'Партия завершена' };

  const player = state.players.find((p) => p.playerId === playerId);
  if (!player || player.finishedPlace !== null) return { ok: false, error: 'Игрок уже вышел' };

  const hand = hands[playerId];
  const defender = state.players.find((p) => p.seatIndex === state.defenderSeat)!;
  const isDefender = player.seatIndex === state.defenderSeat;

  if (action.move === 'attack') {
    if (isDefender) return { ok: false, error: 'Защитник не может подкидывать' };
    if (state.tablePairs.length === 0 && player.seatIndex !== state.attackerSeat) {
      return { ok: false, error: 'Первый ход делает активный атакующий' };
    }
    if (state.tablePairs.length >= 6) {
      return { ok: false, error: 'На столе максимум 6 карт' };
    }
    const undefendedCount = state.tablePairs.filter((p) => !p.defense).length;
    if (undefendedCount >= hands[defender.playerId].length) {
      return { ok: false, error: 'У защитника недостаточно карт для отбоя' };
    }
    const cardIdx = hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) return { ok: false, error: 'Карта не найдена' };
    const card = hand[cardIdx];

    if (state.tablePairs.length > 0) {
      const validRanks = new Set<number>();
      for (const pair of state.tablePairs) {
        validRanks.add(pair.attack.rank);
        if (pair.defense) validRanks.add(pair.defense.rank);
      }
      if (!validRanks.has(card.rank)) {
        return { ok: false, error: 'Можно подкидывать только карты того же достоинства' };
      }
    }

    hand.splice(cardIdx, 1);
    state.tablePairs.push({ attack: card, defense: null });
    for (const p of state.players) p.passed = false;
    state.summaryText = state.defenderTaking ? 'Подкидывание до взятия карт' : 'Ход на отбой защитнику';
    if (data.deck.length === 0 && hand.length === 0 && state.defenderTaking === false) {
      syncCountsAndCheckFinish(data, creditChips);
    } else {
      player.cardCount = hand.length;
    }
    return { ok: true, actionLabel: 'Атака картой' };
  }

  if (action.move === 'defend') {
    if (!isDefender) return { ok: false, error: 'Отбивается только защитник' };
    if (state.defenderTaking) return { ok: false, error: 'Вы уже решили забрать карты' };
    const cardIdx = hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) return { ok: false, error: 'Карта не найдена' };
    const card = hand[cardIdx];

    const targetIndex =
      typeof action.pairIndex === 'number' &&
      state.tablePairs[action.pairIndex] &&
      !state.tablePairs[action.pairIndex].defense
        ? action.pairIndex
        : state.tablePairs.findIndex((p) => !p.defense);

    if (targetIndex === -1) return { ok: false, error: 'Все карты уже отбиты' };
    const targetPair = state.tablePairs[targetIndex];
    if (!canBeatCard(targetPair.attack, card, state.trumpSuit)) {
      return { ok: false, error: 'Эта карта не бьёт карту атаки' };
    }

    hand.splice(cardIdx, 1);
    targetPair.defense = card;
    for (const p of state.players) p.passed = false;
    player.cardCount = hand.length;

    if (hand.length === 0) {
      // Defender emptied hand — bout ends as bito immediately if deck is empty or all defended
      if (state.tablePairs.every((p) => p.defense !== null)) {
        endDurakBout(data, false, creditChips);
        return { ok: true, actionLabel: 'Отбой' };
      }
    }

    state.summaryText = state.tablePairs.every((p) => p.defense !== null)
      ? 'Всё отбито — можно подкинуть или нажать «Бито»'
      : 'Отбейте оставшиеся карты';
    return { ok: true, actionLabel: 'Отбой' };
  }

  if (action.move === 'transfer') {
    if (!isDefender) return { ok: false, error: 'Переводить может только защитник' };
    if (state.tablePairs.length === 0 || state.tablePairs.some((p) => p.defense !== null)) {
      return { ok: false, error: 'Перевод возможен только пока ни одна карта не отбита' };
    }
    const cardIdx = hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) return { ok: false, error: 'Карта не найдена' };
    const card = hand[cardIdx];
    if (card.rank !== state.tablePairs[0].attack.rank) {
      return { ok: false, error: 'Для перевода нужна карта того же достоинства' };
    }

    const defIdx = state.players.findIndex((p) => p.seatIndex === state.defenderSeat);
    const nextDefIdx = getNextActivePlayerIndex(state.players, defIdx);
    const nextDef = state.players[nextDefIdx];
    if (hands[nextDef.playerId].length < state.tablePairs.length + 1) {
      return { ok: false, error: 'У следующего игрока недостаточно карт для перевода' };
    }

    hand.splice(cardIdx, 1);
    state.tablePairs.push({ attack: card, defense: null });
    state.attackerSeat = player.seatIndex;
    state.defenderSeat = nextDef.seatIndex;
    for (const p of state.players) p.passed = false;
    player.cardCount = hand.length;
    state.summaryText = 'Перевод хода следующему игроку!';
    return { ok: true, actionLabel: 'Перевод' };
  }

  if (action.move === 'take') {
    if (!isDefender) return { ok: false, error: 'Только защитник может брать карты' };
    if (state.tablePairs.length === 0) return { ok: false, error: 'На столе нет карт' };
    state.defenderTaking = true;
    // Allow quick resolution if attacker is human/bot — mark all bots ready or let attackers throw in / click Бито/Отдать
    state.summaryText = 'Защитник берёт карты · Нажмите «Отдать» или подкиньте';
    return { ok: true, actionLabel: 'Беру' };
  }

  if (action.move === 'pass') {
    if (isDefender) return { ok: false, error: 'Защитник не жмёт «Бито»' };
    if (state.tablePairs.length === 0) return { ok: false, error: 'Сначала сделайте ход' };
    const hasUndefended = state.tablePairs.some((p) => !p.defense);
    if (hasUndefended && !state.defenderTaking) {
      return { ok: false, error: 'Ждём ответа защитника' };
    }
    player.passed = true;
    const activeAttackers = state.players.filter(
      (p) => p.seatIndex !== state.defenderSeat && p.finishedPlace === null,
    );
    if (activeAttackers.every((p) => p.passed)) {
      endDurakBout(data, state.defenderTaking, creditChips);
    }
    return { ok: true, actionLabel: state.defenderTaking ? 'Отдать карты' : 'Бито' };
  }

  return { ok: false, error: 'Недопустимый ход' };
}

export function stepDurakBot(
  data: InternalDurakData,
  botId: string,
): { move: 'attack' | 'defend' | 'transfer' | 'take' | 'pass'; cardId?: string; pairIndex?: number } | null {
  const { state, hands } = data;
  if (state.phase === 'finished') return null;
  const bot = state.players.find((p) => p.playerId === botId);
  if (!bot || bot.finishedPlace !== null) return null;

  const hand = [...hands[botId]].sort((a, b) => {
    const aTrump = a.suit === state.trumpSuit ? 100 : 0;
    const bTrump = b.suit === state.trumpSuit ? 100 : 0;
    return a.rank + aTrump - (b.rank + bTrump);
  });
  const defender = state.players.find((p) => p.seatIndex === state.defenderSeat)!;
  const isDefender = bot.seatIndex === state.defenderSeat;

  if (isDefender) {
    if (state.defenderTaking) return null;
    const undefIdx = state.tablePairs.findIndex((p) => !p.defense);
    if (undefIdx === -1) return null;

    // Check if transfer is possible
    if (state.tablePairs.every((p) => !p.defense)) {
      const tCard = hand.find((c) => c.rank === state.tablePairs[0].attack.rank && c.suit !== state.trumpSuit);
      if (tCard) {
        const defIdx = state.players.findIndex((p) => p.seatIndex === state.defenderSeat);
        const nextDef = state.players[getNextActivePlayerIndex(state.players, defIdx)];
        if (hands[nextDef.playerId].length >= state.tablePairs.length + 1) {
          return { move: 'transfer', cardId: tCard.id };
        }
      }
    }

    const attackCard = state.tablePairs[undefIdx].attack;
    const defenseCard = hand.find((c) => canBeatCard(attackCard, c, state.trumpSuit));
    if (defenseCard) {
      return { move: 'defend', cardId: defenseCard.id, pairIndex: undefIdx };
    }
    return { move: 'take' };
  }

  // Bot is attacker
  if (state.tablePairs.length === 0) {
    if (bot.seatIndex !== state.attackerSeat || hand.length === 0) return null;
    return { move: 'attack', cardId: hand[0].id };
  }

  if (bot.passed) return null;

  const undefended = state.tablePairs.filter((p) => !p.defense).length;
  const canThrowMore =
    state.tablePairs.length < 6 && undefended < hands[defender.playerId].length;

  if (canThrowMore) {
    const tableRanks = new Set<number>();
    for (const pair of state.tablePairs) {
      tableRanks.add(pair.attack.rank);
      if (pair.defense) tableRanks.add(pair.defense.rank);
    }
    const throwCandidate = hand.find(
      (c) => tableRanks.has(c.rank) && (c.suit !== state.trumpSuit || data.deck.length === 0),
    );
    if (throwCandidate) {
      return { move: 'attack', cardId: throwCandidate.id };
    }
  }

  const allDefended = state.tablePairs.every((p) => p.defense !== null);
  if (allDefended || state.defenderTaking) {
    return { move: 'pass' };
  }
  return null;
}

export function projectDurakForViewer(data: InternalDurakData, viewerId: string): DurakState {
  const { state, hands } = data;
  const revealAll = state.phase === 'finished';
  return {
    ...state,
    tablePairs: state.tablePairs.map((p) => ({ ...p })),
    players: state.players.map((p) => ({
      ...p,
      cards: p.playerId === viewerId || revealAll ? [...(hands[p.playerId] ?? [])] : null,
      cardCount: hands[p.playerId]?.length ?? 0,
    })),
  };
}
