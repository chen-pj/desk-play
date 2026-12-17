import React, { useEffect, useMemo } from 'react';
import type { BingoState, ClientMessage, PlayerInfo } from '../../shared/types';
import { soundFX } from '../../utils/sound';

interface Props {
  state: BingoState;
  mySlot: 0 | 1;
  players: [PlayerInfo | null, PlayerInfo | null];
  send: (msg: ClientMessage) => void;
  finished: boolean;
}

export const BingoGame: React.FC<Props> = ({ state, mySlot, players, send, finished }) => {
  const oppSlot: 0 | 1 = mySlot === 0 ? 1 : 0;
  const isMyTurn = !finished && state.currentTurn === mySlot;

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

  const handlePick = (num: number) => {
    if (!isMyTurn || calledSet.has(num)) return;
    soundFX.playTap();
    send({ type: 'game:bingo_pick', number: num });
  };

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col gap-4">
      {/* Turn & Lines Header */}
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

      {/* Main 5x5 Board + Optional Opponent Reveal */}
      <div className={`grid gap-4 ${finished && state.opponentBoard ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-800">你的 5×5 賓果盤</span>
            <span className="tabular-nums">已標記 {state.markedCounts[mySlot]} / 25</span>
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-2.5 max-w-[400px] w-full mx-auto">
            {state.myBoard.map((num, idx) => {
              const marked = calledSet.has(num);
              const inWinLine = myWinningCells.has(idx);
              const isLast = state.lastPicked?.number === num;

              return (
                <button
                  key={num}
                  type="button"
                  disabled={!isMyTurn || marked}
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

        {/* Opponent Board Revealed After Match */}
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
                const marked = calledSet.has(num);
                const oppWin = state.opponentWinningLines?.some((l) => l.includes(idx));
                return (
                  <div
                    key={num}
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

      {/* Called History Strip */}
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
