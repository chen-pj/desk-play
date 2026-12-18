import type { DrawPoint, DrawStroke } from '../shared/types';

// --- Gomoku Tactical AI ---
export function pickGomokuAiMove(board: (0 | 1 | null)[], aiSlot: 0 | 1): number {
  const size = 15;
  const oppSlot: 0 | 1 = aiSlot === 0 ? 1 : 0;

  let emptyCount = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) emptyCount++;
  }
  if (emptyCount === 225) return 7 * size + 7;

  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  function evalLine(r: number, c: number, dr: number, dc: number, player: 0 | 1): number {
    let count = 1;
    let openEnds = 0;

    for (const sign of [1, -1]) {
      let nr = r + dr * sign;
      let nc = c + dc * sign;
      while (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        const val = board[nr * size + nc];
        if (val === player) {
          count++;
          nr += dr * sign;
          nc += dc * sign;
        } else {
          if (val === null) openEnds++;
          break;
        }
      }
    }

    if (count >= 5) return 100000;
    if (count === 4 && openEnds === 2) return 18000;
    if (count === 4 && openEnds === 1) return 3500;
    if (count === 3 && openEnds === 2) return 2800;
    if (count === 3 && openEnds === 1) return 450;
    if (count === 2 && openEnds === 2) return 220;
    if (count === 2 && openEnds === 1) return 50;
    return 10;
  }

  let bestScore = -1;
  let bestMoves: number[] = [];

  for (let idx = 0; idx < 225; idx++) {
    if (board[idx] !== null) continue;
    const r = Math.floor(idx / size);
    const c = idx % size;

    // Only consider cells within 2 steps of an existing stone for speed & focus
    let hasNeighbor = false;
    for (let dr = -2; dr <= 2 && !hasNeighbor; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] !== null) {
          hasNeighbor = true;
          break;
        }
      }
    }
    if (!hasNeighbor) continue;

    let attackScore = 0;
    let defendScore = 0;
    for (const [dr, dc] of dirs) {
      attackScore += evalLine(r, c, dr, dc, aiSlot);
      defendScore += evalLine(r, c, dr, dc, oppSlot);
    }

    const centerBonus = 14 - (Math.abs(r - 7) + Math.abs(c - 7));
    const total = Math.max(attackScore * 1.15, defendScore) + attackScore * 0.25 + centerBonus;

    if (total > bestScore) {
      bestScore = total;
      bestMoves = [idx];
    } else if (Math.abs(total - bestScore) < 5) {
      bestMoves.push(idx);
    }
  }

  if (bestMoves.length > 0) {
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }
  for (let i = 0; i < 225; i++) {
    if (board[i] === null) return i;
  }
  return 0;
}

// --- Bingo Tactical AI ---
const BINGO_LINES: number[][] = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export function pickBingoAiNumber(aiBoard: (number | null)[], called: Set<number>): number {
  let bestNum = -1;
  let bestScore = -1;

  for (let idx = 0; idx < 25; idx++) {
    const num = aiBoard[idx];
    if (num === null || called.has(num)) continue;

    let score = 0;
    for (const line of BINGO_LINES) {
      if (!line.includes(idx)) continue;
      const markedInLine = line.filter((cellIdx) => {
        const val = aiBoard[cellIdx];
        return val !== null && called.has(val);
      }).length;
      if (markedInLine === 4) score += 1000;
      else if (markedInLine === 3) score += 120;
      else if (markedInLine === 2) score += 30;
      else score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestNum = num;
    }
  }

  if (bestNum !== -1) return bestNum;
  for (let n = 1; n <= 25; n++) {
    if (!called.has(n)) return n;
  }
  return 1;
}

// --- Sketch & Guess Procedural Vector Drawings for AI ---
function circlePts(cx: number, cy: number, r: number, steps = 20): DrawPoint[] {
  const pts: DrawPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push({ x: Math.round(cx + Math.cos(a) * r), y: Math.round(cy + Math.sin(a) * r) });
  }
  return pts;
}

function mkStroke(id: string, color: string, size: number, points: DrawPoint[]): DrawStroke {
  return { id, color, size, points };
}

export interface AiDrawableBlueprint {
  word: string;
  category: string;
  strokes: DrawStroke[];
}

export const AI_DRAWABLE_BLUEPRINTS: AiDrawableBlueprint[] = [
  {
    word: '太陽',
    category: '自然',
    strokes: [
      mkStroke('s1', '#D97706', 8, circlePts(300, 210, 62)),
      mkStroke('s2', '#D97706', 6, [{ x: 300, y: 110 }, { x: 300, y: 135 }]),
      mkStroke('s3', '#D97706', 6, [{ x: 300, y: 285 }, { x: 300, y: 310 }]),
      mkStroke('s4', '#D97706', 6, [{ x: 200, y: 210 }, { x: 225, y: 210 }]),
      mkStroke('s5', '#D97706', 6, [{ x: 375, y: 210 }, { x: 400, y: 210 }]),
      mkStroke('s6', '#D97706', 6, [{ x: 230, y: 140 }, { x: 250, y: 160 }]),
      mkStroke('s7', '#D97706', 6, [{ x: 350, y: 260 }, { x: 370, y: 280 }]),
      mkStroke('s8', '#D97706', 6, [{ x: 370, y: 140 }, { x: 350, y: 160 }]),
      mkStroke('s9', '#D97706', 6, [{ x: 250, y: 260 }, { x: 230, y: 280 }]),
    ],
  },
  {
    word: '房子',
    category: '建築',
    strokes: [
      mkStroke('h1', '#DC2626', 8, [{ x: 180, y: 200 }, { x: 300, y: 100 }, { x: 420, y: 200 }, { x: 180, y: 200 }]),
      mkStroke('h2', '#0F172A', 6, [{ x: 205, y: 200 }, { x: 205, y: 335 }, { x: 395, y: 335 }, { x: 395, y: 200 }]),
      mkStroke('h3', '#D97706', 6, [{ x: 275, y: 335 }, { x: 275, y: 255 }, { x: 325, y: 255 }, { x: 325, y: 335 }]),
      mkStroke('h4', '#2563EB', 5, [{ x: 225, y: 230 }, { x: 255, y: 230 }, { x: 255, y: 260 }, { x: 225, y: 260 }, { x: 225, y: 230 }]),
      mkStroke('h5', '#0F172A', 5, [{ x: 360, y: 148 }, { x: 360, y: 112 }, { x: 382, y: 112 }, { x: 382, y: 168 }]),
    ],
  },
  {
    word: '珍珠奶茶',
    category: '飲品',
    strokes: [
      mkStroke('b1', '#0F172A', 6, [{ x: 235, y: 145 }, { x: 255, y: 345 }, { x: 345, y: 345 }, { x: 365, y: 145 }, { x: 235, y: 145 }]),
      mkStroke('b2', '#D97706', 8, [{ x: 245, y: 205 }, { x: 355, y: 205 }]),
      mkStroke('b3', '#DC2626', 8, [{ x: 318, y: 78 }, { x: 298, y: 260 }]),
      mkStroke('b4', '#0F172A', 12, [{ x: 272, y: 315 }, { x: 273, y: 315 }]),
      mkStroke('b5', '#0F172A', 12, [{ x: 300, y: 322 }, { x: 301, y: 322 }]),
      mkStroke('b6', '#0F172A', 12, [{ x: 328, y: 315 }, { x: 329, y: 315 }]),
      mkStroke('b7', '#0F172A', 12, [{ x: 285, y: 295 }, { x: 286, y: 295 }]),
      mkStroke('b8', '#0F172A', 12, [{ x: 315, y: 295 }, { x: 316, y: 295 }]),
    ],
  },
  {
    word: '雨傘',
    category: '生活',
    strokes: [
      mkStroke('u1', '#2563EB', 8, [
        { x: 185, y: 210 },
        { x: 210, y: 140 },
        { x: 300, y: 110 },
        { x: 390, y: 140 },
        { x: 415, y: 210 },
      ]),
      mkStroke('u2', '#2563EB', 6, [
        { x: 185, y: 210 },
        { x: 223, y: 195 },
        { x: 261, y: 210 },
        { x: 300, y: 195 },
        { x: 339, y: 210 },
        { x: 377, y: 195 },
        { x: 415, y: 210 },
      ]),
      mkStroke('u3', '#0F172A', 6, [
        { x: 300, y: 95 },
        { x: 300, y: 330 },
        { x: 285, y: 348 },
        { x: 268, y: 342 },
      ]),
    ],
  },
  {
    word: '眼鏡',
    category: '生活',
    strokes: [
      mkStroke('g1', '#0F172A', 7, circlePts(225, 215, 52)),
      mkStroke('g2', '#0F172A', 7, circlePts(375, 215, 52)),
      mkStroke('g3', '#0F172A', 7, [{ x: 277, y: 210 }, { x: 300, y: 202 }, { x: 323, y: 210 }]),
      mkStroke('g4', '#0F172A', 6, [{ x: 173, y: 205 }, { x: 135, y: 175 }]),
      mkStroke('g5', '#0F172A', 6, [{ x: 427, y: 205 }, { x: 465, y: 175 }]),
    ],
  },
  {
    word: '貓咪',
    category: '動物',
    strokes: [
      mkStroke('c1', '#D97706', 7, circlePts(300, 230, 75)),
      mkStroke('c2', '#D97706', 7, [{ x: 235, y: 185 }, { x: 225, y: 115 }, { x: 275, y: 158 }]),
      mkStroke('c3', '#D97706', 7, [{ x: 365, y: 185 }, { x: 375, y: 115 }, { x: 325, y: 158 }]),
      mkStroke('c4', '#0F172A', 8, [{ x: 272, y: 215 }, { x: 272, y: 217 }]),
      mkStroke('c5', '#0F172A', 8, [{ x: 328, y: 215 }, { x: 328, y: 217 }]),
      mkStroke('c6', '#DC2626', 6, [{ x: 292, y: 242 }, { x: 308, y: 242 }, { x: 300, y: 252 }, { x: 292, y: 242 }]),
      mkStroke('c7', '#0F172A', 4, [{ x: 185, y: 228 }, { x: 235, y: 235 }]),
      mkStroke('c8', '#0F172A', 4, [{ x: 185, y: 252 }, { x: 235, y: 248 }]),
      mkStroke('c9', '#0F172A', 4, [{ x: 415, y: 228 }, { x: 365, y: 235 }]),
      mkStroke('c10', '#0F172A', 4, [{ x: 415, y: 252 }, { x: 365, y: 248 }]),
    ],
  },
  {
    word: '西瓜',
    category: '水果',
    strokes: [
      mkStroke('w1', '#059669', 10, [{ x: 165, y: 220 }, { x: 230, y: 315 }, { x: 300, y: 340 }, { x: 370, y: 315 }, { x: 435, y: 220 }]),
      mkStroke('w2', '#DC2626', 8, [{ x: 175, y: 215 }, { x: 425, y: 215 }]),
      mkStroke('w3', '#DC2626', 12, [{ x: 215, y: 240 }, { x: 300, y: 315 }, { x: 385, y: 240 }]),
      mkStroke('w4', '#0F172A', 8, [{ x: 260, y: 245 }, { x: 262, y: 248 }]),
      mkStroke('w5', '#0F172A', 8, [{ x: 300, y: 265 }, { x: 302, y: 268 }]),
      mkStroke('w6', '#0F172A', 8, [{ x: 340, y: 245 }, { x: 342, y: 248 }]),
    ],
  },
  {
    word: '披薩',
    category: '美食',
    strokes: [
      mkStroke('p1', '#D97706', 8, [{ x: 300, y: 95 }, { x: 195, y: 325 }, { x: 405, y: 325 }, { x: 300, y: 95 }]),
      mkStroke('p2', '#D97706', 12, [{ x: 195, y: 325 }, { x: 300, y: 345 }, { x: 405, y: 325 }]),
      mkStroke('p3', '#DC2626', 12, circlePts(300, 200, 14, 12)),
      mkStroke('p4', '#DC2626', 12, circlePts(265, 270, 14, 12)),
      mkStroke('p5', '#DC2626', 12, circlePts(335, 275, 14, 12)),
    ],
  },
  {
    word: '腳踏車',
    category: '交通',
    strokes: [
      mkStroke('bk1', '#0F172A', 6, circlePts(195, 275, 48)),
      mkStroke('bk2', '#0F172A', 6, circlePts(405, 275, 48)),
      mkStroke('bk3', '#2563EB', 6, [{ x: 195, y: 275 }, { x: 280, y: 275 }, { x: 345, y: 185 }, { x: 245, y: 185 }, { x: 195, y: 275 }]),
      mkStroke('bk4', '#2563EB', 6, [{ x: 280, y: 275 }, { x: 235, y: 160 }]),
      mkStroke('bk5', '#0F172A', 8, [{ x: 218, y: 160 }, { x: 256, y: 160 }]),
      mkStroke('bk6', '#2563EB', 6, [{ x: 405, y: 275 }, { x: 340, y: 155 }, { x: 372, y: 155 }]),
    ],
  },
  {
    word: '筆電',
    category: '辦公桌',
    strokes: [
      mkStroke('l1', '#0F172A', 7, [{ x: 185, y: 115 }, { x: 415, y: 115 }, { x: 415, y: 265 }, { x: 185, y: 265 }, { x: 185, y: 115 }]),
      mkStroke('l2', '#2563EB', 5, [{ x: 205, y: 135 }, { x: 395, y: 135 }, { x: 395, y: 245 }, { x: 205, y: 245 }, { x: 205, y: 135 }]),
      mkStroke('l3', '#0F172A', 7, [{ x: 185, y: 265 }, { x: 145, y: 335 }, { x: 455, y: 335 }, { x: 415, y: 265 }]),
      mkStroke('l4', '#0F172A', 4, [{ x: 200, y: 292 }, { x: 400, y: 292 }]),
      mkStroke('l5', '#0F172A', 4, [{ x: 265, y: 312 }, { x: 335, y: 312 }]),
    ],
  },
  {
    word: '仙人掌',
    category: '植物',
    strokes: [
      mkStroke('cx1', '#D97706', 7, [{ x: 235, y: 280 }, { x: 250, y: 355 }, { x: 350, y: 355 }, { x: 365, y: 280 }, { x: 235, y: 280 }]),
      mkStroke('cx2', '#059669', 14, [{ x: 300, y: 278 }, { x: 300, y: 130 }]),
      mkStroke('cx3', '#059669', 12, [{ x: 300, y: 225 }, { x: 240, y: 225 }, { x: 240, y: 170 }]),
      mkStroke('cx4', '#059669', 12, [{ x: 300, y: 195 }, { x: 360, y: 195 }, { x: 360, y: 145 }]),
      mkStroke('cx5', '#DC2626', 8, circlePts(300, 112, 10, 10)),
    ],
  },
  {
    word: '火箭',
    category: '太空',
    strokes: [
      mkStroke('r1', '#2563EB', 7, [{ x: 300, y: 75 }, { x: 255, y: 165 }, { x: 255, y: 285 }, { x: 345, y: 285 }, { x: 345, y: 165 }, { x: 300, y: 75 }]),
      mkStroke('r2', '#DC2626', 6, [{ x: 255, y: 235 }, { x: 215, y: 300 }, { x: 255, y: 285 }]),
      mkStroke('r3', '#DC2626', 6, [{ x: 345, y: 235 }, { x: 385, y: 300 }, { x: 345, y: 285 }]),
      mkStroke('r4', '#0F172A', 6, circlePts(300, 185, 22, 16)),
      mkStroke('r5', '#D97706', 8, [{ x: 275, y: 292 }, { x: 300, y: 360 }, { x: 325, y: 292 }]),
    ],
  },
];
