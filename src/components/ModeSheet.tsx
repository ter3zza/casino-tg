import React, { useEffect, useState } from 'react';
import { Bot, Users, Shuffle, X, ArrowRight } from 'lucide-react';
import type { GameCatalogItem, RoomMode } from '../types/club.ts';
import { useClub } from '../context/ClubContext.tsx';
import { GAME_ACCENT } from '../lib/artwork.ts';
import { GameCoverImage } from './GameArtworkSvg.tsx';

interface ModeSheetProps {
  game: GameCatalogItem | null;
  onClose: () => void;
}

export function ModeSheet({ game, onClose }: ModeSheetProps) {
  const { createRoom, joinRoom, quickMatch } = useClub();
  const [minBet, setMinBet] = useState<number>(game?.minBet ?? 100);
  const [friendCode, setFriendCode] = useState('');
  const [busyMode, setBusyMode] = useState<RoomMode | 'join' | null>(null);

  useEffect(() => {
    if (game) {
      setMinBet(game.minBet);
    }
  }, [game]);

  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, onClose]);

  if (!game) return null;

  const betOptions = game.minBet >= 100 ? [100, 250, 500, 1000] : [50, 100, 250, 500];
  const activeBet = Math.max(game.minBet, minBet);
  const accent = GAME_ACCENT[game.id];

  const launch = async (mode: RoomMode) => {
    setBusyMode(mode);
    if (mode === 'random') {
      await quickMatch(game.id, activeBet);
    } else {
      await createRoom(game.id, mode, activeBet);
    }
    setBusyMode(null);
    onClose();
  };

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendCode.trim()) return;
    setBusyMode('join');
    const room = await joinRoom(friendCode.trim());
    setBusyMode(null);
    if (room) onClose();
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
        {/* Compact Sticky Artwork Header so title and close X never clip */}
        <div className={`relative h-20 sm:h-24 shrink-0 w-full bg-gradient-to-br ${accent.gradient}`}>
          <GameCoverImage id={game.id} title={game.title} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090D1A]/95 via-[#090D1A]/55 to-black/25" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="absolute top-2.5 right-2.5 z-10 w-9 h-9 rounded-xl bg-black/60 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-2.5 left-4 right-14 text-white">
            <div className="flex items-center gap-1.5 text-[11px] text-amber-300 font-medium leading-none mb-1">
              <span>{game.category}</span>
              <span aria-hidden="true">·</span>
              <span>До {game.maxSeats} игроков</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold leading-tight truncate">{game.title}</h2>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-3.5 sm:p-5 space-y-3.5 safe-bottom">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-snug">{game.tagline}</p>

          {/* Bet stake selector */}
          <div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Ставка стола (фишек)
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {betOptions.map((value) => {
                const selected = activeBet === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMinBet(value)}
                    className={`min-h-[38px] sm:min-h-[42px] rounded-xl font-mono-num text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                      selected
                        ? 'btn-arcade-white border-transparent'
                        : 'bg-black/[0.04] dark:bg-white/[0.07] border-slate-200 dark:border-white/12 hover:border-slate-300 dark:hover:border-white/25'
                    }`}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Compact Launch formats */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => launch('bot')}
              className="w-full min-h-[54px] rounded-2xl p-2.5 sm:p-3 border border-slate-200 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.05] hover:bg-emerald-500/12 hover:border-emerald-400/60 transition-all flex items-center justify-between text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                  <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs sm:text-sm">Игра с ботом</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Мгновенный старт без ожидания
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => launch('friends')}
              className="w-full min-h-[54px] rounded-2xl p-2.5 sm:p-3 border border-slate-200 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.05] hover:bg-sky-500/12 hover:border-sky-400/60 transition-all flex items-center justify-between text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs sm:text-sm">Комната для друзей</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Приватный стол с кодом и приглашением
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => launch('random')}
              className="w-full min-h-[54px] rounded-2xl p-2.5 sm:p-3 border border-slate-200 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.05] hover:bg-amber-500/12 hover:border-amber-400/60 transition-all flex items-center justify-between text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                  <Shuffle className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs sm:text-sm">Случайная комната</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Подбор игроков и автодобор ботов за 7 сек
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>
          </div>

          {/* Join existing friend room */}
          <form onSubmit={handleJoinCode} className="pt-2.5 border-t border-slate-200/80 dark:border-white/10">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Есть код приглашения?
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={friendCode}
                onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
                placeholder="Код (A7K9M2)"
                maxLength={8}
                className="flex-1 min-w-0 min-h-[40px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              <button
                type="submit"
                disabled={!friendCode.trim() || busyMode !== null}
                className="min-h-[40px] px-4 rounded-xl btn-arcade-white text-xs sm:text-sm font-bold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                Войти
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
