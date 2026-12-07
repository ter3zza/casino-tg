import React, { useState } from 'react';
import { Bomb, Coins, Dices, Disc, Flag, Flame, Layers, Spade, TrendingUp, Triangle, Trophy } from 'lucide-react';
import type { GameId } from '../types/club.ts';
import { GAME_ACCENT, GAME_ARTWORK } from '../lib/artwork.ts';

export function GameFallbackIcon({ id, className = 'w-10 h-10' }: { id: GameId; className?: string }) {
  switch (id) {
    case 'poker':
      return <Spade className={className} />;
    case 'durak':
      return <Layers className={className} />;
    case 'blackjack':
      return <Trophy className={className} />;
    case 'plinko':
      return <Triangle className={className} />;
    case 'mines':
      return <Bomb className={className} />;
    case 'rush':
      return <TrendingUp className={className} />;
    case 'racing':
      return <Flag className={className} />;
    case 'slots':
      return <Flame className={className} />;
    case 'wheel':
      return <Disc className={className} />;
    case 'coinflip':
      return <Coins className={className} />;
    case 'dice':
      return <Dices className={className} />;
  }
}

export function GameCoverImage({
  id,
  title,
  className = 'w-full h-full object-cover',
}: {
  id: GameId;
  title: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = GAME_ARTWORK[id];
  const accent = GAME_ACCENT[id];

  if (imgFailed) {
    return (
      <div className={`w-full h-full bg-gradient-to-br ${accent.gradient} flex flex-col items-center justify-center text-white/90 gap-2`}>
        <GameFallbackIcon id={id} />
        <span className="font-display font-bold text-sm">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={className}
    />
  );
}
