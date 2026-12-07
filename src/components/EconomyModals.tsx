import React, { useState } from 'react';
import { Gift, Star, X, Check } from 'lucide-react';
import { useClub } from '../context/ClubContext.tsx';

interface ModalProps {
  open: boolean;
  onClose: () => void;
}

export function DailyBonusModal({ open, onClose }: ModalProps) {
  const { profile, dailyRewards, claimDaily } = useClub();
  const [busy, setBusy] = useState(false);

  if (!open || !profile) return null;

  const handleClaim = async () => {
    setBusy(true);
    await claimDaily();
    setBusy(false);
  };

  const maxReward = dailyRewards[dailyRewards.length - 1] ?? 750;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[86dvh] flex flex-col glass-panel-strong rounded-3xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-4 sm:p-5 pb-3 border-b border-slate-200/50 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Ежедневный вход</span>
                <span aria-hidden="true">·</span>
                <span>Серия {profile.dailyStreak} дн.</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold mt-0.5 truncate">Ежедневный бонус</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.1] hover:bg-black/10 dark:hover:bg-white/20 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-3.5 safe-bottom">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Заходите в клуб каждый день без пропусков, чтобы забирать до {maxReward.toLocaleString('ru-RU')} фишек на 7-й день.
          </p>

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {dailyRewards.map((amount, idx) => {
              const dayNum = idx + 1;
              const claimed = profile.dailyStreak >= dayNum;
              const isNext =
                (profile.canClaimDaily && profile.dailyStreak + 1 === dayNum) ||
                (!profile.canClaimDaily && profile.dailyStreak === dayNum);

              return (
                <div
                  key={dayNum}
                  className={`rounded-xl sm:rounded-2xl p-2 border text-center transition-colors ${
                    idx === 6 ? 'col-span-2' : ''
                  } ${
                    claimed
                      ? 'bg-emerald-500/18 border-emerald-400/50 text-emerald-700 dark:text-emerald-300'
                      : isNext
                      ? 'bg-amber-400/18 border-amber-400/70'
                      : 'bg-black/[0.03] dark:bg-white/[0.05] border-slate-200/70 dark:border-white/10'
                  }`}
                >
                  <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
                    <span>День {dayNum}</span>
                    {claimed && <Check className="w-3 h-3 text-emerald-400" />}
                  </div>
                  <div className="font-mono-num font-extrabold text-xs sm:text-sm mt-0.5">
                    +{amount.toLocaleString('ru-RU')}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!profile.canClaimDaily || busy}
            onClick={handleClaim}
            className="w-full min-h-[46px] rounded-2xl btn-arcade-white disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            <span>
              {profile.canClaimDaily
                ? `Получить +${profile.nextDailyReward.toLocaleString('ru-RU')} фишек`
                : 'Бонус на сегодня уже получен'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

const STAR_PACKS = [10, 50, 100, 250];

export function StarsExchangeModal({ open, onClose }: ModalProps) {
  const { profile, starsToChipsRate, telegramStarsConfigured, exchangeStars } = useClub();
  const [selectedStars, setSelectedStars] = useState<number>(50);
  const [busy, setBusy] = useState(false);

  if (!open || !profile) return null;

  const chipsOut = Math.max(0, Math.floor(selectedStars || 0)) * starsToChipsRate;

  const handleExchange = async () => {
    if (selectedStars < 1) return;
    setBusy(true);
    const res = await exchangeStars(selectedStars);
    setBusy(false);
    if (res.ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[86dvh] flex flex-col glass-panel-strong rounded-3xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-4 sm:p-5 pb-3 border-b border-slate-200/50 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
              <Star className="w-5 h-5 fill-slate-950" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Telegram Stars</span>
                <span aria-hidden="true">·</span>
                <span>Виртуальные фишки</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold mt-0.5 truncate">Пополнение баланса</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.1] hover:bg-black/10 dark:hover:bg-white/20 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-3.5 safe-bottom">
          {/* Crystal clear 1 Star = 100 chips banner */}
          <div className="rounded-2xl p-3 bg-gradient-to-r from-amber-400/20 via-orange-400/15 to-emerald-400/15 border border-amber-400/35 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">Фиксированный курс</div>
              <div className="text-base sm:text-lg font-extrabold font-mono-num mt-0.5 flex items-center gap-1">
                <span>1</span>
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>= {starsToChipsRate} фишек</span>
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-600 dark:text-slate-300">
              <div>Без комиссий</div>
              <div>Мгновенно</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {STAR_PACKS.map((stars) => {
              const active = selectedStars === stars;
              return (
                <button
                  key={stars}
                  type="button"
                  onClick={() => setSelectedStars(stars)}
                  className={`min-h-[52px] rounded-xl sm:rounded-2xl p-2.5 border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400/50'
                      : 'bg-black/[0.03] dark:bg-white/[0.05] border-slate-200/70 dark:border-white/12 hover:border-slate-300 dark:hover:border-white/25'
                  }`}
                >
                  <div className="font-mono-num font-bold text-sm flex items-center gap-1">
                    <span>{stars}</span>
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                    +{(stars * starsToChipsRate).toLocaleString('ru-RU')} фишек
                  </div>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Или введите своё количество ⭐
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={10000}
                value={selectedStars}
                onChange={(e) => setSelectedStars(Math.max(1, Math.min(10000, Number(e.target.value) || 0)))}
                className="w-28 min-h-[40px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/15 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-mono-num">
                = <span className="font-bold text-emerald-600 dark:text-emerald-400">+{chipsOut.toLocaleString('ru-RU')}</span> фишек
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            {profile.isTelegram
              ? telegramStarsConfigured
                ? 'Откроется официальное окно оплаты Telegram Stars (XTR). Фишки зачисляются сразу после подтверждения.'
                : 'Для оплаты настоящими звёздами укажите TELEGRAM_BOT_TOKEN в переменных окружения сервера.'
              : 'Превью-режим браузера: в обычном браузере начисляются тестовые фишки, а внутри Telegram открывается оплата Stars.'}
          </p>

          <button
            type="button"
            disabled={busy || selectedStars < 1}
            onClick={handleExchange}
            className="w-full min-h-[46px] rounded-2xl btn-arcade-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span>
              {busy
                ? 'Открываем оплату...'
                : profile.isTelegram
                  ? `Оплатить ${selectedStars} ⭐ → +${chipsOut.toLocaleString('ru-RU')} фишек`
                  : `Тест: +${chipsOut.toLocaleString('ru-RU')} фишек (${selectedStars} ⭐)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
