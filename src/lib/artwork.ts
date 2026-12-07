import type { GameId } from '../types/club.ts';
import heroBannerImg from '../assets/images/hero_club_arcade_1796556134190.jpg';
import roomsBannerImg from '../assets/images/banner_rooms_art_1796556451682.jpg';
import historyBannerImg from '../assets/images/banner_history_art_1796556452320.jpg';
import settingsBannerImg from '../assets/images/banner_settings_art_1796556452599.jpg';
import pokerArtImg from '../assets/images/game_poker_art_1796556135551.jpg';
import durakArtImg from '../assets/images/game_durak_art_1796556134870.jpg';
import blackjackArtImg from '../assets/images/game_blackjack_art_1796556135327.jpg';
import plinkoArtImg from '../assets/images/game_plinko_art_1796556136067.jpg';
import minesArtImg from '../assets/images/game_mines_art_1796556136516.jpg';
import rushArtImg from '../assets/images/game_rush_art_1796556450562.jpg';
import racingArtImg from '../assets/images/game_racing_art_1796556451416.jpg';
import wheelArtImg from '../assets/images/game_wheel_art_1796573403197.jpg';
import coinflipArtImg from '../assets/images/game_coinflip_art_1796573403551.jpg';
import diceArtImg from '../assets/images/game_dice_art_1796573404005.jpg';

export const BRAND_NAME = 'LowRisk';
export const BRAND_FULL = 'Low Risk · High Chance';

export const CLUB_BANNERS = {
  hero: heroBannerImg,
  rooms: roomsBannerImg,
  history: historyBannerImg,
  settings: settingsBannerImg,
} as const;

export const GAME_ARTWORK: Record<GameId, string> = {
  poker: pokerArtImg,
  durak: durakArtImg,
  blackjack: blackjackArtImg,
  plinko: plinkoArtImg,
  mines: minesArtImg,
  rush: rushArtImg,
  racing: racingArtImg,
  slots: heroBannerImg,
  wheel: wheelArtImg,
  coinflip: coinflipArtImg,
  dice: diceArtImg,
};

export const GAME_ACCENT: Record<GameId, { border: string; gradient: string; glow: string; badge: string }> = {
  poker: {
    border: 'hover:border-emerald-400/75',
    gradient: 'from-emerald-600 via-emerald-800 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(16,185,129,0.5)]',
    badge: 'from-emerald-400 to-teal-500',
  },
  durak: {
    border: 'hover:border-rose-400/75',
    gradient: 'from-rose-600 via-red-800 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(244,63,94,0.5)]',
    badge: 'from-rose-400 to-orange-500',
  },
  blackjack: {
    border: 'hover:border-teal-400/75',
    gradient: 'from-teal-500 via-emerald-800 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(20,184,166,0.5)]',
    badge: 'from-teal-300 to-emerald-500',
  },
  plinko: {
    border: 'hover:border-violet-400/75',
    gradient: 'from-violet-600 via-indigo-800 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(139,92,246,0.5)]',
    badge: 'from-violet-400 to-fuchsia-500',
  },
  mines: {
    border: 'hover:border-cyan-400/75',
    gradient: 'from-cyan-500 via-blue-800 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(6,182,212,0.5)]',
    badge: 'from-cyan-300 to-sky-500',
  },
  rush: {
    border: 'hover:border-amber-400/75',
    gradient: 'from-amber-500 via-orange-700 to-indigo-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(245,158,11,0.5)]',
    badge: 'from-amber-300 to-orange-500',
  },
  racing: {
    border: 'hover:border-lime-400/75',
    gradient: 'from-lime-500 via-emerald-700 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(132,204,22,0.5)]',
    badge: 'from-lime-300 to-emerald-500',
  },
  slots: {
    border: 'hover:border-fuchsia-400/75',
    gradient: 'from-fuchsia-600 via-purple-800 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(217,70,239,0.5)]',
    badge: 'from-fuchsia-400 to-amber-400',
  },
  wheel: {
    border: 'hover:border-pink-400/75',
    gradient: 'from-pink-600 via-rose-700 to-indigo-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(236,72,153,0.5)]',
    badge: 'from-pink-400 to-amber-400',
  },
  coinflip: {
    border: 'hover:border-yellow-400/75',
    gradient: 'from-amber-500 via-yellow-700 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(234,179,8,0.5)]',
    badge: 'from-yellow-300 to-amber-500',
  },
  dice: {
    border: 'hover:border-sky-400/75',
    gradient: 'from-sky-500 via-indigo-800 to-slate-950',
    glow: 'group-hover:shadow-[0_18px_42px_-14px_rgba(56,189,248,0.5)]',
    badge: 'from-sky-300 to-blue-500',
  },
};
