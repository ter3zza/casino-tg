import React, { useEffect, useState } from 'react';
import { Award, Check, Copy, Crown, RefreshCw, Send, Share2, Sparkles, Trophy, UserPlus, Users } from 'lucide-react';
import { useClub } from '../context/ClubContext.tsx';
import { buildReferralLink, shareReferralToTelegram } from '../lib/telegram.ts';

type SocialSubTab = 'tournament' | 'leaderboard' | 'referrals';

function formatCountdown(endsAt: number): string {
  const diff = Math.max(0, endsAt - Date.now());
  const d = Math.floor(diff / (24 * 60 * 60 * 1000));
  const h = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const m = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
  if (d > 0) return `${d}д ${h}ч ${m}м`;
  return `${h}ч ${m}м`;
}

export function ClubSocialView() {
  const { profile, socialData, refreshSocialData, showToast } = useClub();
  const [subTab, setSubTab] = useState<SocialSubTab>('tournament');
  const [leaderMode, setLeaderMode] = useState<'wins' | 'balance'>('wins');
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void refreshSocialData();
  }, [refreshSocialData]);

  if (!profile) return null;

  const refCode = socialData?.referrals.code ?? profile.referralCode;
  const botUsername = socialData?.referrals.botUsername ?? '';
  const refLink = buildReferralLink(refCode, botUsername);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshSocialData();
    setRefreshing(false);
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(refLink);
      setCopied(true);
      showToast('Реферальная ссылка скопирована', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`Ваш код: ${refCode}`, 'neutral');
    }
  };

  const handleShareTg = () => {
    shareReferralToTelegram(refCode, botUsername);
    showToast('Приглашение готово для Telegram', 'success');
  };

  const standings = socialData?.tournament.standings ?? [];
  const leadersList =
    leaderMode === 'wins'
      ? socialData?.leaderboard.byWins ?? []
      : socialData?.leaderboard.byBalance ?? [];

  return (
    <div className="w-full min-w-0 max-w-5xl mx-auto px-3 sm:px-6 py-3.5 sm:py-6 space-y-4 sm:space-y-5">
      {/* Vibrant Social Hub Hero */}
      <section className="relative rounded-[28px] overflow-hidden border border-slate-900/10 dark:border-white/15 bg-gradient-to-br from-amber-500/25 via-indigo-900/85 to-slate-950 p-5 sm:p-7 text-white shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Без призов · Рейтинг почёта, турнир и друзья</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
              Турнир, Лидеры и Рефералы
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-xl">
              Зарабатывайте турнирные очки за каждую партию, поднимайтесь в общем зачёте и зовите друзей в Telegram.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="self-start sm:self-center min-h-[42px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>
        </div>

        {/* 3 Personal Summary Metrics */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-4 sm:mt-5">
          <div className="rounded-2xl bg-black/30 border border-white/12 p-2.5 sm:p-3 min-w-0">
            <div className="text-[10px] sm:text-[11px] text-amber-200/80 truncate">Очки выходных</div>
            <div className="font-mono-num text-base sm:text-2xl font-extrabold mt-0.5 truncate">
              {(socialData?.tournament.myPoints ?? profile.tournamentPoints).toLocaleString('ru-RU')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-300 font-mono-num truncate">
              Место #{socialData?.tournament.myRank ?? 1}
            </div>
          </div>

          <div className="rounded-2xl bg-black/30 border border-white/12 p-2.5 sm:p-3 min-w-0">
            <div className="text-[10px] sm:text-[11px] text-emerald-200/80 truncate">Выиграно</div>
            <div className="font-mono-num text-base sm:text-2xl font-extrabold mt-0.5 truncate">
              {profile.totalWon.toLocaleString('ru-RU')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-300 font-mono-num truncate">
              Побед: {profile.winsCount}
            </div>
          </div>

          <div className="rounded-2xl bg-black/30 border border-white/12 p-2.5 sm:p-3 min-w-0">
            <div className="text-[10px] sm:text-[11px] text-sky-200/80 truncate">Приглашено</div>
            <div className="font-mono-num text-base sm:text-2xl font-extrabold mt-0.5 truncate">
              {socialData?.referrals.totalInvited ?? profile.referralCount}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-300 truncate">друзей в TG</div>
          </div>
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex items-center gap-1 p-1.5 rounded-2xl glass-panel overflow-x-auto no-scrollbar max-w-full">
        {(
          [
            { id: 'tournament', label: 'Турнир выходного дня', icon: Trophy },
            { id: 'leaderboard', label: 'Таблица лидеров', icon: Crown },
            { id: 'referrals', label: 'Рефералы Telegram', icon: UserPlus },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`min-h-[40px] px-3.5 sm:px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                active
                  ? 'btn-arcade-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Weekend Tournament */}
      {subTab === 'tournament' && (
        <div className="glass-panel rounded-[26px] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <span>{socialData?.tournament.title ?? 'Кубок выходного дня'}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {socialData?.tournament.subtitle ?? 'Без призов · Игра на почёт и место в рейтинге · +10 очков за партию и бонус за победы'}
              </p>
            </div>
            {socialData && (
              <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-mono-num font-bold text-amber-600 dark:text-amber-300">
                До финиша: {formatCountdown(socialData.tournament.endsAt)}
              </div>
            )}
          </div>

          <div className="space-y-2">
            {standings.map((row, idx) => {
              const isMe = row.playerId === profile.id;
              const medal =
                idx === 0
                  ? 'from-amber-300 to-orange-500 text-slate-950'
                  : idx === 1
                  ? 'from-slate-200 to-slate-400 text-slate-950'
                  : idx === 2
                  ? 'from-amber-600 to-orange-800 text-white'
                  : 'from-slate-700 to-slate-800 text-white';

              return (
                <div
                  key={row.playerId}
                  className={`rounded-2xl p-3 sm:p-3.5 border flex items-center justify-between gap-3 ${
                    isMe
                      ? 'bg-emerald-500/12 border-emerald-400/50'
                      : 'bg-black/[0.03] dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl bg-gradient-to-br ${medal} font-mono-num font-black text-xs flex items-center justify-center shrink-0`}
                    >
                      {idx + 1}
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-400 to-sky-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                      {row.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm truncate">
                        {row.displayName} {isMe && <span className="text-emerald-500 dark:text-emerald-300">(Вы)</span>}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        Партий: {row.gamesPlayed} · Побед: {row.winsCount}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-base font-extrabold text-amber-500 dark:text-amber-300">
                      {row.tournamentPoints.toLocaleString('ru-RU')}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">очков</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Global Leaderboard */}
      {subTab === 'leaderboard' && (
        <div className="glass-panel rounded-[26px] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-400" />
                <span>Таблица лидеров клуба</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Только реальные игроки клуба · Без призов
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setLeaderMode('wins')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  leaderMode === 'wins' ? 'btn-arcade-white' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                По выигрышам
              </button>
              <button
                type="button"
                onClick={() => setLeaderMode('balance')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  leaderMode === 'balance' ? 'btn-arcade-white' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                По фишкам
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {leadersList.map((row, idx) => {
              const isMe = row.playerId === profile.id;
              const metric = leaderMode === 'wins' ? row.totalWon : row.balance;
              return (
                <div
                  key={row.playerId}
                  className={`rounded-2xl p-3 sm:p-3.5 border flex items-center justify-between gap-3 ${
                    isMe
                      ? 'bg-emerald-500/12 border-emerald-400/50'
                      : 'bg-black/[0.03] dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-center font-mono-num text-sm font-extrabold text-slate-500 dark:text-slate-300">
                      #{idx + 1}
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0">
                      {row.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm truncate">
                        {row.displayName} {isMe && <span className="text-emerald-500 dark:text-emerald-300">(Вы)</span>}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        Баланс {row.balance.toLocaleString('ru-RU')} · Побед {row.winsCount}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num text-base font-extrabold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {metric.toLocaleString('ru-RU')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Telegram Referrals */}
      {subTab === 'referrals' && (
        <div className="glass-panel rounded-[26px] p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-400" />
                <span>Реферальная программа Telegram</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Отправьте персональную ссылку друзьям в Telegram — каждый перешедший игрок закрепляется за вами в списке приглашённых.
              </p>
              {socialData?.referrals.referredByDisplayName && (
                <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                  Вас пригласил: {socialData.referrals.referredByDisplayName}
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 rounded-2xl bg-sky-500/15 border border-sky-400/35 text-center shrink-0">
              <div className="text-[10px] text-sky-600 dark:text-sky-300">Ваш код</div>
              <div className="font-mono-num text-base font-extrabold tracking-widest">{refCode}</div>
            </div>
          </div>

          <div className="rounded-2xl p-3.5 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="font-mono-num text-xs text-slate-600 dark:text-slate-300 truncate min-w-0">
              {refLink}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyRef}
                className="min-h-[42px] px-4 rounded-xl bg-black/[0.06] dark:bg-white/[0.12] hover:bg-black/[0.1] dark:hover:bg-white/[0.18] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Скопировано' : 'Копировать'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareTg}
                className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>Поделиться в TG</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
                <Share2 className="w-4 h-4 text-sky-400" />
                <span>Приглашённые друзья ({socialData?.referrals.invited.length ?? 0})</span>
              </h3>
            </div>

            {!socialData || socialData.referrals.invited.length === 0 ? (
              <div className="rounded-2xl p-6 text-center bg-black/[0.02] dark:bg-white/[0.03] border border-dashed border-slate-300 dark:border-white/15 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Вы пока никого не пригласили. Нажмите «Поделиться в TG», чтобы пригласить друзей!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {socialData.referrals.invited.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-2xl p-3 bg-black/[0.03] dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                        {inv.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm truncate">{inv.displayName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                          Сыграно партий: {inv.gamesPlayed}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] text-emerald-500 dark:text-emerald-300 font-semibold shrink-0">
                      В клубе
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
