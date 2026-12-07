export type GameId =
  | 'poker'
  | 'durak'
  | 'blackjack'
  | 'plinko'
  | 'mines'
  | 'rush'
  | 'racing'
  | 'slots'
  | 'wheel'
  | 'coinflip'
  | 'dice';

export type RoomMode = 'bot' | 'friends' | 'random';

export type ThemePreference = 'adaptive' | 'dark' | 'light';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  tagline: string;
  category: 'Карты' | 'Быстрая' | 'Забег';
  minBet: number;
  maxSeats: number;
  supportsMultiplayer: boolean;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  type: 'game' | 'daily_bonus' | 'stars_exchange' | 'welcome';
  gameId?: GameId;
  title: string;
  delta: number;
  balanceAfter: number;
}

export interface PlayerPreferences {
  theme: ThemePreference;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface PlayerProfile {
  id: string;
  telegramId?: number;
  username?: string;
  displayName: string;
  initials: string;
  isTelegram: boolean;
  balance: number;
  starsSpent: number;
  dailyStreak: number;
  lastDailyClaimAt: number | null;
  canClaimDaily: boolean;
  nextDailyReward: number;
  referralCode: string;
  referralCount: number;
  tournamentPoints: number;
  totalWon: number;
  winsCount: number;
  gamesPlayed: number;
  preferences: PlayerPreferences;
  history: HistoryEntry[];
}

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; // 11=J, 12=Q, 13=K, 14=A

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
}

export interface RoomSeat {
  seatIndex: number;
  playerId: string;
  displayName: string;
  initials: string;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  chipsInRoom: number;
  lastAction?: string;
}

export interface TableFeedItem {
  id: string;
  timestamp: number;
  text: string;
  tone?: 'neutral' | 'win' | 'alert';
}

export interface TableEmoteEvent {
  id: string;
  playerId: string;
  playerName: string;
  initials: string;
  emoteId: string;
  emoji: string;
  label: string;
  timestamp: number;
}

// --- Game Specific States ---

export type PokerStreet = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

export interface PokerPlayerState {
  playerId: string;
  seatIndex: number;
  holeCards: PlayingCard[] | null;
  holeCount: number;
  betThisStreet: number;
  totalBet: number;
  folded: boolean;
  allIn: boolean;
  actedThisStreet: boolean;
  handName?: string;
  payout?: number;
}

export interface PokerState {
  kind: 'poker';
  roundNumber: number;
  street: PokerStreet;
  pot: number;
  currentBet: number;
  minRaise: number;
  dealerSeat: number;
  turnSeat: number | null;
  communityCards: PlayingCard[];
  players: PokerPlayerState[];
  winnerIds: string[];
  summaryText: string;
}

export interface DurakPair {
  attack: PlayingCard;
  defense: PlayingCard | null;
}

export interface DurakPlayerState {
  playerId: string;
  seatIndex: number;
  cards: PlayingCard[] | null;
  cardCount: number;
  passed: boolean;
  finishedPlace: number | null;
}

export interface DurakState {
  kind: 'durak';
  roundNumber: number;
  trumpSuit: Suit;
  trumpCard: PlayingCard | null;
  deckCount: number;
  discardCount: number;
  tablePairs: DurakPair[];
  attackerSeat: number;
  defenderSeat: number;
  defenderTaking: boolean;
  phase: 'playing' | 'finished';
  players: DurakPlayerState[];
  loserId: string | null;
  winnerIds: string[];
  betPerPlayer: number;
  summaryText: string;
}

export interface BlackjackSeatState {
  playerId: string;
  seatIndex: number;
  cards: PlayingCard[];
  score: number;
  isSoft: boolean;
  bet: number;
  doubled: boolean;
  stood: boolean;
  busted: boolean;
  blackjack: boolean;
  outcome?: 'win' | 'blackjack' | 'push' | 'lose';
  payout: number;
}

export interface BlackjackState {
  kind: 'blackjack';
  roundNumber: number;
  phase: 'betting' | 'player_turns' | 'dealer_turn' | 'settled';
  turnSeat: number | null;
  dealerCards: PlayingCard[];
  dealerHidden: boolean;
  dealerScore: number;
  seats: BlackjackSeatState[];
  summaryText: string;
}

export interface RushBetEntry {
  playerId: string;
  displayName: string;
  isBot: boolean;
  bet: number;
  autoCashout: number | null;
  cashedOutAt: number | null;
  payout: number;
}

export interface RushState {
  kind: 'rush';
  roundNumber: number;
  phase: 'betting' | 'flying' | 'crashed';
  multiplier: number;
  crashPoint: number | null;
  countdownMs: number;
  elapsedMs: number;
  historyMultipliers: number[];
  bets: RushBetEntry[];
}

export interface HorseRunner {
  id: number;
  name: string;
  color: string;
  odds: number;
  progress: number;
  finishRank: number | null;
}

export interface RacingBetEntry {
  playerId: string;
  displayName: string;
  isBot: boolean;
  horseId: number;
  amount: number;
  payout: number;
}

export interface RacingState {
  kind: 'racing';
  roundNumber: number;
  phase: 'betting' | 'running' | 'finished';
  countdownMs: number;
  horses: HorseRunner[];
  winningHorseId: number | null;
  bets: RacingBetEntry[];
  summaryText: string;
}

export type WheelRisk = 'low' | 'medium' | 'high';
export type CoinSide = 'heads' | 'tails';
export type DicePick = 'under7' | 'seven' | 'over7' | 'double';

export interface SoloTableEvent {
  id: string;
  playerId: string;
  playerName: string;
  initials: string;
  isBot?: boolean;
  bet: number;
  multiplier: number;
  payout: number;
  timestamp: number;
  // Plinko visual trace
  path?: Array<'L' | 'R'>;
  slotIndex?: number;
  rows?: 8 | 12 | 16;
  // Mines visual trace
  tiles?: number[];
  minesCount?: 3 | 5 | 10;
  hitMine?: boolean;
  // Wheel visual trace
  wheelSegment?: number;
  wheelRisk?: WheelRisk;
  // Coinflip visual trace
  coinChoice?: CoinSide;
  coinResult?: CoinSide;
  // Dice visual trace
  diceValues?: [number, number];
  dicePick?: DicePick;
}

export interface SoloTablePresence {
  kind: 'plinko' | 'mines' | 'wheel' | 'coinflip' | 'dice';
  lastEvents: SoloTableEvent[];
}

export type SlotMachineTheme = 'fruit' | 'royal' | 'dragon' | 'cosmic';

export interface SlotWinLine {
  lineIndex: number;
  symbolId: string;
  count: number;
  multiplier: number;
  coords: Array<[number, number]>;
}

export interface LiveWinItem {
  id: string;
  playerName: string;
  initials: string;
  gameId: GameId;
  gameTitle: string;
  amount: number;
  multiplier?: number;
  timestamp: number;
}

export interface LeaderboardEntry {
  playerId: string;
  displayName: string;
  initials: string;
  balance: number;
  totalWon: number;
  winsCount: number;
  gamesPlayed: number;
  tournamentPoints: number;
  referralCount: number;
}

export interface ReferralInvitee {
  id: string;
  displayName: string;
  initials: string;
  joinedAt: number;
  gamesPlayed: number;
}

export interface SocialHubData {
  tournament: {
    title: string;
    subtitle: string;
    endsAt: number;
    myRank: number;
    myPoints: number;
    myWins: number;
    standings: LeaderboardEntry[];
  };
  leaderboard: {
    byWins: LeaderboardEntry[];
    byBalance: LeaderboardEntry[];
    myRankByWins: number;
    myRankByBalance: number;
  };
  referrals: {
    code: string;
    botUsername: string;
    totalInvited: number;
    referredByDisplayName?: string;
    invited: ReferralInvitee[];
  };
}

export type ActiveGameState =
  | PokerState
  | DurakState
  | BlackjackState
  | RushState
  | RacingState
  | SoloTablePresence;

export interface GameRoomView {
  code: string;
  gameId: GameId;
  mode: RoomMode;
  status: RoomStatus;
  hostId: string;
  minBet: number;
  maxSeats: number;
  seats: RoomSeat[];
  autoBotRemainingSec: number | null;
  feed: TableFeedItem[];
  gameState: ActiveGameState | null;
}

export interface PublicRoomSummary {
  code: string;
  gameId: GameId;
  minBet: number;
  seatCount: number;
  maxSeats: number;
  status: RoomStatus;
}

// WebSocket messages
export type WsClientMessage =
  | { type: 'auth'; token: string }
  | { type: 'room:subscribe'; code: string }
  | { type: 'room:unsubscribe'; code: string }
  | { type: 'room:ready'; code: string; ready: boolean }
  | { type: 'room:add_bot'; code: string }
  | { type: 'room:start'; code: string }
  | { type: 'room:emote'; code: string; emoteId: string }
  | { type: 'game:action'; code: string; action: Record<string, unknown> };

export type WsServerMessage =
  | { type: 'auth:ok'; playerId: string }
  | { type: 'room:state'; room: GameRoomView }
  | { type: 'room:emote'; code: string; event: TableEmoteEvent }
  | { type: 'room:closed'; code: string; reason: string }
  | { type: 'profile:update'; profile: PlayerProfile }
  | { type: 'error'; message: string };
