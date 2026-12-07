import React, { useMemo, useState } from 'react';
import { Bomb, Eye, EyeOff, Gem } from 'lucide-react';
import type { GameRoomView, SoloTablePresence } from '../../types/club.ts';
import { useClub } from '../../context/ClubContext.tsx';
import { playTone } from '../../lib/sound.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { ChipStack, FeltSpotlight } from '../TableDecor.tsx';

export function MinesTable({ room, state }: { room: GameRoomView; state: SoloTablePresence | null }) {
  const { profile, startMines, revealMine, cashoutMines } = useClub();
  const [bet, setBet] = useState(room.minBet);
  const [minesCount, setMinesCount] = useState<3 | 5 | 10>(5);
  const [showOthers, setShowOthers] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [mines, setMines] = useState<number[]>([]);
  const [status, setStatus] = useState<'idle' | 'active' | 'lost' | 'won'>('idle');
  const [multiplier, setMultiplier] = useState(1.0);
  const [payout, setPayout] = useState(0);
  const [busy, setBusy] = useState(false);

  const otherTileMarks = useMemo(() => {
    const map = new Map<number, string>();
    if (!showOthers || !state?.lastEvents || !profile) return map;
    for (const ev of state.lastEvents.slice(0, 4)) {
      if (ev.playerId === profile.id || !ev.tiles) continue;
      for (const t of ev.tiles) {
        if (!map.has(t)) {
          map.set(t, ev.initials);
        }
      }
    }
    return map;
  }, [profile, showOthers, state?.lastEvents]);

  if (!profile) return null;

  const handleStart = async () => {
    if (busy || profile.balance < bet) return;
    setBusy(true);
    playTone(profile.preferences.soundEnabled, 'chip');
    const res = await startMines({ bet, minesCount });
    setBusy(false);
    if (res.ok && res.sessionId) {
      setSessionId(res.sessionId);
      setRevealed([]);
      setMines([]);
      setStatus('active');
      setMultiplier(1.0);
      setPayout(0);
    }
  };

  const handleTile = async (idx: number) => {
    if (status !== 'active' || !sessionId || revealed.includes(idx) || busy) return;
    setBusy(true);
    const res = await revealMine(sessionId, idx);
    setBusy(false);
    if (!res.ok) return;

    if (res.hitMine) {
      setMines(res.mines ?? [idx]);
      setStatus('lost');
      setMultiplier(0);
      playTone(profile.preferences.soundEnabled, 'lose');
      triggerHaptic(profile.preferences.hapticsEnabled, 'error');
    } else {
      setRevealed(res.revealed ?? [...revealed, idx]);
      setMultiplier(res.multiplier ?? multiplier);
      if (res.autoCashedOut) {
        setMines(res.mines ?? []);
        setPayout(res.payout ?? 0);
        setStatus('won');
        playTone(profile.preferences.soundEnabled, 'win');
        triggerHaptic(profile.preferences.hapticsEnabled, 'success');
      } else {
        playTone(profile.preferences.soundEnabled, 'tap');
        triggerHaptic(profile.preferences.hapticsEnabled, 'light');
      }
    }
  };

  const handleCashout = async () => {
    if (status !== 'active' || !sessionId || revealed.length === 0 || busy) return;
    setBusy(true);
    const res = await cashoutMines(sessionId);
    setBusy(false);
    if (res.ok) {
      setMines(res.mines ?? []);
      setPayout(res.payout ?? 0);
      setStatus('won');
      playTone(profile.preferences.soundEnabled, 'win');
      triggerHaptic(profile.preferences.hapticsEnabled, 'success');
    }
  };

  const currentReturn = Math.round(bet * multiplier);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
      {/* 5x5 Arcade Tile Board */}
      <div className="lg:col-span-2 table-felt-indigo rounded-2xl sm:rounded-[30px] p-2.5 sm:p-5 text-white overflow-hidden flex flex-col items-center justify-center">
        <FeltSpotlight />
        <div className="relative z-10 w-full flex flex-col items-center">
          <div className="w-full max-w-[265px] sm:max-w-[360px] flex items-center justify-between gap-2 text-[11px] sm:text-xs text-indigo-100/85 mb-2">
            <span>Минёр · {minesCount} мин</span>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1 font-mono-num font-bold text-xs sm:text-sm text-amber-300">
                <ChipStack amount={status === 'active' ? currentReturn : payout || bet} size="sm" />
                <span>
                  {status === 'lost'
                    ? 'Мина!'
                    : status === 'won'
                    ? `+${payout}`
                    : `×${multiplier.toFixed(2)} (${currentReturn})`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowOthers((v) => !v)}
                title={showOthers ? 'Скрыть выбор других игроков' : 'Показать выбор других игроков'}
                className={`h-7 px-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  showOthers
                    ? 'bg-white/15 border-white/25 text-white'
                    : 'bg-black/30 border-white/10 text-indigo-200/60'
                }`}
              >
                {showOthers ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span className="hidden sm:inline">Игроки</span>
              </button>
            </div>
          </div>

          <div className="w-full max-w-[265px] sm:max-w-[360px] p-2 sm:p-3 rounded-2xl sm:rounded-[24px] bg-black/35 border border-amber-300/25 shadow-[inset_0_2px_18px_rgba(0,0,0,0.45)]">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {Array.from({ length: 25 }).map((_, idx) => {
                const isSafe = revealed.includes(idx);
                const isMine = mines.includes(idx);
                const clickable = status === 'active' && !isSafe;
                const otherMark = showOthers ? otherTileMarks.get(idx) : undefined;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!clickable}
                    onClick={() => handleTile(idx)}
                    className={`relative aspect-square min-h-[38px] sm:min-h-[46px] rounded-xl sm:rounded-2xl border-2 flex items-center justify-center transition-all duration-150 ${
                      isMine
                        ? 'bg-gradient-to-br from-rose-500 to-red-600 border-rose-300 text-white shadow-[0_3px_0_#9F1239]'
                        : isSafe
                        ? 'bg-gradient-to-br from-cyan-400 to-emerald-500 border-cyan-200 text-slate-950 shadow-[0_3px_0_#047857]'
                        : clickable
                        ? 'bg-indigo-500/35 hover:bg-indigo-400/45 border-indigo-300/35 shadow-[0_3px_0_rgba(15,23,42,0.65)] hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer'
                        : 'bg-black/30 border-white/10 opacity-75'
                    }`}
                  >
                    {otherMark && !isMine && !isSafe && (
                      <span className="absolute top-0.5 left-0.5 px-1 rounded bg-sky-400/25 border border-sky-300/35 text-[8px] font-bold text-sky-100/80 leading-tight pointer-events-none">
                        {otherMark}
                      </span>
                    )}
                    {isMine ? (
                      <Bomb className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow" />
                    ) : isSafe ? (
                      <Gem className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow" />
                    ) : (
                      <Gem className="w-3 h-3 sm:w-4 sm:h-4 text-indigo-200/20" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden sm:block mt-2.5 pointer-events-none select-none text-[10px] tracking-[0.22em] uppercase font-display font-bold text-white/16">
            LowRisk · Сейф
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-3 sm:p-5 flex flex-col-reverse lg:flex-col justify-between gap-2.5 sm:gap-4">
        <div className="space-y-2.5 sm:space-y-4">
          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Ставка</div>
            <div className="grid grid-cols-4 gap-1.5 mb-1.5">
              {[50, 100, 250, 500].map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={status === 'active'}
                  onClick={() => setBet(v)}
                  className={`min-h-[34px] sm:min-h-[38px] rounded-xl font-mono-num text-xs font-semibold cursor-pointer disabled:opacity-50 ${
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
              disabled={status === 'active'}
              min={10}
              max={profile.balance}
              value={bet}
              onChange={(e) => setBet(Math.max(10, Number(e.target.value) || 10))}
              className="w-full min-h-[38px] sm:min-h-[42px] rounded-xl px-3 bg-black/[0.04] dark:bg-white/[0.06] border border-slate-200 dark:border-white/12 font-mono-num text-xs sm:text-sm disabled:opacity-50"
            />
          </div>

          <div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Количество мин</div>
            <div className="grid grid-cols-3 gap-1.5">
              {([3, 5, 10] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={status === 'active'}
                  onClick={() => setMinesCount(m)}
                  className={`min-h-[34px] sm:min-h-[40px] rounded-xl font-mono-num text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                    minesCount === m
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                      : 'bg-black/[0.04] dark:bg-white/[0.08] border border-transparent dark:border-white/10'
                  }`}
                >
                  {m} мин
                </button>
              ))}
            </div>
          </div>

          <div className="hidden sm:block rounded-2xl p-3.5 bg-black/[0.03] dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Открыто кристаллов</span>
              <span className="font-mono-num font-semibold">{revealed.length} / {25 - minesCount}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              <span>Текущий выигрыш</span>
              <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                {status === 'active' ? currentReturn : payout}
              </span>
            </div>
          </div>
        </div>

        {status === 'active' ? (
          <button
            type="button"
            disabled={revealed.length === 0 || busy}
            onClick={handleCashout}
            className="w-full min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-40 font-bold text-xs sm:text-sm font-mono-num cursor-pointer"
          >
            Забрать {currentReturn} фишек
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || profile.balance < bet}
            onClick={handleStart}
            className="w-full min-h-[46px] sm:min-h-[52px] rounded-2xl btn-arcade-white disabled:opacity-40 font-bold text-xs sm:text-sm cursor-pointer"
          >
            Начать раунд ({bet})
          </button>
        )}
      </div>
    </div>
  );
}
