import crypto from 'crypto';
import type { WebSocket } from 'ws';
import type {
  CoinSide,
  DicePick,
  GameId,
  GameRoomView,
  HistoryEntry,
  LeaderboardEntry,
  LiveWinItem,
  PlayerPreferences,
  PlayerProfile,
  PublicRoomSummary,
  ReferralInvitee,
  RoomMode,
  RoomSeat,
  SlotMachineTheme,
  SlotWinLine,
  SocialHubData,
  SoloTablePresence,
  TableEmoteEvent,
  TableFeedItem,
  WheelRisk,
  WsServerMessage,
} from '../src/types/club.ts';
import { SLOT_MACHINES, spinSlotMachine } from './slots.ts';
import {
  BOT_PROFILES,
  DAILY_REWARDS,
  GAME_CATALOG,
  STARS_TO_CHIPS_RATE,
  STARTING_BALANCE,
} from './catalog.ts';
import {
  applyPokerAction,
  choosePokerBotMove,
  initPokerRound,
  projectPokerForViewer,
  type InternalPokerData,
} from './poker.ts';
import {
  applyDurakAction,
  initDurakRound,
  projectDurakForViewer,
  stepDurakBot,
  type InternalDurakData,
} from './durak.ts';
import {
  applyBlackjackAction,
  chooseBlackjackBotMove,
  initBlackjackRound,
  type InternalBlackjackData,
} from './blackjack.ts';
import {
  computeMinesMultiplier,
  initRacingRound,
  initRushRound,
  PLINKO_MULTIPLIERS,
  tickRacingRound,
  tickRushRound,
  type InternalRacingData,
  type InternalRushData,
} from './rushAndRacing.ts';
import {
  flipCoinServer,
  rollDiceServer,
  spinWheelServer,
  WHEEL_MULTIPLIERS,
} from './arcadeGames.ts';
import { createStarsInvoiceLink } from './telegramPay.ts';

interface InternalPlayer extends PlayerProfile {
  sessionToken: string;
  referredBy?: string;
  referrals: ReferralInvitee[];
}

interface MinesSession {
  id: string;
  playerId: string;
  roomCode?: string;
  bet: number;
  minesCount: 3 | 5 | 10;
  mines: number[];
  revealed: number[];
  status: 'active' | 'lost' | 'cashed_out';
  currentMultiplier: number;
}

type InternalRoomGame =
  | { kind: 'poker'; data: InternalPokerData }
  | { kind: 'durak'; data: InternalDurakData }
  | { kind: 'blackjack'; data: InternalBlackjackData }
  | { kind: 'rush'; data: InternalRushData }
  | { kind: 'racing'; data: InternalRacingData }
  | { kind: 'solo'; data: SoloTablePresence };

interface InternalRoom {
  code: string;
  gameId: GameId;
  mode: RoomMode;
  status: 'waiting' | 'playing' | 'finished';
  hostId: string;
  minBet: number;
  maxSeats: number;
  seats: RoomSeat[];
  autoBotDeadline: number | null;
  feed: TableFeedItem[];
  roundNumber: number;
  game: InternalRoomGame | null;
  subscribers: Set<string>;
}

export const EMOTE_CATALOG: Array<{ id: string; emoji: string; label: string }> = [
  { id: 'fire', emoji: '🔥', label: 'Огонь' },
  { id: 'laugh', emoji: '😂', label: 'Ха-ха' },
  { id: 'clap', emoji: '👏', label: 'Браво' },
  { id: 'wow', emoji: '😱', label: 'Шок' },
  { id: 'cool', emoji: '😎', label: 'Топ' },
  { id: 'sad', emoji: '😤', label: 'Эх' },
  { id: 'luck', emoji: '🍀', label: 'Удача' },
  { id: 'crown', emoji: '👑', label: 'Король' },
];

const playersById = new Map<string, InternalPlayer>();
const playerByTelegramId = new Map<number, string>();
const playerByToken = new Map<string, string>();
const playerByRefCode = new Map<string, string>();
const socketsByPlayer = new Map<string, Set<WebSocket>>();
const roomsByCode = new Map<string, InternalRoom>();
const minesSessions = new Map<string, MinesSession>();
const lastSoloBotTickByRoom = new Map<string, number>();
const lastEmoteAtByPlayer = new Map<string, number>();

interface StarsInvoice {
  id: string;
  playerId: string;
  telegramId?: number;
  stars: number;
  chips: number;
  status: 'pending' | 'paid' | 'failed';
  createdAt: number;
  paidAt?: number;
  telegramChargeId?: string;
}

const starsInvoicesById = new Map<string, StarsInvoice>();
const processedTelegramChargeIds = new Set<string>();

const GAME_TITLE_MAP: Record<GameId, string> = {
  poker: 'Покер',
  durak: 'Дурак',
  blackjack: 'Блэкджек',
  plinko: 'Плинко',
  mines: 'Минёр',
  rush: 'Раш',
  racing: 'Скачки',
  slots: 'Слоты',
  wheel: 'Колесо фортуны',
  coinflip: 'Монетка',
  dice: 'Кости',
};

// Strictly real player wins only (never bots or fake placeholders)
const liveWins: LiveWinItem[] = [];

export function pushLiveWin(item: Omit<LiveWinItem, 'id' | 'timestamp'>): void {
  if (item.amount < 50) return;
  liveWins.unshift({
    ...item,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  });
  if (liveWins.length > 30) {
    liveWins.length = 30;
  }
}

export function getLiveWins(): LiveWinItem[] {
  return liveWins.slice(0, 20);
}

const DAY_MS = 20 * 60 * 60 * 1000;

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ИГ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function generateReferralCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'LR';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return playerByRefCode.has(code) ? generateReferralCode() : code;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return roomsByCode.has(code) ? generateRoomCode() : code;
}

export function verifyTelegramInitData(initDataRaw: string): {
  valid: boolean;
  startParam?: string;
  user?: { id: number; first_name?: string; last_name?: string; username?: string };
} {
  if (!initDataRaw || typeof initDataRaw !== 'string') {
    return { valid: false };
  }
  try {
    const params = new URLSearchParams(initDataRaw);
    const hash = params.get('hash');
    const userJson = params.get('user');
    const startParam = params.get('start_param') ?? undefined;
    if (!userJson) return { valid: false };

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (botToken) {
      if (!hash) {
        return { valid: false };
      }
      const pairs: string[] = [];
      params.forEach((value, key) => {
        if (key !== 'hash') pairs.push(`${key}=${value}`);
      });
      pairs.sort();
      const dataCheckString = pairs.join('\n');
      const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
      const calculatedHex = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
      const a = Buffer.from(calculatedHex, 'hex');
      const b = Buffer.from(hash, 'hex');
      if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return { valid: false };
      }
    }
    const parsedUser = JSON.parse(userJson);
    if (typeof parsedUser?.id !== 'number') return { valid: false };
    return { valid: true, startParam, user: parsedUser };
  } catch {
    return { valid: false };
  }
}

function computeDailyStatus(player: InternalPlayer): { canClaimDaily: boolean; nextDailyReward: number } {
  const now = Date.now();
  const canClaim = !player.lastDailyClaimAt || now - player.lastDailyClaimAt >= DAY_MS;
  let nextIdx = player.dailyStreak;
  if (player.lastDailyClaimAt && now - player.lastDailyClaimAt > 48 * 60 * 60 * 1000) {
    nextIdx = 0;
  }
  const reward = DAILY_REWARDS[Math.min(nextIdx, DAILY_REWARDS.length - 1)];
  return { canClaimDaily: canClaim, nextDailyReward: reward };
}

export function toPublicProfile(player: InternalPlayer): PlayerProfile {
  const daily = computeDailyStatus(player);
  return {
    id: player.id,
    telegramId: player.telegramId,
    username: player.username,
    displayName: player.displayName,
    initials: player.initials,
    isTelegram: player.isTelegram,
    balance: player.balance,
    starsSpent: player.starsSpent,
    dailyStreak: player.dailyStreak,
    lastDailyClaimAt: player.lastDailyClaimAt,
    canClaimDaily: daily.canClaimDaily,
    nextDailyReward: daily.nextDailyReward,
    referralCode: player.referralCode,
    referralCount: player.referrals.length,
    tournamentPoints: player.tournamentPoints,
    totalWon: player.totalWon,
    winsCount: player.winsCount,
    gamesPlayed: player.gamesPlayed,
    preferences: { ...player.preferences },
    history: player.history.slice(0, 30),
  };
}

function addHistory(
  player: InternalPlayer,
  entry: Omit<HistoryEntry, 'id' | 'timestamp' | 'balanceAfter'>,
): void {
  player.history.unshift({
    ...entry,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    balanceAfter: player.balance,
  });
  if (player.history.length > 50) {
    player.history.length = 50;
  }
}

function recordPlayerPlayAndWin(playerId: string, opts: { played?: boolean; winAmount?: number }): void {
  if (playerId.startsWith('bot_')) return;
  const player = playersById.get(playerId);
  if (!player) return;

  if (opts.played) {
    player.gamesPlayed += 1;
    player.tournamentPoints += 10;
    if (player.referredBy) {
      const inviter = playersById.get(player.referredBy);
      const refEntry = inviter?.referrals.find((r) => r.id === player.id);
      if (refEntry) refEntry.gamesPlayed = player.gamesPlayed;
    }
  }
  if (opts.winAmount && opts.winAmount > 0) {
    const amt = Math.floor(opts.winAmount);
    player.totalWon += amt;
    player.winsCount += 1;
    player.tournamentPoints += Math.max(5, Math.min(400, Math.floor(amt / 15)));
  }
}

function applyReferralAttribution(newPlayer: InternalPlayer, rawRefCode?: string): void {
  if (!rawRefCode) return;
  const cleaned = rawRefCode.replace(/^ref_/i, '').trim().toUpperCase();
  if (!cleaned) return;
  const inviterId = playerByRefCode.get(cleaned);
  if (!inviterId || inviterId === newPlayer.id) return;
  const inviter = playersById.get(inviterId);
  if (!inviter) return;
  if (newPlayer.referredBy) return;
  if (inviter.referrals.some((r) => r.id === newPlayer.id)) return;

  newPlayer.referredBy = inviter.id;
  inviter.referrals.unshift({
    id: newPlayer.id,
    displayName: newPlayer.displayName,
    initials: newPlayer.initials,
    joinedAt: Date.now(),
    gamesPlayed: newPlayer.gamesPlayed,
  });
  inviter.referralCount = inviter.referrals.length;
  pushProfileUpdate(inviter.id);
}

export function createOrRestoreSession(input: {
  initData?: string;
  previewName?: string;
  referralCode?: string;
}): { token: string; profile: PlayerProfile } {
  let effectiveRefCode = typeof input.referralCode === 'string' ? input.referralCode : undefined;

  if (input.initData) {
    const verified = verifyTelegramInitData(input.initData);
    if (verified.startParam && verified.startParam.startsWith('ref_') && !effectiveRefCode) {
      effectiveRefCode = verified.startParam.slice(4);
    }

    if (verified.valid && verified.user) {
      const tgId = verified.user.id;
      const existingId = playerByTelegramId.get(tgId);
      if (existingId && playersById.has(existingId)) {
        const existing = playersById.get(existingId)!;
        const freshToken = crypto.randomBytes(24).toString('hex');
        playerByToken.delete(existing.sessionToken);
        existing.sessionToken = freshToken;
        playerByToken.set(freshToken, existing.id);
        return { token: freshToken, profile: toPublicProfile(existing) };
      }
      const fullName =
        [verified.user.first_name, verified.user.last_name].filter(Boolean).join(' ').trim() ||
        'Игрок Telegram';
      const id = `tg_${tgId}`;
      const token = crypto.randomBytes(24).toString('hex');
      const refCode = generateReferralCode();
      const profile: InternalPlayer = {
        id,
        telegramId: tgId,
        username: verified.user.username,
        displayName: fullName,
        initials: makeInitials(fullName),
        isTelegram: true,
        balance: STARTING_BALANCE,
        starsSpent: 0,
        dailyStreak: 0,
        lastDailyClaimAt: null,
        canClaimDaily: true,
        nextDailyReward: DAILY_REWARDS[0],
        referralCode: refCode,
        referralCount: 0,
        tournamentPoints: 0,
        totalWon: 0,
        winsCount: 0,
        gamesPlayed: 0,
        preferences: { theme: 'dark', soundEnabled: true, hapticsEnabled: true },
        history: [],
        sessionToken: token,
        referrals: [],
      };
      addHistory(profile, { type: 'welcome', title: 'Стартовый бонус клуба', delta: STARTING_BALANCE });
      playersById.set(id, profile);
      playerByTelegramId.set(tgId, id);
      playerByToken.set(token, id);
      playerByRefCode.set(refCode, id);
      applyReferralAttribution(profile, effectiveRefCode);
      return { token, profile: toPublicProfile(profile) };
    }
  }

  const suffix = Math.floor(1000 + Math.random() * 9000);
  const cleanName =
    typeof input.previewName === 'string' && input.previewName.trim().length > 0
      ? input.previewName.trim().slice(0, 24)
      : `Гость #${suffix}`;
  const id = `guest_${crypto.randomUUID().slice(0, 8)}`;
  const token = crypto.randomBytes(24).toString('hex');
  const refCode = generateReferralCode();
  const profile: InternalPlayer = {
    id,
    displayName: cleanName,
    initials: makeInitials(cleanName),
    isTelegram: false,
    balance: STARTING_BALANCE,
    starsSpent: 0,
    dailyStreak: 0,
    lastDailyClaimAt: null,
    canClaimDaily: true,
    nextDailyReward: DAILY_REWARDS[0],
    referralCode: refCode,
    referralCount: 0,
    tournamentPoints: 0,
    totalWon: 0,
    winsCount: 0,
    gamesPlayed: 0,
    preferences: { theme: 'dark', soundEnabled: true, hapticsEnabled: true },
    history: [],
    sessionToken: token,
    referrals: [],
  };
  addHistory(profile, { type: 'welcome', title: 'Стартовый баланс клуба', delta: STARTING_BALANCE });
  playersById.set(id, profile);
  playerByToken.set(token, id);
  playerByRefCode.set(refCode, id);
  applyReferralAttribution(profile, effectiveRefCode);
  return { token, profile: toPublicProfile(profile) };
}

export function getPlayerByToken(token: string | undefined): InternalPlayer | null {
  if (!token) return null;
  const id = playerByToken.get(token);
  if (!id) return null;
  return playersById.get(id) ?? null;
}

export function updatePreferences(
  player: InternalPlayer,
  patch: Partial<PlayerPreferences> & { displayName?: string },
): PlayerProfile {
  if (patch.theme && ['adaptive', 'dark', 'light'].includes(patch.theme)) {
    player.preferences.theme = patch.theme;
  }
  if (typeof patch.soundEnabled === 'boolean') {
    player.preferences.soundEnabled = patch.soundEnabled;
  }
  if (typeof patch.hapticsEnabled === 'boolean') {
    player.preferences.hapticsEnabled = patch.hapticsEnabled;
  }
  if (typeof patch.displayName === 'string' && patch.displayName.trim().length >= 2) {
    player.displayName = patch.displayName.trim().slice(0, 24);
    player.initials = makeInitials(player.displayName);
  }
  pushProfileUpdate(player.id);
  return toPublicProfile(player);
}

export function claimDailyBonus(
  player: InternalPlayer,
): { ok: boolean; reward?: number; error?: string; profile: PlayerProfile } {
  const status = computeDailyStatus(player);
  if (!status.canClaimDaily) {
    return { ok: false, error: 'Ежедневный бонус уже получен сегодня', profile: toPublicProfile(player) };
  }
  const now = Date.now();
  const streakReset = player.lastDailyClaimAt && now - player.lastDailyClaimAt > 48 * 60 * 60 * 1000;
  const nextStreak = streakReset ? 1 : player.dailyStreak + 1;
  const reward = DAILY_REWARDS[Math.min(nextStreak - 1, DAILY_REWARDS.length - 1)];

  player.dailyStreak = nextStreak;
  player.lastDailyClaimAt = now;
  player.balance += reward;
  addHistory(player, {
    type: 'daily_bonus',
    title: `Ежедневный бонус (День ${nextStreak})`,
    delta: reward,
  });
  pushProfileUpdate(player.id);
  return { ok: true, reward, profile: toPublicProfile(player) };
}

export function exchangeStarsForChips(
  player: InternalPlayer,
  starsAmount: number,
): { ok: boolean; chipsAdded?: number; error?: string; profile: PlayerProfile } {
  if (player.isTelegram) {
    return {
      ok: false,
      error: 'В Telegram пополнение фишек возможно только после оплаты счёта Telegram Stars.',
      profile: toPublicProfile(player),
    };
  }
  const stars = Math.floor(Number(starsAmount));
  if (!Number.isFinite(stars) || stars < 1 || stars > 10_000) {
    return {
      ok: false,
      error: 'Укажите корректное количество Telegram Stars (от 1 до 10 000)',
      profile: toPublicProfile(player),
    };
  }
  const chips = stars * STARS_TO_CHIPS_RATE;
  player.starsSpent += stars;
  player.balance += chips;
  addHistory(player, {
    type: 'stars_exchange',
    title: `Тестовое пополнение ${stars} ⭐ → +${chips.toLocaleString('ru-RU')} фишек`,
    delta: chips,
  });
  pushProfileUpdate(player.id);
  return { ok: true, chipsAdded: chips, profile: toPublicProfile(player) };
}

export async function createStarsInvoice(
  player: InternalPlayer,
  starsAmount: number,
): Promise<{
  ok: boolean;
  invoiceId?: string;
  invoiceUrl?: string;
  stars?: number;
  chips?: number;
  error?: string;
}> {
  const stars = Math.floor(Number(starsAmount));
  if (!Number.isFinite(stars) || stars < 1 || stars > 10_000) {
    return {
      ok: false,
      error: 'Укажите корректное количество Telegram Stars (от 1 до 10 000)',
    };
  }

  const chips = stars * STARS_TO_CHIPS_RATE;
  const invoiceId = `inv_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  const invoice: StarsInvoice = {
    id: invoiceId,
    playerId: player.id,
    telegramId: player.telegramId,
    stars,
    chips,
    status: 'pending',
    createdAt: Date.now(),
  };
  starsInvoicesById.set(invoiceId, invoice);

  const linkRes = await createStarsInvoiceLink({
    invoiceId,
    stars,
    chips,
  });

  if (!linkRes.ok) {
    invoice.status = 'failed';
    starsInvoicesById.delete(invoiceId);
    return { ok: false, error: linkRes.error };
  }

  return {
    ok: true,
    invoiceId,
    invoiceUrl: linkRes.invoiceUrl,
    stars,
    chips,
  };
}

export function getStarsInvoiceStatus(
  player: InternalPlayer,
  invoiceId: string,
): {
  ok: boolean;
  invoice?: { id: string; status: StarsInvoice['status']; stars: number; chips: number };
  profile?: PlayerProfile;
  error?: string;
} {
  const cleanId = typeof invoiceId === 'string' ? invoiceId.trim() : '';
  const invoice = starsInvoicesById.get(cleanId);
  if (!invoice || invoice.playerId !== player.id) {
    return { ok: false, error: 'Счёт не найден' };
  }
  return {
    ok: true,
    invoice: {
      id: invoice.id,
      status: invoice.status,
      stars: invoice.stars,
      chips: invoice.chips,
    },
    profile: toPublicProfile(player),
  };
}

export function validateStarsPreCheckout(input: {
  invoiceId: string;
  totalAmount: number;
  fromUserId: number;
}): { ok: boolean; error?: string } {
  const invoice = starsInvoicesById.get(input.invoiceId);
  if (!invoice) {
    return { ok: false, error: 'Счёт не найден или устарел. Создайте новый платёж в приложении.' };
  }
  if (invoice.status !== 'pending') {
    return { ok: false, error: 'Этот счёт уже оплачен или отменён.' };
  }
  if (invoice.stars !== input.totalAmount) {
    return { ok: false, error: 'Сумма оплаты не совпадает со счётом.' };
  }
  if (typeof invoice.telegramId === 'number' && invoice.telegramId !== input.fromUserId) {
    return { ok: false, error: 'Этот счёт создан для другого аккаунта Telegram.' };
  }
  return { ok: true };
}

export function fulfillStarsPayment(input: {
  invoiceId: string;
  telegramPaymentChargeId: string;
  totalAmount: number;
  fromUserId?: number;
}): boolean {
  if (!input.telegramPaymentChargeId || processedTelegramChargeIds.has(input.telegramPaymentChargeId)) {
    return false;
  }
  const invoice = starsInvoicesById.get(input.invoiceId);
  if (!invoice || invoice.status !== 'pending') {
    return false;
  }
  if (invoice.stars !== input.totalAmount) {
    return false;
  }
  if (
    typeof invoice.telegramId === 'number' &&
    typeof input.fromUserId === 'number' &&
    invoice.telegramId !== input.fromUserId
  ) {
    return false;
  }

  const player = playersById.get(invoice.playerId);
  if (!player) {
    return false;
  }

  processedTelegramChargeIds.add(input.telegramPaymentChargeId);
  invoice.status = 'paid';
  invoice.paidAt = Date.now();
  invoice.telegramChargeId = input.telegramPaymentChargeId;

  player.starsSpent += invoice.stars;
  player.balance += invoice.chips;
  addHistory(player, {
    type: 'stars_exchange',
    title: `Оплата ${invoice.stars} ⭐ → +${invoice.chips.toLocaleString('ru-RU')} фишек`,
    delta: invoice.chips,
  });
  pushProfileUpdate(player.id);
  return true;
}

function getNextWeekendEndTimestamp(): number {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun
  const daysUntilSunday = day === 0 ? 0 : 7 - day;
  const end = new Date(now);
  end.setDate(now.getDate() + daysUntilSunday);
  end.setHours(23, 59, 59, 999);
  return end.getTime();
}

function toLeaderboardEntry(p: InternalPlayer): LeaderboardEntry {
  return {
    playerId: p.id,
    displayName: p.displayName,
    initials: p.initials,
    balance: p.balance,
    totalWon: p.totalWon,
    winsCount: p.winsCount,
    gamesPlayed: p.gamesPlayed,
    tournamentPoints: p.tournamentPoints,
    referralCount: p.referrals.length,
  };
}

export function getSocialHubData(player: InternalPlayer): SocialHubData {
  const allReal = Array.from(playersById.values());
  const byTournament = [...allReal]
    .sort((a, b) => b.tournamentPoints - a.tournamentPoints || b.winsCount - a.winsCount || b.balance - a.balance)
    .map(toLeaderboardEntry);
  const byWins = [...allReal]
    .sort((a, b) => b.totalWon - a.totalWon || b.winsCount - a.winsCount || b.balance - a.balance)
    .map(toLeaderboardEntry);
  const byBalance = [...allReal]
    .sort((a, b) => b.balance - a.balance || b.totalWon - a.totalWon)
    .map(toLeaderboardEntry);

  const myTournamentIdx = byTournament.findIndex((e) => e.playerId === player.id);
  const myWinsIdx = byWins.findIndex((e) => e.playerId === player.id);
  const myBalanceIdx = byBalance.findIndex((e) => e.playerId === player.id);
  const inviter = player.referredBy ? playersById.get(player.referredBy) : undefined;

  return {
    tournament: {
      title: 'Кубок выходного дня',
      subtitle: 'Без призов · Игра на рейтинг почёта и очки за партии',
      endsAt: getNextWeekendEndTimestamp(),
      myRank: myTournamentIdx >= 0 ? myTournamentIdx + 1 : 1,
      myPoints: player.tournamentPoints,
      myWins: player.winsCount,
      standings: byTournament.slice(0, 25),
    },
    leaderboard: {
      byWins: byWins.slice(0, 25),
      byBalance: byBalance.slice(0, 25),
      myRankByWins: myWinsIdx >= 0 ? myWinsIdx + 1 : 1,
      myRankByBalance: myBalanceIdx >= 0 ? myBalanceIdx + 1 : 1,
    },
    referrals: {
      code: player.referralCode,
      botUsername: process.env.TELEGRAM_BOT_USERNAME?.trim() ?? '',
      totalInvited: player.referrals.length,
      referredByDisplayName: inviter?.displayName,
      invited: player.referrals.slice(0, 30),
    },
  };
}

// --- WebSocket messaging ---

export function registerSocket(playerId: string, ws: WebSocket): void {
  if (!socketsByPlayer.has(playerId)) {
    socketsByPlayer.set(playerId, new Set());
  }
  socketsByPlayer.get(playerId)!.add(ws);
}

export function unregisterSocket(playerId: string, ws: WebSocket): void {
  const set = socketsByPlayer.get(playerId);
  if (set) {
    set.delete(ws);
    if (set.size === 0) socketsByPlayer.delete(playerId);
  }
}

function sendToPlayer(playerId: string, msg: WsServerMessage): void {
  const set = socketsByPlayer.get(playerId);
  if (!set) return;
  const raw = JSON.stringify(msg);
  for (const ws of set) {
    if (ws.readyState === 1) {
      ws.send(raw);
    }
  }
}

function pushProfileUpdate(playerId: string): void {
  const p = playersById.get(playerId);
  if (p) {
    sendToPlayer(playerId, { type: 'profile:update', profile: toPublicProfile(p) });
  }
}

function getBalance(playerId: string): number {
  if (playerId.startsWith('bot_')) return 50_000;
  return playersById.get(playerId)?.balance ?? 0;
}

function deductChips(playerId: string, amount: number): number {
  if (playerId.startsWith('bot_')) return Math.max(0, amount);
  const player = playersById.get(playerId);
  if (!player) return 0;
  const actual = Math.min(player.balance, Math.max(0, Math.floor(amount)));
  player.balance -= actual;
  if (actual > 0) {
    recordPlayerPlayAndWin(playerId, { played: true });
  }
  pushProfileUpdate(playerId);
  return actual;
}

function creditChips(playerId: string, amount: number, title: string, gameId?: GameId): void {
  if (playerId.startsWith('bot_') || amount <= 0) return;
  const player = playersById.get(playerId);
  if (!player) return;
  const rounded = Math.floor(amount);
  player.balance += rounded;
  addHistory(player, { type: 'game', gameId, title, delta: rounded });
  recordPlayerPlayAndWin(playerId, { winAmount: rounded });
  if (gameId && rounded >= 50) {
    pushLiveWin({
      playerName: player.displayName,
      initials: player.initials,
      gameId,
      gameTitle: GAME_TITLE_MAP[gameId] ?? 'Клуб',
      amount: rounded,
    });
  }
  pushProfileUpdate(playerId);
}

function appendFeed(room: InternalRoom, text: string, tone: 'neutral' | 'win' | 'alert' = 'neutral'): void {
  room.feed.unshift({ id: crypto.randomUUID(), timestamp: Date.now(), text, tone });
  if (room.feed.length > 20) room.feed.length = 20;
}

function broadcastEmoteToRoom(room: InternalRoom, event: TableEmoteEvent): void {
  const recipients = new Set<string>([
    ...room.subscribers,
    ...room.seats.filter((s) => !s.isBot).map((s) => s.playerId),
  ]);
  for (const playerId of recipients) {
    sendToPlayer(playerId, { type: 'room:emote', code: room.code, event });
  }
}

export function sendTableEmote(player: InternalPlayer, codeInput: string, emoteId: string): void {
  const room = roomsByCode.get(codeInput.toUpperCase());
  if (!room) return;
  const emote = EMOTE_CATALOG.find((e) => e.id === emoteId);
  if (!emote) return;

  const now = Date.now();
  const last = lastEmoteAtByPlayer.get(player.id) ?? 0;
  if (now - last < 750) return;
  lastEmoteAtByPlayer.set(player.id, now);

  broadcastEmoteToRoom(room, {
    id: crypto.randomUUID(),
    playerId: player.id,
    playerName: player.displayName,
    initials: player.initials,
    emoteId: emote.id,
    emoji: emote.emoji,
    label: emote.label,
    timestamp: now,
  });
}

function maybeBotEmote(room: InternalRoom, emoteId?: string): void {
  const bots = room.seats.filter((s) => s.isBot);
  if (bots.length === 0 || Math.random() > 0.45) return;
  const bot = bots[Math.floor(Math.random() * bots.length)];
  const emote = EMOTE_CATALOG.find((e) => e.id === emoteId) ?? EMOTE_CATALOG[Math.floor(Math.random() * EMOTE_CATALOG.length)];
  broadcastEmoteToRoom(room, {
    id: crypto.randomUUID(),
    playerId: bot.playerId,
    playerName: bot.displayName,
    initials: bot.initials,
    emoteId: emote.id,
    emoji: emote.emoji,
    label: emote.label,
    timestamp: Date.now(),
  });
}

function projectRoomForViewer(room: InternalRoom, viewerId: string): GameRoomView {
  let projectedGame = null;
  if (room.game) {
    if (room.game.kind === 'poker') projectedGame = projectPokerForViewer(room.game.data, viewerId);
    else if (room.game.kind === 'durak') projectedGame = projectDurakForViewer(room.game.data, viewerId);
    else if (room.game.kind === 'blackjack') projectedGame = room.game.data.state;
    else if (room.game.kind === 'rush') projectedGame = room.game.data.state;
    else if (room.game.kind === 'racing') projectedGame = room.game.data.state;
    else projectedGame = room.game.data;
  }

  return {
    code: room.code,
    gameId: room.gameId,
    mode: room.mode,
    status: room.status,
    hostId: room.hostId,
    minBet: room.minBet,
    maxSeats: room.maxSeats,
    seats: room.seats.map((s) => ({
      ...s,
      chipsInRoom: s.isBot ? s.chipsInRoom : getBalance(s.playerId),
    })),
    autoBotRemainingSec: room.autoBotDeadline
      ? Math.max(0, Math.ceil((room.autoBotDeadline - Date.now()) / 1000))
      : null,
    feed: room.feed,
    gameState: projectedGame,
  };
}

function broadcastRoom(room: InternalRoom): void {
  const recipients = new Set<string>([
    ...room.subscribers,
    ...room.seats.filter((s) => !s.isBot).map((s) => s.playerId),
  ]);
  for (const playerId of recipients) {
    sendToPlayer(playerId, {
      type: 'room:state',
      room: projectRoomForViewer(room, playerId),
    });
  }
}

function addBotSeat(room: InternalRoom): boolean {
  if (room.seats.length >= room.maxSeats) return false;
  const usedNames = new Set(room.seats.map((s) => s.displayName));
  const candidate =
    BOT_PROFILES.find((b) => !usedNames.has(b.name)) ?? BOT_PROFILES[room.seats.length % BOT_PROFILES.length];
  const botId = `bot_${room.code}_${room.seats.length}`;
  room.seats.push({
    seatIndex: room.seats.length,
    playerId: botId,
    displayName: candidate.name,
    initials: candidate.initials,
    isBot: true,
    ready: true,
    connected: true,
    chipsInRoom: 10_000,
  });
  appendFeed(room, `${candidate.name} присоединился к столу`);
  return true;
}

function isSoloPresenceGame(gameId: GameId): gameId is 'plinko' | 'mines' | 'wheel' | 'coinflip' | 'dice' {
  return ['plinko', 'mines', 'wheel', 'coinflip', 'dice'].includes(gameId);
}

function startRoomGame(room: InternalRoom): { ok: boolean; error?: string } {
  if (room.gameId === 'poker' || room.gameId === 'durak' || room.gameId === 'blackjack') {
    const brokeSeat = room.seats.find((s) => !s.isBot && getBalance(s.playerId) < room.minBet);
    if (brokeSeat) {
      return {
        ok: false,
        error: `Недостаточно фишек (нужно минимум ${room.minBet}) — пополните баланс за Stars`,
      };
    }
  }

  room.roundNumber += 1;
  room.status = 'playing';
  room.autoBotDeadline = null;

  if (room.gameId === 'poker') {
    const data = initPokerRound(room.seats, room.minBet, room.roundNumber, getBalance, deductChips);
    room.game = { kind: 'poker', data };
    appendFeed(room, `Раздача #${room.roundNumber} в Покере началась`);
    scheduleBotTurnIfNeeded(room);
  } else if (room.gameId === 'durak') {
    const data = initDurakRound(room.seats, room.minBet, room.roundNumber, deductChips);
    room.game = { kind: 'durak', data };
    appendFeed(room, `Партия #${room.roundNumber} в Дурака началась`);
    scheduleBotTurnIfNeeded(room);
  } else if (room.gameId === 'blackjack') {
    const data = initBlackjackRound(room.seats, room.minBet, room.roundNumber, deductChips, (pid, amt, t) =>
      creditChips(pid, amt, t, 'blackjack'),
    );
    room.game = { kind: 'blackjack', data };
    appendFeed(room, `Раздача #${room.roundNumber} в Блэкджек началась`);
    scheduleBotTurnIfNeeded(room);
  } else if (room.gameId === 'rush') {
    const prevHist =
      room.game?.kind === 'rush' ? room.game.data.state.historyMultipliers : [1.84, 3.12, 1.25, 5.4];
    const data = initRushRound(room.seats, room.minBet, room.roundNumber, prevHist);
    room.game = { kind: 'rush', data };
    appendFeed(room, `Раунд #${room.roundNumber} в Раш: приём ставок`);
  } else if (room.gameId === 'racing') {
    const data = initRacingRound(room.seats, room.minBet, room.roundNumber);
    room.game = { kind: 'racing', data };
    appendFeed(room, `Забег #${room.roundNumber}: выберите скакуна`);
  } else if (isSoloPresenceGame(room.gameId)) {
    room.game = {
      kind: 'solo',
      data: {
        kind: room.gameId,
        lastEvents: room.game?.kind === 'solo' ? room.game.data.lastEvents : [],
      },
    };
  }
  broadcastRoom(room);
  return { ok: true };
}

function scheduleBotTurnIfNeeded(room: InternalRoom): void {
  if (!room.game || room.status !== 'playing') return;

  if (room.game.kind === 'poker') {
    const g = room.game.data;
    if (g.state.turnSeat === null || g.state.street === 'showdown') return;
    const seat = room.seats.find((s) => s.seatIndex === g.state.turnSeat);
    if (!seat?.isBot) return;

    setTimeout(() => {
      if (room.game?.kind !== 'poker') return;
      const move = choosePokerBotMove(room.game.data, seat.playerId);
      const res = applyPokerAction(
        room.game.data,
        seat.playerId,
        move,
        getBalance,
        deductChips,
        (pid, amt, t) => creditChips(pid, amt, t, 'poker'),
      );
      if (res.ok && res.actionLabel) {
        seat.lastAction = res.actionLabel;
        appendFeed(room, `${seat.displayName}: ${res.actionLabel}`);
      }
      broadcastRoom(room);
      scheduleBotTurnIfNeeded(room);
    }, 650);
  } else if (room.game.kind === 'blackjack') {
    const g = room.game.data;
    if (g.state.phase !== 'player_turns' || g.state.turnSeat === null) return;
    const seat = room.seats.find((s) => s.seatIndex === g.state.turnSeat);
    if (!seat?.isBot) return;

    setTimeout(() => {
      if (room.game?.kind !== 'blackjack') return;
      const move = chooseBlackjackBotMove(room.game.data, seat.playerId);
      const res = applyBlackjackAction(room.game.data, seat.playerId, move, deductChips, (pid, amt, t) =>
        creditChips(pid, amt, t, 'blackjack'),
      );
      if (res.ok && res.actionLabel) {
        seat.lastAction = res.actionLabel;
        appendFeed(room, `${seat.displayName}: ${res.actionLabel}`);
      }
      broadcastRoom(room);
      scheduleBotTurnIfNeeded(room);
    }, 650);
  } else if (room.game.kind === 'durak') {
    const g = room.game.data;
    if (g.state.phase === 'finished') return;

    const botSeat = room.seats.find((s) => {
      if (!s.isBot) return false;
      return stepDurakBot(g, s.playerId) !== null;
    });
    if (!botSeat) return;

    setTimeout(() => {
      if (room.game?.kind !== 'durak') return;
      const action = stepDurakBot(room.game.data, botSeat.playerId);
      if (!action) return;
      const res = applyDurakAction(room.game.data, botSeat.playerId, action, (pid, amt, t) =>
        creditChips(pid, amt, t, 'durak'),
      );
      if (res.ok && res.actionLabel) {
        botSeat.lastAction = res.actionLabel;
        appendFeed(room, `${botSeat.displayName}: ${res.actionLabel}`);
      }
      broadcastRoom(room);
      scheduleBotTurnIfNeeded(room);
    }, 700);
  }
}

export function createRoom(
  player: InternalPlayer,
  params: { gameId: GameId; mode: RoomMode; minBet?: number },
): GameRoomView {
  const catalogItem = GAME_CATALOG.find((g) => g.id === params.gameId) ?? GAME_CATALOG[0];
  const minBet = Math.max(10, Math.min(10_000, Math.floor(params.minBet || catalogItem.minBet)));
  const code = generateRoomCode();

  const room: InternalRoom = {
    code,
    gameId: catalogItem.id,
    mode: params.mode,
    status: 'waiting',
    hostId: player.id,
    minBet,
    maxSeats: catalogItem.maxSeats,
    seats: [
      {
        seatIndex: 0,
        playerId: player.id,
        displayName: player.displayName,
        initials: player.initials,
        isBot: false,
        ready: true,
        connected: true,
        chipsInRoom: player.balance,
      },
    ],
    autoBotDeadline: params.mode === 'random' ? Date.now() + 7000 : null,
    feed: [{ id: crypto.randomUUID(), timestamp: Date.now(), text: `Комната ${code} открыта`, tone: 'neutral' }],
    roundNumber: 0,
    game: null,
    subscribers: new Set([player.id]),
  };

  roomsByCode.set(code, room);

  if (params.mode === 'bot') {
    const targetCount = catalogItem.id === 'durak' ? 2 : 3;
    while (room.seats.length < targetCount) {
      addBotSeat(room);
    }
    const started = startRoomGame(room);
    if (!started.ok && started.error) {
      appendFeed(room, started.error, 'alert');
      broadcastRoom(room);
    }
  } else {
    broadcastRoom(room);
  }

  return projectRoomForViewer(room, player.id);
}

export function joinRoom(
  player: InternalPlayer,
  codeInput: string,
): { ok: boolean; room?: GameRoomView; error?: string } {
  const code = codeInput.trim().toUpperCase();
  const room = roomsByCode.get(code);
  if (!room) {
    return { ok: false, error: 'Комната с таким кодом не найдена' };
  }

  room.subscribers.add(player.id);
  const existing = room.seats.find((s) => s.playerId === player.id);
  if (!existing) {
    if (room.seats.length >= room.maxSeats) {
      const botIndex = room.seats.findIndex((s) => s.isBot);
      if (room.status === 'waiting' && botIndex !== -1) {
        room.seats[botIndex] = {
          seatIndex: botIndex,
          playerId: player.id,
          displayName: player.displayName,
          initials: player.initials,
          isBot: false,
          ready: false,
          connected: true,
          chipsInRoom: player.balance,
        };
        appendFeed(room, `${player.displayName} занял место за столом`);
      } else {
        return { ok: false, error: 'Все места за столом заняты' };
      }
    } else {
      room.seats.push({
        seatIndex: room.seats.length,
        playerId: player.id,
        displayName: player.displayName,
        initials: player.initials,
        isBot: false,
        ready: false,
        connected: true,
        chipsInRoom: player.balance,
      });
      appendFeed(room, `${player.displayName} вошёл в комнату`);
    }
  } else {
    existing.connected = true;
  }

  broadcastRoom(room);
  return { ok: true, room: projectRoomForViewer(room, player.id) };
}

export function quickMatchmaking(
  player: InternalPlayer,
  gameId: GameId,
  minBet?: number,
): GameRoomView {
  for (const room of roomsByCode.values()) {
    if (
      room.mode === 'random' &&
      room.gameId === gameId &&
      room.status === 'waiting' &&
      room.seats.length < room.maxSeats
    ) {
      const joined = joinRoom(player, room.code);
      if (joined.ok && joined.room) return joined.room;
    }
  }
  return createRoom(player, { gameId, mode: 'random', minBet });
}

export function listOpenRandomRooms(): PublicRoomSummary[] {
  const result: PublicRoomSummary[] = [];
  for (const room of roomsByCode.values()) {
    if (room.mode === 'random' && room.status === 'waiting' && room.seats.length < room.maxSeats) {
      result.push({
        code: room.code,
        gameId: room.gameId,
        minBet: room.minBet,
        seatCount: room.seats.length,
        maxSeats: room.maxSeats,
        status: room.status,
      });
    }
  }
  return result.slice(0, 12);
}

export function subscribeRoom(playerId: string, code: string): void {
  const room = roomsByCode.get(code.toUpperCase());
  if (!room) return;
  room.subscribers.add(playerId);
  sendToPlayer(playerId, { type: 'room:state', room: projectRoomForViewer(room, playerId) });
}

export function handleRoomCommand(
  player: InternalPlayer,
  msg: {
    type: 'room:ready' | 'room:add_bot' | 'room:start' | 'game:action';
    code: string;
    ready?: boolean;
    action?: Record<string, unknown>;
  },
): void {
  const room = roomsByCode.get(msg.code.toUpperCase());
  if (!room) {
    sendToPlayer(player.id, { type: 'error', message: 'Комната не найдена' });
    return;
  }

  if (msg.type === 'room:ready') {
    const seat = room.seats.find((s) => s.playerId === player.id);
    if (seat) {
      seat.ready = Boolean(msg.ready);
      broadcastRoom(room);
    }
    return;
  }

  if (msg.type === 'room:add_bot') {
    if (room.hostId !== player.id) return;
    if (addBotSeat(room)) broadcastRoom(room);
    return;
  }

  if (msg.type === 'room:start') {
    if (room.hostId !== player.id) return;
    if (room.seats.length < 2 && !isSoloPresenceGame(room.gameId)) {
      addBotSeat(room);
    }
    const started = startRoomGame(room);
    if (!started.ok) {
      sendToPlayer(player.id, { type: 'error', message: started.error ?? 'Нельзя начать игру' });
    }
    return;
  }

  if (msg.type === 'game:action' && msg.action) {
    const action = msg.action;
    if (action.type === 'new_round') {
      const started = startRoomGame(room);
      if (!started.ok) {
        sendToPlayer(player.id, { type: 'error', message: started.error ?? 'Недостаточно фишек для новой раздачи' });
      }
      return;
    }

    if (!room.game) return;

    if (room.game.kind === 'poker') {
      const move = action.move as 'fold' | 'check' | 'call' | 'raise';
      const amount = typeof action.amount === 'number' ? action.amount : undefined;
      const res = applyPokerAction(
        room.game.data,
        player.id,
        { move, amount },
        getBalance,
        deductChips,
        (pid, amt, t) => creditChips(pid, amt, t, 'poker'),
      );
      if (!res.ok) {
        sendToPlayer(player.id, { type: 'error', message: res.error ?? 'Ошибка хода' });
        return;
      }
      const seat = room.seats.find((s) => s.playerId === player.id);
      if (seat && res.actionLabel) {
        seat.lastAction = res.actionLabel;
        appendFeed(room, `${seat.displayName}: ${res.actionLabel}`);
      }
      broadcastRoom(room);
      scheduleBotTurnIfNeeded(room);
    } else if (room.game.kind === 'durak') {
      const res = applyDurakAction(
        room.game.data,
        player.id,
        {
          move: action.move as 'attack' | 'defend' | 'transfer' | 'take' | 'pass',
          cardId: typeof action.cardId === 'string' ? action.cardId : undefined,
          pairIndex: typeof action.pairIndex === 'number' ? action.pairIndex : undefined,
        },
        (pid, amt, t) => creditChips(pid, amt, t, 'durak'),
      );
      if (!res.ok) {
        sendToPlayer(player.id, { type: 'error', message: res.error ?? 'Недопустимый ход' });
        return;
      }
      const seat = room.seats.find((s) => s.playerId === player.id);
      if (seat && res.actionLabel) {
        seat.lastAction = res.actionLabel;
        appendFeed(room, `${seat.displayName}: ${res.actionLabel}`);
      }
      broadcastRoom(room);
      scheduleBotTurnIfNeeded(room);
    } else if (room.game.kind === 'blackjack') {
      const move = action.move as 'hit' | 'stand' | 'double';
      const res = applyBlackjackAction(room.game.data, player.id, move, deductChips, (pid, amt, t) =>
        creditChips(pid, amt, t, 'blackjack'),
      );
      if (!res.ok) {
        sendToPlayer(player.id, { type: 'error', message: res.error ?? 'Ошибка хода' });
        return;
      }
      const seat = room.seats.find((s) => s.playerId === player.id);
      if (seat && res.actionLabel) {
        seat.lastAction = res.actionLabel;
        appendFeed(room, `${seat.displayName}: ${res.actionLabel}`);
      }
      broadcastRoom(room);
      scheduleBotTurnIfNeeded(room);
    } else if (room.game.kind === 'rush') {
      const rush = room.game.data;
      if (action.move === 'bet') {
        if (rush.state.phase !== 'betting') {
          sendToPlayer(player.id, { type: 'error', message: 'Ставки принимаются только перед стартом' });
          return;
        }
        if (rush.state.bets.some((b) => b.playerId === player.id)) {
          sendToPlayer(player.id, { type: 'error', message: 'Ваша ставка уже принята в этом раунде' });
          return;
        }
        const amount = Math.floor(Number(action.amount ?? room.minBet));
        if (!Number.isFinite(amount) || amount < 10 || amount > 50_000) {
          sendToPlayer(player.id, { type: 'error', message: 'Ставка должна быть от 10 до 50 000 фишек' });
          return;
        }
        if (player.balance < amount) {
          sendToPlayer(player.id, { type: 'error', message: 'Недостаточно фишек — пополните баланс за Stars' });
          return;
        }
        let autoCashout: number | null = null;
        if (action.autoCashout !== undefined && action.autoCashout !== null && action.autoCashout !== '') {
          const parsedAuto = Number(action.autoCashout);
          if (!Number.isFinite(parsedAuto) || parsedAuto < 1.05 || parsedAuto > 35) {
            sendToPlayer(player.id, { type: 'error', message: 'Автовывод должен быть от ×1.05 до ×35' });
            return;
          }
          autoCashout = Math.round(parsedAuto * 100) / 100;
        }
        deductChips(player.id, amount);
        rush.state.bets.unshift({
          playerId: player.id,
          displayName: player.displayName,
          isBot: false,
          bet: amount,
          autoCashout,
          cashedOutAt: null,
          payout: 0,
        });
        appendFeed(room, `${player.displayName} поставил ${amount} фишек`);
        broadcastRoom(room);
      } else if (action.move === 'cashout') {
        if (rush.state.phase !== 'flying') return;
        if (rush.state.multiplier < 1.01 || rush.state.multiplier >= rush.secretCrashPoint) return;
        const entry = rush.state.bets.find((b) => b.playerId === player.id && b.cashedOutAt === null);
        if (!entry) return;
        entry.cashedOutAt = rush.state.multiplier;
        entry.payout = Math.round(entry.bet * rush.state.multiplier);
        creditChips(player.id, entry.payout, `Кэшаут в Раш ×${rush.state.multiplier.toFixed(2)}`, 'rush');
        appendFeed(room, `${player.displayName} забрал ×${rush.state.multiplier.toFixed(2)} (+${entry.payout})`, 'win');
        broadcastRoom(room);
      }
    } else if (room.game.kind === 'racing') {
      const racing = room.game.data;
      if (action.move === 'bet') {
        if (racing.state.phase !== 'betting') {
          sendToPlayer(player.id, { type: 'error', message: 'Забег уже идёт' });
          return;
        }
        const horseId = Math.floor(Number(action.horseId));
        if (!Number.isInteger(horseId) || horseId < 1 || horseId > 5) return;
        const amount = Math.floor(Number(action.amount ?? room.minBet));
        if (!Number.isFinite(amount) || amount < 10 || amount > 50_000) {
          sendToPlayer(player.id, { type: 'error', message: 'Ставка должна быть от 10 до 50 000 фишек' });
          return;
        }
        const existing = racing.state.bets.find((b) => b.playerId === player.id);
        const available = player.balance + (existing ? existing.amount : 0);
        if (available < amount) {
          sendToPlayer(player.id, { type: 'error', message: 'Недостаточно фишек — пополните баланс за Stars' });
          return;
        }
        if (existing) {
          player.balance += existing.amount - amount;
          existing.horseId = horseId;
          existing.amount = amount;
          pushProfileUpdate(player.id);
        } else {
          deductChips(player.id, amount);
          racing.state.bets.unshift({
            playerId: player.id,
            displayName: player.displayName,
            isBot: false,
            horseId,
            amount,
            payout: 0,
          });
        }
        appendFeed(room, `${player.displayName} поставил ${amount} на скакуна #${horseId}`);
        broadcastRoom(room);
      } else if (action.move === 'start_now' && racing.state.phase === 'betting') {
        racing.state.countdownMs = 0;
        racing.state.phase = 'running';
        racing.state.summaryText = 'Забег начался!';
        broadcastRoom(room);
      }
    }
  }
}

// --- Server-validated Fast Games: Plinko, Mines, Wheel, Coinflip, Dice, Slots ---

export function playPlinkoDrop(
  player: InternalPlayer,
  params: { bet: number; rows: 8 | 12 | 16; risk: 'low' | 'medium' | 'high'; roomCode?: string },
): {
  ok: boolean;
  error?: string;
  path?: Array<'L' | 'R'>;
  slotIndex?: number;
  multiplier?: number;
  payout?: number;
  profile: PlayerProfile;
} {
  const rows: 8 | 12 | 16 = [8, 12, 16].includes(params.rows) ? params.rows : 12;
  const risk: 'low' | 'medium' | 'high' = ['low', 'medium', 'high'].includes(params.risk) ? params.risk : 'medium';
  const bet = Math.floor(Number(params.bet));
  if (!Number.isFinite(bet) || bet < 10 || bet > 50_000 || bet > player.balance) {
    return { ok: false, error: 'Недостаточно фишек или неверная ставка', profile: toPublicProfile(player) };
  }

  deductChips(player.id, bet);
  const path: Array<'L' | 'R'> = [];
  let rights = 0;
  for (let i = 0; i < rows; i++) {
    const goRight = Math.random() >= 0.5;
    path.push(goRight ? 'R' : 'L');
    if (goRight) rights += 1;
  }

  const table = PLINKO_MULTIPLIERS[rows][risk];
  const multiplier = table[rights] ?? 1;
  const payout = Math.round(bet * multiplier);

  if (payout > 0) {
    player.balance += payout;
    addHistory(player, {
      type: 'game',
      gameId: 'plinko',
      title: `Плинко ×${multiplier}`,
      delta: payout - bet,
    });
    if (payout >= bet) {
      recordPlayerPlayAndWin(player.id, { winAmount: payout });
    }
    if (payout >= bet && payout >= 50) {
      pushLiveWin({
        playerName: player.displayName,
        initials: player.initials,
        gameId: 'plinko',
        gameTitle: 'Плинко',
        amount: payout,
        multiplier,
      });
    }
  } else {
    addHistory(player, {
      type: 'game',
      gameId: 'plinko',
      title: `Плинко ×${multiplier}`,
      delta: -bet,
    });
  }
  pushProfileUpdate(player.id);

  if (params.roomCode) {
    const room = roomsByCode.get(params.roomCode.toUpperCase());
    if (room?.game?.kind === 'solo') {
      room.game.data.lastEvents.unshift({
        id: crypto.randomUUID(),
        playerId: player.id,
        playerName: player.displayName,
        initials: player.initials,
        isBot: false,
        bet,
        multiplier,
        payout,
        timestamp: Date.now(),
        path,
        slotIndex: rights,
        rows,
      });
      if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
      appendFeed(room, `${player.displayName}: Плинко ×${multiplier} (${payout})`, payout >= bet ? 'win' : 'neutral');
      broadcastRoom(room);
    }
  }

  return { ok: true, path, slotIndex: rights, multiplier, payout, profile: toPublicProfile(player) };
}

export function startMinesGame(
  player: InternalPlayer,
  params: { bet: number; minesCount: 3 | 5 | 10; roomCode?: string },
): { ok: boolean; error?: string; sessionId?: string; profile: PlayerProfile } {
  const minesCount: 3 | 5 | 10 = [3, 5, 10].includes(params.minesCount) ? params.minesCount : 5;
  const bet = Math.floor(Number(params.bet));
  if (!Number.isFinite(bet) || bet < 10 || bet > 50_000 || bet > player.balance) {
    return { ok: false, error: 'Недостаточно фишек для ставки', profile: toPublicProfile(player) };
  }

  deductChips(player.id, bet);
  const indices = Array.from({ length: 25 }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const session: MinesSession = {
    id: crypto.randomUUID(),
    playerId: player.id,
    roomCode: params.roomCode,
    bet,
    minesCount,
    mines: indices.slice(0, minesCount),
    revealed: [],
    status: 'active',
    currentMultiplier: 1.0,
  };
  minesSessions.set(session.id, session);
  return { ok: true, sessionId: session.id, profile: toPublicProfile(player) };
}

export function revealMinesTile(
  player: InternalPlayer,
  sessionId: string,
  tileIndex: number,
): {
  ok: boolean;
  error?: string;
  hitMine?: boolean;
  revealed?: number[];
  mines?: number[];
  multiplier?: number;
  payout?: number;
  autoCashedOut?: boolean;
  profile: PlayerProfile;
} {
  const session = minesSessions.get(sessionId);
  if (!session || session.playerId !== player.id || session.status !== 'active') {
    return { ok: false, error: 'Активная партия Минёра не найдена', profile: toPublicProfile(player) };
  }
  if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex > 24 || session.revealed.includes(tileIndex)) {
    return { ok: false, error: 'Некорректная клетка', profile: toPublicProfile(player) };
  }

  if (session.mines.includes(tileIndex)) {
    session.status = 'lost';
    minesSessions.delete(sessionId);
    addHistory(player, {
      type: 'game',
      gameId: 'mines',
      title: `Минёр (${session.minesCount} мин) — мина`,
      delta: -session.bet,
    });
    pushProfileUpdate(player.id);

    if (session.roomCode) {
      const room = roomsByCode.get(session.roomCode.toUpperCase());
      if (room?.game?.kind === 'solo') {
        room.game.data.lastEvents.unshift({
          id: crypto.randomUUID(),
          playerId: player.id,
          playerName: player.displayName,
          initials: player.initials,
          isBot: false,
          bet: session.bet,
          multiplier: 0,
          payout: 0,
          timestamp: Date.now(),
          tiles: [...session.revealed, tileIndex],
          minesCount: session.minesCount,
          hitMine: true,
        });
        if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
        broadcastRoom(room);
      }
    }

    return {
      ok: true,
      hitMine: true,
      revealed: session.revealed,
      mines: session.mines,
      multiplier: 0,
      payout: 0,
      profile: toPublicProfile(player),
    };
  }

  session.revealed.push(tileIndex);
  session.currentMultiplier = computeMinesMultiplier(session.minesCount, session.revealed.length);

  if (session.revealed.length >= 25 - session.minesCount) {
    const payout = Math.round(session.bet * session.currentMultiplier);
    session.status = 'cashed_out';
    minesSessions.delete(sessionId);
    player.balance += payout;
    addHistory(player, {
      type: 'game',
      gameId: 'mines',
      title: `Минёр ×${session.currentMultiplier} (полное поле)`,
      delta: payout - session.bet,
    });
    recordPlayerPlayAndWin(player.id, { winAmount: payout });
    if (payout >= 50) {
      pushLiveWin({
        playerName: player.displayName,
        initials: player.initials,
        gameId: 'mines',
        gameTitle: 'Минёр',
        amount: payout,
        multiplier: session.currentMultiplier,
      });
    }
    pushProfileUpdate(player.id);
    return {
      ok: true,
      hitMine: false,
      revealed: session.revealed,
      mines: session.mines,
      multiplier: session.currentMultiplier,
      payout,
      autoCashedOut: true,
      profile: toPublicProfile(player),
    };
  }

  return {
    ok: true,
    hitMine: false,
    revealed: session.revealed,
    multiplier: session.currentMultiplier,
    profile: toPublicProfile(player),
  };
}

export function cashoutMinesGame(
  player: InternalPlayer,
  sessionId: string,
): {
  ok: boolean;
  error?: string;
  payout?: number;
  multiplier?: number;
  mines?: number[];
  profile: PlayerProfile;
} {
  const session = minesSessions.get(sessionId);
  if (!session || session.playerId !== player.id || session.status !== 'active' || session.revealed.length === 0) {
    return { ok: false, error: 'Нельзя забрать до первого открытия', profile: toPublicProfile(player) };
  }
  const payout = Math.round(session.bet * session.currentMultiplier);
  session.status = 'cashed_out';
  minesSessions.delete(sessionId);
  player.balance += payout;
  addHistory(player, {
    type: 'game',
    gameId: 'mines',
    title: `Минёр ×${session.currentMultiplier}`,
    delta: payout - session.bet,
  });
  recordPlayerPlayAndWin(player.id, { winAmount: payout });
  pushProfileUpdate(player.id);

  if (session.roomCode) {
    const room = roomsByCode.get(session.roomCode.toUpperCase());
    if (room?.game?.kind === 'solo') {
      room.game.data.lastEvents.unshift({
        id: crypto.randomUUID(),
        playerId: player.id,
        playerName: player.displayName,
        initials: player.initials,
        isBot: false,
        bet: session.bet,
        multiplier: session.currentMultiplier,
        payout,
        timestamp: Date.now(),
        tiles: [...session.revealed],
        minesCount: session.minesCount,
        hitMine: false,
      });
      if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
      appendFeed(room, `${player.displayName}: Минёр ×${session.currentMultiplier} (+${payout})`, 'win');
      broadcastRoom(room);
    }
  }

  if (payout >= 50) {
    pushLiveWin({
      playerName: player.displayName,
      initials: player.initials,
      gameId: 'mines',
      gameTitle: 'Минёр',
      amount: payout,
      multiplier: session.currentMultiplier,
    });
  }

  return {
    ok: true,
    payout,
    multiplier: session.currentMultiplier,
    mines: session.mines,
    profile: toPublicProfile(player),
  };
}

export function playWheelGame(
  player: InternalPlayer,
  params: { bet: number; risk: WheelRisk; roomCode?: string },
): {
  ok: boolean;
  error?: string;
  segmentIndex?: number;
  multiplier?: number;
  payout?: number;
  profile: PlayerProfile;
} {
  const risk: WheelRisk = ['low', 'medium', 'high'].includes(params.risk) ? params.risk : 'medium';
  const bet = Math.floor(Number(params.bet));
  if (!Number.isFinite(bet) || bet < 10 || bet > 50_000 || bet > player.balance) {
    return { ok: false, error: 'Недостаточно фишек или неверная ставка', profile: toPublicProfile(player) };
  }

  deductChips(player.id, bet);
  const outcome = spinWheelServer(bet, risk);

  if (outcome.payout > 0) {
    player.balance += outcome.payout;
    addHistory(player, {
      type: 'game',
      gameId: 'wheel',
      title: `Колесо фортуны ×${outcome.multiplier}`,
      delta: outcome.payout - bet,
    });
    if (outcome.payout >= bet) {
      recordPlayerPlayAndWin(player.id, { winAmount: outcome.payout });
    }
    if (outcome.payout >= 50) {
      pushLiveWin({
        playerName: player.displayName,
        initials: player.initials,
        gameId: 'wheel',
        gameTitle: 'Колесо фортуны',
        amount: outcome.payout,
        multiplier: outcome.multiplier,
      });
    }
  } else {
    addHistory(player, {
      type: 'game',
      gameId: 'wheel',
      title: 'Колесо фортуны ×0',
      delta: -bet,
    });
  }
  pushProfileUpdate(player.id);

  if (params.roomCode) {
    const room = roomsByCode.get(params.roomCode.toUpperCase());
    if (room?.game?.kind === 'solo') {
      room.game.data.lastEvents.unshift({
        id: crypto.randomUUID(),
        playerId: player.id,
        playerName: player.displayName,
        initials: player.initials,
        isBot: false,
        bet,
        multiplier: outcome.multiplier,
        payout: outcome.payout,
        timestamp: Date.now(),
        wheelSegment: outcome.segmentIndex,
        wheelRisk: risk,
      });
      if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
      appendFeed(room, `${player.displayName}: Колесо ×${outcome.multiplier} (${outcome.payout})`, outcome.payout >= bet ? 'win' : 'neutral');
      broadcastRoom(room);
    }
  }

  return {
    ok: true,
    segmentIndex: outcome.segmentIndex,
    multiplier: outcome.multiplier,
    payout: outcome.payout,
    profile: toPublicProfile(player),
  };
}

export function playCoinflipGame(
  player: InternalPlayer,
  params: { bet: number; choice: CoinSide; roomCode?: string },
): {
  ok: boolean;
  error?: string;
  result?: CoinSide;
  won?: boolean;
  multiplier?: number;
  payout?: number;
  profile: PlayerProfile;
} {
  const choice: CoinSide = params.choice === 'tails' ? 'tails' : 'heads';
  const bet = Math.floor(Number(params.bet));
  if (!Number.isFinite(bet) || bet < 10 || bet > 50_000 || bet > player.balance) {
    return { ok: false, error: 'Недостаточно фишек или неверная ставка', profile: toPublicProfile(player) };
  }

  deductChips(player.id, bet);
  const outcome = flipCoinServer(bet, choice);
  const sideLabel = outcome.result === 'heads' ? 'Орёл' : 'Решка';

  if (outcome.won) {
    player.balance += outcome.payout;
    addHistory(player, {
      type: 'game',
      gameId: 'coinflip',
      title: `Монетка: ${sideLabel} ×${outcome.multiplier}`,
      delta: outcome.payout - bet,
    });
    recordPlayerPlayAndWin(player.id, { winAmount: outcome.payout });
    if (outcome.payout >= 50) {
      pushLiveWin({
        playerName: player.displayName,
        initials: player.initials,
        gameId: 'coinflip',
        gameTitle: 'Монетка',
        amount: outcome.payout,
        multiplier: outcome.multiplier,
      });
    }
  } else {
    addHistory(player, {
      type: 'game',
      gameId: 'coinflip',
      title: `Монетка: выпала ${sideLabel}`,
      delta: -bet,
    });
  }
  pushProfileUpdate(player.id);

  if (params.roomCode) {
    const room = roomsByCode.get(params.roomCode.toUpperCase());
    if (room?.game?.kind === 'solo') {
      room.game.data.lastEvents.unshift({
        id: crypto.randomUUID(),
        playerId: player.id,
        playerName: player.displayName,
        initials: player.initials,
        isBot: false,
        bet,
        multiplier: outcome.multiplier,
        payout: outcome.payout,
        timestamp: Date.now(),
        coinChoice: choice,
        coinResult: outcome.result,
      });
      if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
      appendFeed(room, `${player.displayName}: Монетка (${sideLabel}) ${outcome.won ? `+${outcome.payout}` : 'мимо'}`, outcome.won ? 'win' : 'neutral');
      broadcastRoom(room);
    }
  }

  return {
    ok: true,
    result: outcome.result,
    won: outcome.won,
    multiplier: outcome.multiplier,
    payout: outcome.payout,
    profile: toPublicProfile(player),
  };
}

export function playDiceGame(
  player: InternalPlayer,
  params: { bet: number; pick: DicePick; roomCode?: string },
): {
  ok: boolean;
  error?: string;
  dice?: [number, number];
  sum?: number;
  won?: boolean;
  multiplier?: number;
  payout?: number;
  profile: PlayerProfile;
} {
  const validPicks: DicePick[] = ['under7', 'seven', 'over7', 'double'];
  const pick: DicePick = validPicks.includes(params.pick) ? params.pick : 'over7';
  const bet = Math.floor(Number(params.bet));
  if (!Number.isFinite(bet) || bet < 10 || bet > 50_000 || bet > player.balance) {
    return { ok: false, error: 'Недостаточно фишек или неверная ставка', profile: toPublicProfile(player) };
  }

  deductChips(player.id, bet);
  const outcome = rollDiceServer(bet, pick);

  if (outcome.won) {
    player.balance += outcome.payout;
    addHistory(player, {
      type: 'game',
      gameId: 'dice',
      title: `Кости (${outcome.dice[0]}+${outcome.dice[1]}=${outcome.sum}) ×${outcome.multiplier}`,
      delta: outcome.payout - bet,
    });
    recordPlayerPlayAndWin(player.id, { winAmount: outcome.payout });
    if (outcome.payout >= 50) {
      pushLiveWin({
        playerName: player.displayName,
        initials: player.initials,
        gameId: 'dice',
        gameTitle: 'Кости',
        amount: outcome.payout,
        multiplier: outcome.multiplier,
      });
    }
  } else {
    addHistory(player, {
      type: 'game',
      gameId: 'dice',
      title: `Кости (${outcome.dice[0]}+${outcome.dice[1]}=${outcome.sum})`,
      delta: -bet,
    });
  }
  pushProfileUpdate(player.id);

  if (params.roomCode) {
    const room = roomsByCode.get(params.roomCode.toUpperCase());
    if (room?.game?.kind === 'solo') {
      room.game.data.lastEvents.unshift({
        id: crypto.randomUUID(),
        playerId: player.id,
        playerName: player.displayName,
        initials: player.initials,
        isBot: false,
        bet,
        multiplier: outcome.multiplier,
        payout: outcome.payout,
        timestamp: Date.now(),
        diceValues: outcome.dice,
        dicePick: pick,
      });
      if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
      appendFeed(room, `${player.displayName}: Кости ${outcome.dice[0]}+${outcome.dice[1]}=${outcome.sum} ${outcome.won ? `(+${outcome.payout})` : ''}`, outcome.won ? 'win' : 'neutral');
      broadcastRoom(room);
    }
  }

  return {
    ok: true,
    dice: outcome.dice,
    sum: outcome.sum,
    won: outcome.won,
    multiplier: outcome.multiplier,
    payout: outcome.payout,
    profile: toPublicProfile(player),
  };
}

export function playSlotsSpin(
  player: InternalPlayer,
  params: { machineId: SlotMachineTheme; bet: number },
): {
  ok: boolean;
  error?: string;
  machineId?: SlotMachineTheme;
  grid?: string[][];
  winLines?: SlotWinLine[];
  multiplier?: number;
  payout?: number;
  profile: PlayerProfile;
} {
  const validIds = new Set(SLOT_MACHINES.map((m) => m.id));
  const machineId: SlotMachineTheme = validIds.has(params.machineId) ? params.machineId : 'fruit';
  const bet = Math.floor(Number(params.bet));
  if (!Number.isFinite(bet) || bet < 10 || bet > 50_000 || bet > player.balance) {
    return { ok: false, error: 'Недостаточно фишек или неверная ставка', profile: toPublicProfile(player) };
  }

  deductChips(player.id, bet);
  const outcome = spinSlotMachine(machineId, bet);

  if (outcome.payout > 0) {
    player.balance += outcome.payout;
    addHistory(player, {
      type: 'game',
      gameId: 'slots',
      title: `${outcome.machine.title} ×${outcome.totalMultiplier}`,
      delta: outcome.payout - bet,
    });
    recordPlayerPlayAndWin(player.id, { winAmount: outcome.payout });
    if (outcome.payout >= 50) {
      pushLiveWin({
        playerName: player.displayName,
        initials: player.initials,
        gameId: 'slots',
        gameTitle: outcome.machine.title,
        amount: outcome.payout,
        multiplier: outcome.totalMultiplier,
      });
    }
  } else {
    addHistory(player, {
      type: 'game',
      gameId: 'slots',
      title: outcome.machine.title,
      delta: -bet,
    });
  }
  pushProfileUpdate(player.id);

  return {
    ok: true,
    machineId,
    grid: outcome.grid,
    winLines: outcome.winLines,
    multiplier: outcome.totalMultiplier,
    payout: outcome.payout,
    profile: toPublicProfile(player),
  };
}

// --- Background ticker for random matchmaking bot backfill, Rush, Racing, and Solo room bot picks ---

let tickerStarted = false;
export function startRoomLoops(): void {
  if (tickerStarted) return;
  tickerStarted = true;

  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    const delta = Math.min(250, now - lastTick);
    lastTick = now;

    for (const room of roomsByCode.values()) {
      if (room.status === 'waiting' && room.autoBotDeadline && now >= room.autoBotDeadline) {
        room.autoBotDeadline = null;
        const target = Math.min(room.maxSeats, room.gameId === 'durak' ? 2 : 3);
        while (room.seats.length < target) {
          addBotSeat(room);
        }
        startRoomGame(room);
        continue;
      }

      if (room.status === 'playing' && room.game?.kind === 'rush') {
        const res = tickRushRound(room.game.data, delta, (pid, amt, t) => creditChips(pid, amt, t, 'rush'));
        for (const msg of res.cashouts) appendFeed(room, msg, 'win');
        if (res.transitionedTo === 'flying') {
          appendFeed(room, 'График стартовал!');
        } else if (res.transitionedTo === 'crashed') {
          appendFeed(room, `Стоп на ×${room.game.data.state.crashPoint?.toFixed(2)}`, 'alert');
          maybeBotEmote(room, 'wow');
        } else if (res.transitionedTo === 'next') {
          startRoomGame(room);
          continue;
        }
        broadcastRoom(room);
      } else if (room.status === 'playing' && room.game?.kind === 'racing') {
        const res = tickRacingRound(room.game.data, delta, (pid, amt, t) => creditChips(pid, amt, t, 'racing'));
        if (res.transitionedTo === 'finished') {
          appendFeed(room, room.game.data.state.summaryText, 'win');
          maybeBotEmote(room, 'fire');
        } else if (res.transitionedTo === 'next') {
          startRoomGame(room);
          continue;
        }
        broadcastRoom(room);
      } else if (room.status === 'playing' && room.game?.kind === 'solo') {
        const bots = room.seats.filter((s) => s.isBot);
        if (bots.length > 0) {
          const lastBotAt = lastSoloBotTickByRoom.get(room.code) ?? 0;
          if (now - lastBotAt >= 3600) {
            lastSoloBotTickByRoom.set(room.code, now);
            const bot = bots[Math.floor(Math.random() * bots.length)];
            const botBet = room.minBet;

            if (room.game.data.kind === 'plinko') {
              const rows: 8 | 12 | 16 = 12;
              const path: Array<'L' | 'R'> = [];
              let rights = 0;
              for (let i = 0; i < rows; i++) {
                const goRight = Math.random() >= 0.5;
                path.push(goRight ? 'R' : 'L');
                if (goRight) rights += 1;
              }
              const table = PLINKO_MULTIPLIERS[rows].medium;
              const multiplier = table[rights] ?? 1;
              const payout = Math.round(botBet * multiplier);
              room.game.data.lastEvents.unshift({
                id: crypto.randomUUID(),
                playerId: bot.playerId,
                playerName: bot.displayName,
                initials: bot.initials,
                isBot: true,
                bet: botBet,
                multiplier,
                payout,
                timestamp: now,
                path,
                slotIndex: rights,
                rows,
              });
              if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
              broadcastRoom(room);
            } else if (room.game.data.kind === 'mines') {
              const count = 2 + Math.floor(Math.random() * 4);
              const all = Array.from({ length: 25 }, (_, i) => i).sort(() => Math.random() - 0.5);
              const tiles = all.slice(0, count);
              const hitMine = Math.random() < 0.3;
              const multiplier = hitMine ? 0 : computeMinesMultiplier(5, count);
              const payout = hitMine ? 0 : Math.round(botBet * multiplier);
              room.game.data.lastEvents.unshift({
                id: crypto.randomUUID(),
                playerId: bot.playerId,
                playerName: bot.displayName,
                initials: bot.initials,
                isBot: true,
                bet: botBet,
                multiplier,
                payout,
                timestamp: now,
                tiles,
                minesCount: 5,
                hitMine,
              });
              if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
              broadcastRoom(room);
            } else if (room.game.data.kind === 'wheel') {
              const risk: WheelRisk = 'medium';
              const segmentIndex = Math.floor(Math.random() * WHEEL_MULTIPLIERS[risk].length);
              const multiplier = WHEEL_MULTIPLIERS[risk][segmentIndex] ?? 0;
              const payout = Math.round(botBet * multiplier);
              room.game.data.lastEvents.unshift({
                id: crypto.randomUUID(),
                playerId: bot.playerId,
                playerName: bot.displayName,
                initials: bot.initials,
                isBot: true,
                bet: botBet,
                multiplier,
                payout,
                timestamp: now,
                wheelSegment: segmentIndex,
                wheelRisk: risk,
              });
              if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
              broadcastRoom(room);
            } else if (room.game.data.kind === 'coinflip') {
              const choice: CoinSide = Math.random() < 0.5 ? 'heads' : 'tails';
              const res = flipCoinServer(botBet, choice);
              room.game.data.lastEvents.unshift({
                id: crypto.randomUUID(),
                playerId: bot.playerId,
                playerName: bot.displayName,
                initials: bot.initials,
                isBot: true,
                bet: botBet,
                multiplier: res.multiplier,
                payout: res.payout,
                timestamp: now,
                coinChoice: choice,
                coinResult: res.result,
              });
              if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
              broadcastRoom(room);
            } else if (room.game.data.kind === 'dice') {
              const picks: DicePick[] = ['under7', 'seven', 'over7', 'double'];
              const pick = picks[Math.floor(Math.random() * picks.length)];
              const res = rollDiceServer(botBet, pick);
              room.game.data.lastEvents.unshift({
                id: crypto.randomUUID(),
                playerId: bot.playerId,
                playerName: bot.displayName,
                initials: bot.initials,
                isBot: true,
                bet: botBet,
                multiplier: res.multiplier,
                payout: res.payout,
                timestamp: now,
                diceValues: res.dice,
                dicePick: pick,
              });
              if (room.game.data.lastEvents.length > 14) room.game.data.lastEvents.length = 14;
              broadcastRoom(room);
            }
          }
        }
      }
    }
  }, 120);
}
