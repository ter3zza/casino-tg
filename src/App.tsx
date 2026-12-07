import React, { useState } from 'react';
import { Clock, Coins, Compass, Flame, Gift, LayoutGrid, Settings, Sparkles, Star, Trophy, Users, X } from 'lucide-react';
import { ClubProvider, useClub } from './context/ClubContext.tsx';
import type { GameCatalogItem } from './types/club.ts';
import { LobbyView } from './components/LobbyView.tsx';
import { SlotsView } from './components/SlotsView.tsx';
import { ClubSocialView } from './components/ClubSocialView.tsx';
import { RoomsView } from './components/RoomsView.tsx';
import { HistoryView, SettingsView } from './components/HistoryAndSettings.tsx';
import { DailyBonusModal, StarsExchangeModal } from './components/EconomyModals.tsx';
import { ModeSheet } from './components/ModeSheet.tsx';
import { GameTableShell } from './components/GameTableShell.tsx';

type NavTab = 'lobby' | 'slots' | 'club' | 'rooms' | 'history' | 'settings';

function ClubShell() {
  const { loading, profile, activeRoom, leaveRoom, toast, winBanner, dismissWinBanner } = useClub();
  const [tab, setTab] = useState<NavTab>('lobby');
  const [selectedGame, setSelectedGame] = useState<GameCatalogItem | null>(null);
  const [bonusOpen, setBonusOpen] = useState(false);
  const [starsOpen, setStarsOpen] = useState(false);

  const handleNav = (next: NavTab) => {
    if (activeRoom) leaveRoom();
    setTab(next);
  };

  if (loading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl px-8 py-6 text-center flex flex-col items-center">
          <img
            src="/assets/aistudio/____________06403409.png"
            alt="LowRisk"
            className="w-14 h-14 rounded-2xl object-cover border border-amber-400/50 shadow-md mb-2.5 bg-black"
          />
          <div className="font-display text-xl font-extrabold">LowRisk</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Подключение к игровым столам...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 glass-panel-strong border-b safe-top shrink-0 w-full">
        <div className={`max-w-6xl mx-auto px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-6 ${activeRoom ? 'h-12 sm:h-13' : 'h-13 sm:h-14'}`}>
          {/* Zone 1: Brand Title + Mascot Avatar */}
          <button
            type="button"
            onClick={() => handleNav('lobby')}
            className="font-display text-sm sm:text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 sm:gap-2"
          >
            <img
              src="/assets/aistudio/____________06403409.png"
              alt="LowRisk"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl object-cover border border-amber-400/55 shadow-sm shrink-0 bg-black"
            />
            <span>LowRisk</span>
          </button>

          {/* Zone 2: Concise single-line desktop nav */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-semibold text-slate-600 dark:text-slate-300">
            {(
              [
                { id: 'lobby', label: 'Игры' },
                { id: 'slots', label: 'Слоты' },
                { id: 'club', label: 'Турнир' },
                { id: 'rooms', label: 'Комнаты' },
                { id: 'history', label: 'История' },
                { id: 'settings', label: 'Настройки' },
              ] as const
            ).map((item) => {
              const active = !activeRoom && tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-500 dark:border-white text-slate-900 dark:text-white'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Economy Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="h-8 sm:h-9 px-2 sm:px-3 rounded-xl bg-black/[0.06] dark:bg-white/[0.10] border border-slate-900/10 dark:border-white/15 flex items-center gap-1 sm:gap-1.5 font-mono-num text-[11px] sm:text-sm font-bold whitespace-nowrap"
              title="Ваш баланс фишек"
            >
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 shrink-0" />
              <span>{profile.balance.toLocaleString('ru-RU')}</span>
            </div>

            <button
              type="button"
              onClick={() => setBonusOpen(true)}
              aria-label="Ежедневный бонус"
              className={`h-8 sm:h-9 px-2 sm:px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                profile.canClaimDaily
                  ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_2px_0_#B45309] active:translate-y-[1px]'
                  : 'bg-black/[0.06] dark:bg-white/[0.10] border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-black/[0.1] dark:hover:bg-white/[0.16]'
              }`}
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Бонус</span>
            </button>

            <button
              type="button"
              onClick={() => setStarsOpen(true)}
              aria-label="Пополнить через Telegram Stars"
              className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl btn-arcade-white text-[11px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 text-amber-400 dark:text-amber-500 fill-amber-400 dark:fill-amber-500 shrink-0" />
              <span>+ Stars</span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-blocking Celebratory Win Notification Banner */}
      {winBanner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-md pointer-events-auto">
          <div
            onClick={dismissWinBanner}
            role="status"
            className="animate-win-banner glass-panel-strong rounded-2xl px-4 py-3.5 border-2 border-amber-400/70 dark:border-amber-300/60 shadow-[0_18px_40px_-10px_rgba(245,158,11,0.38)] flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
                <Trophy className="w-5 h-5" />
                <Sparkles className="w-3.5 h-3.5 text-white absolute -top-1 -right-1 drop-shadow" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  {winBanner.title}
                </div>
                {winBanner.subtitle && (
                  <div className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    {winBanner.subtitle}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <span className="font-mono-num text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                  +{winBanner.amount.toLocaleString('ru-RU')}
                </span>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-none">фишек</div>
              </div>
              <X className="w-4 h-4 text-slate-400" />
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 flex flex-col w-full min-w-0 ${activeRoom ? 'pb-2 sm:pb-4' : 'pb-20 md:pb-8'}`}>
        {activeRoom ? (
          <GameTableShell />
        ) : tab === 'lobby' ? (
          <LobbyView
            onSelectGame={(g) => setSelectedGame(g)}
            onOpenBonus={() => setBonusOpen(true)}
            onOpenRooms={() => handleNav('rooms')}
            onOpenSlots={() => handleNav('slots')}
            onOpenClub={() => handleNav('club')}
          />
        ) : tab === 'slots' ? (
          <SlotsView />
        ) : tab === 'club' ? (
          <ClubSocialView />
        ) : tab === 'rooms' ? (
          <RoomsView />
        ) : tab === 'history' ? (
          <HistoryView />
        ) : (
          <SettingsView />
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation (hidden inside active table) */}
      {!activeRoom && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 glass-panel-strong border-t safe-bottom">
          <div className="grid grid-cols-6 h-14 items-center">
            {(
              [
                { id: 'lobby', label: 'Игры', icon: LayoutGrid },
                { id: 'slots', label: 'Слоты', icon: Flame },
                { id: 'club', label: 'Турнир', icon: Trophy },
                { id: 'rooms', label: 'Столы', icon: Users },
                { id: 'history', label: 'История', icon: Clock },
                { id: 'settings', label: 'Опции', icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    active
                      ? 'text-emerald-600 dark:text-white font-bold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[9.5px] leading-tight whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Sheets / Modals */}
      <ModeSheet game={selectedGame} onClose={() => setSelectedGame(null)} />
      <DailyBonusModal open={bonusOpen} onClose={() => setBonusOpen(false)} />
      <StarsExchangeModal open={starsOpen} onClose={() => setStarsOpen(false)} />

      {/* Quiet non-intrusive toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-max max-w-[calc(100vw-24px)] pointer-events-none">
          <div
            className={`px-4 py-2.5 rounded-2xl glass-panel-strong text-xs sm:text-sm font-semibold shadow-xl flex items-center gap-2 ${
              toast.tone === 'error'
                ? 'border-rose-500/50 text-rose-600 dark:text-rose-300'
                : toast.tone === 'success'
                ? 'border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                : ''
            }`}
          >
            <Compass className="w-3.5 h-3.5 opacity-75 shrink-0" />
            <span className="break-words">{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ClubProvider>
      <ClubShell />
    </ClubProvider>
  );
}
