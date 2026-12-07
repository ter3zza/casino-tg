import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  CoinSide,
  DicePick,
  GameCatalogItem,
  GameId,
  GameRoomView,
  LiveWinItem,
  PlayerPreferences,
  PlayerProfile,
  PublicRoomSummary,
  RoomMode,
  SlotMachineTheme,
  SlotWinLine,
  SocialHubData,
  TableEmoteEvent,
  WheelRisk,
  WsClientMessage,
  WsServerMessage,
} from '../types/club.ts';
import type { SlotMachineConfig } from '../../server/slots.ts';
import {
  applyDocumentTheme,
  getInitialReferralCodeFromUrl,
  getInitialRoomCodeFromUrl,
  getTelegramWebApp,
  initTelegramApp,
  isInsideTelegram,
  openTelegramStarsInvoice,
  resolveEffectiveTheme,
  triggerHaptic,
} from '../lib/telegram.ts';
import { playTone } from '../lib/sound.ts';

export interface WinBannerData {
  id: number;
  title: string;
  amount: number;
  subtitle?: string;
}

interface ClubContextValue {
  loading: boolean;
  profile: PlayerProfile | null;
  catalog: GameCatalogItem[];
  slotMachines: SlotMachineConfig[];
  liveWins: LiveWinItem[];
  socialData: SocialHubData | null;
  dailyRewards: number[];
  starsToChipsRate: number;
  telegramStarsConfigured: boolean;
  effectiveTheme: 'light' | 'dark';
  activeRoom: GameRoomView | null;
  openRandomRooms: PublicRoomSummary[];
  tableEmotes: TableEmoteEvent[];
  toast: { id: number; text: string; tone: 'neutral' | 'success' | 'error' } | null;
  winBanner: WinBannerData | null;
  showToast: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
  notifyWin: (title: string, amount: number, subtitle?: string) => void;
  dismissWinBanner: () => void;
  claimDaily: () => Promise<{ ok: boolean; reward?: number }>;
  exchangeStars: (stars: number) => Promise<{ ok: boolean; chipsAdded?: number }>;
  updatePrefs: (patch: Partial<PlayerPreferences> & { displayName?: string }) => Promise<void>;
  createRoom: (gameId: GameId, mode: RoomMode, minBet?: number) => Promise<GameRoomView | null>;
  joinRoom: (code: string) => Promise<GameRoomView | null>;
  quickMatch: (gameId: GameId, minBet?: number) => Promise<GameRoomView | null>;
  leaveRoom: () => void;
  refreshOpenRooms: () => Promise<void>;
  refreshLiveWins: () => Promise<void>;
  refreshSocialData: () => Promise<void>;
  sendWs: (msg: WsClientMessage) => void;
  sendEmote: (emoteId: string) => void;
  dropPlinko: (params: { bet: number; rows: 8 | 12 | 16; risk: 'low' | 'medium' | 'high' }) => Promise<{
    ok: boolean;
    path?: Array<'L' | 'R'>;
    slotIndex?: number;
    multiplier?: number;
    payout?: number;
    error?: string;
  }>;
  startMines: (params: { bet: number; minesCount: 3 | 5 | 10 }) => Promise<{ ok: boolean; sessionId?: string; error?: string }>;
  revealMine: (sessionId: string, tileIndex: number) => Promise<{
    ok: boolean;
    hitMine?: boolean;
    revealed?: number[];
    mines?: number[];
    multiplier?: number;
    payout?: number;
    autoCashedOut?: boolean;
    error?: string;
  }>;
  cashoutMines: (sessionId: string) => Promise<{
    ok: boolean;
    payout?: number;
    multiplier?: number;
    mines?: number[];
    error?: string;
  }>;
  spinWheel: (params: { bet: number; risk: WheelRisk }) => Promise<{
    ok: boolean;
    segmentIndex?: number;
    multiplier?: number;
    payout?: number;
    error?: string;
  }>;
  flipCoin: (params: { bet: number; choice: CoinSide }) => Promise<{
    ok: boolean;
    result?: CoinSide;
    won?: boolean;
    multiplier?: number;
    payout?: number;
    error?: string;
  }>;
  rollDice: (params: { bet: number; pick: DicePick }) => Promise<{
    ok: boolean;
    dice?: [number, number];
    sum?: number;
    won?: boolean;
    multiplier?: number;
    payout?: number;
    error?: string;
  }>;
  spinSlots: (params: { machineId: SlotMachineTheme; bet: number }) => Promise<{
    ok: boolean;
    machineId?: SlotMachineTheme;
    grid?: string[][];
    winLines?: SlotWinLine[];
    multiplier?: number;
    payout?: number;
    error?: string;
  }>;
}

const ClubContext = createContext<ClubContextValue | null>(null);

const ANIMATED_SELF_NOTIFY_GAMES = new Set<GameId>(['plinko', 'slots', 'wheel', 'coinflip', 'dice']);

export function ClubProvider({ children }: { children: React.ReactNode }) {
  const tokenRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const activeRoomCodeRef = useRef<string | null>(null);
  const lastSeenHistoryIdRef = useRef<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [catalog, setCatalog] = useState<GameCatalogItem[]>([]);
  const [slotMachines, setSlotMachines] = useState<SlotMachineConfig[]>([]);
  const [liveWins, setLiveWins] = useState<LiveWinItem[]>([]);
  const [socialData, setSocialData] = useState<SocialHubData | null>(null);
  const [dailyRewards, setDailyRewards] = useState<number[]>([100, 150, 200, 250, 350, 500, 750]);
  const [starsToChipsRate, setStarsToChipsRate] = useState<number>(100);
  const [telegramStarsConfigured, setTelegramStarsConfigured] = useState<boolean>(false);
  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>('dark');
  const [activeRoom, setActiveRoom] = useState<GameRoomView | null>(null);
  const [openRandomRooms, setOpenRandomRooms] = useState<PublicRoomSummary[]>([]);
  const [tableEmotes, setTableEmotes] = useState<TableEmoteEvent[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'neutral' | 'success' | 'error' } | null>(null);
  const [winBanner, setWinBanner] = useState<WinBannerData | null>(null);

  const showToast = useCallback((text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  const notifyWin = useCallback((title: string, amount: number, subtitle?: string) => {
    if (amount <= 0) return;
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setWinBanner({ id, title, amount, subtitle });
    setTimeout(() => {
      setWinBanner((prev) => (prev?.id === id ? null : prev));
    }, 4200);
  }, []);

  const dismissWinBanner = useCallback(() => {
    setWinBanner(null);
  }, []);

  useEffect(() => {
    if (!profile || profile.history.length === 0) return;
    const latest = profile.history[0];
    if (!lastSeenHistoryIdRef.current) {
      lastSeenHistoryIdRef.current = latest.id;
      return;
    }
    if (latest.id !== lastSeenHistoryIdRef.current) {
      lastSeenHistoryIdRef.current = latest.id;
      if (latest.type === 'game' && latest.delta > 0 && (!latest.gameId || !ANIMATED_SELF_NOTIFY_GAMES.has(latest.gameId))) {
        playTone(profile.preferences.soundEnabled, 'win');
        triggerHaptic(profile.preferences.hapticsEnabled, 'success');
        notifyWin(latest.title, latest.delta, `Баланс: ${latest.balanceAfter.toLocaleString('ru-RU')} фишек`);
      }
    }
  }, [profile, notifyWin]);

  const authFetch = useCallback(async (url: string, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (!headers.has('Content-Type') && init?.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (tokenRef.current) {
      headers.set('Authorization', `Bearer ${tokenRef.current}`);
    }
    return fetch(url, { ...init, headers });
  }, []);

  const connectWs = useCallback((token: string) => {
    if (wsRef.current && wsRef.current.readyState <= 1) {
      wsRef.current.close();
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token }));
      if (activeRoomCodeRef.current) {
        ws.send(JSON.stringify({ type: 'room:subscribe', code: activeRoomCodeRef.current }));
      }
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as WsServerMessage;
        if (msg.type === 'profile:update') {
          setProfile(msg.profile);
        } else if (msg.type === 'room:state') {
          if (activeRoomCodeRef.current === msg.room.code) {
            setActiveRoom(msg.room);
          }
        } else if (msg.type === 'room:emote') {
          if (activeRoomCodeRef.current === msg.code) {
            setTableEmotes((prev) => [...prev.slice(-7), msg.event]);
            setTimeout(() => {
              setTableEmotes((prev) => prev.filter((e) => e.id !== msg.event.id));
            }, 2600);
          }
        } else if (msg.type === 'error') {
          showToast(msg.message, 'error');
        }
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      setTimeout(() => {
        if (tokenRef.current === token && wsRef.current === ws) {
          connectWs(token);
        }
      }, 2000);
    };
  }, [showToast]);

  useEffect(() => {
    const pref = profile?.preferences.theme ?? 'adaptive';
    const update = () => {
      const next = resolveEffectiveTheme(pref);
      setEffectiveTheme(next);
      applyDocumentTheme(next);
    };
    update();

    const tg = getTelegramWebApp();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    tg?.onEvent?.('themeChanged', update);
    mq?.addEventListener?.('change', update);
    return () => {
      tg?.offEvent?.('themeChanged', update);
      mq?.removeEventListener?.('change', update);
    };
  }, [profile?.preferences.theme]);

  const refreshOpenRooms = useCallback(async () => {
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = await res.json();
        setOpenRandomRooms(data.rooms ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshLiveWins = useCallback(async () => {
    try {
      const res = await fetch('/api/wins');
      if (res.ok) {
        const data = await res.json();
        setLiveWins(data.wins ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshSocialData = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const res = await authFetch('/api/social');
      if (res.ok) {
        const data = await res.json();
        setSocialData(data);
      }
    } catch {
      // ignore
    }
  }, [authFetch]);

  useEffect(() => {
    let active = true;
    initTelegramApp();

    async function boot() {
      try {
        const tg = getTelegramWebApp();
        const refCode = getInitialReferralCodeFromUrl();
        const [catRes, winsRes, authRes] = await Promise.all([
          fetch('/api/catalog'),
          fetch('/api/wins'),
          fetch('/api/auth/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              initData: tg?.initData ?? '',
              referralCode: refCode ?? undefined,
            }),
          }),
        ]);
        if (!active) return;

        if (catRes.ok) {
          const catData = await catRes.json();
          setCatalog(catData.games ?? []);
          if (catData.slotMachines) setSlotMachines(catData.slotMachines);
          if (catData.dailyRewards) setDailyRewards(catData.dailyRewards);
          if (catData.starsToChipsRate) setStarsToChipsRate(catData.starsToChipsRate);
          if (typeof catData.telegramStarsConfigured === 'boolean') {
            setTelegramStarsConfigured(catData.telegramStarsConfigured);
          }
        }
        if (winsRes.ok) {
          const winsData = await winsRes.json();
          setLiveWins(winsData.wins ?? []);
        }

        if (authRes.ok) {
          const authData = await authRes.json();
          tokenRef.current = authData.token;
          setProfile(authData.profile);
          connectWs(authData.token);
          void refreshSocialData();

          const initialCode = getInitialRoomCodeFromUrl();
          if (initialCode) {
            const joinRes = await fetch('/api/rooms/join', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authData.token}`,
              },
              body: JSON.stringify({ code: initialCode }),
            });
            if (joinRes.ok) {
              const joinData = await joinRes.json();
              if (joinData.room) {
                activeRoomCodeRef.current = joinData.room.code;
                setActiveRoom(joinData.room);
              }
            }
          }
        }
        await refreshOpenRooms();
      } finally {
        if (active) setLoading(false);
      }
    }

    void boot();
    const winsPoll = setInterval(() => {
      void refreshLiveWins();
    }, 6500);
    return () => {
      active = false;
      clearInterval(winsPoll);
      wsRef.current?.close();
    };
  }, [connectWs, refreshLiveWins, refreshOpenRooms, refreshSocialData]);

  const sendWs = useCallback((msg: WsClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const sendEmote = useCallback(
    (emoteId: string) => {
      if (!activeRoomCodeRef.current) return;
      playTone(profile?.preferences.soundEnabled ?? true, 'tap');
      triggerHaptic(profile?.preferences.hapticsEnabled ?? true, 'light');
      sendWs({ type: 'room:emote', code: activeRoomCodeRef.current, emoteId });
    },
    [profile?.preferences.hapticsEnabled, profile?.preferences.soundEnabled, sendWs],
  );

  const claimDaily = useCallback(async () => {
    const res = await authFetch('/api/economy/daily-bonus', { method: 'POST' });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) {
      showToast(data.error ?? 'Бонус уже получен', 'error');
      return { ok: false };
    }
    playTone(data.profile?.preferences?.soundEnabled ?? true, 'win');
    triggerHaptic(data.profile?.preferences?.hapticsEnabled ?? true, 'success');
    showToast(`Начислено +${data.reward} фишек за ежедневный вход`, 'success');
    return { ok: true, reward: data.reward };
  }, [authFetch, showToast]);

  const exchangeStars = useCallback(async (stars: number) => {
    const inTelegram = isInsideTelegram() || Boolean(profile?.isTelegram);

    if (inTelegram) {
      const invRes = await authFetch('/api/economy/stars-invoice', {
        method: 'POST',
        body: JSON.stringify({ stars }),
      });
      const invData = await invRes.json();
      if (!invRes.ok || !invData.invoiceUrl || !invData.invoiceId) {
        showToast(invData.error ?? 'Не удалось создать счёт Telegram Stars', 'error');
        return { ok: false };
      }

      const tgStatus = await openTelegramStarsInvoice(invData.invoiceUrl);
      if (tgStatus === 'cancelled') {
        showToast('Оплата отменена', 'neutral');
        return { ok: false };
      }
      if (tgStatus === 'failed' || tgStatus === 'unsupported') {
        showToast('Оплата Telegram Stars недоступна в этом окне', 'error');
        return { ok: false };
      }

      for (let attempt = 0; attempt < 12; attempt += 1) {
        const checkRes = await authFetch(`/api/economy/stars-invoice/${encodeURIComponent(invData.invoiceId)}`);
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          if (checkData.profile) setProfile(checkData.profile);
          if (checkData.invoice?.status === 'paid') {
            playTone(checkData.profile?.preferences?.soundEnabled ?? true, 'win');
            triggerHaptic(checkData.profile?.preferences?.hapticsEnabled ?? true, 'success');
            showToast(
              `+${Number(checkData.invoice.chips).toLocaleString('ru-RU')} фишек зачислено (${stars} ⭐)`,
              'success',
            );
            return { ok: true, chipsAdded: checkData.invoice.chips };
          }
        }
        await new Promise((r) => setTimeout(r, 500));
      }

      showToast('Платёж подтверждается — фишки появятся на балансе через пару секунд', 'neutral');
      return { ok: true };
    }

    const res = await authFetch('/api/economy/exchange-stars', {
      method: 'POST',
      body: JSON.stringify({ stars }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) {
      showToast(data.error ?? 'Ошибка обмена Stars', 'error');
      return { ok: false };
    }
    playTone(data.profile?.preferences?.soundEnabled ?? true, 'win');
    triggerHaptic(data.profile?.preferences?.hapticsEnabled ?? true, 'success');
    showToast(`+${data.chipsAdded.toLocaleString('ru-RU')} фишек зачислено (${stars} ⭐)`, 'success');
    return { ok: true, chipsAdded: data.chipsAdded };
  }, [authFetch, profile?.isTelegram, showToast]);

  const updatePrefs = useCallback(async (patch: Partial<PlayerPreferences> & { displayName?: string }) => {
    const res = await authFetch('/api/profile/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setProfile(data.profile);
      showToast('Настройки сохранены', 'success');
    }
  }, [authFetch, showToast]);

  const enterRoom = useCallback((room: GameRoomView) => {
    activeRoomCodeRef.current = room.code;
    setTableEmotes([]);
    setActiveRoom(room);
    sendWs({ type: 'room:subscribe', code: room.code });
  }, [sendWs]);

  const createRoom = useCallback(async (gameId: GameId, mode: RoomMode, minBet?: number) => {
    const res = await authFetch('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ gameId, mode, minBet }),
    });
    const data = await res.json();
    if (!res.ok || !data.room) {
      showToast(data.error ?? 'Не удалось создать комнату', 'error');
      return null;
    }
    enterRoom(data.room);
    return data.room as GameRoomView;
  }, [authFetch, enterRoom, showToast]);

  const joinRoom = useCallback(async (code: string) => {
    const res = await authFetch('/api/rooms/join', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok || !data.room) {
      showToast(data.error ?? 'Комната не найдена', 'error');
      return null;
    }
    enterRoom(data.room);
    return data.room as GameRoomView;
  }, [authFetch, enterRoom, showToast]);

  const quickMatch = useCallback(async (gameId: GameId, minBet?: number) => {
    const res = await authFetch('/api/rooms/quick', {
      method: 'POST',
      body: JSON.stringify({ gameId, minBet }),
    });
    const data = await res.json();
    if (!res.ok || !data.room) {
      showToast(data.error ?? 'Не удалось подобрать стол', 'error');
      return null;
    }
    enterRoom(data.room);
    return data.room as GameRoomView;
  }, [authFetch, enterRoom, showToast]);

  const leaveRoom = useCallback(() => {
    activeRoomCodeRef.current = null;
    setTableEmotes([]);
    setActiveRoom(null);
    void refreshOpenRooms();
    void refreshLiveWins();
    void refreshSocialData();
  }, [refreshLiveWins, refreshOpenRooms, refreshSocialData]);

  const dropPlinko = useCallback(async (params: { bet: number; rows: 8 | 12 | 16; risk: 'low' | 'medium' | 'high' }) => {
    const res = await authFetch('/api/games/plinko/drop', {
      method: 'POST',
      body: JSON.stringify({ ...params, roomCode: activeRoomCodeRef.current ?? undefined }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка ставки', 'error');
    else if (data.payout > 0) void refreshLiveWins();
    return data;
  }, [authFetch, refreshLiveWins, showToast]);

  const startMines = useCallback(async (params: { bet: number; minesCount: 3 | 5 | 10 }) => {
    const res = await authFetch('/api/games/mines/start', {
      method: 'POST',
      body: JSON.stringify({ ...params, roomCode: activeRoomCodeRef.current ?? undefined }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка старта', 'error');
    return data;
  }, [authFetch, showToast]);

  const revealMine = useCallback(async (sessionId: string, tileIndex: number) => {
    const res = await authFetch('/api/games/mines/reveal', {
      method: 'POST',
      body: JSON.stringify({ sessionId, tileIndex }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка хода', 'error');
    else if (data.payout > 0) void refreshLiveWins();
    return data;
  }, [authFetch, refreshLiveWins, showToast]);

  const cashoutMines = useCallback(async (sessionId: string) => {
    const res = await authFetch('/api/games/mines/cashout', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка вывода', 'error');
    else void refreshLiveWins();
    return data;
  }, [authFetch, refreshLiveWins, showToast]);

  const spinWheel = useCallback(async (params: { bet: number; risk: WheelRisk }) => {
    const res = await authFetch('/api/games/wheel/spin', {
      method: 'POST',
      body: JSON.stringify({ ...params, roomCode: activeRoomCodeRef.current ?? undefined }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка вращения', 'error');
    else if (data.payout > 0) void refreshLiveWins();
    return data;
  }, [authFetch, refreshLiveWins, showToast]);

  const flipCoin = useCallback(async (params: { bet: number; choice: CoinSide }) => {
    const res = await authFetch('/api/games/coinflip/flip', {
      method: 'POST',
      body: JSON.stringify({ ...params, roomCode: activeRoomCodeRef.current ?? undefined }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка броска', 'error');
    else if (data.payout > 0) void refreshLiveWins();
    return data;
  }, [authFetch, refreshLiveWins, showToast]);

  const rollDice = useCallback(async (params: { bet: number; pick: DicePick }) => {
    const res = await authFetch('/api/games/dice/roll', {
      method: 'POST',
      body: JSON.stringify({ ...params, roomCode: activeRoomCodeRef.current ?? undefined }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка броска', 'error');
    else if (data.payout > 0) void refreshLiveWins();
    return data;
  }, [authFetch, refreshLiveWins, showToast]);

  const spinSlots = useCallback(async (params: { machineId: SlotMachineTheme; bet: number }) => {
    const res = await authFetch('/api/games/slots/spin', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (!res.ok) showToast(data.error ?? 'Ошибка вращения', 'error');
    else if (data.payout > 0) void refreshLiveWins();
    return data;
  }, [authFetch, refreshLiveWins, showToast]);

  return (
    <ClubContext.Provider
      value={{
        loading,
        profile,
        catalog,
        slotMachines,
        liveWins,
        socialData,
        dailyRewards,
        starsToChipsRate,
        telegramStarsConfigured,
        effectiveTheme,
        activeRoom,
        openRandomRooms,
        tableEmotes,
        toast,
        winBanner,
        showToast,
        notifyWin,
        dismissWinBanner,
        claimDaily,
        exchangeStars,
        updatePrefs,
        createRoom,
        joinRoom,
        quickMatch,
        leaveRoom,
        refreshOpenRooms,
        refreshLiveWins,
        refreshSocialData,
        sendWs,
        sendEmote,
        dropPlinko,
        startMines,
        revealMine,
        cashoutMines,
        spinWheel,
        flipCoin,
        rollDice,
        spinSlots,
      }}
    >
      {children}
    </ClubContext.Provider>
  );
}

export function useClub(): ClubContextValue {
  const ctx = useContext(ClubContext);
  if (!ctx) throw new Error('useClub must be used inside ClubProvider');
  return ctx;
}
