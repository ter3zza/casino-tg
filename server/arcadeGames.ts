import type { CoinSide, DicePick, WheelRisk } from '../src/types/club.ts';

export const WHEEL_MULTIPLIERS: Record<WheelRisk, number[]> = {
  low: [0, 1.1, 1.3, 0.3, 1.1, 1.6, 0.3, 1.1, 1.4, 0, 0.4, 2.2],
  medium: [0, 0.3, 1.3, 0, 1.8, 0.3, 2.5, 0, 1.2, 3.4, 0, 0],
  high: [0, 0, 1.5, 0, 0, 2.3, 0, 0, 0, 7.0, 0, 0],
};

export const COINFLIP_MULTIPLIER = 1.8;

export function spinWheelServer(bet: number, risk: WheelRisk): {
  segmentIndex: number;
  multiplier: number;
  payout: number;
} {
  const table = WHEEL_MULTIPLIERS[risk] ?? WHEEL_MULTIPLIERS.medium;
  const segmentIndex = Math.floor(Math.random() * table.length);
  const multiplier = table[segmentIndex] ?? 0;
  const payout = Math.round(bet * multiplier);
  return { segmentIndex, multiplier, payout };
}

export function flipCoinServer(bet: number, choice: CoinSide): {
  result: CoinSide;
  won: boolean;
  multiplier: number;
  payout: number;
} {
  const result: CoinSide = Math.random() < 0.5 ? 'heads' : 'tails';
  const won = result === choice;
  const multiplier = won ? COINFLIP_MULTIPLIER : 0;
  const payout = won ? Math.round(bet * multiplier) : 0;
  return { result, won, multiplier, payout };
}

export const DICE_MULTIPLIERS: Record<DicePick, number> = {
  under7: 2.16,
  seven: 5.4,
  over7: 2.16,
  double: 5.4,
};

export function rollDiceServer(bet: number, pick: DicePick): {
  dice: [number, number];
  sum: number;
  won: boolean;
  multiplier: number;
  payout: number;
} {
  const d1 = 1 + Math.floor(Math.random() * 6);
  const d2 = 1 + Math.floor(Math.random() * 6);
  const sum = d1 + d2;
  let won = false;
  if (pick === 'under7') won = sum < 7;
  else if (pick === 'seven') won = sum === 7;
  else if (pick === 'over7') won = sum > 7;
  else if (pick === 'double') won = d1 === d2;

  const multiplier = won ? DICE_MULTIPLIERS[pick] : 0;
  const payout = won ? Math.round(bet * multiplier) : 0;
  return { dice: [d1, d2], sum, won, multiplier, payout };
}
