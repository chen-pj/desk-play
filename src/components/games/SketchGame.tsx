import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, RotateCcw, Send, Trash2 } from 'lucide-react';
import type { ClientMessage, DrawPoint, DrawStroke, PlayerInfo, SketchState } from '../../shared/types';
import type { SketchDeltaHandlers } from '../../hooks/useMultiplayerSocket';
import { soundFX } from '../../utils/sound';

interface Props {
  state: SketchState;
  mySlot: 0 | 1;
  players: [PlayerInfo | null, PlayerInfo | null];
  send: (msg: ClientMessage) => void;
  registerSketchHandlers: (handlers: SketchDeltaHandlers | null) => void;
}

const CANVAS_W = 600;
const CANVAS_H = 420;
const COLORS = ['#0F172A', '#2563EB', '#DC2626', '#059669', '#D97706', '#FFFFFF'];
const SIZES = [4, 8, 16];

export const SketchGame: React.FC<Props> = ({
  state,
  mySlot,
  players,
  send,
  registerSketchHandlers,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<DrawStroke[]>([]);
  const activeStrokeRef = useRef<DrawStroke | null>(null);

  const [penColor, setPenColor] = useState('#0F172A');
  const [penSize, setPenSize] = useState(4);
  const [guessText, setGuessText] = useState('');

  const isDrawer = mySlot === state.drawerSlot;
  const oppSlot: 0 | 1 = mySlot === 0 ? 1 : 0;

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const drawOne = (s: DrawStroke) => {
      if (s.points.length === 0) return;
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (s.points.length === 1) {
        ctx.beginPath();
        ctx.arc(s.points[0].x, s.points[0].y, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
    };

    for (const st of strokesRef.current) drawOne(st);
    if (activeStrokeRef.current) drawOne(activeStrokeRef.current);
  }, []);

  // Sync strokes when round changes or snapshot brings strokes
  useEffect(() => {
    if (!activeStrokeRef.current) {
      strokesRef.current = [...state.strokes];
      redrawCanvas();
    }
  }, [state.round, state.phase, state.strokes, redrawCanvas]);

  // Register live stroke delta handlers for Guesser
  useEffect(() => {
    registerSketchHandlers({
      onStroke: (stroke) => {
        const existingIdx = strokesRef.current.findIndex((s) => s.id === stroke.id);
        if (existingIdx >= 0) {
          strokesRef.current[existingIdx] = stroke;
        } else {
          strokesRef.current.push(stroke);
        }
        redrawCanvas();
      },
      onUndo: () => {
        strokesRef.current.pop();
        redrawCanvas();
      },
      onClear: () => {
        strokesRef.current = [];
        redrawCanvas();
      },
    });
    return () => registerSketchHandlers(null);
  }, [registerSketchHandlers, redrawCanvas]);

  useEffect(() => {
    if (state.phase === 'round_end' && state.roundWinnerSlot !== null) {
      soundFX.playScore(true);
    }
  }, [state.phase, state.roundWinnerSlot]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): DrawPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * CANVAS_W),
      y: Math.round(((e.clientY - rect.top) / rect.height) * CANVAS_H),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || state.phase !== 'drawing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    activeStrokeRef.current = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      color: penColor,
      size: penSize,
      points: [pt],
    };
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || state.phase !== 'drawing' || !activeStrokeRef.current) return;
    const pt = getPoint(e);
    const pts = activeStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return;
    pts.push(pt);
    redrawCanvas();
  };

  const finishStroke = () => {
    if (!activeStrokeRef.current) return;
    const stroke = activeStrokeRef.current;
    activeStrokeRef.current = null;
    strokesRef.current.push(stroke);
    redrawCanvas();
    send({ type: 'game:sketch_stroke', stroke });
  };

  const handleUndo = () => {
    if (!isDrawer || state.phase !== 'drawing') return;
    strokesRef.current.pop();
    redrawCanvas();
    send({ type: 'game:sketch_undo' });
  };

  const handleClear = () => {
    if (!isDrawer || state.phase !== 'drawing') return;
    strokesRef.current = [];
    redrawCanvas();
    send({ type: 'game:sketch_clear' });
  };

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = guessText.trim();
    if (!val || isDrawer || state.phase !== 'drawing') return;
    send({ type: 'game:sketch_guess', text: val });
    setGuessText('');
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-3">
      {/* Top Info Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-semibold text-slate-900 tabular-nums">
            第 {state.round} / {state.totalRounds} 回合
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-slate-600">
            {isDrawer ? '你負責作畫' : `${players[state.drawerSlot]?.name || '對手'} 作畫中`}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-sm font-medium text-slate-700 tabular-nums">
            <span>{players[mySlot]?.name || '你'}: </span>
            <strong className="text-blue-600">{state.scores[mySlot]}</strong>
            <span className="mx-2 text-slate-300">/</span>
            <span>{players[oppSlot]?.name || '對手'}: </span>
            <strong className="text-orange-600">{state.scores[oppSlot]}</strong>
          </div>
          <span
            className={`font-mono font-bold text-lg tabular-nums ${
              state.timeLeft <= 10 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {state.timeLeft}s
          </span>
        </div>
      </div>

      {/* Word Prompt Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        {state.phase === 'choosing' ? (
          <span className="text-sm font-medium text-slate-700">
            {isDrawer ? '請選擇一個要畫的題目：' : '畫家正在挑選題目中...'}
          </span>
        ) : state.phase === 'drawing' ? (
          isDrawer ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">你的題目 ({state.wordCategory})</span>
              <span className="text-xl font-bold text-slate-900 tracking-wide">{state.secretWord}</span>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">提示 ({state.wordCategory} · {state.wordLength} 字)</span>
              <span className="text-xl font-bold text-blue-600 tracking-widest font-mono">
                {state.hintText}
              </span>
            </div>
          )
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600">
              {state.roundWinnerSlot !== null
                ? `${players[state.roundWinnerSlot]?.name || '猜題者'} 答對了！`
                : '時間到，本回合無人猜中'}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-base font-bold text-emerald-700">
              正確答案：{state.revealedWord}
            </span>
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Canvas Zone */}
        <div className="lg:col-span-2 flex flex-col gap-2">
          <div className="relative bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className={`w-full aspect-[600/420] block touch-none ${
                isDrawer && state.phase === 'drawing' ? 'cursor-crosshair' : 'cursor-default'
              }`}
            />

            {/* Choosing Word Overlay for Drawer */}
            {state.phase === 'choosing' && isDrawer && state.wordChoices && (
              <div className="absolute inset-0 bg-slate-900/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 gap-4">
                <h3 className="text-lg font-bold text-white">挑選本回合畫題</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-lg">
                  {state.wordChoices.map((choice) => (
                    <button
                      key={choice.word}
                      type="button"
                      onClick={() => {
                        soundFX.playTap();
                        send({ type: 'game:sketch_choose', word: choice.word });
                      }}
                      className="min-h-[68px] bg-white hover:bg-blue-50 border border-slate-200 rounded-xl p-3 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <span className="text-base font-bold text-slate-900">{choice.word}</span>
                      <span className="text-xs text-slate-500">{choice.category}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Drawing Toolbar (Only for Drawer while drawing) */}
          {isDrawer && state.phase === 'drawing' && (
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {COLORS.map((col) => {
                  const isEraser = col === '#FFFFFF';
                  const active = penColor === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setPenColor(col)}
                      aria-label={isEraser ? '橡皮擦' : `顏色 ${col}`}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-transform cursor-pointer ${
                        active ? 'border-blue-600 scale-105 ring-2 ring-blue-200' : 'border-slate-200'
                      }`}
                      style={{ backgroundColor: col }}
                    >
                      {isEraser && <Eraser className="w-4 h-4 text-slate-600" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                {SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPenSize(sz)}
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                      penSize === sz ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200'
                    }`}
                  >
                    <span
                      className="rounded-full bg-current"
                      style={{ width: Math.min(14, sz + 2), height: Math.min(14, sz + 2) }}
                    />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleUndo}
                  className="h-9 px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1 text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>復原</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="h-9 px-3 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 flex items-center gap-1 text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>清空</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Guesses Feed + Input */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 h-full min-h-[260px]">
          <h4 className="text-sm font-semibold text-slate-900">猜題紀錄</h4>
          <div className="flex-1 flex flex-col gap-1.5 overflow-y-auto max-h-[260px] pr-1">
            {state.guesses.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                {isDrawer ? '等待同事猜題中...' : '看圖猜出題目並送出答案！'}
              </p>
            ) : (
              state.guesses.map((g) => (
                <div
                  key={g.id}
                  className={`text-sm px-3 py-1.5 rounded-lg ${
                    g.correct ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="text-xs text-slate-500 mr-1.5">{g.name}:</span>
                  <span>{g.text}</span>
                </div>
              ))
            )}
          </div>

          {!isDrawer && (
            <form onSubmit={handleGuessSubmit} className="flex gap-2">
              <input
                type="text"
                value={guessText}
                onChange={(e) => setGuessText(e.target.value)}
                disabled={state.phase !== 'drawing'}
                placeholder="輸入你的答案..."
                className="flex-1 min-w-0 h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-600 disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={state.phase !== 'drawing' || !guessText.trim()}
                className="h-11 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>送出</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
