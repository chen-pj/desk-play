import React, { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import type { ClientMessage, GomokuState, PlayerInfo } from '../../shared/types';
import { soundFX } from '../../utils/sound';

interface Props {
  state: GomokuState;
  mySlot: 0 | 1;
  players: [PlayerInfo | null, PlayerInfo | null];
  send: (msg: ClientMessage) => void;
  finished: boolean;
}

const SIZE = 15;
const STAR_POINTS = new Set([
  3 * SIZE + 3,
  3 * SIZE + 11,
  7 * SIZE + 7,
  11 * SIZE + 3,
  11 * SIZE + 11,
]);

export const GomokuGame: React.FC<Props> = ({ state, mySlot, players, send, finished }) => {
  const [confirmMode, setConfirmMode] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches : false
  );
  const [pendingIdx, setPendingIdx] = useState<number | null>(null);

  const oppSlot: 0 | 1 = mySlot === 0 ? 1 : 0;
  const isMyTurn = !finished && state.currentTurn === mySlot;
  const winSet = useMemo(() => new Set(state.winningCells), [state.winningCells]);

  useEffect(() => {
    setPendingIdx(null);
    if (state.lastMove !== null) {
      soundFX.playStone();
    }
  }, [state.lastMove]);

  const placeStone = (idx: number) => {
    if (!isMyTurn || state.board[idx] !== null) return;
    if (confirmMode) {
      if (pendingIdx === idx) {
        setPendingIdx(null);
        send({ type: 'game:gomoku_move', index: idx });
      } else {
        setPendingIdx(idx);
      }
      return;
    }
    send({ type: 'game:gomoku_move', index: idx });
  };

  const confirmPending = () => {
    if (pendingIdx === null || !isMyTurn) return;
    const target = pendingIdx;
    setPendingIdx(null);
    send({ type: 'game:gomoku_move', index: target });
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-3">
      {/* Status & Turn Header */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-4 h-4 rounded-full border ${
              state.currentTurn === 0
                ? 'bg-slate-900 border-slate-900'
                : 'bg-white border-slate-400'
            }`}
          />
          <div className="text-sm font-semibold text-slate-900">
            {finished
              ? '棋局結束'
              : isMyTurn
              ? `輪到你落子 (${mySlot === 0 ? '黑棋' : '白棋'})`
              : `等待 ${players[oppSlot]?.name || '對手'} 落子 (${oppSlot === 0 ? '黑棋' : '白棋'})`}
          </div>
          <span className="text-slate-300">·</span>
          <span className="text-xs text-slate-500 tabular-nums">第 {state.moveCount} 手</span>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none min-h-[36px]">
          <input
            type="checkbox"
            checked={confirmMode}
            onChange={(e) => {
              setConfirmMode(e.target.checked);
              setPendingIdx(null);
            }}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>落子前二次確認（防誤觸）</span>
        </label>
      </div>

      {/* Kaya Wood 15x15 Board */}
      <div className="bg-[#DFB473] border border-[#B98B48] rounded-2xl p-2.5 sm:p-4 shadow-sm select-none">
        <div className="relative w-full aspect-square max-w-[540px] mx-auto">
          {/* SVG Grid Lines & Star Points */}
          <svg
            viewBox="0 0 150 150"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {Array.from({ length: SIZE }, (_, i) => {
              const pos = 5 + i * 10;
              return (
                <React.Fragment key={i}>
                  <line x1={5} y1={pos} x2={145} y2={pos} stroke="#5C4018" strokeWidth="0.45" />
                  <line x1={pos} y1={5} x2={pos} y2={145} stroke="#5C4018" strokeWidth="0.45" />
                </React.Fragment>
              );
            })}
            {Array.from(STAR_POINTS).map((idx) => {
              const r = Math.floor(idx / SIZE);
              const c = idx % SIZE;
              return (
                <circle
                  key={idx}
                  cx={5 + c * 10}
                  cy={5 + r * 10}
                  r={1.1}
                  fill="#432C0D"
                />
              );
            })}
          </svg>

          {/* Interactive 15x15 Hitbox Grid */}
          <div className="relative grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))] w-full h-full">
            {state.board.map((cell, idx) => {
              const isLast = state.lastMove === idx;
              const isWin = winSet.has(idx);
              const isPending = pendingIdx === idx;
              const canPlace = isMyTurn && cell === null;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canPlace}
                  onClick={() => placeStone(idx)}
                  aria-label={`行 ${Math.floor(idx / SIZE) + 1} 列 ${(idx % SIZE) + 1}`}
                  className={`relative flex items-center justify-center p-0 border-0 bg-transparent ${
                    canPlace ? 'cursor-pointer group' : 'cursor-default'
                  }`}
                >
                  {/* Hover Ghost Stone on Desktop */}
                  {canPlace && !isPending && (
                    <span
                      className={`hidden sm:block w-[74%] h-[74%] rounded-full opacity-0 group-hover:opacity-45 transition-opacity ${
                        mySlot === 0 ? 'bg-slate-900' : 'bg-white border border-slate-400'
                      }`}
                    />
                  )}

                  {/* Pending Touch Preview */}
                  {isPending && (
                    <span
                      className={`w-[80%] h-[80%] rounded-full ring-2 ring-blue-600 animate-pulse ${
                        mySlot === 0 ? 'bg-slate-900/75' : 'bg-white/85 border border-slate-400'
                      }`}
                    />
                  )}

                  {/* Placed Stone */}
                  {cell !== null && (
                    <span
                      className={`w-[82%] h-[82%] rounded-full shadow-sm relative flex items-center justify-center ${
                        cell === 0
                          ? 'bg-gradient-to-br from-slate-700 via-slate-900 to-black'
                          : 'bg-gradient-to-br from-white via-slate-50 to-slate-200 border border-slate-300'
                      } ${isWin ? 'ring-2 ring-emerald-500 ring-offset-1' : ''}`}
                    >
                      {isLast && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            cell === 0 ? 'bg-orange-400' : 'bg-blue-600'
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Confirmation Action Bar */}
      {confirmMode && pendingIdx !== null && isMyTurn && (
        <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
          <span className="text-sm text-slate-700 tabular-nums">
            預選位置：第 {Math.floor(pendingIdx / SIZE) + 1} 行・第 {(pendingIdx % SIZE) + 1} 列
          </span>
          <button
            type="button"
            onClick={confirmPending}
            className="min-h-[44px] px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>確認落子</span>
          </button>
        </div>
      )}
    </div>
  );
};
