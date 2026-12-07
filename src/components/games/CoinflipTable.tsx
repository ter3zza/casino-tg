import React, { useState } from 'react';
import { Crown, Eye, EyeOff, Star } from 'lucide-react';
import type { CoinSide, GameRoomView, SoloTablePresence } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { FeltSpotlight } from '../TableDecor.tsx';
import { COINFLIP_MULTIPLIER } from '../../../server/arcadeGames.ts';

export function CoinflipTable({ room, state }: { room: GameRoomView; state: SoloTablePresence | null }) {
  const { profile, flipCoin, notifyWin } = useClub();
  const [bet, setBet] = useState(room.minBet);
  const [choice, setChoice] = useState<CoinSide>('heads');
  const [flipping, setFlipping] = useState(false);
  const [lastResult, setLastResult] = useState<CoinSide>('heads');
  const [lastOutcome, setLastOutcome] = useState<{ won: boolean; payout: number } | null>(null);
  const [streak, setStreak] = useState(0);
  const [showOthers, setShowOthers] = useState(true);

  if (!profile) return null;

  const otherFlips = showOthers
    ? (state?.lastEvents ?? []).filter((e) => e.playerId !== profile.id && e.coinChoice).slice(0, 6)
    : [];

  const handleFlip = async () => {
    if (flipping || profile.balance < bet) return;
    setFlipping(true);
    setLastOutcome(null);
    playTone(profile.preferences.soundEnabled, 'chip');
    triggerHaptic(profile.preferences.hapticsEnabled, 'medium');

    const res = await flipCoin({ bet, choice });
    if (!res.ok || !res.result) {
      setFlipping(false);
      return;
    }

    setTimeout(() => {
      setFlipping(false);
      setLastResult(res.result!);
      setLastOutcome({ won: Boolean(res.won), payout: res.payout ?? 0 });
      if (res.won && res.payout) {
        setStreak((s) => s + 1);
        playTone(profile.preferences.soundEnabled, 'win');
        triggerHaptic(profile.preferences.hapticsEnabled, 'success');
        notifyWin(
          `Монетка: ${res.result === 'heads' ? 'Орёл' : 'Решка'}!`,
          res.payout,
          `Коэффициент ×${COINFLIP_MULTIPLIER.toFixed(2)} · +${res.payout - bet} чистыми`,
        );
      } else {
        setStreak(0);
        playTone(profile.preferences.soundEnabled, 'lose');
      }
    }, 850);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
      {/* Gold Coin Stage */}
      <div className="lg:col-span-2 table-felt rounded-2xl sm:rounded-[30px] p-3 sm:p-6 text-white overflow-hidden flex flex-col justify-between">
        <FeltSpotlight />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="text-[11px] sm:text-xs font-semibold text-emerald-100/90 flex items-center gap-2">
            <span>Коэффициент ×{COINFLIP_MULTIPLIER.toFixed(2)}</span>
            {streak > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 font-mono-num">
                Серия: {streak}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowOthers((v) => !v)}
            className={`h-7 px-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
              showOthers
                ? 'bg-white/15 border-white/25 text-white'
                : 'bg-black/30 border-white/10 text-emerald-100/60'
            }`}
          >
            {showOthers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span>Игроки</span>
          </button>
        </div>

        {/* Animated Cartoon Gold Coin */}
        <div className="relative z-10 flex flex-col items-center justify-center py-2.5 sm:py-5">
          <div
            className={`w-28 h-28 sm:w-40 sm:h-40 rounded-full flex items-center justify-center transition-transform duration-700 ${
              flipping ? 'animate-spin scale-110' : ''
            }`}
            style={{
              background:
                lastResult === 'heads'
                  ? 'radial-gradient(circle at 30% 30%, #FEF08A, #F59E0B 58%, #92400E 100%)'
                  : 'radial-gradient(circle at 30% 30%, #E0F2FE, #38BDF8 58%, #1E3A8A 100%)',
              boxShadow: '0 14px 28px rgba(0,0,0,0.45), inset 0 0 0 5px rgba(255,255,255,0.35)',
            }}
          >
            <div className="w-22 h-22 sm:w-32 sm:h-32 rounded-full border-2 border-dashed border-black/35 flex flex-col items-center justify-center text-slate-950">
              {lastResult === 'heads' ? (
                <>
                  <Crown className="w-9 h-9 sm:w-12 sm:h-12 fill-amber-100" />
                  <span className="font-display font-black text-xs sm:text-sm mt-0.5">ОРЁЛ</span>
                </>
              ) : (
                <>
                  <Star className="w-9 h-9 sm:w-12 sm:h-12 fill-sky-100" />
                  <span className="font-display font-black text-xs sm:text-sm mt-0.5">РЕШКА</span>
                </>
              )}
            </div>
          </div>

          <div className="mt-2.5 sm:mt-4 min-h-[26px] text-center">
            {lastOutcome ? (
              <span
                className={`px-3 py-1 rounded-xl text-[11px] sm:text-xs font-mono-num font-bold border ${
                  lastOutcome.won
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                }`}
              >
                {lastOutcome.won
                  ? `Угадали! +${lastOutcome.payout} фишек`
                  : `Выпала сторона: ${lastResult === 'heads' ? 'Орёл' : 'Решка'}`}
              </span>
            ) : (
              <span className="text-[11px] sm:text-xs text-emerald-100/75">
                Выберите сторону и подбросьте монетку
              </span>
            )}
          </div>
        </div>

        {/* Other Players' Coin Picks */}
        {otherFlips.length > 0 && (
          <div className="relative z-10 hidden sm:flex flex-wrap gap-1.5 justify-center">
            {otherFlips.slice(0, 4).map((ev) => (
              <span
                key={ev.id}
                className="px-2 py-0.5 rounded-lg bg-sky-400/15 border border-sky-300/25 text-[10px] font-mono-num text-sky-100"
              >
                {ev.initials}: {ev.coinChoice === 'heads' ? 'Орёл' : 'Решка'}{' '}
                {ev.payout > 0 ? `+${ev.payout}` : 'мимо'}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col-reverse lg:flex-col justify-between gap-2.5 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-3">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Сторона монеты</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'heads', label: 'Орёл', Icon: Crown },
                  { id: 'tails', label: 'Решка', Icon: Star },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = choice === id;
                const roomTag = otherFlips.find((e) => e.coinChoice === id);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={flipping}
                    onClick={() => setChoice(id)}
                    className={`min-h-[44px] sm:min-h-[54px] rounded-xl sm:rounded-2xl border p-2 flex items-center justify-center gap-2 font-display font-bold text-xs sm:text-sm cursor-pointer transition-all relative ${
                      active
                        ? 'btn-arcade-white border-transparent'
                        : 'bg-black/[0.04] dark:bg-white/[0.08] border-slate-200 dark:border-white/12'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-amber-400" />
                    <span>{label}</span>
                    {roomTag && (
                      <span className="absolute top-1 right-1.5 text-[9px] font-mono-num opacity-65">
                        {roomTag.initials}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Ставка</div>
            <div className="grid grid-cols-4 gap-1.5 mb-1.5">
              {[50, 100, 250, 500].map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={flipping}
                  onClick={() => setBet(v)}
                  className={`min-h-[34px] sm:min-h-[38px] rounded-xl font-mono-num text-xs font-semibold cursor-pointer ${
                    bet === v
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'bg-black/[0.04] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <input
              type="number"
              min={10}
              max={profile.balance}
              disabled={flipping}
              value={bet}
              onChange={(e) => setBet(Math.max(10, Number(e.target.value) || 10))}
              className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={flipping || profile.balance < bet}
          onClick={handleFlip}
          className="w-full min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-45 font-bold text-xs sm:text-base cursor-pointer"
        >
          {flipping ? 'Монета в воздухе...' : `Подбросить (${bet})`}
        </button>
      </div>
    </div>
  );
}
