import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Shield, Zap } from 'lucide-react';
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
  kind: 'cone' | 'oil' | 'boost' | 'shield';
}

interface FloatingBanner {
  text: string;
  color: string;
  alpha: number;
  y: number;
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
  for (let d = 70; d < targetDist - 40; d += 44) {
    const lane = Math.floor(rng() * 3);
    const roll = rng();
    let kind: TrackItem['kind'] = 'cone';
    if (roll < 0.24) kind = 'boost';
    else if (roll < 0.36) kind = 'shield';
    else if (roll < 0.62) kind = 'oil';

    items.push({ dist: d, lane, kind });
    if (rng() < 0.38 && kind !== 'boost' && kind !== 'shield') {
      const lane2 = (lane + 1 + Math.floor(rng() * 2)) % 3;
      items.push({ dist: d, lane: lane2, kind: 'cone' });
    }
  }
  return items;
}

const LOGICAL_W = 420;
const LOGICAL_H = 520;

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

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const localRef = useRef({
    lane: 1,
    visualLane: 1,
    tilt: 0,
    progress: 0,
    speed: 0,
    boosts: 1,
    hasShield: false,
    boostTimer: 0,
    stunTimer: 0,
    shakeTimer: 0,
    countdown: 2.6,
    finished: false,
    hitSet: new Set<number>(),
    banners: [] as FloatingBanner[],
  });

  const [hudState, setHudState] = useState({
    speed: 0,
    boosts: 1,
    hasShield: false,
    progress: 0,
  });

  const switchLane = (delta: -1 | 1) => {
    const loc = localRef.current;
    if (loc.finished || timeLeftRef.current <= 0 || loc.countdown > 0) return;
    const next = Math.max(0, Math.min(2, loc.lane + delta));
    if (next !== loc.lane) {
      loc.lane = next;
      loc.tilt = delta * 0.24;
      soundFX.playTap();
    }
  };

  const triggerBoost = () => {
    const loc = localRef.current;
    if (loc.finished || timeLeftRef.current <= 0 || loc.countdown > 0) return;
    if (loc.boosts > 0 && loc.boostTimer <= 0) {
      loc.boosts -= 1;
      loc.boostTimer = 1.8;
      loc.banners.push({ text: '氮氣暴衝！', color: '#38BDF8', alpha: 1, y: LOGICAL_H - 140 });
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
      if (loc.countdown > 0) {
        loc.countdown = Math.max(0, loc.countdown - dt);
      } else if (!loc.finished && timeLeftRef.current > 0) {
        if (loc.boostTimer > 0) loc.boostTimer = Math.max(0, loc.boostTimer - dt);
        if (loc.stunTimer > 0) loc.stunTimer = Math.max(0, loc.stunTimer - dt);
        if (loc.shakeTimer > 0) loc.shakeTimer = Math.max(0, loc.shakeTimer - dt);

        // Natural progressive acceleration + smooth lane steering
        const baseCruise = 54 + (loc.progress / state.targetDistance) * 10;
        const targetSpeed = loc.stunTimer > 0 ? 22 : loc.boostTimer > 0 ? 92 : baseCruise;
        loc.speed += (targetSpeed - loc.speed) * Math.min(1, dt * 5.2);
        loc.progress = Math.min(state.targetDistance, loc.progress + loc.speed * dt);
        loc.visualLane += (loc.lane - loc.visualLane) * Math.min(1, dt * 15);
        loc.tilt *= Math.max(0, 1 - dt * 10);

        items.forEach((item, idx) => {
          if (loc.hitSet.has(idx)) return;
          if (Math.abs(item.dist - loc.progress) < 5.5 && item.lane === loc.lane) {
            loc.hitSet.add(idx);
            if (item.kind === 'boost') {
              loc.boosts = Math.min(3, loc.boosts + 1);
              loc.boostTimer = Math.max(loc.boostTimer, 1.0);
              loc.banners.push({ text: '⚡ 獲得氮氣', color: '#38BDF8', alpha: 1, y: LOGICAL_H - 140 });
              soundFX.playBoost();
            } else if (item.kind === 'shield') {
              loc.hasShield = true;
              loc.banners.push({ text: '🛡️ 護盾啟動', color: '#34D399', alpha: 1, y: LOGICAL_H - 140 });
              soundFX.playScore(false);
            } else if (loc.hasShield) {
              loc.hasShield = false;
              loc.banners.push({ text: '護盾抵擋！', color: '#34D399', alpha: 1, y: LOGICAL_H - 140 });
              soundFX.playTap();
            } else {
              loc.stunTimer = 0.85;
              loc.boostTimer = 0;
              loc.shakeTimer = 0.25;
              loc.banners.push({ text: '撞到障礙 減速', color: '#F87171', alpha: 1, y: LOGICAL_H - 140 });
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
            speed: Math.round(loc.speed * 3.6),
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
          hasShield: loc.hasShield,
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

      const dpr = window.devicePixelRatio || 1;
      if (canvas!.width !== LOGICAL_W * dpr || canvas!.height !== LOGICAL_H * dpr) {
        canvas!.width = LOGICAL_W * dpr;
        canvas!.height = LOGICAL_H * dpr;
      }

      ctx!.save();
      ctx!.scale(dpr, dpr);

      if (loc.shakeTimer > 0) {
        const mag = loc.shakeTimer * 18;
        ctx!.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Grass / Shoulder
      ctx!.fillStyle = '#0F172A';
      ctx!.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      const roadLeft = 52;
      const roadW = LOGICAL_W - 104;
      const laneW = roadW / 3;

      ctx!.fillStyle = '#1E293B';
      ctx!.fillRect(roadLeft, 0, roadW, LOGICAL_H);

      // Alternating red/white rumble strips on edges
      const pxPerMeter = 6.5;
      const stripOff = Math.floor((loc.progress * pxPerMeter) / 28);
      for (let y = -28; y < LOGICAL_H + 28; y += 28) {
        const idx = Math.floor(y / 28) - stripOff;
        ctx!.fillStyle = idx % 2 === 0 ? '#EF4444' : '#F8FAFC';
        const drawY = y + ((loc.progress * pxPerMeter) % 28);
        ctx!.fillRect(roadLeft - 8, drawY, 8, 28);
        ctx!.fillRect(roadLeft + roadW, drawY, 8, 28);
      }

      // Scrolling dashed lane lines
      const offsetPx = (loc.progress * pxPerMeter) % 52;
      ctx!.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx!.lineWidth = 3;
      ctx!.setLineDash([26, 26]);
      ctx!.lineDashOffset = -offsetPx;
      for (let i = 1; i <= 2; i++) {
        const lx = roadLeft + laneW * i;
        ctx!.beginPath();
        ctx!.moveTo(lx, 0);
        ctx!.lineTo(lx, LOGICAL_H);
        ctx!.stroke();
      }
      ctx!.setLineDash([]);

      // Speed streaks during nitro boost
      if (loc.boostTimer > 0) {
        ctx!.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx!.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const sx = (i * 43 + ((now * 0.2) % 30)) % LOGICAL_W;
          const sy = ((now * 1.4 + i * 95) % (LOGICAL_H + 60)) - 60;
          ctx!.beginPath();
          ctx!.moveTo(sx, sy);
          ctx!.lineTo(sx, sy + 55);
          ctx!.stroke();
        }
      }

      const playerScreenY = LOGICAL_H - 102;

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
        if (iy < -32 || iy > LOGICAL_H + 32) return;
        const ix = roadLeft + laneW * item.lane + laneW / 2;

        if (item.kind === 'boost') {
          ctx!.fillStyle = '#0284C7';
          ctx!.beginPath();
          ctx!.roundRect(ix - 20, iy - 13, 40, 26, 7);
          ctx!.fill();
          ctx!.fillStyle = '#FFFFFF';
          ctx!.font = '700 14px sans-serif';
          ctx!.textAlign = 'center';
          ctx!.fillText('⚡', ix, iy + 5);
        } else if (item.kind === 'shield') {
          ctx!.fillStyle = '#059669';
          ctx!.beginPath();
          ctx!.arc(ix, iy, 15, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.fillStyle = '#FFFFFF';
          ctx!.font = '700 13px sans-serif';
          ctx!.textAlign = 'center';
          ctx!.fillText('🛡️', ix, iy + 5);
        } else if (item.kind === 'cone') {
          ctx!.fillStyle = '#F97316';
          ctx!.beginPath();
          ctx!.moveTo(ix, iy - 15);
          ctx!.lineTo(ix + 15, iy + 13);
          ctx!.lineTo(ix - 15, iy + 13);
          ctx!.closePath();
          ctx!.fill();
          ctx!.fillStyle = '#FFFFFF';
          ctx!.fillRect(ix - 8, iy, 16, 4);
        } else {
          ctx!.fillStyle = '#020617';
          ctx!.beginPath();
          ctx!.ellipse(ix, iy, 20, 12, 0.2, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.strokeStyle = '#334155';
          ctx!.lineWidth = 1.5;
          ctx!.stroke();
        }
      });

      function drawSportsCar(
        cx: number,
        cy: number,
        tiltRad: number,
        color: string,
        label: string,
        boosted: boolean,
        shielded: boolean
      ) {
        ctx!.save();
        ctx!.translate(cx, cy);
        ctx!.rotate(tiltRad);

        // Headlight beams
        const beamGrad = ctx!.createLinearGradient(0, -28, 0, -95);
        beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
        beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx!.fillStyle = beamGrad;
        ctx!.beginPath();
        ctx!.moveTo(-14, -28);
        ctx!.lineTo(-28, -95);
        ctx!.lineTo(28, -95);
        ctx!.lineTo(14, -28);
        ctx!.closePath();
        ctx!.fill();

        if (boosted) {
          ctx!.fillStyle = 'rgba(56, 189, 248, 0.85)';
          ctx!.beginPath();
          ctx!.moveTo(-11, 28);
          ctx!.lineTo(0, 56 + Math.random() * 14);
          ctx!.lineTo(11, 28);
          ctx!.closePath();
          ctx!.fill();
        }

        // Shadow
        ctx!.fillStyle = 'rgba(0,0,0,0.4)';
        ctx!.beginPath();
        ctx!.roundRect(-19, -27, 38, 58, 11);
        ctx!.fill();

        // Car body
        ctx!.fillStyle = color;
        ctx!.beginPath();
        ctx!.roundRect(-17, -30, 34, 58, 10);
        ctx!.fill();

        // Racing stripe
        ctx!.fillStyle = 'rgba(255,255,255,0.22)';
        ctx!.fillRect(-3, -29, 6, 56);

        // Cabin windshield
        ctx!.fillStyle = '#0F172A';
        ctx!.beginPath();
        ctx!.roundRect(-12, -14, 24, 18, 5);
        ctx!.fill();

        // Taillights
        ctx!.fillStyle = '#EF4444';
        ctx!.fillRect(-14, 24, 8, 3);
        ctx!.fillRect(6, 24, 8, 3);

        ctx!.fillStyle = '#FFFFFF';
        ctx!.font = '700 10px sans-serif';
        ctx!.textAlign = 'center';
        ctx!.fillText(label, 0, 17);

        if (shielded) {
          ctx!.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx!.lineWidth = 3;
          ctx!.beginPath();
          ctx!.arc(0, 0, 34, 0, Math.PI * 2);
          ctx!.stroke();
        }
        ctx!.restore();
      }

      // Opponent car
      const oppY = playerScreenY - (oppProgressRef.current - loc.progress) * pxPerMeter;
      if (oppY > -60 && oppY < LOGICAL_H + 60) {
        const oppX = roadLeft + laneW * oppLaneRef.current + laneW / 2;
        ctx!.globalAlpha = 0.88;
        drawSportsCar(oppX, oppY, 0, mySlot === 0 ? '#EA580C' : '#2563EB', '對手', false, false);
        ctx!.globalAlpha = 1;
      }

      // My car
      const myX = roadLeft + laneW * loc.visualLane + laneW / 2;
      if (loc.stunTimer > 0 && Math.floor(now / 70) % 2 === 0) {
        ctx!.globalAlpha = 0.5;
      }
      drawSportsCar(
        myX,
        playerScreenY,
        loc.tilt,
        mySlot === 0 ? '#2563EB' : '#EA580C',
        '你',
        loc.boostTimer > 0,
        loc.hasShield
      );
      ctx!.globalAlpha = 1;

      // Floating banners
      for (let i = loc.banners.length - 1; i >= 0; i--) {
        const b = loc.banners[i];
        b.y -= 42 * dt;
        b.alpha -= 1.2 * dt;
        if (b.alpha <= 0) {
          loc.banners.splice(i, 1);
          continue;
        }
        ctx!.save();
        ctx!.globalAlpha = b.alpha;
        ctx!.font = '700 16px "Outfit", "Noto Sans TC", sans-serif';
        ctx!.textAlign = 'center';
        ctx!.fillStyle = b.color;
        ctx!.fillText(b.text, LOGICAL_W / 2, b.y);
        ctx!.restore();
      }

      // 3-2-1 Countdown Overlay
      if (loc.countdown > 0) {
        ctx!.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx!.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
        const num = Math.ceil(loc.countdown);
        ctx!.fillStyle = '#FFFFFF';
        ctx!.font = '800 64px "Outfit", sans-serif';
        ctx!.textAlign = 'center';
        ctx!.fillText(String(num), LOGICAL_W / 2, LOGICAL_H / 2 + 12);
        ctx!.font = '600 14px "Noto Sans TC", sans-serif';
        ctx!.fillText('準備起跑！滑動或按左右鍵換道', LOGICAL_W / 2, LOGICAL_H / 2 + 48);
      }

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
  const gapMeters = Math.round(hudState.progress - state.progress[oppSlot]);

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-3">
      {/* Distance & Time Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-blue-600">{players[mySlot]?.name || '你'}</span>
            <span className="text-slate-300">·</span>
            <span className="font-mono tabular-nums text-slate-700">{hudState.speed} km/h</span>
            {hudState.hasShield && (
              <span className="text-xs font-semibold text-emerald-700 flex items-center gap-0.5">
                <Shield className="w-3.5 h-3.5" /> 護盾中
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`text-xs font-semibold tabular-nums ${
                gapMeters >= 0 ? 'text-emerald-700' : 'text-orange-600'
              }`}
            >
              {gapMeters >= 0 ? `領先 +${gapMeters}m` : `落後 ${gapMeters}m`}
            </span>
            <span
              className={`font-mono font-bold text-lg tabular-nums ${
                state.timeLeft <= 10 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {state.timeLeft}s
            </span>
          </div>
        </div>

        {/* Race Progress Bars */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 text-xs">
            <span className="w-20 truncate font-medium text-slate-700">
              你 {hudState.progress}m
            </span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-150"
                style={{ width: `${myPct}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="w-20 truncate font-medium text-slate-500">
              {players[oppSlot]?.name || '對手'} {Math.round(state.progress[oppSlot])}m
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

      {/* Road Canvas (Supports Swipe + Tap) */}
      <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 select-none">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            swipeStartRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const start = swipeStartRef.current;
            swipeStartRef.current = null;
            if (!start) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) {
              switchLane(dx < 0 ? -1 : 1);
            } else if (dy < -35) {
              triggerBoost();
            } else {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = (e.clientX - rect.left) / rect.width;
              switchLane(relX < 0.5 ? -1 : 1);
            }
          }}
          className="w-full max-w-[420px] aspect-[420/520] mx-auto block touch-none cursor-pointer"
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
