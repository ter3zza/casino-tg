import React, { useState } from 'react';
import { ArrowLeft, Copy, History, Send, Smile, X } from 'lucide-react';
import { useClub } from '../context/ClubContext.tsx';
import { WaitingRoom } from './WaitingRoom.tsx';
import { PokerTable } from './games/PokerTable.tsx';
import { DurakTable } from './games/DurakTable.tsx';
import { BlackjackTable } from './games/BlackjackTable.tsx';
import { PlinkoTable } from './games/PlinkoTable.tsx';
import { MinesTable } from './games/MinesTable.tsx';
import { RushTable } from './games/RushTable.tsx';
import { RacingTable } from './games/RacingTable.tsx';
import { WheelTable } from './games/WheelTable.tsx';
import { CoinflipTable } from './games/CoinflipTable.tsx';
import { DiceTable } from './games/DiceTable.tsx';
import { buildRoomShareLink, shareRoomToTelegram } from '../lib/telegram.ts';
import { GAME_ACCENT } from '../lib/artwork.ts';
import { GameCoverImage } from './GameArtworkSvg.tsx';

const QUICK_EMOTES = [
  { id: 'fire', emoji: '🔥', label: 'Огонь' },
  { id: 'laugh', emoji: '😂', label: 'Ха-ха' },
  { id: 'clap', emoji: '👏', label: 'Браво' },
  { id: 'wow', emoji: '😱', label: 'Шок' },
  { id: 'cool', emoji: '😎', label: 'Топ' },
  { id: 'sad', emoji: '😤', label: 'Эх' },
  { id: 'luck', emoji: '🍀', label: 'Удача' },
  { id: 'crown', emoji: '👑', label: 'Король' },
];

export function GameTableShell() {
  const { activeRoom, catalog, leaveRoom, showToast, tableEmotes, sendEmote } = useClub();
  const [feedOpen, setFeedOpen] = useState(false);
  const [emotesOpen, setEmotesOpen] = useState(false);

  if (!activeRoom) return null;

  if (activeRoom.status === 'waiting') {
    return <WaitingRoom />;
  }

  const gameMeta = catalog.find((g) => g.id === activeRoom.gameId);
  const accent = GAME_ACCENT[activeRoom.gameId];
  const modeLabel =
    activeRoom.mode === 'bot'
      ? 'С ботом'
      : activeRoom.mode === 'friends'
      ? 'Друзья'
      : 'Стол';

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(buildRoomShareLink(activeRoom.code));
      showToast(`Код ${activeRoom.code} скопирован`, 'success');
    } catch {
      showToast(`Код комнаты: ${activeRoom.code}`, 'neutral');
    }
  };

  const renderGame = () => {
    const gs = activeRoom.gameState;
    if (activeRoom.gameId === 'poker' && gs?.kind === 'poker') {
      return <PokerTable room={activeRoom} state={gs} />;
    }
    if (activeRoom.gameId === 'durak' && gs?.kind === 'durak') {
      return <DurakTable room={activeRoom} state={gs} />;
    }
    if (activeRoom.gameId === 'blackjack' && gs?.kind === 'blackjack') {
      return <BlackjackTable room={activeRoom} state={gs} />;
    }
    if (activeRoom.gameId === 'plinko') {
      return <PlinkoTable room={activeRoom} state={gs?.kind === 'plinko' ? gs : null} />;
    }
    if (activeRoom.gameId === 'mines') {
      return <MinesTable room={activeRoom} state={gs?.kind === 'mines' ? gs : null} />;
    }
    if (activeRoom.gameId === 'wheel') {
      return <WheelTable room={activeRoom} state={gs?.kind === 'wheel' ? gs : null} />;
    }
    if (activeRoom.gameId === 'coinflip') {
      return <CoinflipTable room={activeRoom} state={gs?.kind === 'coinflip' ? gs : null} />;
    }
    if (activeRoom.gameId === 'dice') {
      return <DiceTable room={activeRoom} state={gs?.kind === 'dice' ? gs : null} />;
    }
    if (activeRoom.gameId === 'rush' && gs?.kind === 'rush') {
      return <RushTable room={activeRoom} state={gs} />;
    }
    if (activeRoom.gameId === 'racing' && gs?.kind === 'racing') {
      return <RacingTable room={activeRoom} state={gs} />;
    }
    return null;
  };

  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto px-2 sm:px-6 py-1.5 sm:py-3 space-y-2 sm:space-y-3 flex-1 flex flex-col">
      {/* Compact Single-Row Table Subheader */}
      <div className="relative glass-panel rounded-xl sm:rounded-2xl px-2 py-1.5 sm:px-4 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={leaveRoom}
            aria-label="В лобби"
            className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-black/[0.05] dark:bg-white/[0.10] hover:bg-black/[0.09] dark:hover:bg-white/[0.16] border border-transparent dark:border-white/15 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">В лобби</span>
          </button>

          <div className={`hidden sm:block w-11 h-8 rounded-lg overflow-hidden bg-gradient-to-br ${accent.gradient} border border-white/20 shrink-0 shadow-sm`}>
            <GameCoverImage id={activeRoom.gameId} title={gameMeta?.title ?? activeRoom.gameId} />
          </div>

          <div className="min-w-0">
            <h1 className="font-display text-xs sm:text-base font-extrabold leading-tight truncate">
              {gameMeta?.title ?? activeRoom.gameId}
            </h1>
            <div className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-300 font-medium truncate">
              {modeLabel} · Ставка {activeRoom.minBet}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {activeRoom.mode !== 'bot' && (
            <>
              <button
                type="button"
                onClick={copyCode}
                className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg sm:rounded-xl bg-black/[0.05] dark:bg-white/[0.10] border border-amber-400/35 text-[10px] sm:text-xs font-mono-num font-bold flex items-center gap-1 cursor-pointer"
              >
                <span>{activeRoom.code}</span>
                <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
              </button>
              <button
                type="button"
                onClick={() => shareRoomToTelegram(activeRoom.code, gameMeta?.title ?? 'Стол')}
                aria-label="Пригласить в Telegram"
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white flex items-center justify-center cursor-pointer shadow-sm"
              >
                <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </>
          )}

          {/* Emotions Toggle Button */}
          <button
            type="button"
            onClick={() => {
              setEmotesOpen((v) => !v);
              setFeedOpen(false);
            }}
            aria-label="Эмоции"
            title="Эмоции за столом"
            className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg sm:rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              emotesOpen
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-black/[0.05] dark:bg-white/[0.10] border-transparent dark:border-white/15'
            }`}
          >
            <Smile className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden md:inline">Эмоции</span>
          </button>

          {activeRoom.feed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFeedOpen((v) => !v);
                setEmotesOpen(false);
              }}
              aria-label="События стола"
              title="События стола"
              className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg sm:rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                feedOpen
                  ? 'bg-white text-slate-950 border-white'
                  : 'bg-black/[0.05] dark:bg-white/[0.10] border-transparent dark:border-white/15'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Ходы</span>
            </button>
          )}
        </div>

        {/* Emotions Reaction Picker Popover */}
        {emotesOpen && (
          <div className="absolute right-2 top-full mt-2 z-30 glass-panel-strong rounded-2xl p-2.5 shadow-2xl border border-white/20">
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => {
                    sendEmote(em.id);
                    setEmotesOpen(false);
                  }}
                  className="min-w-[54px] min-h-[46px] rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-amber-400/20 border border-transparent hover:border-amber-400/40 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform active:scale-95"
                >
                  <span className="text-lg leading-none">{em.emoji}</span>
                  <span className="text-[10px] font-semibold opacity-80">{em.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Non-intrusive Table Events Popover */}
        {feedOpen && activeRoom.feed.length > 0 && (
          <div className="absolute right-2 top-full mt-2 z-30 w-72 sm:w-80 glass-panel-strong rounded-2xl p-3.5 shadow-2xl border border-white/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold">События стола</span>
              <button
                type="button"
                onClick={() => setFeedOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs text-slate-600 dark:text-slate-300">
              {activeRoom.feed.slice(0, 8).map((item) => (
                <div key={item.id} className="leading-snug border-b border-white/5 pb-1 last:border-none">
                  {item.text}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Active Game Surface with Floating Real-Time Emotes */}
      <div className="relative flex-1 flex flex-col justify-between">
        {tableEmotes.length > 0 && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-40 flex flex-wrap justify-center gap-2 w-full px-4">
            {tableEmotes.map((ev) => (
              <div
                key={ev.id}
                className="animate-emote-float px-3 py-1.5 rounded-2xl glass-panel-strong border border-amber-300/50 shadow-xl flex items-center gap-1.5 text-xs font-bold"
              >
                <span className="text-lg leading-none">{ev.emoji}</span>
                <span className="text-slate-900 dark:text-white">{ev.playerName}</span>
                <span className="text-amber-500 dark:text-amber-300">{ev.label}</span>
              </div>
            ))}
          </div>
        )}

        {renderGame()}
      </div>
    </div>
  );
}
