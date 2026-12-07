import type { GameCatalogItem, PlayingCard, Rank, Suit } from '../src/types/club.ts';

export const STARTING_BALANCE = 5_000;
export const STARS_TO_CHIPS_RATE = 100;
export const DAILY_REWARDS = [100, 150, 200, 250, 350, 500, 750];

export const BOT_PROFILES = [
  { name: 'Артём (Бот)', initials: 'АБ' },
  { name: 'София (Бот)', initials: 'СБ' },
  { name: 'Максим (Бот)', initials: 'МБ' },
  { name: 'Алиса (Бот)', initials: 'АС' },
  { name: 'Кирилл (Бот)', initials: 'КБ' },
];

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'poker',
    title: 'Покер',
    tagline: 'Техасский Холдем с подсказками комбинаций и ставками за столом',
    category: 'Карты',
    minBet: 100,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'durak',
    title: 'Дурак',
    tagline: 'Классический переводной и подкидной дурак на 36 карт',
    category: 'Карты',
    minBet: 100,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'blackjack',
    title: 'Блэкджек',
    tagline: 'Классические 21 с дилером: Ещё, Хватит и Удвоение',
    category: 'Карты',
    minBet: 100,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'wheel',
    title: 'Колесо фортуны',
    tagline: 'Яркое призовое колесо с выбором риска и множителем до ×10',
    category: 'Быстрая',
    minBet: 50,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'coinflip',
    title: 'Монетка',
    tagline: 'Орёл или Решка с мгновенным 3D-броском и серией побед',
    category: 'Быстрая',
    minBet: 50,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'dice',
    title: 'Кости',
    tagline: 'Два кубика 2d6: меньше 7, ровно 7, больше 7 или удачный дубль',
    category: 'Быстрая',
    minBet: 50,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'plinko',
    title: 'Плинко',
    tagline: 'Настольная доска с колышками, выбором рядов и уровня риска',
    category: 'Быстрая',
    minBet: 50,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'mines',
    title: 'Минёр',
    tagline: 'Сетка 5×5: открывайте кристаллы и забирайте выигрыш в любой момент',
    category: 'Быстрая',
    minBet: 50,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'rush',
    title: 'Раш',
    tagline: 'Растущий множитель в реальном времени — успейте нажать «Забрать»',
    category: 'Быстрая',
    minBet: 50,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
  {
    id: 'racing',
    title: 'Скачки',
    tagline: 'Забег 5 скакунов с коэффициентами, интригой на дистанции и фотофинишем',
    category: 'Забег',
    minBet: 100,
    maxSeats: 4,
    supportsMultiplayer: true,
  },
];

export const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export function createShuffledDeck(minRank: Rank = 2): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (let r = minRank; r <= 14; r++) {
      const rank = r as Rank;
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
