import type { SlotMachineTheme, SlotWinLine } from '../src/types/club.ts';

export interface SlotMachineConfig {
  id: SlotMachineTheme;
  title: string;
  subtitle: string;
  volatility: string;
  accentGradient: string;
  symbols: Array<{
    id: string;
    label: string;
    weight: number;
    mult3: number;
    mult4: number;
    mult5: number;
  }>;
}

export const SLOT_MACHINES: SlotMachineConfig[] = [
  {
    id: 'fruit',
    title: 'Фруктовый бум',
    subtitle: 'Сочные фрукты и счастливая семёрка · 5 линий',
    volatility: 'Частые призы',
    accentGradient: 'from-rose-500 via-orange-500 to-amber-400',
    symbols: [
      { id: 'cherry', label: 'Вишня', weight: 28, mult3: 1.5, mult4: 4, mult5: 10 },
      { id: 'lemon', label: 'Лимон', weight: 25, mult3: 2, mult4: 5, mult5: 12 },
      { id: 'melon', label: 'Арбуз', weight: 20, mult3: 3, mult4: 8, mult5: 18 },
      { id: 'bell', label: 'Колокол', weight: 14, mult3: 5, mult4: 14, mult5: 32 },
      { id: 'star', label: 'Звезда', weight: 8, mult3: 8, mult4: 22, mult5: 55 },
      { id: 'seven', label: '777', weight: 5, mult3: 15, mult4: 45, mult5: 120 },
    ],
  },
  {
    id: 'royal',
    title: 'Королевский 777',
    subtitle: 'Изумрудная корона, бриллианты и джекпот',
    volatility: 'Сбалансированный',
    accentGradient: 'from-emerald-500 via-teal-500 to-amber-400',
    symbols: [
      { id: 'clover', label: 'Клевер', weight: 28, mult3: 1.5, mult4: 4, mult5: 10 },
      { id: 'coin', label: 'Монета', weight: 24, mult3: 2.5, mult4: 6, mult5: 15 },
      { id: 'bar', label: 'BAR', weight: 19, mult3: 3.5, mult4: 10, mult5: 24 },
      { id: 'diamond', label: 'Алмаз', weight: 15, mult3: 6, mult4: 16, mult5: 40 },
      { id: 'crown', label: 'Корона', weight: 9, mult3: 10, mult4: 28, mult5: 75 },
      { id: 'seven', label: 'Royal 7', weight: 5, mult3: 18, mult4: 55, mult5: 150 },
    ],
  },
  {
    id: 'dragon',
    title: 'Золото дракона',
    subtitle: 'Огненные амулеты, фонарики и сокровища Востока',
    volatility: 'Крупные заносы',
    accentGradient: 'from-red-600 via-amber-500 to-yellow-300',
    symbols: [
      { id: 'jade', label: 'Нефрит', weight: 29, mult3: 1.4, mult4: 4, mult5: 12 },
      { id: 'lantern', label: 'Фонарь', weight: 24, mult3: 2.2, mult4: 7, mult5: 18 },
      { id: 'fan', label: 'Веер', weight: 19, mult3: 4, mult4: 11, mult5: 28 },
      { id: 'egg', label: 'Яйцо', weight: 14, mult3: 7, mult4: 20, mult5: 50 },
      { id: 'pearl', label: 'Жемчуг', weight: 9, mult3: 12, mult4: 35, mult5: 90 },
      { id: 'dragon', label: 'Дракон', weight: 5, mult3: 22, mult4: 70, mult5: 200 },
    ],
  },
  {
    id: 'cosmic',
    title: 'Космо-Неон',
    subtitle: 'Галактические кристаллы и гипер-множители',
    volatility: 'Высокий шанс',
    accentGradient: 'from-violet-600 via-fuchsia-500 to-cyan-400',
    symbols: [
      { id: 'bolt', label: 'Импульс', weight: 28, mult3: 1.6, mult4: 4.5, mult5: 11 },
      { id: 'planet', label: 'Сатурн', weight: 24, mult3: 2.5, mult4: 6.5, mult5: 16 },
      { id: 'crystal', label: 'Кристалл', weight: 19, mult3: 4, mult4: 11, mult5: 26 },
      { id: 'rocket', label: 'Ракета', weight: 15, mult3: 6.5, mult4: 18, mult5: 45 },
      { id: 'ufo', label: 'НЛО', weight: 9, mult3: 11, mult4: 32, mult5: 80 },
      { id: 'nova', label: 'Сверхновая', weight: 5, mult3: 20, mult4: 60, mult5: 175 },
    ],
  },
];

// 5 classic paylines across a 5-column x 3-row grid ([col 0..4] -> row 0..2)
const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1], // Middle straight
  [0, 0, 0, 0, 0], // Top straight
  [2, 2, 2, 2, 2], // Bottom straight
  [0, 1, 2, 1, 0], // V-shape
  [2, 1, 0, 1, 2], // Inverted V
];

function pickWeightedSymbol(symbols: SlotMachineConfig['symbols']): string {
  const total = symbols.reduce((acc, s) => acc + s.weight, 0);
  let r = Math.random() * total;
  for (const sym of symbols) {
    r -= sym.weight;
    if (r <= 0) return sym.id;
  }
  return symbols[0].id;
}

export const SLOT_PAYLINE_DIVISOR = 1.15;

export function spinSlotMachine(machineId: SlotMachineTheme, bet: number): {
  machine: SlotMachineConfig;
  grid: string[][]; // 5 columns, each 3 rows
  winLines: SlotWinLine[];
  totalMultiplier: number;
  payout: number;
} {
  const machine = SLOT_MACHINES.find((m) => m.id === machineId) ?? SLOT_MACHINES[0];

  // Generate 5 columns x 3 rows
  const grid: string[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 3 }, () => pickWeightedSymbol(machine.symbols)),
  );

  const winLines: SlotWinLine[] = [];
  let totalMultiplier = 0;

  PAYLINES.forEach((rows, lineIndex) => {
    const first = grid[0][rows[0]];
    let matchCount = 1;
    for (let col = 1; col < 5; col++) {
      if (grid[col][rows[col]] === first) {
        matchCount += 1;
      } else {
        break;
      }
    }

    if (matchCount >= 3) {
      const sym = machine.symbols.find((s) => s.id === first);
      if (sym) {
        const lineMult =
          matchCount === 5 ? sym.mult5 : matchCount === 4 ? sym.mult4 : sym.mult3;
        // Scale per-line multiplier across 5 active lines so single-spin RTP stays balanced (~85-90%)
        const effectiveMult = Math.round((lineMult / SLOT_PAYLINE_DIVISOR) * 100) / 100;
        totalMultiplier += effectiveMult;
        winLines.push({
          lineIndex,
          symbolId: first,
          count: matchCount,
          multiplier: effectiveMult,
          coords: rows.slice(0, matchCount).map((row, col) => [col, row]),
        });
      }
    }
  });

  // Mini pair consolation on center line (2 matching high symbols from left)
  if (winLines.length === 0) {
    const centerFirst = grid[0][1];
    const sym = machine.symbols.find((s) => s.id === centerFirst);
    if (sym && sym.mult3 >= 5 && grid[1][1] === centerFirst) {
      totalMultiplier = 0.6;
      winLines.push({
        lineIndex: 0,
        symbolId: centerFirst,
        count: 2,
        multiplier: 0.6,
        coords: [
          [0, 1],
          [1, 1],
        ],
      });
    }
  }

  totalMultiplier = Math.round(totalMultiplier * 100) / 100;
  const payout = Math.round(bet * totalMultiplier);

  return {
    machine,
    grid,
    winLines,
    totalMultiplier,
    payout,
  };
}
