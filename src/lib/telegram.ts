import type { ThemePreference } from '../types/club.ts';

interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: {
    start_param?: string;
    user?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  colorScheme?: 'light' | 'dark';
  themeParams?: Record<string, string>;
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  openInvoice?: (url: string, cb?: (status: string) => void) => void;
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged?: () => void;
  };
  onEvent?: (event: string, cb: () => void) => void;
  offEvent?: (event: string, cb: () => void) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function isInsideTelegram(): boolean {
  const tg = getTelegramWebApp();
  return Boolean(tg && tg.initData && tg.initData.length > 0);
}

export function initTelegramApp(): void {
  const tg = getTelegramWebApp();
  if (!tg) return;
  try {
    tg.ready?.();
    tg.expand?.();
  } catch {
    // ignore outside Telegram
  }
}

export function resolveEffectiveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'dark') return 'dark';
  if (pref === 'light') return 'light';
  const tg = getTelegramWebApp();
  if (tg?.colorScheme === 'light' || tg?.colorScheme === 'dark') {
    return tg.colorScheme;
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'dark';
}

export function applyDocumentTheme(mode: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const tg = getTelegramWebApp();
  try {
    const bg = mode === 'dark' ? '#0A1014' : '#F2F4F7';
    tg?.setHeaderColor?.(bg);
    tg?.setBackgroundColor?.(bg);
  } catch {
    // ignore
  }
}

export function triggerHaptic(
  enabled: boolean,
  kind: 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'warning' = 'light',
): void {
  if (!enabled) return;
  const tg = getTelegramWebApp();
  if (!tg?.HapticFeedback) return;
  try {
    if (kind === 'success' || kind === 'error' || kind === 'warning') {
      tg.HapticFeedback.notificationOccurred?.(kind);
    } else {
      tg.HapticFeedback.impactOccurred?.(kind);
    }
  } catch {
    // ignore
  }
}

export function buildRoomShareLink(roomCode: string): string {
  if (typeof window === 'undefined') return `?room=${roomCode}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('room', roomCode);
  return url.toString();
}

export function shareRoomToTelegram(roomCode: string, gameTitle: string): void {
  const link = buildRoomShareLink(roomCode);
  const text = `Присоединяйся ко мне в «${gameTitle}» в LowRisk · Код комнаты: ${roomCode}`;
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
  const tg = getTelegramWebApp();
  if (tg?.openTelegramLink && isInsideTelegram()) {
    tg.openTelegramLink(shareUrl);
  } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
    void navigator.clipboard.writeText(`${text}\n${link}`);
  }
}

export function getInitialRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const direct = params.get('room');
  if (direct && direct.trim().length >= 4) return direct.trim().toUpperCase();
  const tgStart = getTelegramWebApp()?.initDataUnsafe?.start_param ?? params.get('tgWebAppStartParam');
  if (tgStart && tgStart.startsWith('room_')) {
    return tgStart.slice(5).trim().toUpperCase();
  }
  return null;
}

export function getInitialReferralCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const direct = params.get('ref');
  if (direct && direct.trim().length >= 3) return direct.trim().toUpperCase();
  const tgStart = getTelegramWebApp()?.initDataUnsafe?.start_param ?? params.get('tgWebAppStartParam');
  if (tgStart && tgStart.startsWith('ref_')) {
    return tgStart.slice(4).trim().toUpperCase();
  }
  return null;
}

export function buildReferralLink(refCode: string, botUsername?: string): string {
  const cleanBot = botUsername?.replace(/^@/, '').trim();
  if (cleanBot) {
    return `https://t.me/${cleanBot}?startapp=ref_${refCode}`;
  }
  if (typeof window === 'undefined') return `?ref=${refCode}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('ref', refCode);
  return url.toString();
}

export function shareReferralToTelegram(refCode: string, botUsername?: string): void {
  const link = buildReferralLink(refCode, botUsername);
  const text = 'Залетай в LowRisk — играй в Покер, Дурака, Колесо, Кости и Слоты вместе со мной!';
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
  const tg = getTelegramWebApp();
  if (tg?.openTelegramLink && isInsideTelegram()) {
    tg.openTelegramLink(shareUrl);
  } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
    void navigator.clipboard.writeText(`${text}\n${link}`);
  }
}

export type TelegramInvoiceStatus = 'paid' | 'cancelled' | 'failed' | 'pending' | 'unsupported';

export function openTelegramStarsInvoice(invoiceUrl: string): Promise<TelegramInvoiceStatus> {
  if (!invoiceUrl || !invoiceUrl.startsWith('https://')) {
    return Promise.resolve('failed');
  }
  const tg = getTelegramWebApp();
  if (!tg?.openInvoice) {
    return Promise.resolve('unsupported');
  }
  return new Promise((resolve) => {
    try {
      tg.openInvoice!(invoiceUrl, (status) => {
        if (status === 'paid' || status === 'cancelled' || status === 'failed' || status === 'pending') {
          resolve(status);
        } else {
          resolve('failed');
        }
      });
    } catch {
      resolve('failed');
    }
  });
}
