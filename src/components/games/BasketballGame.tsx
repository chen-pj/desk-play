import React, { useEffect, useRef, useState } from 'react';
import type { BasketballState, ClientMessage, PlayerInfo } from '../../shared/types';
import { soundFX } from '../../utils/sound';

interface Props {
  state: BasketballState;
  mySlot: 0 | 1;
  players: [PlayerInfo | null, PlayerInfo | null];
  send: (msg: ClientMessage) => void;
}

interface BallObj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  scored: boolean;
  touchedRim: boolean;
  rotation: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

const LOGICAL_W = 420;
const LOGICAL_H = 540;
const GRAVITY = 1280; // px / s^2
const RIM_Y = 165;
const RIM_RADIUS = 30;
const BALL_RADIUS = 20;

export const BasketballGame: React.FC<Props> = ({ state, mySlot, players, send }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sendRef = useRef(send);
  sendRef.current = send;

  const timeLeftRef = useRef(state.timeLeft);
  timeLeftRef.current = state.timeLeft;

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  }>({ active: false, startX: 0, startY: 0, curX: 0, curY: 0 });

  const [aimHint, setAimHint] = useState(true);

  const oppSlot: 0 | 1 = mySlot === 0 ? 1 : 0;
  const myPlayer = players[mySlot];
  const oppPlayer = players[oppSlot];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let hoopX = LOGICAL_W / 2;
    let netShake = 0;

    const ball: BallObj = {
      x: LOGICAL_W / 2,
      y: LOGICAL_H - 72,
      vx: 0,
      vy: 0,
      active: false,
      scored: false,
      touchedRim: false,
      rotation: 0,
    };

    const popups: FloatingText[] = [];

    function resetBall() {
      ball.active = false;
      ball.scored = false;
      ball.touchedRim = false;
      ball.x = LOGICAL_W / 2 + (Math.random() * 80 - 40);
      ball.y = LOGICAL_H - 72;
      ball.vx = 0;
      ball.vy = 0;
    }

    function spawnPopup(x: number, y: number, text: string, color: string) {
      popups.push({ x, y, text, color, alpha: 1 });
    }

    function getCanvasPoint(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * LOGICAL_W,
        y: ((clientY - rect.top) / rect.height) * LOGICAL_H,
      };
    }

    function launchBall(vx: number, vy: number) {
      if (ball.active || timeLeftRef.current <= 0) return;
      ball.active = true;
      ball.scored = false;
      ball.touchedRim = false;
      ball.vx = Math.max(-520, Math.min(520, vx));
      ball.vy = Math.max(-1180, Math.min(-560, vy));
      setAimHint(false);
      soundFX.playTap();
    }

    const onPointerDown = (e: PointerEvent) => {
      if (ball.active || timeLeftRef.current <= 0) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = getCanvasPoint(e.clientX, e.clientY);
      dragRef.current = {
        active: true,
        startX: pt.x,
        startY: pt.y,
        curX: pt.x,
        curY: pt.y,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const pt = getCanvasPoint(e.clientX, e.clientY);
      dragRef.current.curX = pt.x;
      dragRef.current.curY = pt.y;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const pt = getCanvasPoint(e.clientX, e.clientY);
      const dx = pt.x - dragRef.current.startX;
      const dy = pt.y - dragRef.current.startY;
      dragRef.current.active = false;

      // Support both flick upward (dy < -25) AND slingshot pullback (dy > 25)
      if (dy < -24) {
        const power = Math.min(1.5, Math.hypot(dx, dy) / 140);
        launchBall(dx * 3.1, -660 - power * 360);
      } else if (dy > 24) {
        const power = Math.min(1.5, Math.hypot(dx, dy) / 140);
        launchBall(-dx * 3.1, -660 - power * 360);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !ball.active && timeLeftRef.current > 0) {
        e.preventDefault();
        const offsetX = (hoopX - ball.x) * 1.45;
        launchBall(offsetX + (Math.random() * 40 - 20), -940);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    function frame(now: number) {
      const dt = Math.min(0.035, (now - lastTime) / 1000);
      lastTime = now;

      // Move hoop in final 20 seconds
      if (timeLeftRef.current <= 20 && timeLeftRef.current > 0) {
        hoopX = LOGICAL_W / 2 + Math.sin(now * 0.0024) * 85;
      } else {
        hoopX += (LOGICAL_W / 2 - hoopX) * 0.1;
      }

      if (netShake > 0) netShake = Math.max(0, netShake - dt * 3);

      // Update ball physics
      if (ball.active) {
        const prevY = ball.y;
        ball.vy += GRAVITY * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.rotation += ball.vx * dt * 0.012;

        // Backboard / wall bounds
        if (ball.x - BALL_RADIUS < 12) {
          ball.x = 12 + BALL_RADIUS;
          ball.vx = Math.abs(ball.vx) * 0.72;
        } else if (ball.x + BALL_RADIUS > LOGICAL_W - 12) {
          ball.x = LOGICAL_W - 12 - BALL_RADIUS;
          ball.vx = -Math.abs(ball.vx) * 0.72;
        }

        // Rim post collisions (left and right iron posts)
        const posts = [
          { px: hoopX - RIM_RADIUS, py: RIM_Y },
          { px: hoopX + RIM_RADIUS, py: RIM_Y },
        ];
        for (const post of posts) {
          const dx = ball.x - post.px;
          const dy = ball.y - post.py;
          const dist = Math.hypot(dx, dy);
          const minDist = BALL_RADIUS + 4;
          if (dist < minDist && dist > 0.001) {
            ball.touchedRim = true;
            const nx = dx / dist;
            const ny = dy / dist;
            ball.x = post.px + nx * minDist;
            ball.y = post.py + ny * minDist;
            const dot = ball.vx * nx + ball.vy * ny;
            if (dot < 0) {
              ball.vx = (ball.vx - 2 * dot * nx) * 0.65;
              ball.vy = (ball.vy - 2 * dot * ny) * 0.65;
            }
          }
        }

        // Score detection: ball falling downward through rim plane
        if (!ball.scored && ball.vy > 0 && prevY <= RIM_Y && ball.y >= RIM_Y) {
          if (Math.abs(ball.x - hoopX) < RIM_RADIUS - 4) {
            ball.scored = true;
            netShake = 1;
            const isSwish = !ball.touchedRim;
            soundFX.playScore(isSwish);
            spawnPopup(
              hoopX,
              RIM_Y - 24,
              isSwish ? '空心 +3' : '進球 +2',
              isSwish ? '#F59E0B' : '#10B981'
            );
            sendRef.current({
              type: 'game:basketball_shot',
              scored: true,
              swish: isSwish,
            });
          }
        }

        if (ball.y > LOGICAL_H + 50) {
          if (!ball.scored) {
            sendRef.current({
              type: 'game:basketball_shot',
              scored: false,
              swish: false,
            });
          }
          resetBall();
        }
      }

      // Draw Court
      const dpr = window.devicePixelRatio || 1;
      if (canvas!.width !== LOGICAL_W * dpr || canvas!.height !== LOGICAL_H * dpr) {
        canvas!.width = LOGICAL_W * dpr;
        canvas!.height = LOGICAL_H * dpr;
      }
      ctx!.save();
      ctx!.scale(dpr, dpr);

      // Court wall + floor gradient
      const bgGrad = ctx!.createLinearGradient(0, 0, 0, LOGICAL_H);
      bgGrad.addColorStop(0, '#1E293B');
      bgGrad.addColorStop(0.55, '#334155');
      bgGrad.addColorStop(0.56, '#C88D55');
      bgGrad.addColorStop(1, '#A96E38');
      ctx!.fillStyle = bgGrad;
      ctx!.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Hardwood planks
      ctx!.strokeStyle = 'rgba(120, 62, 20, 0.18)';
      ctx!.lineWidth = 1;
      for (let y = 304; y < LOGICAL_H; y += 26) {
        ctx!.beginPath();
        ctx!.moveTo(0, y);
        ctx!.lineTo(LOGICAL_W, y);
        ctx!.stroke();
      }

      // Court key arc
      ctx!.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx!.lineWidth = 3;
      ctx!.beginPath();
      ctx!.arc(LOGICAL_W / 2, LOGICAL_H - 40, 130, Math.PI, 0);
      ctx!.stroke();

      // Backboard
      const bbW = 136;
      const bbH = 92;
      const bbX = hoopX - bbW / 2;
      const bbY = RIM_Y - 76;
      ctx!.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx!.strokeStyle = '#0F172A';
      ctx!.lineWidth = 3;
      ctx!.beginPath();
      ctx!.roundRect(bbX, bbY, bbW, bbH, 6);
      ctx!.fill();
      ctx!.stroke();

      // Inner shooter square
      ctx!.strokeStyle = '#EA580C';
      ctx!.lineWidth = 3;
      ctx!.strokeRect(hoopX - 28, RIM_Y - 40, 56, 42);

      // Net
      const sway = Math.sin(now * 0.025) * netShake * 9;
      ctx!.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx!.lineWidth = 2;
      for (let i = -3; i <= 3; i++) {
        const topX = hoopX + i * (RIM_RADIUS / 3.2);
        const botX = hoopX + i * (RIM_RADIUS / 5.2) + sway;
        ctx!.beginPath();
        ctx!.moveTo(topX, RIM_Y);
        ctx!.lineTo(botX, RIM_Y + 46);
        ctx!.stroke();
      }
      ctx!.beginPath();
      ctx!.moveTo(hoopX - 20 + sway * 0.5, RIM_Y + 23);
      ctx!.lineTo(hoopX + 20 + sway * 0.5, RIM_Y + 23);
      ctx!.stroke();

      // Aiming preview
      if (dragRef.current.active && !ball.active) {
        const dx = dragRef.current.curX - dragRef.current.startX;
        const dy = dragRef.current.curY - dragRef.current.startY;
        let pvx = 0;
        let pvy = 0;
        let valid = false;
        if (dy < -24) {
          const power = Math.min(1.5, Math.hypot(dx, dy) / 140);
          pvx = Math.max(-520, Math.min(520, dx * 3.1));
          pvy = Math.max(-1180, Math.min(-560, -660 - power * 360));
          valid = true;
        } else if (dy > 24) {
          const power = Math.min(1.5, Math.hypot(dx, dy) / 140);
          pvx = Math.max(-520, Math.min(520, -dx * 3.1));
          pvy = Math.max(-1180, Math.min(-560, -660 - power * 360));
          valid = true;
        }
        if (valid) {
          ctx!.fillStyle = 'rgba(255,255,255,0.75)';
          for (let step = 1; step <= 8; step++) {
            const t = step * 0.065;
            const px = ball.x + pvx * t;
            const py = ball.y + pvy * t + 0.5 * GRAVITY * t * t;
            ctx!.beginPath();
            ctx!.arc(px, py, Math.max(2, 5.5 - step * 0.4), 0, Math.PI * 2);
            ctx!.fill();
          }
        }
      }

      // Ball shadow on floor
      if (!ball.active) {
        ctx!.fillStyle = 'rgba(0,0,0,0.22)';
        ctx!.beginPath();
        ctx!.ellipse(ball.x, ball.y + BALL_RADIUS + 4, 18, 6, 0, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Basketball
      ctx!.save();
      ctx!.translate(ball.x, ball.y);
      ctx!.rotate(ball.rotation);
      const ballGrad = ctx!.createRadialGradient(-6, -6, 3, 0, 0, BALL_RADIUS);
      ballGrad.addColorStop(0, '#FB923C');
      ballGrad.addColorStop(0.75, '#EA580C');
      ballGrad.addColorStop(1, '#9A3412');
      ctx!.fillStyle = ballGrad;
      ctx!.beginPath();
      ctx!.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
      ctx!.fill();

      ctx!.strokeStyle = '#431407';
      ctx!.lineWidth = 1.6;
      ctx!.beginPath();
      ctx!.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.beginPath();
      ctx!.moveTo(-BALL_RADIUS, 0);
      ctx!.lineTo(BALL_RADIUS, 0);
      ctx!.moveTo(0, -BALL_RADIUS);
      ctx!.lineTo(0, BALL_RADIUS);
      ctx!.stroke();
      ctx!.restore();

      // Front Rim Bar (drawn after ball if ball is going in or behind)
      ctx!.strokeStyle = '#EA580C';
      ctx!.lineWidth = 6;
      ctx!.lineCap = 'round';
      ctx!.beginPath();
      ctx!.moveTo(hoopX - RIM_RADIUS, RIM_Y);
      ctx!.lineTo(hoopX + RIM_RADIUS, RIM_Y);
      ctx!.stroke();

      // Popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 36 * dt;
        p.alpha -= 1.1 * dt;
        if (p.alpha <= 0) {
          popups.splice(i, 1);
          continue;
        }
        ctx!.save();
        ctx!.globalAlpha = p.alpha;
        ctx!.font = '700 18px "Outfit", "Noto Sans TC", sans-serif';
        ctx!.textAlign = 'center';
        ctx!.fillStyle = p.color;
        ctx!.fillText(p.text, p.x, p.y);
        ctx!.restore();
      }

      ctx!.restore();
      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const myScore = state.scores[mySlot];
  const oppScore = state.scores[oppSlot];
  const myCombo = state.combos[mySlot];

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-3">
      {/* Scoreboard Bar */}
      <div className="grid grid-cols-3 items-center bg-white border border-slate-200 rounded-2xl px-4 py-3">
        <div className="flex flex-col">
          <span className="text-xs text-slate-500 truncate">{myPlayer?.name || '你'} (你)</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-blue-600 tabular-nums">{myScore}</span>
            {myCombo >= 2 && (
              <span className="text-xs font-semibold text-amber-600 tabular-nums">{myCombo}連擊</span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center">
          <span className="text-xs text-slate-500">剩餘時間</span>
          <span
            className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
              state.timeLeft <= 10 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {state.timeLeft}s
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-xs text-slate-500 truncate">{oppPlayer?.name || '對手'}</span>
          <div className="flex items-baseline gap-2">
            {state.combos[oppSlot] >= 2 && (
              <span className="text-xs font-semibold text-amber-600 tabular-nums">
                {state.combos[oppSlot]}連擊
              </span>
            )}
            <span className="text-2xl sm:text-3xl font-bold text-orange-600 tabular-nums">{oppScore}</span>
          </div>
        </div>
      </div>

      {/* Interactive Court Canvas */}
      <div className="relative bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 select-none">
        <canvas
          ref={canvasRef}
          className="w-full max-w-[420px] aspect-[420/540] mx-auto block touch-none cursor-grab active:cursor-grabbing"
        />
        {aimHint && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-950/80 text-white text-xs px-3 py-1.5 rounded-lg whitespace-nowrap">
            向上滑動拋射籃球 · 電腦可按空白鍵快投
          </div>
        )}
      </div>
    </div>
  );
};
