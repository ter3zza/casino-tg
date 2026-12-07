import React, { useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Shuffle, Users, Sparkles } from 'lucide-react';
import { useClub } from '../context/ClubContext.tsx';
import type { GameId } from '../types/club.ts';
import { CLUB_BANNERS, GAME_ACCENT } from '../lib/artwork.ts';
import { GameCoverImage } from './GameArtworkSvg.tsx';

export function RoomsView() {
  const { openRandomRooms, refreshOpenRooms, joinRoom, quickMatch, catalog } = useClub();
  const [code, setCode] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  useEffect(() => {
    void refreshOpenRooms();
  }, [refreshOpenRooms]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshOpenRooms();
    setRefreshing(false);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    await joinRoom(code.trim());
  };

  return (
    <div className="w-full min-w-0 max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-5 sm:space-y-6">
      {/* Illustrated Cartoon Rooms Banner */}
      <section className="relative rounded-[28px] overflow-hidden border border-slate-900/10 dark:border-white/15 shadow-2xl min-h-[190px] sm:min-h-[220px] flex items-end">
        {!bannerFailed ? (
          <img
            src={CLUB_BANNERS.rooms}
            alt="Комнаты и подбор LowRisk"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-700 via-purple-800 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090D1A]/95 via-[#090D1A]/65 to-[#090D1A]/20" />
        <div className="relative z-10 p-5 sm:p-7 text-white max-w-2xl">
          <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Мультиплеер в реальном времени · Автодобор ботов</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            Комнаты и подбор игроков
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Садитесь за открытый стол или подключайтесь по коду к друзьям в один клик.
          </p>
        </div>
      </section>

      {/* Enter room code */}
      <form
        onSubmit={handleJoin}
        className="glass-panel rounded-[26px] p-5 border-2 border-amber-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold">Войти по коду друга</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Введите 6-значный код приглашения, чтобы сесть за приватный стол.
            </p>
          </div>
        </div>

        <div className="flex gap-2 w-full min-w-0 sm:w-auto">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Код (A7K9M2)"
            maxLength={8}
            className="flex-1 min-w-0 sm:w-48 min-h-[44px] rounded-xl px-3.5 bg-black/[0.04] dark:bg-white/[0.07] border border-slate-200 dark:border-white/15 font-mono-num text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <button
            type="submit"
            disabled={!code.trim()}
            className="min-h-[44px] px-5 rounded-xl btn-arcade-white text-sm font-bold disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            Подключиться
          </button>
        </div>
      </form>

      {/* Open random tables */}
      <div className="glass-panel rounded-[26px] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold">Открытые случайные столы</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Комнаты в ожидании соперников · пустые места добираются ботами
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Обновить список"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-black/[0.05] dark:bg-white/[0.08] border border-transparent dark:border-white/10 flex items-center justify-center hover:bg-black/[0.08] dark:hover:bg-white/[0.14] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {openRandomRooms.length === 0 ? (
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              Сейчас нет столов в стадии ожидания — запустите быстрый подбор для любой игры:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(['poker', 'durak', 'blackjack', 'rush', 'racing'] as GameId[]).map((gid) => {
                const game = catalog.find((g) => g.id === gid);
                const accent = GAME_ACCENT[gid];
                return (
                  <button
                    key={gid}
                    type="button"
                    onClick={() => void quickMatch(gid)}
                    className={`rounded-2xl overflow-hidden border border-slate-200 dark:border-white/12 bg-black/[0.03] dark:bg-white/[0.05] hover:-translate-y-0.5 transition-all flex items-center gap-3 p-2.5 text-left cursor-pointer group ${accent.border}`}
                  >
                    <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0">
                      <GameCoverImage id={gid} title={game?.title ?? gid} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-sm truncate">{game?.title ?? gid}</div>
                      <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5 font-medium">
                        <Shuffle className="w-3 h-3 shrink-0" />
                        <span>Быстрый подбор</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {openRandomRooms.map((room) => {
              const title = catalog.find((g) => g.id === room.gameId)?.title ?? room.gameId;
              const accent = GAME_ACCENT[room.gameId];
              return (
                <div
                  key={room.code}
                  className={`rounded-2xl p-3 border border-slate-200 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.05] flex items-center justify-between gap-3 ${accent.border}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0">
                      <GameCoverImage id={room.gameId} title={title} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm truncate">{title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                        {room.code} · {room.minBet} · {room.seatCount}/{room.maxSeats}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void joinRoom(room.code)}
                    className="min-h-[40px] px-3.5 rounded-xl btn-arcade-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Сесть
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
