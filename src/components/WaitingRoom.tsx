import React from 'react';
import { Check, Copy, Play, Plus, Send, Sparkles, Users } from 'lucide-react';
import { useClub } from '../context/ClubContext.tsx';
import { buildRoomShareLink, shareRoomToTelegram } from '../lib/telegram.ts';
import { GAME_ACCENT } from '../lib/artwork.ts';
import { GameCoverImage } from './GameArtworkSvg.tsx';

const SEAT_AVATAR_GRADIENTS = [
  'from-emerald-400 to-teal-500 text-slate-950',
  'from-amber-300 to-orange-500 text-slate-950',
  'from-sky-400 to-indigo-500 text-white',
  'from-rose-400 to-fuchsia-500 text-white',
];

export function WaitingRoom() {
  const { activeRoom, profile, catalog, sendWs, showToast, leaveRoom } = useClub();
  if (!activeRoom || !profile) return null;

  const gameMeta = catalog.find((g) => g.id === activeRoom.gameId);
  const accent = GAME_ACCENT[activeRoom.gameId];
  const isHost = activeRoom.hostId === profile.id;
  const mySeat = activeRoom.seats.find((s) => s.playerId === profile.id);

  const handleCopy = async () => {
    const link = buildRoomShareLink(activeRoom.code);
    try {
      await navigator.clipboard.writeText(link);
      showToast(`Ссылка и код ${activeRoom.code} скопированы`, 'success');
    } catch {
      showToast(`Код комнаты: ${activeRoom.code}`, 'neutral');
    }
  };

  const handleShareTelegram = () => {
    shareRoomToTelegram(activeRoom.code, gameMeta?.title ?? 'Игровой стол');
    showToast('Приглашение готово к отправке в Telegram', 'success');
  };

  return (
    <div className="w-full min-w-0 max-w-3xl mx-auto px-2.5 sm:px-4 py-2.5 sm:py-5">
      <div className="glass-panel rounded-2xl sm:rounded-[28px] overflow-hidden shadow-2xl">
        {/* Game Artwork Banner */}
        <div className={`relative h-24 sm:h-40 w-full bg-gradient-to-br ${accent.gradient}`}>
          <GameCoverImage id={activeRoom.gameId} title={gameMeta?.title ?? activeRoom.gameId} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090D1A]/95 via-[#090D1A]/55 to-black/15" />

          <div className="absolute inset-x-3.5 sm:inset-x-5 bottom-2.5 sm:bottom-4 flex items-end justify-between gap-2 sm:gap-4 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-amber-300 font-semibold truncate">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{activeRoom.mode === 'friends' ? 'Комната для друзей' : 'Случайный подбор'}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">от {activeRoom.minBet}</span>
              </div>
              <h1 className="font-display text-lg sm:text-3xl font-extrabold mt-0.5 truncate">
                {gameMeta?.title ?? activeRoom.gameId}
              </h1>
            </div>

            <div className="px-2.5 py-1 sm:px-4 sm:py-2 rounded-xl sm:rounded-2xl bg-black/55 backdrop-blur-md border border-amber-300/40 text-center shrink-0">
              <div className="text-[9px] sm:text-[10px] text-amber-200/80 leading-none">Код</div>
              <div className="font-mono-num text-sm sm:text-lg font-extrabold tracking-widest text-white">
                {activeRoom.code}
              </div>
            </div>
          </div>
        </div>

        <div className="p-3.5 sm:p-6">
          {/* Invite controls */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-4 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] border border-slate-200 dark:border-white/15 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
              <span>Копировать</span>
            </button>
            <button
              type="button"
              onClick={handleShareTelegram}
              className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-4 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:opacity-95 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Пригласить</span>
            </button>
            {activeRoom.mode === 'random' && activeRoom.autoBotRemainingSec !== null && (
              <div className="ml-auto flex items-center text-[11px] sm:text-xs text-amber-500 dark:text-amber-300 font-mono-num font-bold">
                Автодобор: {activeRoom.autoBotRemainingSec} с
              </div>
            )}
          </div>

          {/* Seats grid */}
          <div className="mb-4 sm:mb-5">
            <div className="flex items-center justify-between mb-2">
              <div className="font-display text-xs sm:text-sm font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>Места ({activeRoom.seats.length}/{activeRoom.maxSeats})</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
              {Array.from({ length: activeRoom.maxSeats }).map((_, idx) => {
                const seat = activeRoom.seats[idx];
                if (!seat) {
                  return (
                    <div
                      key={idx}
                      className="rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border-2 border-dashed border-slate-300 dark:border-white/15 flex items-center justify-between text-xs sm:text-sm text-slate-400"
                    >
                      <span>Свободно #{idx + 1}</span>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'room:add_bot', code: activeRoom.code })}
                          className="min-h-[32px] sm:min-h-[36px] px-3 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/35 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Бот</span>
                        </button>
                      )}
                    </div>
                  );
                }

                const avatarStyle = SEAT_AVATAR_GRADIENTS[idx % SEAT_AVATAR_GRADIENTS.length];
                return (
                  <div
                    key={seat.playerId}
                    className="rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-slate-200 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.06] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br ${avatarStyle} font-extrabold text-[11px] sm:text-xs flex items-center justify-center shadow-md shrink-0`}>
                        {seat.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-xs sm:text-sm truncate">
                          {seat.displayName}
                          {seat.playerId === activeRoom.hostId && (
                            <span className="ml-1.5 text-[11px] font-medium text-amber-500 dark:text-amber-300">
                              · Хост
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          {seat.chipsInRoom.toLocaleString('ru-RU')} фишек
                        </div>
                      </div>
                    </div>

                    <div
                      className={`text-[11px] sm:text-xs font-bold flex items-center gap-1 shrink-0 ${
                        seat.ready ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {seat.ready && <Check className="w-3.5 h-3.5" />}
                      <span>{seat.ready ? 'Готов' : 'Ожидает'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/80 dark:border-white/10">
            <button
              type="button"
              onClick={leaveRoom}
              className="min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Выйти
            </button>

            <div className="flex items-center gap-2">
              {mySeat && !isHost && (
                <button
                  type="button"
                  onClick={() =>
                    sendWs({ type: 'room:ready', code: activeRoom.code, ready: !mySeat.ready })
                  }
                  className={`min-h-[40px] sm:min-h-[44px] px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${
                    mySeat.ready
                      ? 'bg-emerald-500 text-slate-950'
                      : 'btn-arcade-white'
                  }`}
                >
                  {mySeat.ready ? 'Готов ✓' : 'Готов'}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  onClick={() => sendWs({ type: 'room:start', code: activeRoom.code })}
                  className="min-h-[42px] sm:min-h-[46px] px-5 sm:px-6 rounded-xl btn-arcade-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Начать</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
