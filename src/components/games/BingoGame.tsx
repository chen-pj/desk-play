import React, { useEffect, useMemo, useState } from 'react';
import { Check, Eraser, Shuffle } from 'lucide-react';
import type { BingoState, ClientMessage, PlayerInfo } from '../../shared/types';
import { soundFX } from '../../utils/sound';

interface Props {
  state: BingoState;
  mySlot: 0 | 1;
  players: [PlayerInfo | null, PlayerInfo | null];
  send: (msg: ClientMessage) => void;
  finished: boolean;
}

function createShuffledBoard(): number[] {
  const arr = Array.from({ length: 25 }, (_, i) => i + 1);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const BingoGame: React.FC<Props> = ({ state, mySlot, players, send, finished }) => {
  const oppSlot: 0 | 1 = mySlot === 0 ? 1 : 0;
  const isMyTurn = state.phase === 'playing' && !finished && state.currentTurn === mySlot;

  const [draftBoard, setDraftBoard] = useState<(number | null)[]>(() => createShuffledBoard());
  const [fillMode, setFillMode] = useState<'auto' | 'manual'>('auto');

  const isSetupReady = state.setupReady[mySlot];
  const isOppSetupReady = state.setupReady[oppSlot];

  useEffect(() => {
    if (state.phase === 'setup' && !state.setupReady[mySlot]) {
      // Reset draft cleanly when entering a fresh setup phase
      setDraftBoard(fillMode === 'manual' ? Array(25).fill(null) : createShuffledBoard());
    }
  }, [state.phase]);

  const calledSet = useMemo(() => new Set(state.calledNumbers), [state.calledNumbers]);
  const myWinningCells = useMemo(() => {
    const s = new Set<number>();
    state.myWinningLines.forEach((line) => line.forEach((idx) => s.add(idx)));
    return s;
  }, [state.myWinningLines]);

  useEffect(() => {
    if (state.lastPicked) {
      soundFX.playTap();
    }
  }, [state.lastPicked?.number]);

  const nextAvailableNumber = useMemo(() => {
    const used = new Set(draftBoard.filter((n): n is number => n !== null));
    for (let n = 1; n <= 25; n++) {
      if (!used.has(n)) return n;
    }
    return null;
  }, [draftBoard]);

  const handleSetupCellClick = (idx: number) => {
    if (isSetupReady) return;
    soundFX.playTap();
    setDraftBoard((prev) => {
      const next = [...prev];
      if (next[idx] !== null) {
        next[idx] = null;
        return next;
      }
      const used = new Set(next.filter((n): n is number => n !== null));
      for (let n = 1; n <= 25; n++) {
        if (!used.has(n)) {
          next[idx] = n;
          break;
        }
      }
      return next;
    });
  };

  const fillRemaining = () => {
    soundFX.playTap();
    setDraftBoard((prev) => {
      const used = new Set(prev.filter((n): n is number => n !== null));
      const pool = Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => !used.has(n));
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      let pIdx = 0;
      return prev.map((v) => (v === null ? pool[pIdx++] : v));
    });
  };

  const switchFillMode = (mode: 'auto' | 'manual') => {
    if (isSetupReady) return;
    setFillMode(mode);
    soundFX.playTap();
    if (mode === 'auto') {
      setDraftBoard(createShuffledBoard());
    } else {
      setDraftBoard(Array(25).fill(null));
    }
  };

  const confirmSetup = () => {
    if (nextAvailableNumber !== null || isSetupReady) return;
    soundFX.playScore(false);
    send({ type: 'game:bingo_set_board', board: draftBoard, ready: true });
  };

  const handlePick = (num: number | null) => {
    if (num === null || !isMyTurn || calledSet.has(num)) return;
    soundFX.playTap();
    send({ type: 'game:bingo_pick', number: num });
  };

  // --- SETUP PHASE UI ---
  if (state.phase === 'setup') {
    const filledCount = draftBoard.filter((n) => n !== null).length;

    return (
      <div className="w-full max-w-xl mx-auto flex flex-col gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">第 1 步：佈置你的 5×5 賓果盤</h3>
              <p className="text-xs text-slate-500">
                可選擇自動亂數排盤，或手動點擊空格依序填入 1–25（{isOppSetupReady ? `${players[oppSlot]?.name || '對手'} 已就緒` : '對方填盤中...'}）
              </p>
            </div>

            <div className="flex items-center p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                disabled={isSetupReady}
                onClick={() => switchFillMode('auto')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  fillMode === 'auto' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                自動亂數
              </button>
              <button
                type="button"
                disabled={isSetupReady}
                onClick={() => switchFillMode('manual')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  fillMode === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                手動自填
              </button>
            </div>
          </div>

          {/* Interactive Setup Controls */}
          {!isSetupReady && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-medium tabular-nums">
                {nextAvailableNumber !== null
                  ? `下一個填入數字：${nextAvailableNumber}（已填 ${filledCount}/25）`
                  : '25 個數字皆已填妥'}
              </span>
              <div className="flex items-center gap-2">
                {fillMode === 'auto' ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playTap();
                      setDraftBoard(createShuffledBoard());
                    }}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>重新洗牌</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={fillRemaining}
                      disabled={nextAvailableNumber === null}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>自動補滿剩餘</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playTap();
                        setDraftBoard(Array(25).fill(null));
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>清空</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 5x5 Setup Grid */}
          <div className="grid grid-cols-5 gap-2 sm:gap-2.5 max-w-[380px] w-full mx-auto">
            {draftBoard.map((num, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isSetupReady}
                onClick={() => handleSetupCellClick(idx)}
                className={`aspect-square min-h-[48px] rounded-xl font-display font-bold text-lg tabular-nums flex items-center justify-center border transition-all ${
                  num !== null
                    ? 'bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100 cursor-pointer'
                    : 'bg-slate-50 text-slate-300 border-dashed border-slate-300 hover:border-blue-400 cursor-pointer'
                } ${isSetupReady ? 'opacity-75 cursor-default' : ''}`}
              >
                {num ?? '+'}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={nextAvailableNumber !== null || isSetupReady}
            onClick={confirmSetup}
            className="w-full min-h-[48px] rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isSetupReady ? '已鎖定盤面，等待對方確認...' : '確認盤面，開始對戰'}</span>
          </button>
        </div>
      </div>
    );
  }

  // --- PLAYING PHASE UI ---
  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col gap-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="text-sm font-semibold text-slate-900">
            {finished
              ? '對局已結束'
              : isMyTurn
              ? '輪到你喊出號碼'
              : `等待 ${players[oppSlot]?.name || '對手'} 選號`}
          </div>
          <div className="text-xs text-slate-500">
            {state.lastPicked
              ? `上一手：${players[state.lastPicked.slot]?.name || '玩家'} 喊出 ${state.lastPicked.number}`
              : '點擊你的盤面任一數字（先連成 3 條線獲勝）'}
          </div>
        </div>

        <div className="flex items-center gap-4 text-sm tabular-nums">
          <div className="flex flex-col items-end">
            <span className="text-xs text-slate-500">{players[mySlot]?.name || '你'} 連線</span>
            <span className="font-bold text-blue-600 text-lg">
              {state.lines[mySlot]} / {state.targetLines}
            </span>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div className="flex flex-col items-end">
            <span className="text-xs text-slate-500">{players[oppSlot]?.name || '對手'} 連線</span>
            <span className="font-bold text-orange-600 text-lg">
              {state.lines[oppSlot]} / {state.targetLines}
            </span>
          </div>
          {!finished && (
            <>
              <div className="h-8 w-px bg-slate-200" />
              <span
                className={`font-mono font-bold text-lg ${
                  state.turnTimeLeft <= 5 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {state.turnTimeLeft}s
              </span>
            </>
          )}
        </div>
      </div>

      <div className={`grid gap-4 ${finished && state.opponentBoard ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-800">你的 5×5 賓果盤</span>
            <span className="tabular-nums">已標記 {state.markedCounts[mySlot]} / 25</span>
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-2.5 max-w-[400px] w-full mx-auto">
            {state.myBoard.map((num, idx) => {
              const marked = num !== null && calledSet.has(num);
              const inWinLine = myWinningCells.has(idx);
              const isLast = num !== null && state.lastPicked?.number === num;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!isMyTurn || marked || num === null}
                  onClick={() => handlePick(num)}
                  className={`aspect-square min-h-[48px] rounded-xl font-display font-bold text-lg sm:text-xl tabular-nums flex items-center justify-center border transition-all select-none ${
                    inWinLine
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : marked
                      ? 'bg-blue-600 text-white border-blue-700'
                      : isMyTurn
                      ? 'bg-slate-50 hover:bg-blue-50 text-slate-900 border-slate-200 hover:border-blue-400 active:scale-95 cursor-pointer'
                      : 'bg-slate-50 text-slate-700 border-slate-200 cursor-default'
                  } ${isLast ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        </div>

        {finished && state.opponentBoard && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-800">
                {players[oppSlot]?.name || '對手'} 的賓果盤
              </span>
              <span className="tabular-nums">連線 {state.lines[oppSlot]} 條</span>
            </div>
            <div className="grid grid-cols-5 gap-2 max-w-[400px] w-full mx-auto">
              {state.opponentBoard.map((num, idx) => {
                const marked = num !== null && calledSet.has(num);
                const oppWin = state.opponentWinningLines?.some((l) => l.includes(idx));
                return (
                  <div
                    key={idx}
                    className={`aspect-square rounded-xl font-display font-bold text-base tabular-nums flex items-center justify-center border ${
                      oppWin
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : marked
                        ? 'bg-orange-500 text-white border-orange-600'
                        : 'bg-slate-50 text-slate-400 border-slate-200'
                    }`}
                  >
                    {num}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 mr-1">已開出號碼：</span>
        {state.calledNumbers.length === 0 ? (
          <span className="text-xs text-slate-400">尚未開出</span>
        ) : (
          <div className="flex flex-wrap gap-1.5 text-xs font-mono tabular-nums text-slate-700">
            {state.calledNumbers.map((n, i) => (
              <span key={n}>
                {n}
                {i < state.calledNumbers.length - 1 ? ' ·' : ''}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
