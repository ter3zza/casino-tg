import type { HorseRunner, RacingState, RoomSeat, RushBetEntry, RushState } from '../src/types/club.ts';

export const PLINKO_MULTIPLIERS: Record<8 | 12 | 16, Record<'low' | 'medium' | 'high', number[]>> = {
  8: {
    low: [4.8, 1.9, 1.0, 0.9, 0.45, 0.9, 1.0, 1.9, 4.8],
    medium: [11, 2.7, 1.2, 0.65, 0.35, 0.65, 1.2, 2.7, 11],
    high: [25, 3.6, 1.35, 0.25, 0.2, 0.25, 1.35, 3.6, 25],
  },
  12: {
    low: [8.5, 2.6, 1.5, 1.3, 1.0, 0.9, 0.45, 0.9, 1.0, 1.3, 1.5, 2.6, 8.5],
    medium: [28, 9.5, 3.6, 1.8, 1.0, 0.55, 0.25, 0.55, 1.0, 1.8, 3.6, 9.5, 28],
    high: [100, 21, 7.2, 1.8, 0.65, 0.2, 0.15, 0.2, 0.65, 1.8, 7.2, 21, 100],
  },
  16: {
    low: [14, 8, 1.8, 1.3, 1.25, 1.1, 1.0, 0.9, 0.45, 0.9, 1.0, 1.1, 1.25, 1.3, 1.8, 8, 14],
    medium: [75, 22, 9, 4.5, 2.7, 1.35, 0.9, 0.45, 0.25, 0.45, 0.9, 1.35, 2.7, 4.5, 9, 22, 75],
    high: [360, 82, 23, 8, 3.6, 1.8, 0.2, 0.15, 0.15, 0.15, 0.2, 1.8, 3.6, 8, 23, 82, 360],
  },
};

export function computeMinesMultiplier(minesCount: number, safeRevealed: number): number {
  if (safeRevealed <= 0) return 1.0;
  let prob = 1;
  for (let i = 0; i < safeRevealed; i++) {
    prob *= (25 - minesCount - i) / (25 - i);
  }
  const raw = 0.90 / prob;
  return Math.max(1.01, Math.round(raw * 100) / 100);
}

// --- Rush (Crash) ---

export interface InternalRushData {
  secretCrashPoint: number;
  botTargets: Record<string, number>;
  state: RushState;
}

function generateCrashPoint(): number {
  const r = Math.random();
  if (r < 0.1) return 1.0;
  const val = Math.floor((0.9 / (1 - r)) * 100) / 100;
  return Math.min(35, Math.max(1.01, val));
}

export function initRushRound(seats: RoomSeat[], minBet: number, roundNumber: number, prevHistory: number[] = []): InternalRushData {
  const bets: RushBetEntry[] = [];
  const botTargets: Record<string, number> = {};

  for (const s of seats) {
    if (s.isBot) {
      const botBet = minBet * (Math.floor(Math.random() * 3) + 1);
      const target = Math.round((1.3 + Math.random() * 3.2) * 100) / 100;
      botTargets[s.playerId] = target;
      bets.push({
        playerId: s.playerId,
        displayName: s.displayName,
        isBot: true,
        bet: botBet,
        autoCashout: target,
        cashedOutAt: null,
        payout: 0,
      });
    }
  }

  return {
    secretCrashPoint: generateCrashPoint(),
    botTargets,
    state: {
      kind: 'rush',
      roundNumber,
      phase: 'betting',
      multiplier: 1.0,
      crashPoint: null,
      countdownMs: 5000,
      elapsedMs: 0,
      historyMultipliers: prevHistory.slice(0, 10),
      bets,
    },
  };
}

export function tickRushRound(
  data: InternalRushData,
  deltaMs: number,
  creditChips: (playerId: string, amount: number, title: string) => void,
): { transitionedTo?: 'flying' | 'crashed' | 'next'; cashouts: string[] } {
  const { state } = data;
  const cashouts: string[] = [];

  if (state.phase === 'betting') {
    state.countdownMs = Math.max(0, state.countdownMs - deltaMs);
    if (state.countdownMs === 0) {
      state.phase = 'flying';
      state.elapsedMs = 0;
      state.multiplier = 1.0;
      return { transitionedTo: 'flying', cashouts };
    }
    return { cashouts };
  }

  if (state.phase === 'flying') {
    state.elapsedMs += deltaMs;
    const nextMult = Math.floor(Math.exp(0.085 * (state.elapsedMs / 1000)) * 100) / 100;
    state.multiplier = Math.max(1.0, nextMult);

    // Check auto-cashouts (including bots)
    for (const entry of state.bets) {
      if (
        entry.cashedOutAt === null &&
        entry.autoCashout !== null &&
        state.multiplier >= entry.autoCashout &&
        entry.autoCashout <= data.secretCrashPoint
      ) {
        entry.cashedOutAt = entry.autoCashout;
        entry.payout = Math.round(entry.bet * entry.autoCashout);
        if (!entry.isBot) {
          creditChips(entry.playerId, entry.payout, `Кэшаут в Раш ×${entry.autoCashout.toFixed(2)}`);
        }
        cashouts.push(`${entry.displayName} забрал ×${entry.autoCashout.toFixed(2)}`);
      }
    }

    if (state.multiplier >= data.secretCrashPoint) {
      state.multiplier = data.secretCrashPoint;
      state.crashPoint = data.secretCrashPoint;
      state.phase = 'crashed';
      state.countdownMs = 3500;
      state.historyMultipliers = [data.secretCrashPoint, ...state.historyMultipliers].slice(0, 10);
      return { transitionedTo: 'crashed', cashouts };
    }
    return { cashouts };
  }

  if (state.phase === 'crashed') {
    state.countdownMs = Math.max(0, state.countdownMs - deltaMs);
    if (state.countdownMs === 0) {
      return { transitionedTo: 'next', cashouts };
    }
  }

  return { cashouts };
}

// --- Racing (Скачки) ---

export const HORSE_LINEUP: Array<{ id: number; name: string; color: string; odds: number; weight: number }> = [
  { id: 1, name: 'Изумруд', color: '#10B981', odds: 2.25, weight: 40 },
  { id: 2, name: 'Северный ветер', color: '#0A84FF', odds: 3.6, weight: 25 },
  { id: 3, name: 'Барон', color: '#F59E0B', odds: 5.0, weight: 18 },
  { id: 4, name: 'Лунный свет', color: '#8B5CF6', odds: 8.1, weight: 11 },
  { id: 5, name: 'Комета', color: '#EF4444', odds: 15.0, weight: 6 },
];

export interface InternalRacingData {
  winnerHorseId: number;
  state: RacingState;
}

function pickWeightedWinnerHorseId(): number {
  const totalWeight = HORSE_LINEUP.reduce((sum, h) => sum + h.weight, 0);
  let r = Math.random() * totalWeight;
  for (const h of HORSE_LINEUP) {
    r -= h.weight;
    if (r <= 0) return h.id;
  }
  return HORSE_LINEUP[0].id;
}

export function initRacingRound(seats: RoomSeat[], minBet: number, roundNumber: number): InternalRacingData {
  const horses: HorseRunner[] = HORSE_LINEUP.map((h) => ({
    id: h.id,
    name: h.name,
    color: h.color,
    odds: h.odds,
    progress: 0,
    finishRank: null,
  }));

  const bets = seats
    .filter((s) => s.isBot)
    .map((s) => {
      const pick = HORSE_LINEUP[Math.floor(Math.random() * HORSE_LINEUP.length)];
      return {
        playerId: s.playerId,
        displayName: s.displayName,
        isBot: true,
        horseId: pick.id,
        amount: minBet,
        payout: 0,
      };
    });

  return {
    winnerHorseId: pickWeightedWinnerHorseId(),
    state: {
      kind: 'racing',
      roundNumber,
      phase: 'betting',
      countdownMs: 7000,
      horses,
      winningHorseId: null,
      bets,
      summaryText: 'Выберите скакуна и сделайте ставку до старта',
    },
  };
}

export function tickRacingRound(
  data: InternalRacingData,
  deltaMs: number,
  creditChips: (playerId: string, amount: number, title: string) => void,
): { transitionedTo?: 'running' | 'finished' | 'next' } {
  const { state } = data;
  if (state.phase === 'betting') {
    state.countdownMs = Math.max(0, state.countdownMs - deltaMs);
    if (state.countdownMs === 0) {
      state.phase = 'running';
      state.summaryText = 'Забег начался!';
      return { transitionedTo: 'running' };
    }
    return {};
  }

  if (state.phase === 'running') {
    let finishedCount = state.horses.filter((h) => h.finishRank !== null).length;
    for (const horse of state.horses) {
      if (horse.finishRank !== null) continue;
      const isChosenWinner = horse.id === data.winnerHorseId;
      const burst = isChosenWinner ? 0.72 + Math.random() * 1.15 : 0.58 + Math.random() * 1.38;
      const baseSpeed = isChosenWinner ? 1.48 : 1.42;
      const step = baseSpeed * burst * (deltaMs / 100);
      const capBeforeWinner = isChosenWinner || state.winningHorseId !== null ? 100 : 98.6;
      horse.progress = Math.min(capBeforeWinner, Math.round((horse.progress + step) * 10) / 10);
      if (horse.progress >= 100) {
        finishedCount += 1;
        horse.finishRank = finishedCount;
        if (finishedCount === 1) {
          state.winningHorseId = horse.id;
        }
      }
    }

    if (state.horses.every((h) => h.finishRank !== null)) {
      state.phase = 'finished';
      state.countdownMs = 4500;
      const winner = state.horses.find((h) => h.id === state.winningHorseId)!;
      for (const bet of state.bets) {
        if (bet.horseId === winner.id) {
          bet.payout = Math.round(bet.amount * winner.odds);
          if (!bet.isBot) {
            creditChips(bet.playerId, bet.payout, `Победа в Скачках (#${winner.id} ${winner.name})`);
          }
        }
      }
      state.summaryText = `Финиш: победил #${winner.id} ${winner.name} (×${winner.odds})`;
      return { transitionedTo: 'finished' };
    }
    return {};
  }

  if (state.phase === 'finished') {
    state.countdownMs = Math.max(0, state.countdownMs - deltaMs);
    if (state.countdownMs === 0) {
      return { transitionedTo: 'next' };
    }
  }

  return {};
}
