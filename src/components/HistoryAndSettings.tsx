import React, { useState } from 'react';
import { Coins, Flame, Monitor, Moon, Palette, Smartphone, Sparkles, Star, Sun, Trophy, User, Volume2, VolumeX } from 'lucide-react';
import { useClub } from '../context/ClubContext.tsx';
import type { ThemePreference } from '../types/club.ts';
import { CLUB_BANNERS } from '../lib/artwork.ts';

export function HistoryView() {
  const { profile } = useClub();
  const [bannerFailed, setBannerFailed] = useState(false);
  if (!profile) return null;

  return (
    <div className="w-full min-w-0 max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-5 sm:space-y-6">
      {/* Illustrated Treasure & Trophy Hero Banner */}
      <section className="relative rounded-[28px] overflow-hidden border border-slate-900/10 dark:border-white/15 shadow-2xl min-h-[190px] sm:min-h-[220px] flex items-end">
        {!bannerFailed ? (
          <img
            src={CLUB_BANNERS.history}
            alt="Трофеи и история LowRisk"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-amber-600 via-indigo-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090D1A]/95 via-[#090D1A]/65 to-[#090D1A]/20" />
        <div className="relative z-10 p-5 sm:p-7 text-white max-w-2xl">
          <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Профиль игрока · {profile.displayName}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            Трофеи, баланс и история
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Все выигрыши, бонусы за серию входов и пополнения через Telegram Stars в одном месте.
          </p>
        </div>
      </section>

      {/* Colorful Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-[24px] p-4 border-emerald-400/30 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
            <Coins className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Текущий баланс</div>
            <div className="font-mono-num text-2xl font-extrabold mt-0.5">
              {profile.balance.toLocaleString('ru-RU')}
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-[24px] p-4 border-orange-400/30 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Серия дней</div>
            <div className="font-mono-num text-2xl font-extrabold mt-0.5">{profile.dailyStreak} дн.</div>
          </div>
        </div>

        <div className="glass-panel rounded-[24px] p-4 border-violet-400/30 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-400 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-md">
            <Star className="w-6 h-6 fill-amber-300 text-amber-300" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Обменяно Stars</div>
            <div className="font-mono-num text-2xl font-extrabold mt-0.5">{profile.starsSpent} ⭐</div>
          </div>
        </div>
      </div>

      {/* Operations Timeline */}
      <div className="glass-panel rounded-[26px] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <Trophy className="w-5 h-5 text-amber-400" />
          <h2 className="font-display text-lg font-bold">Лента операций и партий</h2>
        </div>

        {profile.history.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
            Пока нет операций. Сыграйте первую партию или получите ежедневный бонус!
          </p>
        ) : (
          <div className="space-y-2.5">
            {profile.history.map((item) => {
              const positive = item.delta >= 0;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl p-3.5 bg-black/[0.03] dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono-num font-bold text-sm shrink-0 ${
                        positive
                          ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      }`}
                    >
                      {positive ? '+' : '−'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{item.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                        {new Date(item.timestamp).toLocaleTimeString('ru-RU', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · Баланс {item.balanceAfter.toLocaleString('ru-RU')}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`font-mono-num text-base font-extrabold shrink-0 ${
                      positive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {positive ? `+${item.delta.toLocaleString('ru-RU')}` : item.delta.toLocaleString('ru-RU')}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsView() {
  const { profile, effectiveTheme, updatePrefs } = useClub();
  const [nameInput, setNameInput] = useState(profile?.displayName ?? '');
  const [bannerFailed, setBannerFailed] = useState(false);

  if (!profile) return null;

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    desc: string;
    swatch: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'adaptive',
      label: 'Адаптивная под Telegram',
      desc: 'Автоматически следует теме Telegram и системы',
      swatch: 'from-sky-400 to-indigo-500 text-white',
      icon: <Monitor className="w-5 h-5" />,
    },
    {
      id: 'dark',
      label: 'Тёмное стекло и изумруд',
      desc: 'Глубокое изумрудное сукно, тёмное стекло и белые кнопки',
      swatch: 'from-emerald-400 to-teal-500 text-slate-950',
      icon: <Moon className="w-5 h-5" />,
    },
    {
      id: 'light',
      label: 'Светлое стекло iOS и сланец',
      desc: 'Светлые полупрозрачные панели и сланцевый стол',
      swatch: 'from-amber-300 to-orange-400 text-slate-950',
      icon: <Sun className="w-5 h-5" />,
    },
  ];

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim().length < 2) return;
    await updatePrefs({ displayName: nameInput.trim() });
  };

  return (
    <div className="w-full min-w-0 max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-5 sm:space-y-6">
      {/* Illustrated Settings Banner */}
      <section className="relative rounded-[28px] overflow-hidden border border-slate-900/10 dark:border-white/15 shadow-2xl min-h-[180px] sm:min-h-[210px] flex items-end">
        {!bannerFailed ? (
          <img
            src={CLUB_BANNERS.settings}
            alt="Настройки клуба LowRisk"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-800 via-violet-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090D1A]/95 via-[#090D1A]/60 to-[#090D1A]/20" />
        <div className="relative z-10 p-5 sm:p-7 text-white max-w-2xl">
          <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {profile.isTelegram ? 'Telegram Mini App подключён' : 'Превью-режим Telegram Mini App'}
              {' · '}Активна {effectiveTheme === 'dark' ? 'тёмная' : 'светлая'} тема
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            Настройки LowRisk
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Настройте имя за столом, цветовую тему, звуки фишек и тактильный виброотклик.
          </p>
        </div>
      </section>

      {/* Display name */}
      <form onSubmit={handleSaveName} className="glass-panel rounded-[26px] p-5">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
            <User className="w-5 h-5" />
          </div>
          <div>
            <label className="block font-display text-base font-bold">Имя за столом</label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Видно другим игрокам в комнатах для друзей и случайном подборе.
            </p>
          </div>
        </div>
        <div className="flex gap-2 w-full min-w-0">
          <input
            type="text"
            value={nameInput}
            maxLength={24}
            onChange={(e) => setNameInput(e.target.value)}
            className="flex-1 min-w-0 min-h-[44px] rounded-xl px-3.5 bg-black/[0.04] dark:bg-white/[0.07] border border-slate-200 dark:border-white/15 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl btn-arcade-white text-sm font-bold cursor-pointer"
          >
            Сохранить
          </button>
        </div>
      </form>

      {/* Theme Selector */}
      <div className="glass-panel rounded-[26px] p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-400 to-fuchsia-500 text-white flex items-center justify-center shrink-0 shadow-md">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">Оформление и атмосфера стола</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Переключайте палитру клуба в любой момент.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {themeOptions.map((opt) => {
            const active = profile.preferences.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void updatePrefs({ theme: opt.id })}
                className={`w-full min-h-[64px] rounded-2xl p-3.5 border text-left flex items-center justify-between transition-all cursor-pointer ${
                  active
                    ? 'bg-black/[0.05] border-slate-900 dark:bg-white/12 dark:border-white/50 shadow-sm'
                    : 'bg-black/[0.02] dark:bg-white/[0.04] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${opt.swatch} flex items-center justify-center shadow-sm`}>
                    {opt.icon}
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold">{opt.label}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{opt.desc}</div>
                  </div>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    active ? 'border-slate-900 dark:border-white' : 'border-slate-400/50'
                  }`}
                >
                  {active && <div className="w-2.5 h-2.5 rounded-full bg-slate-900 dark:bg-white" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound & Haptics */}
      <div className="glass-panel rounded-[26px] p-5 divide-y divide-slate-200/70 dark:divide-white/10">
        <div className="pb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
              {profile.preferences.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="font-display text-sm font-bold">Звук карт и фишек</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Тактильные игровые эффекты через Web Audio
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void updatePrefs({ soundEnabled: !profile.preferences.soundEnabled })}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
              profile.preferences.soundEnabled
                ? 'btn-arcade-white'
                : 'bg-black/[0.06] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
            }`}
          >
            {profile.preferences.soundEnabled ? 'Вкл' : 'Выкл'}
          </button>
        </div>

        <div className="pt-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display text-sm font-bold">Виброотклик Telegram</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                HapticFeedback при действиях и выигрышах
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void updatePrefs({ hapticsEnabled: !profile.preferences.hapticsEnabled })}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
              profile.preferences.hapticsEnabled
                ? 'btn-arcade-white'
                : 'bg-black/[0.06] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
            }`}
          >
            {profile.preferences.hapticsEnabled ? 'Вкл' : 'Выкл'}
          </button>
        </div>
      </div>
    </div>
  );
}
