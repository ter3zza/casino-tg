import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { DicePick, GameRoomView, SoloTablePresence } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { DICE_MULTIPLIERS } from '../../../server/arcadeGames.ts';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { FeltSpotlight } from '../TableDecor.tsx';

export function CartoonDie({
  value,
  rolling,
  tone = 'ivory',
  size = 'lg',
}: {
  value: number;
  rolling?: boolean;
  tone?: 'ivory' | 'crimson' | 'sky';
  size?: 'md' | 'lg';
}) {
  const pipMap: Record<number, Array<[number, number]>> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
  };
  const pips = pipMap[value] ?? pipMap[1];
  const bg = tone === 'crimson' ? '#F43F5E' : tone === 'sky' ? '#0EA5E9' : '#F8FAFC';
  const stroke = tone === 'crimson' ? '#FFE4E6' : tone === 'sky' ? '#BAE6FD' : '#FBBF24';
  const pipColor = tone === 'ivory' ? '#0F172A' : '#FFFFFF';
  const dim = size === 'md' ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-16 h-16 sm:w-22 sm:h-22';

  return (
    <div className={`${dim} ${rolling ? 'animate-dice-tumble' : 'transition-transform duration-200'}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]">
        <rect x="4" y="4" width="92" height="92" rx="22" fill={bg} stroke={stroke} strokeWidth="5" />
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="8.5" fill={pipColor} />
        ))}
      </svg>
    </div>
  );
}

const PICK_OPTIONS: Array<{ id: DicePick; label: string; hint: string }> = [
  { id: 'under7', label: 'Меньше 7', hint: 'Сумма 2–6' },
  { id: 'seven', label: 'Ровно 7', hint: 'Сумма 7' },
  { id: 'over7', label: 'Больше 7', hint: 'Сумма 8–12' },
  { id: 'double', label: 'Дубль', hint: 'Одинаковые' },
];

export function DiceTable({ room, state }: { room: GameRoomView; state: SoloTablePresence | null }) {
  const { profile, rollDice, notifyWin } = useClub();
  const [bet, setBet] = useState(room.minBet);
  const [pick, setPick] = useState<DicePick>('over7');
  const [dice, setDice] = useState<[number, number]>([4, 5]);
  const [rolling, setRolling] = useState(false);
  const [showOthers, setShowOthers] = useState(true);
  const [lastOutcome, setLastOutcome] = useState<{ sum: number; won: boolean; payout: number } | null>(null);

  if (!profile) return null;

  const otherRolls = showOthers
    ? (state?.lastEvents ?? []).filter((e) => e.playerId !== profile.id && e.dicePick).slice(0, 6)
    : [];

  const handleRoll = async () => {
    if (rolling || profile.balance < bet) return;
    setRolling(true);
    setLastOutcome(null);
    playTone(profile.preferences.soundEnabled, 'chip');
    triggerHaptic(profile.preferences.hapticsEnabled, 'medium');

    const res = await rollDice({ bet, pick });
    if (!res.ok || !res.dice) {
      setRolling(false);
      return;
    }

    setTimeout(() => {
      setRolling(false);
      setDice(res.dice!);
      const payout = res.payout ?? 0;
      const won = Boolean(res.won);
      setLastOutcome({ sum: res.sum ?? res.dice![0] + res.dice![1], won, payout });
      if (won && payout > 0) {
        playTone(profile.preferences.soundEnabled, 'win');
        triggerHaptic(profile.preferences.hapticsEnabled, 'success');
        notifyWin(
          `Кости: ${res.dice![0]} + ${res.dice![1]} = ${res.sum}`,
          payout,
          `Множитель ×${res.multiplier} · +${payout - bet} чистыми`,
        );
      } else {
        playTone(profile.preferences.soundEnabled, 'lose');
      }
    }, 650);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
      {/* Dice Arena */}
      <div className="lg:col-span-2 table-felt-crimson rounded-2xl sm:rounded-[30px] p-3 sm:p-6 text-white overflow-hidden flex flex-col justify-between">
        <FeltSpotlight />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="text-[11px] sm:text-xs font-semibold text-rose-100/90">
            Два кубика 2d6 · до ×{Math.max(...Object.values(DICE_MULTIPLIERS))}
          </div>
          <button
            type="button"
            onClick={() => setShowOthers((v) => !v)}
            className={`h-7 px-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
              showOthers
                ? 'bg-white/15 border-white/25 text-white'
                : 'bg-black/30 border-white/10 text-rose-100/60'
            }`}
          >
            {showOthers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span>Игроки</span>
          </button>
        </div>

        {/* Rolling Dice Stage */}
        <div className="relative z-10 flex flex-col items-center justify-center py-3 sm:py-6">
          <div className="flex items-center gap-4 sm:gap-8">
            <CartoonDie value={dice[0]} rolling={rolling} tone="ivory" />
            <CartoonDie value={dice[1]} rolling={rolling} tone="crimson" />
          </div>

          <div className="mt-3 sm:mt-5 min-h-[26px] text-center">
            {lastOutcome ? (
              <span
                className={`px-3 py-1 rounded-xl text-[11px] sm:text-sm font-mono-num font-bold border ${
                  lastOutcome.won
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-black/30 border-white/15 text-rose-100'
                }`}
              >
                Сумма: {lastOutcome.sum} ·{' '}
                {lastOutcome.won ? `Победа +${lastOutcome.payout} фишек!` : 'Не совпало'}
              </span>
            ) : (
              <span className="text-[11px] sm:text-xs text-rose-100/75">
                Сумма сейчас: {dice[0] + dice[1]} · Выберите исход
              </span>
            )}
          </div>
        </div>

        {otherRolls.length > 0 && (
          <div className="relative z-10 hidden sm:flex flex-wrap gap-1.5 justify-center">
            {otherRolls.slice(0, 4).map((ev) => (
              <span
                key={ev.id}
                className="px-2 py-0.5 rounded-lg bg-sky-400/15 border border-sky-300/25 text-[10px] font-mono-num text-sky-100"
              >
                {ev.initials}: {ev.diceValues?.join('+')} {ev.payout > 0 ? `+${ev.payout}` : 'мимо'}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col-reverse lg:flex-col justify-between gap-2.5 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-3">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Исход</div>
            <div className="grid grid-cols-2 gap-1.5">
              {PICK_OPTIONS.map((opt) => {
                const active = pick === opt.id;
                const otherBadge = otherRolls.find((e) => e.dicePick === opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={rolling}
                    onClick={() => setPick(opt.id)}
                    className={`min-h-[44px] sm:min-h-[54px] rounded-xl border p-1.5 sm:p-2 text-left cursor-pointer transition-all relative ${
                      active
                        ? 'btn-arcade-white border-transparent'
                        : 'bg-black/[0.04] dark:bg-white/[0.08] border-slate-200 dark:border-white/12'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold">
                      <span>{opt.label}</span>
                      <span className="font-mono-num text-emerald-500 dark:text-emerald-400">
                        ×{DICE_MULTIPLIERS[opt.id]}
                      </span>
                    </div>
                    <div className="text-[10px] opacity-70 mt-0.5">{opt.hint}</div>
                    {otherBadge && (
                      <span className="absolute bottom-1 right-1.5 text-[9px] font-mono-num opacity-65">
                        {otherBadge.initials}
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
                  disabled={rolling}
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
              disabled={rolling}
              value={bet}
              onChange={(e) => setBet(Math.max(10, Number(e.target.value) || 10))}
              className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={rolling || profile.balance < bet}
          onClick={handleRoll}
          className="w-full min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-45 font-bold text-xs sm:text-base cursor-pointer"
        >
          {rolling ? 'Кубики летят...' : `Бросить кости (${bet})`}
        </button>
      </div>
    </div>
  );
}
