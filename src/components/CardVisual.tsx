import React from 'react';
import type { PlayingCard, Suit } from '../types/club.ts';

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const RANK_LABEL: Record<number, string> = {
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export function formatRank(rank: number): string {
  return RANK_LABEL[rank] ?? String(rank);
}

export function formatSuit(suit: Suit): string {
  return SUIT_SYMBOL[suit];
}

interface CardVisualProps {
  card?: PlayingCard | null;
  faceDown?: boolean;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  highlight?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}

export function CardVisual({
  card,
  faceDown = false,
  size = 'md',
  selected = false,
  highlight = false,
  dimmed = false,
  className = '',
  onClick,
}: CardVisualProps & { className?: string }) {
  const sizeClass =
    size === 'sm'
      ? 'w-9 h-[52px] sm:w-11 sm:h-16 rounded-lg sm:rounded-xl text-[11px] sm:text-xs'
      : size === 'lg'
      ? 'w-[52px] h-[76px] sm:w-[70px] sm:h-[100px] rounded-xl sm:rounded-2xl text-[14px] sm:text-base'
      : 'w-[44px] h-[64px] sm:w-14 sm:h-20 rounded-xl text-[13px] sm:text-sm';

  if (faceDown || !card) {
    return (
      <div
        className={`${sizeClass} ${className} relative select-none shrink-0 bg-gradient-to-br from-indigo-700 via-violet-800 to-slate-900 border-2 border-amber-300/45 shadow-[0_3px_0_rgba(15,23,42,0.55),0_6px_14px_rgba(0,0,0,0.35)] flex items-center justify-center overflow-hidden`}
      >
        <div
          className="w-[78%] h-[82%] rounded-lg border border-amber-300/35 flex items-center justify-center"
          style={{
            backgroundImage:
              'radial-gradient(circle at 2px 2px, rgba(251,191,36,0.32) 1.5px, transparent 0)',
            backgroundSize: '7px 7px',
          }}
        >
          <span className="text-amber-300/75 text-xs font-display font-bold">✦</span>
        </div>
      </div>
    );
  }

  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const colorClass = isRed ? 'text-rose-600' : 'text-slate-950';
  const InteractiveTag = onClick ? 'button' : 'div';

  const cornerTextClass =
    size === 'sm'
      ? 'text-[10px] sm:text-xs'
      : size === 'lg'
      ? 'text-[14px] sm:text-[16px]'
      : 'text-[12px] sm:text-[15px]';

  return (
    <InteractiveTag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`${sizeClass} ${className} relative select-none shrink-0 bg-gradient-to-b from-white to-slate-50 ${colorClass} border-2 transition-all duration-150 flex flex-col justify-between p-1 sm:p-1.5 shadow-[0_3px_0_rgba(148,163,184,0.85),0_8px_16px_rgba(0,0,0,0.28)] ${
        selected
          ? '-translate-y-3 border-amber-400 ring-2 ring-amber-300/80 shadow-[0_6px_0_#D97706,0_12px_22px_rgba(245,158,11,0.4)] z-20'
          : highlight
          ? 'border-emerald-500 ring-2 ring-emerald-400/55 hover:-translate-y-1.5'
          : 'border-slate-200'
      } ${dimmed ? 'opacity-50 saturate-75' : ''} ${onClick ? 'cursor-pointer active:translate-y-0.5' : ''}`}
    >
      <div className={`flex flex-col items-start leading-none font-black font-mono-num tracking-tight ${cornerTextClass}`}>
        <span>{formatRank(card.rank)}</span>
        <span className="text-[0.88em] mt-[1px]">{SUIT_SYMBOL[card.suit]}</span>
      </div>
      <div className="self-center text-[1.45em] sm:text-[1.6em] leading-none drop-shadow-xs">
        {SUIT_SYMBOL[card.suit]}
      </div>
      <div className={`flex flex-col items-end leading-none font-black font-mono-num tracking-tight rotate-180 ${cornerTextClass}`}>
        <span>{formatRank(card.rank)}</span>
      </div>
    </InteractiveTag>
  );
}
