import React, { useState } from 'react';
import { ArrowRight, Flame, Gift, Play, Sparkles, Trophy, Users } from 'lucide-react';
import type { GameCatalogItem } from '../types/club.ts';
import { useClub } from '../context/ClubContext.tsx';
import { CLUB_BANNERS, GAME_ACCENT } from '../lib/artwork.ts';
import { GameCoverImage } from './GameArtworkSvg.tsx';

interface LobbyViewProps {
  onSelectGame: (game: GameCatalogItem) => void;
  onOpenBonus: () => void;
  onOpenRooms: () => void;
  onOpenSlots: () => void;
  onOpenClub: () => void;
}

export function LobbyView({ onSelectGame, onOpenBonus, onOpenRooms, onOpenSlots, onOpenClub }: LobbyViewProps) {
  const { catalog, liveWins, profile, joinRoom } = useClub();
  const [filter, setFilter] = useState<'Все' | 'Карты' | 'Быстрая' | 'Забег'>('Все');
  const [joinCode, setJoinCode] = useState('');
  const [heroFailed, setHeroFailed] = useState(false);

  const filtered = catalog.filter((g) => (filter === 'Все' ? true : g.category === filter));
  const featuredGame = catalog[0];

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    await joinRoom(joinCode.trim());
  };

  const tickerFallbackItems = [
    { id: 't1', tag: 'Лента побед', text: 'Сыграйте партию — реальные выигрыши от 50 фишек сразу появятся здесь!' },
    { id: 't2', tag: 'Кубок выходных', text: 'Турнир выходного дня открыт · Без призов, игра на место в рейтинге' },
    { id: 't3', tag: 'Новые столы', text: 'Колесо фортуны, Монетка и Кости с живыми эмоциями уже доступны' },
    { id: 't4', tag: 'Рефералы', text: 'Зовите друзей по ссылке Telegram во вкладке «Турнир»' },
  ];

  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto px-2.5 sm:px-6 py-2.5 sm:py-5 space-y-3 sm:space-y-5">
      {/* Clean Edge-to-Edge Live Real Wins Banner */}
      <div className="w-full min-w-0 glass-panel rounded-xl sm:rounded-2xl px-1.5 py-1.5 sm:px-2 sm:py-2 overflow-hidden">
        <div className="animate-marquee-wins flex items-center gap-2 sm:gap-2.5">
          {liveWins.length > 0
            ? [...liveWins, ...liveWins].map((w, i) => {
                const accent = GAME_ACCENT[w.gameId] ?? GAME_ACCENT.poker;
                return (
                  <div
                    key={`${w.id}-${i}`}
                    className="shrink-0 flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-black/[0.04] dark:bg-white/[0.07] border border-slate-900/10 dark:border-white/12 text-[11px] sm:text-xs"
                  >
                    <span
                      className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md sm:rounded-lg bg-gradient-to-br ${accent.badge} text-slate-950 font-extrabold text-[9px] sm:text-[10px] flex items-center justify-center shrink-0`}
                    >
                      {w.initials}
                    </span>
                    <span className="font-semibold truncate max-w-[80px] sm:max-w-[96px]">{w.playerName}</span>
                    <span className="text-slate-500 dark:text-slate-400 truncate max-w-[90px] sm:max-w-[110px]">
                      {w.gameTitle}
                    </span>
                    <span className="font-mono-num font-extrabold text-emerald-600 dark:text-emerald-400">
                      +{w.amount.toLocaleString('ru-RU')}
                    </span>
                  </div>
                );
              })
            : [...tickerFallbackItems, ...tickerFallbackItems].map((item, i) => (
                <div
                  key={`${item.id}-${i}`}
                  className="shrink-0 flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-lg sm:rounded-xl bg-black/[0.04] dark:bg-white/[0.07] border border-slate-900/10 dark:border-white/12 text-[11px] sm:text-xs"
                >
                  <span className="font-display font-bold text-amber-500 dark:text-amber-300">{item.tag}</span>
                  <span className="text-slate-600 dark:text-slate-300">{item.text}</span>
                </div>
              ))}
        </div>
      </div>

      {/* Vibrant Cartoon Club Hero Showcase */}
      <section className="relative w-full min-w-0 rounded-2xl sm:rounded-[28px] overflow-hidden border border-slate-900/10 dark:border-white/15 shadow-2xl min-h-[168px] sm:min-h-[260px] flex items-end lg:items-center">
        {!heroFailed ? (
          <img
            src={CLUB_BANNERS.hero}
            alt="LowRisk — Low Risk, High Chance"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center lg:object-[75%_center]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-700 via-indigo-900 to-slate-950" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#090D1A]/95 via-[#090D1A]/75 to-[#090D1A]/25 lg:bg-gradient-to-r lg:from-[#090D1A]/95 lg:via-[#090D1A]/72 lg:to-transparent" />

        <div className="relative z-10 w-full min-w-0 p-3.5 sm:p-8 lg:p-10 max-w-2xl text-white">
          <div className="text-[11px] sm:text-sm font-semibold text-amber-300 flex items-center gap-1.5">
            <img
              src="/assets/aistudio/____________06403409.png"
              alt="LowRisk"
              className="w-5 h-5 rounded-md object-cover border border-amber-300/60 shrink-0 bg-black"
            />
            <span className="truncate">Low Risk · High Chance</span>
          </div>

          <h1 className="font-display text-lg sm:text-3xl lg:text-4xl font-extrabold tracking-tight mt-1 sm:mt-2 leading-tight">
            LowRisk — играй ярко, побеждай красиво
          </h1>

          <p className="hidden sm:block text-sm sm:text-base text-slate-200 mt-2 leading-relaxed max-w-xl">
            Покер, Дурак, Колесо, Монетка, Кости и Слоты — с друзьями, живыми эмоциями и турниром выходного дня.
          </p>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 mt-3 sm:mt-5">
            {featuredGame && (
              <button
                type="button"
                onClick={() => onSelectGame(featuredGame)}
                className="min-h-[36px] sm:min-h-[44px] px-3 sm:px-5 rounded-xl sm:rounded-2xl bg-white hover:bg-slate-100 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-[0_3px_0_#CBD5E1,0_8px_20px_rgba(0,0,0,0.35)] active:translate-y-[2px] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-slate-950" />
                <span>Начать игру</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenClub}
              className="min-h-[36px] sm:min-h-[44px] px-3 sm:px-4 rounded-xl sm:rounded-2xl bg-gradient-to-r from-amber-400/85 to-orange-500/85 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-md"
            >
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Турнир</span>
            </button>

            <button
              type="button"
              onClick={onOpenSlots}
              className="min-h-[36px] sm:min-h-[44px] px-3 sm:px-4 rounded-xl sm:rounded-2xl bg-gradient-to-r from-fuchsia-500/80 to-pink-500/80 hover:from-fuchsia-500 hover:to-pink-500 backdrop-blur-md border border-white/25 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-md"
            >
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-200" />
              <span>Слоты</span>
            </button>

            <button
              type="button"
              onClick={onOpenBonus}
              className="min-h-[36px] sm:min-h-[44px] px-3 sm:px-4 rounded-xl sm:rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
              <span>
                {profile?.canClaimDaily
                  ? `+${profile.nextDailyReward.toLocaleString('ru-RU')}`
                  : 'Бонус'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenRooms}
              className="hidden sm:flex min-h-[44px] px-4 rounded-2xl bg-black/35 hover:bg-black/50 backdrop-blur-md border border-white/15 text-slate-100 font-semibold text-sm items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="w-4 h-4 text-sky-300" />
              <span>Комнаты</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter Tabs & Join by Room Code */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="inline-flex items-center gap-1 p-1 sm:p-1.5 rounded-xl sm:rounded-2xl glass-panel self-start overflow-x-auto no-scrollbar max-w-full">
          {(['Все', 'Карты', 'Быстрая', 'Забег'] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[34px] sm:min-h-[38px] px-3 sm:px-4 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'btn-arcade-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab === 'Быстрая' ? 'Быстрые' : tab}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleJoin} className="flex items-center gap-2 w-full min-w-0 lg:w-auto">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Код комнаты (A7K9M2)"
            maxLength={8}
            className="flex-1 min-w-0 lg:w-64 min-h-[40px] sm:min-h-[44px] rounded-xl px-3 glass-panel text-xs sm:text-sm font-mono-num uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <button
            type="submit"
            disabled={!joinCode.trim()}
            className="min-h-[40px] sm:min-h-[44px] px-4 sm:px-5 rounded-xl btn-arcade-white text-xs sm:text-sm font-bold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            Войти
          </button>
        </form>
      </div>

      {/* Game Cards */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-1.5 sm:gap-4 mb-2.5 sm:mb-4">
          <h2 className="font-display text-base sm:text-2xl font-bold tracking-tight">
            Игровые столы
          </h2>
          <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Нажмите на игру
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
          {filtered.map((game) => {
            const accent = GAME_ACCENT[game.id];
            return (
              <div
                key={game.id}
                onClick={() => onSelectGame(game)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectGame(game);
                  }
                }}
                className={`glass-panel rounded-2xl sm:rounded-[26px] overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 cursor-pointer group ${accent.border} ${accent.glow}`}
              >
                <div>
                  <div className={`relative w-full aspect-[16/10] overflow-hidden bg-gradient-to-br ${accent.gradient}`}>
                    <GameCoverImage
                      id={game.id}
                      title={game.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-10 sm:h-14 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none" />
                  </div>

                  <div className="p-2.5 sm:p-5 sm:pb-3">
                    <div className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 truncate">
                      <span>{game.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">от {game.minBet}</span>
                    </div>

                    <h3 className="font-display text-sm sm:text-xl font-bold mt-0.5 sm:mt-1.5 leading-tight truncate group-hover:text-emerald-600 dark:group-hover:text-white transition-colors">
                      {game.title}
                    </h3>
                    <p className="text-[11px] sm:text-sm text-slate-600 dark:text-slate-300 mt-1 sm:mt-1.5 leading-snug line-clamp-2">
                      {game.tagline}
                    </p>
                  </div>
                </div>

                <div className="px-2.5 pb-2.5 pt-1 sm:px-5 sm:pb-5 sm:pt-2 flex items-center justify-between gap-2">
                  <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                    до {game.maxSeats} игроков
                  </span>
                  <span className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl btn-arcade-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0">
                    <span>Играть</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
