import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import type { ClientMessage, PlayerInfo, RacingState } from '../../shared/types';
import { soundFX } from '../../utils/sound';

interface Props {
  state: RacingState;
  mySlot: 0 | 1;
  players: [PlayerInfo | null, PlayerInfo | null];
  send: (msg: ClientMessage) => void;
}

interface TrackItem {
  dist: number;
  lane: number;
  kind: 'cone' | 'oil' | 'boost';
}

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTrackItems(seed: number, targetDist: number): TrackItem[] {
  const rng = mulberry32(seed);
  const items: TrackItem[] = [];
  for (let d = 75; d < targetDist - 40; d += 48) {
    const lane = Math.floor(rng() * 3);
    const roll = rng();
    const kind: TrackItem['kind'] = roll < 0.25 ? 'boost' : roll < 0.55 ? 'oil' : 'cone';
    items.push({ dist: d, lane, kind });
    if (rng() < 0.35 && kind !== 'boost') {
      const lane2 = (lane + 1 + Math.floor(rng() * 2)) % 3;
      items.push({ dist: d, lane: lane2, kind: 'cone' });
    }
  }
  return items;
}

const LOGICAL_W = 400;
const LOGICAL_H = 500;

export const RacingGame: React.FC<Props> = ({ state, mySlot, players, send }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sendRef = useRef(send);
  sendRef.current = send;

  const oppSlot: 0 | 1 = mySlot === 0 ? 1 : 0;
  const oppProgressRef = useRef(state.progress[oppSlot]);
  const oppLaneRef = useRef(state.lanes[oppSlot]);
  const timeLeftRef = useRef(state.timeLeft);
  oppProgressRef.current = state.progress[oppSlot];
  oppLaneRef.current = state.lanes[oppSlot];
  timeLeftRef.current = state.timeLeft;

  const localRef = useRef({
    lane: 1,
    visualLane: 1,
    progress: 0,
    speed: 36,
    boosts: 1,
    boostTimer: 0,
    stunTimer: 0,
    finished: false,
    hitSet: new Set<number>(),
  });

  const [hudState, setHudState] = useState({ speed: 120, boosts: 1, progress: 0 });

  const switchLane = (delta: -1 | 1) => {
    const loc = localRef.current;
    if (loc.finished || timeLeftRef.current <= 0) return;
    const next = Math.max(0, Math.min(2, loc.lane + delta));
    if (next !== loc.lane) {
      loc.lane = next;
      soundFX.playTap();
    }
  };

  const triggerBoost = () => {
    const loc = localRef.current;
    if (loc.finished || timeLeftRef.current <= 0) return;
    if (loc.boosts > 0 && loc.boostTimer <= 0) {
      loc.boosts -= 1;
      loc.boostTimer = 1.6;
      soundFX.playBoost();
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const items = buildTrackItems(state.seed, state.targetDistance);
    let animId = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        switchLane(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        switchLane(1);
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        triggerBoost();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    function frame(now: number) {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      const loc = localRef.current;
      if (!loc.finished && timeLeftRef.current > 0) {
        if (loc.boostTimer > 0) loc.boostTimer = Math.max(0, loc.boostTimer - dt);
        if (loc.stunTimer > 0) loc.stunTimer = Math.max(0, loc.stunTimer - dt);

        const targetSpeed = loc.stunTimer > 0 ? 18 : loc.boostTimer > 0 ? 78 : 48;
        loc.speed += (targetSpeed - loc.speed) * Math.min(1, dt * 4.5);
        loc.progress = Math.min(state.targetDistance, loc.progress + loc.speed * dt);
        loc.visualLane += (loc.lane - loc.visualLane) * Math.min(1, dt * 14);

        // Collision check
        items.forEach((item, idx) => {
          if (loc.hitSet.has(idx)) return;
          if (Math.abs(item.dist - loc.progress) < 5.5 && item.lane === loc.lane) {
            loc.hitSet.add(idx);
            if (item.kind === 'boost') {
              loc.boosts = Math.min(3, loc.boosts + 1);
              loc.boostTimer = Math.max(loc.boostTimer, 0.9);
              soundFX.playBoost();
            } else {
              loc.stunTimer = 0.85;
              loc.boostTimer = 0;
              soundFX.playHit();
            }
          }
        });

        if (loc.progress >= state.targetDistance && !loc.finished) {
          loc.finished = true;
          soundFX.playWin();
          sendRef.current({
            type: 'game:racing_update',
            progress: state.targetDistance,
            lane: loc.lane,
            speed: Math.round(loc.speed * 3.5),
            boosts: loc.boosts,
            finished: true,
          });
        }
      }

      if (now - lastSync > 100) {
        lastSync = now;
        setHudState({
          speed: Math.round(loc.speed * 3.6),
          boosts: loc.boosts,
          progress: Math.round(loc.progress),
        });
        if (!loc.finished) {
          sendRef.current({
            type: 'game:racing_update',
            progress: loc.progress,
            lane: loc.lane,
            speed: Math.round(loc.speed * 3.6),
            boosts: loc.boosts,
            finished: false,
          });
        }
      }

      // Render Road
      const dpr = window.devicePixelRatio || 1;
      if (canvas!.width !== LOGICAL_W * dpr || canvas!.height !== LOGICAL_H * dpr) {
        canvas!.width = LOGICAL_W * dpr;
        canvas!.height = LOGICAL_H * dpr;
      }
      ctx!.save();
      ctx!.scale(dpr, dpr);

      // Shoulders
      ctx!.fillStyle = '#0F172A';
      ctx!.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      const roadLeft = 56;
      const roadW = LOGICAL_W - 112;
      const laneW = roadW / 3;

      ctx!.fillStyle = '#1E293B';
      ctx!.fillRect(roadLeft, 0, roadW, LOGICAL_H);

      // Road edge stripes
      ctx!.fillStyle = '#E2E8F0';
      ctx!.fillRect(roadLeft - 4, 0, 4, LOGICAL_H);
      ctx!.fillRect(roadLeft + roadW, 0, 4, LOGICAL_H);

      // Scrolling dashed lane lines (1m = 6px)
      const pxPerMeter = 6;
      const offsetPx = (loc.progress * pxPerMeter) % 48;
      ctx!.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx!.lineWidth = 3;
      ctx!.setLineDash([24, 24]);
      ctx!.lineDashOffset = -offsetPx;
      for (let i = 1; i <= 2; i++) {
        const lx = roadLeft + laneW * i;
        ctx!.beginPath();
        ctx!.moveTo(lx, 0);
        ctx!.lineTo(lx, LOGICAL_H);
        ctx!.stroke();
      }
      ctx!.setLineDash([]);

      const playerScreenY = LOGICAL_H - 96;

      // Finish line banner
      const finishScreenY = playerScreenY - (state.targetDistance - loc.progress) * pxPerMeter;
      if (finishScreenY > -40 && finishScreenY < LOGICAL_H + 40) {
        const sq = 16;
        for (let c = 0; c < Math.ceil(roadW / sq); c++) {
          for (let r = 0; r < 2; r++) {
            ctx!.fillStyle = (c + r) % 2 === 0 ? '#FFFFFF' : '#0F172A';
            ctx!.fillRect(roadLeft + c * sq, finishScreenY + r * sq, sq, sq);
          }
        }
      }

      // Draw Track Items
      items.forEach((item, idx) => {
        if (loc.hitSet.has(idx)) return;
        const iy = playerScreenY - (item.dist - loc.progress) * pxPerMeter;
        if (iy < -30 || iy > LOGICAL_H + 30) return;
        const ix = roadLeft + laneW * item.lane + laneW / 2;

        if (item.kind === 'boost') {
          ctx!.fillStyle = '#0EA5E9';
          ctx!.beginPath();
          ctx!.roundRect(ix - 18, iy - 12, 36, 24, 6);
          ctx!.fill();
          ctx!.fillStyle = '#FFFFFF';
          ctx!.font = '700 13px sans-serif';
          ctx!.textAlign = 'center';
          ctx!.fillText('⚡', ix, iy + 5);
        } else if (item.kind === 'cone') {
          ctx!.fillStyle = '#F97316';
          ctx!.beginPath();
          ctx!.moveTo(ix, iy - 14);
          ctx!.lineTo(ix + 14, iy + 12);
          ctx!.lineTo(ix - 14, iy + 12);
          ctx!.closePath();
          ctx!.fill();
          ctx!.fillStyle = '#FFFFFF';
          ctx!.fillRect(ix - 7, iy, 14, 4);
        } else {
          ctx!.fillStyle = '#020617';
          ctx!.beginPath();
          ctx!.ellipse(ix, iy, 18, 11, 0.2, 0, Math.PI * 2);
          ctx!.fill();
        }
      });

      function drawCar(cx: number, cy: number, color: string, label: string, boosted: boolean) {
        ctx!.save();
        ctx!.translate(cx, cy);
        if (boosted) {
          ctx!.fillStyle = 'rgba(56, 189, 248, 0.7)';
          ctx!.beginPath();
          ctx!.moveTo(-10, 26);
          ctx!.lineTo(0, 48 + Math.random() * 12);
          ctx!.lineTo(10, 26);
          ctx!.closePath();
          ctx!.fill();
        }
        ctx!.fillStyle = 'rgba(0,0,0,0.35)';
        ctx!.beginPath();
        ctx!.roundRect(-18, -24, 36, 54, 10);
        ctx!.fill();

        ctx!.fillStyle = color;
        ctx!.beginPath();
        ctx!.roundRect(-16, -28, 32, 54, 9);
        ctx!.fill();

        // Windshield
        ctx!.fillStyle = '#0F172A';
        ctx!.beginPath();
        ctx!.roundRect(-11, -14, 22, 16, 4);
        ctx!.fill();

        // Label
        ctx!.fillStyle = '#FFFFFF';
        ctx!.font = '700 10px sans-serif';
        ctx!.textAlign = 'center';
        ctx!.fillText(label, 0, 17);
        ctx!.restore();
      }

      // Opponent car if within visible camera range
      const oppY = playerScreenY - (oppProgressRef.current - loc.progress) * pxPerMeter;
      if (oppY > -50 && oppY < LOGICAL_H + 50) {
        const oppX = roadLeft + laneW * oppLaneRef.current + laneW / 2;
        ctx!.globalAlpha = 0.85;
        drawCar(oppX, oppY, mySlot === 0 ? '#EA580C' : '#2563EB', '對手', false);
        ctx!.globalAlpha = 1;
      }

      // My car
      const myX = roadLeft + laneW * loc.visualLane + laneW / 2;
      if (loc.stunTimer > 0 && Math.floor(now / 80) % 2 === 0) {
        ctx!.globalAlpha = 0.55;
      }
      drawCar(myX, playerScreenY, mySlot === 0 ? '#2563EB' : '#EA580C', '你', loc.boostTimer > 0);
      ctx!.globalAlpha = 1;

      ctx!.restore();
      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mySlot, state.seed, state.targetDistance]);

  const myPct = Math.min(100, Math.round((hudState.progress / state.targetDistance) * 100));
  const oppPct = Math.min(100, Math.round((state.progress[oppSlot] / state.targetDistance) * 100));

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-3">
      {/* Distance & Time Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-blue-600">{players[mySlot]?.name || '你'}</span>
            <span className="text-slate-400">·</span>
            <span className="font-mono tabular-nums text-slate-700">{hudState.speed} km/h</span>
          </div>
          <span
            className={`font-mono font-bold text-lg tabular-nums ${
              state.timeLeft <= 10 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {state.timeLeft}s
          </span>
        </div>

        {/* Race Progress Bars */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 text-xs">
            <span className="w-16 truncate font-medium text-slate-700">你 {myPct}%</span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-150"
                style={{ width: `${myPct}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="w-16 truncate font-medium text-slate-500">
              {players[oppSlot]?.name || '對手'} {oppPct}%
            </span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-orange-500 transition-all duration-150"
                style={{ width: `${oppPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Road Canvas */}
      <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 select-none">
        <canvas
          ref={canvasRef}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            switchLane(relX < 0.5 ? -1 : 1);
          }}
          className="w-full max-w-[400px] aspect-[400/500] mx-auto block touch-manipulation cursor-pointer"
        />
      </div>

      {/* Mobile & Desktop Tactile Controls */}
      <div className="grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => switchLane(-1)}
          className="min-h-[52px] flex items-center justify-center gap-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 active:scale-[0.97] transition-transform cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>左切</span>
        </button>

        <button
          type="button"
          onClick={triggerBoost}
          disabled={hudState.boosts <= 0}
          className={`min-h-[52px] flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-transform active:scale-[0.97] cursor-pointer ${
            hudState.boosts > 0
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span className="tabular-nums">加速 ({hudState.boosts})</span>
        </button>

        <button
          type="button"
          onClick={() => switchLane(1)}
          className="min-h-[52px] flex items-center justify-center gap-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 active:scale-[0.97] transition-transform cursor-pointer"
        >
          <span>右切</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
