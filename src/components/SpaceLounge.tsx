import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Move, PenTool, Trash2 } from 'lucide-react';
import { AvatarPortrait } from '../shared/avatars';
import type { ClientMessage, DrawPoint, DrawStroke, PlayerInfo, SpaceState } from '../shared/types';
import type { SpaceDoodleHandlers } from '../hooks/useMultiplayerSocket';
import { soundFX } from '../utils/sound';

interface Props {
  space: SpaceState;
  players: [PlayerInfo | null, PlayerInfo | null];
  mySlot: 0 | 1;
  send: (msg: ClientMessage) => void;
  registerSpaceDoodleHandlers: (handlers: SpaceDoodleHandlers | null) => void;
}

const LOGICAL_W = 800;
const LOGICAL_H = 360;
const DOODLE_COLORS = ['#0F172A', '#2563EB', '#EA580C', '#059669', '#D97706', '#FFFFFF'];

export const SpaceLounge: React.FC<Props> = ({
  space,
  players,
  mySlot,
  send,
  registerSpaceDoodleHandlers,
}) => {
  const [toolMode, setToolMode] = useState<'move' | 'draw'>('move');
  const [penColor, setPenColor] = useState('#0F172A');
  const [penSize, setPenSize] = useState(4);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<DrawStroke[]>([]);
  const activeStrokeRef = useRef<DrawStroke | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const redrawDoodles = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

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

  useEffect(() => {
    if (!activeStrokeRef.current) {
      strokesRef.current = [...space.doodles];
      redrawDoodles();
    }
  }, [space.doodles, redrawDoodles]);

  useEffect(() => {
    registerSpaceDoodleHandlers({
      onStroke: (stroke) => {
        strokesRef.current.push(stroke);
        redrawDoodles();
      },
      onClear: () => {
        strokesRef.current = [];
        redrawDoodles();
      },
    });
    return () => registerSpaceDoodleHandlers(null);
  }, [registerSpaceDoodleHandlers, redrawDoodles]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): DrawPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * LOGICAL_W),
      y: Math.round(((e.clientY - rect.top) / rect.height) * LOGICAL_H),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPoint(e);
    if (toolMode === 'move') {
      const myAv = space.avatars[mySlot];
      const facing = myAv && pt.x < myAv.x ? 'left' : 'right';
      soundFX.playTap();
      send({ type: 'space:move', x: pt.x, y: pt.y, facing });
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    activeStrokeRef.current = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      color: penColor,
      size: penSize,
      points: [pt],
    };
    redrawDoodles();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (toolMode !== 'draw' || !activeStrokeRef.current) return;
    const pt = getPoint(e);
    const pts = activeStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return;
    pts.push(pt);
    redrawDoodles();
  };

  const handlePointerUp = () => {
    if (toolMode !== 'draw' || !activeStrokeRef.current) return;
    const stroke = activeStrokeRef.current;
    activeStrokeRef.current = null;
    strokesRef.current.push(stroke);
    redrawDoodles();
    send({ type: 'space:doodle', stroke });
  };

  const handleClearDoodles = () => {
    strokesRef.current = [];
    redrawDoodles();
    send({ type: 'space:doodle_clear' });
  };

  const onlineCount = (space.avatars[0] ? 1 : 0) + (space.avatars[1] ? 1 : 0);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="text-sm font-bold text-slate-900">共享白板與互動空間</div>
          <div className="text-xs text-slate-500 tabular-nums">
            目前在線形象：{onlineCount} 位 · 進入自動出現，關閉分頁即離開
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setToolMode('move')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                toolMode === 'move' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              <span>移動角色</span>
            </button>
            <button
              type="button"
              onClick={() => setToolMode('draw')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                toolMode === 'draw' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>空間塗鴉</span>
            </button>
          </div>

          {toolMode === 'draw' && (
            <div className="flex items-center gap-1.5">
              {DOODLE_COLORS.map((col) => {
                const isEraser = col === '#FFFFFF';
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => {
                      setPenColor(col);
                      setPenSize(isEraser ? 16 : 4);
                    }}
                    aria-label={isEraser ? '橡皮擦' : `畫筆 ${col}`}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                      penColor === col ? 'ring-2 ring-blue-500 border-blue-600' : 'border-slate-200'
                    }`}
                    style={{ backgroundColor: col }}
                  >
                    {isEraser && <Eraser className="w-3.5 h-3.5 text-slate-600" />}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleClearDoodles}
                className="h-7 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:text-red-600 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>清除</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Whiteboard Canvas + Floating Avatars */}
      <div
        className="relative w-full aspect-[800/360] min-h-[210px] rounded-xl border border-slate-200 overflow-hidden select-none bg-[#FCFCFA]"
        style={{
          backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {/* Freehand Doodle Canvas */}
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute inset-0 w-full h-full touch-none ${
            toolMode === 'draw' ? 'cursor-crosshair' : 'cursor-pointer'
          }`}
        />

        {/* Avatars Layer */}
        {([0, 1] as const).map((slot) => {
          const av = space.avatars[slot];
          const p = players[slot];
          if (!av || !p) return null;

          const leftPct = (av.x / LOGICAL_W) * 100;
          const topPct = (av.y / LOGICAL_H) * 100;
          const showBubble = Boolean(av.bubble && nowTs - av.bubbleTs < 6500);

          return (
            <div
              key={slot}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out flex flex-col items-center"
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
            >
              {showBubble && (
                <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-medium whitespace-nowrap shadow-sm max-w-[160px] truncate">
                  {av.bubble}
                </div>
              )}

              <div
                className="transition-transform duration-200"
                style={{ transform: av.facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)' }}
              >
                <AvatarPortrait
                  id={p.avatarId}
                  className="w-14 h-14 sm:w-16 sm:h-16 ring-2 ring-white shadow-md"
                />
              </div>

              <span
                className={`mt-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 whitespace-nowrap ${
                  slot === 0 ? 'text-blue-700' : 'text-orange-700'
                }`}
              >
                {p.name}
                {slot === mySlot ? ' (你)' : ''}
              </span>
            </div>
          );
        })}

        <div className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-slate-400">
          {toolMode === 'move' ? '點擊白板任意處移動形象 · 傳送下方訊息可顯示對話氣泡' : '拖曳滑鼠或手指自由在白板上共同塗鴉'}
        </div>
      </div>
    </section>
  );
};
