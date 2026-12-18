import { SKETCH_WORD_BANK } from '../shared/catalog';
import {
  AI_DRAWABLE_BLUEPRINTS,
  pickBingoAiNumber,
  pickGomokuAiMove,
} from './aiBot';
import type {
  AvatarId,
  BingoState,
  ChatMessage,
  ClientMessage,
  DrawStroke,
  GameId,
  GameStatePayload,
  PlayerInfo,
  RoomSnapshot,
  ServerMessage,
  SpaceState,
} from '../shared/types';

interface InternalSketchState {
  round: number;
  totalRounds: number;
  drawerSlot: 0 | 1;
  phase: 'choosing' | 'drawing' | 'round_end';
  timeLeft: number;
  scores: [number, number];
  wordChoices: { word: string; category: string }[];
  secretWord: string;
  wordCategory: string;
  strokes: DrawStroke[];
  guesses: { id: string; slot: 0 | 1; name: string; text: string; correct: boolean }[];
  roundWinnerSlot: 0 | 1 | null;
  revealedWord?: string;
}

interface InternalBingoState {
  phase: 'setup' | 'playing';
  setupReady: [boolean, boolean];
  calledNumbers: number[];
  currentTurn: 0 | 1;
  turnTimeLeft: number;
  boards: [(number | null)[], (number | null)[]];
  lines: [number, number];
  winningLines: [number[][], number[][]];
  targetLines: number;
  lastPicked: { number: number; slot: 0 | 1 } | null;
}

interface InternalRacingState {
  seed: number;
  targetDistance: number;
  durationSec: number;
  timeLeft: number;
  progress: [number, number];
  lanes: [number, number];
  speeds: [number, number];
  boosts: [number, number];
  finishedAt: [number | null, number | null];
  finishCountdown: number | null;
}

interface InternalBasketballState {
  durationSec: number;
  timeLeft: number;
  scores: [number, number];
  combos: [number, number];
  shotsMade: [number, number];
  lastShotAt: [number, number];
  lastShot: { slot: 0 | 1; points: number; swish: boolean; ts: number } | null;
}

interface InternalGomokuState {
  board: (0 | 1 | null)[];
  currentTurn: 0 | 1;
  lastMove: number | null;
  moveCount: number;
  winningCells: number[];
}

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

export function shuffleNumbers1to25(): number[] {
  const arr = Array.from({ length: 25 }, (_, i) => i + 1);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function evaluateBingoBoard(board: (number | null)[], called: Set<number>) {
  const markedCount = board.filter((n) => n !== null && called.has(n)).length;
  const winningLines = BINGO_LINES.filter((line) =>
    line.every((idx) => {
      const val = board[idx];
      return val !== null && called.has(val);
    })
  );
  return { winningLines, markedCount };
}

function pickRandomSketchWords(count: number) {
  const pool = [...SKETCH_WORD_BANK];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function buildSketchHint(secretWord: string, timeLeft: number): string {
  if (!secretWord) return '';
  const chars = Array.from(secretWord);
  if (timeLeft <= 30 && chars.length >= 2) {
    return chars.map((ch, idx) => (idx === 0 ? ch : '＿')).join(' ');
  }
  return chars.map(() => '＿').join(' ');
}

function checkGomokuWin(board: (0 | 1 | null)[], index: number, player: 0 | 1): number[] {
  const size = 15;
  const row = Math.floor(index / size);
  const col = index % size;
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (const [dr, dc] of dirs) {
    const line: number[] = [index];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < size && c >= 0 && c < size) {
        const idx = r * size + c;
        if (board[idx] === player) {
          line.push(idx);
          r += dr * sign;
          c += dc * sign;
        } else {
          break;
        }
      }
    }
    if (line.length >= 5) return line.slice(0, 5);
  }
  return [];
}

export class HostRoomEngine {
  public code: string;
  public gameId: GameId;
  public vsAi: boolean;
  public sketchRounds: number = 4;
  public phase: 'lobby' | 'playing' | 'finished' = 'lobby';
  public players: [PlayerInfo | null, PlayerInfo | null];
  public winnerSlot: 0 | 1 | 'draw' | null = null;
  public winReason: string | null = null;
  public chat: ChatMessage[] = [];
  public space: SpaceState;

  private timer: ReturnType<typeof setInterval> | null = null;
  private aiIntervals: ReturnType<typeof setInterval>[] = [];
  private aiTimeouts: ReturnType<typeof setTimeout>[] = [];
  private aiLoungeTimer: ReturnType<typeof setInterval> | null = null;

  private basketball?: InternalBasketballState;
  private racing?: InternalRacingState;
  private sketch?: InternalSketchState;
  private bingo?: InternalBingoState;
  private gomoku?: InternalGomokuState;

  private onEmitHost: (snapshot: RoomSnapshot) => void;
  private onSendGuest: (msg: ServerMessage) => void;

  constructor(
    code: string,
    gameId: GameId,
    vsAi: boolean,
    hostName: string,
    hostAvatar: AvatarId,
    hostClientId: string,
    onEmitHost: (snapshot: RoomSnapshot) => void,
    onSendGuest: (msg: ServerMessage) => void,
    sketchRounds = 4
  ) {
    this.code = code;
    this.gameId = gameId;
    this.vsAi = vsAi;
    this.sketchRounds = Math.max(1, Math.min(12, Math.round(sketchRounds) || 4));
    this.onEmitHost = onEmitHost;
    this.onSendGuest = onSendGuest;

    this.players = [
      {
        id: hostClientId,
        name: hostName,
        avatarId: hostAvatar,
        slot: 0,
        ready: false,
        connected: true,
        score: 0,
      },
      vsAi
        ? {
            id: 'ai-opponent',
            name: '水豚教練 (AI)',
            avatarId: 'animal-capybara',
            slot: 1,
            ready: true,
            connected: true,
            score: 0,
            isAi: true,
          }
        : null,
    ];

    this.space = {
      avatars: [
        { slot: 0, x: 240, y: 220, facing: 'right', bubble: null, bubbleTs: 0 },
        vsAi ? { slot: 1, x: 560, y: 210, facing: 'left', bubble: '隨時可以開戰！', bubbleTs: Date.now() } : null,
      ],
      doodles: [],
    };

    if (vsAi) {
      this.aiLoungeTimer = setInterval(() => {
        if (this.phase !== 'lobby' || !this.space.avatars[1]) return;
        const av = this.space.avatars[1];
        const nextX = Math.max(120, Math.min(680, av.x + (Math.random() * 140 - 70)));
        const nextY = Math.max(95, Math.min(300, av.y + (Math.random() * 70 - 35)));
        av.facing = nextX < av.x ? 'left' : 'right';
        av.x = Math.round(nextX);
        av.y = Math.round(nextY);
        this.broadcast();
      }, 4500);
    }
  }

  public destroy() {
    this.clearTimers();
    if (this.aiLoungeTimer) {
      clearInterval(this.aiLoungeTimer);
      this.aiLoungeTimer = null;
    }
  }

  private clearTimers() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.aiIntervals.forEach((t) => clearInterval(t));
    this.aiIntervals = [];
    this.aiTimeouts.forEach((t) => clearTimeout(t));
    this.aiTimeouts = [];
  }

  public joinGuest(name: string, avatarId: AvatarId, clientId: string): { ok: boolean; error?: string } {
    if (this.vsAi) {
      return { ok: false, error: '這是單人 AI 練習房，無法由其他玩家加入' };
    }
    const cleanName = (name || '挑戰者').trim().slice(0, 16) || '挑戰者';
    if (this.players[1] && this.players[1].id !== clientId && this.players[1].connected) {
      return { ok: false, error: '此雙人房間已滿，請建立新房間' };
    }
    const prevScore = this.players[1]?.id === clientId ? this.players[1].score : 0;
    this.players[1] = {
      id: clientId,
      name: cleanName,
      avatarId: avatarId || 'animal-shiba',
      slot: 1,
      ready: false,
      connected: true,
      score: prevScore,
    };
    if (!this.space.avatars[1]) {
      this.space.avatars[1] = {
        slot: 1,
        x: 560,
        y: 220,
        facing: 'left',
        bubble: '哈囉！我進來了',
        bubbleTs: Date.now(),
      };
    }
    this.broadcast();
    return { ok: true };
  }

  public markGuestDisconnected() {
    if (this.vsAi) return;
    if (this.players[1]) {
      this.players[1].connected = false;
      this.space.avatars[1] = null;
      this.broadcast();
    }
  }

  public removeGuest() {
    if (this.vsAi || !this.players[1]) return;
    const leavingName = this.players[1].name;
    this.players[1] = null;
    this.space.avatars[1] = null;
    if (this.phase === 'playing') {
      this.finishMatch(0, `${leavingName} 已離開房間，對戰結束`);
      return;
    }
    this.broadcast();
  }

  private buildGamePayload(slot: 0 | 1): GameStatePayload | null {
    if (this.phase === 'lobby') return null;

    if (this.gameId === 'basketball' && this.basketball) {
      const b = this.basketball;
      return {
        kind: 'basketball',
        data: {
          durationSec: b.durationSec,
          timeLeft: b.timeLeft,
          scores: [...b.scores],
          combos: [...b.combos],
          shotsMade: [...b.shotsMade],
          lastShot: b.lastShot,
        },
      };
    }

    if (this.gameId === 'racing' && this.racing) {
      const r = this.racing;
      return {
        kind: 'racing',
        data: {
          seed: r.seed,
          targetDistance: r.targetDistance,
          durationSec: r.durationSec,
          timeLeft: r.timeLeft,
          progress: [...r.progress],
          lanes: [...r.lanes],
          speeds: [...r.speeds],
          boosts: [...r.boosts],
          finishedAt: [...r.finishedAt],
        },
      };
    }

    if (this.gameId === 'sketch' && this.sketch) {
      const s = this.sketch;
      const isDrawer = slot === s.drawerSlot;
      return {
        kind: 'sketch',
        data: {
          round: s.round,
          totalRounds: s.totalRounds,
          drawerSlot: s.drawerSlot,
          phase: s.phase,
          timeLeft: s.timeLeft,
          scores: [...s.scores],
          wordLength: s.secretWord ? Array.from(s.secretWord).length : 0,
          wordCategory: s.wordCategory,
          hintText: s.phase === 'drawing' ? buildSketchHint(s.secretWord, s.timeLeft) : '',
          wordChoices: isDrawer && s.phase === 'choosing' ? s.wordChoices : undefined,
          secretWord: isDrawer && s.phase === 'drawing' ? s.secretWord : undefined,
          revealedWord: s.phase === 'round_end' || this.phase === 'finished' ? s.revealedWord : undefined,
          strokes: s.strokes,
          guesses: s.guesses,
          roundWinnerSlot: s.roundWinnerSlot,
        },
      };
    }

    if (this.gameId === 'bingo' && this.bingo) {
      const bg = this.bingo;
      const calledSet = new Set(bg.calledNumbers);
      const eval0 = evaluateBingoBoard(bg.boards[0], calledSet);
      const eval1 = evaluateBingoBoard(bg.boards[1], calledSet);
      const myEval = slot === 0 ? eval0 : eval1;
      const oppSlot: 0 | 1 = slot === 0 ? 1 : 0;
      const oppEval = oppSlot === 0 ? eval0 : eval1;
      const data: BingoState = {
        phase: bg.phase,
        setupReady: [...bg.setupReady],
        calledNumbers: [...bg.calledNumbers],
        currentTurn: bg.currentTurn,
        turnTimeLeft: bg.turnTimeLeft,
        lines: [eval0.winningLines.length, eval1.winningLines.length],
        markedCounts: [eval0.markedCount, eval1.markedCount],
        targetLines: bg.targetLines,
        lastPicked: bg.lastPicked,
        myBoard: [...bg.boards[slot]],
        myWinningLines: myEval.winningLines,
        opponentBoard: this.phase === 'finished' ? [...bg.boards[oppSlot]] : undefined,
        opponentWinningLines: this.phase === 'finished' ? oppEval.winningLines : undefined,
      };
      return { kind: 'bingo', data };
    }

    if (this.gameId === 'gomoku' && this.gomoku) {
      const g = this.gomoku;
      return {
        kind: 'gomoku',
        data: {
          board: [...g.board],
          currentTurn: g.currentTurn,
          lastMove: g.lastMove,
          moveCount: g.moveCount,
          winningCells: [...g.winningCells],
        },
      };
    }

    return null;
  }

  public getSnapshot(slot: 0 | 1): RoomSnapshot {
    return {
      code: this.code,
      gameId: this.gameId,
      vsAi: this.vsAi,
      sketchRounds: this.sketchRounds,
      phase: this.phase,
      players: [
        this.players[0] ? { ...this.players[0] } : null,
        this.players[1] ? { ...this.players[1] } : null,
      ],
      mySlot: slot,
      winnerSlot: this.winnerSlot,
      winReason: this.winReason,
      space: {
        avatars: [
          this.space.avatars[0] ? { ...this.space.avatars[0] } : null,
          this.space.avatars[1] ? { ...this.space.avatars[1] } : null,
        ],
        doodles: [...this.space.doodles],
      },
      game: this.buildGamePayload(slot),
      chat: this.chat.slice(-20),
    };
  }

  public broadcast() {
    this.onEmitHost(this.getSnapshot(0));
    if (!this.vsAi && this.players[1]?.connected) {
      this.onSendGuest({ type: 'room:state', room: this.getSnapshot(1) });
    }
  }

  private finishMatch(winnerSlot: 0 | 1 | 'draw', winReason: string) {
    this.clearTimers();
    this.phase = 'finished';
    this.winnerSlot = winnerSlot;
    this.winReason = winReason;
    if (winnerSlot === 0 && this.players[0]) this.players[0].score += 1;
    if (winnerSlot === 1 && this.players[1]) this.players[1].score += 1;
    this.broadcast();
  }

  private startGame() {
    this.clearTimers();
    this.phase = 'playing';
    this.winnerSlot = null;
    this.winReason = null;
    if (this.players[0]) this.players[0].ready = false;
    if (this.players[1]) this.players[1].ready = this.vsAi;

    if (this.gameId === 'basketball') {
      this.basketball = {
        durationSec: 60,
        timeLeft: 60,
        scores: [0, 0],
        combos: [0, 0],
        shotsMade: [0, 0],
        lastShotAt: [0, 0],
        lastShot: null,
      };
      this.timer = setInterval(() => {
        const b = this.basketball;
        if (!b || this.phase !== 'playing') return this.clearTimers();
        b.timeLeft -= 1;
        if (b.timeLeft <= 0) {
          b.timeLeft = 0;
          const [s0, s1] = b.scores;
          const winner: 0 | 1 | 'draw' = s0 > s1 ? 0 : s1 > s0 ? 1 : 'draw';
          const reason =
            winner === 'draw'
              ? `雙方皆得 ${s0} 分，平手收場！`
              : `${this.players[winner]?.name || '玩家'} 以 ${Math.max(s0, s1)} : ${Math.min(s0, s1)} 拿下投籃勝利！`;
          this.finishMatch(winner, reason);
          return;
        }
        this.broadcast();
      }, 1000);

      if (this.vsAi) {
        const aiShootTimer = setInterval(() => {
          const b = this.basketball;
          if (!b || this.phase !== 'playing') return;
          const scored = Math.random() < 0.66;
          const swish = scored && Math.random() < 0.38;
          this.handleAction(1, { type: 'game:basketball_shot', scored, swish });
        }, 1650);
        this.aiIntervals.push(aiShootTimer);
      }
    } else if (this.gameId === 'racing') {
      this.racing = {
        seed: Math.floor(Math.random() * 900000) + 100000,
        targetDistance: 1000,
        durationSec: 45,
        timeLeft: 45,
        progress: [0, 0],
        lanes: [1, 1],
        speeds: [0, 0],
        boosts: [1, 1],
        finishedAt: [null, null],
        finishCountdown: null,
      };
      this.timer = setInterval(() => {
        const r = this.racing;
        if (!r || this.phase !== 'playing') return this.clearTimers();
        r.timeLeft -= 1;
        if (r.finishCountdown !== null) r.finishCountdown -= 1;
        if (r.timeLeft <= 0 || (r.finishCountdown !== null && r.finishCountdown <= 0)) {
          const [f0, f1] = r.finishedAt;
          let winner: 0 | 1 | 'draw' = 'draw';
          if (f0 !== null && f1 !== null) winner = f0 < f1 ? 0 : f1 < f0 ? 1 : 'draw';
          else if (f0 !== null) winner = 0;
          else if (f1 !== null) winner = 1;
          else winner = r.progress[0] > r.progress[1] ? 0 : r.progress[1] > r.progress[0] ? 1 : 'draw';
          const reason =
            winner === 'draw'
              ? '雙車並駕齊驅，平手衝線！'
              : `${this.players[winner]?.name || '玩家'} 率先突破終點奪冠！`;
          this.finishMatch(winner, reason);
          return;
        }
        this.broadcast();
      }, 1000);

      if (this.vsAi) {
        let aiProg = 0;
        let aiLane = 1;
        let waitStart = 3; // matches 3s countdown
        const aiRaceTimer = setInterval(() => {
          const r = this.racing;
          if (!r || this.phase !== 'playing') return;
          if (waitStart > 0) {
            waitStart -= 0.5;
            return;
          }
          if (Math.random() < 0.25) {
            aiLane = Math.max(0, Math.min(2, aiLane + (Math.random() < 0.5 ? -1 : 1)));
          }
          const spd = 46 + Math.random() * 14;
          aiProg = Math.min(r.targetDistance, aiProg + spd * 0.5);
          this.handleAction(1, {
            type: 'game:racing_update',
            progress: aiProg,
            lane: aiLane,
            speed: Math.round(spd * 3.6),
            boosts: 1,
            finished: aiProg >= r.targetDistance,
          });
        }, 500);
        this.aiIntervals.push(aiRaceTimer);
      }
    } else if (this.gameId === 'sketch') {
      this.setupSketchRound(1, 0, [0, 0]);
    } else if (this.gameId === 'bingo') {
      this.bingo = {
        phase: 'setup',
        setupReady: [false, this.vsAi],
        calledNumbers: [],
        currentTurn: 0,
        turnTimeLeft: 20,
        boards: [Array(25).fill(null), this.vsAi ? shuffleNumbers1to25() : Array(25).fill(null)],
        lines: [0, 0],
        winningLines: [[], []],
        targetLines: 3,
        lastPicked: null,
      };
      this.timer = setInterval(() => {
        const bg = this.bingo;
        if (!bg || this.phase !== 'playing') return this.clearTimers();
        if (bg.phase !== 'playing') return;
        bg.turnTimeLeft -= 1;
        if (bg.turnTimeLeft <= 0) {
          const remaining = Array.from({ length: 25 }, (_, i) => i + 1).filter(
            (n) => !bg.calledNumbers.includes(n)
          );
          if (remaining.length > 0) {
            const autoNum = remaining[Math.floor(Math.random() * remaining.length)];
            this.executeBingoPick(bg.currentTurn, autoNum);
          }
          return;
        }
        this.broadcast();
      }, 1000);
    } else if (this.gameId === 'gomoku') {
      this.gomoku = {
        board: Array(225).fill(null),
        currentTurn: 0,
        lastMove: null,
        moveCount: 0,
        winningCells: [],
      };
    }

    this.broadcast();
  }

  private setupSketchRound(round: number, drawerSlot: 0 | 1, scores: [number, number]) {
    this.clearTimers();
    const isAiDrawer = this.vsAi && drawerSlot === 1;
    const bp = AI_DRAWABLE_BLUEPRINTS[Math.floor(Math.random() * AI_DRAWABLE_BLUEPRINTS.length)];

    this.sketch = {
      round,
      totalRounds: this.sketchRounds,
      drawerSlot,
      phase: isAiDrawer ? 'drawing' : 'choosing',
      timeLeft: isAiDrawer ? 60 : 12,
      scores,
      wordChoices: isAiDrawer ? [] : pickRandomSketchWords(3),
      secretWord: isAiDrawer ? bp.word : '',
      wordCategory: isAiDrawer ? bp.category : '',
      strokes: [],
      guesses: [],
      roundWinnerSlot: null,
    };

    if (isAiDrawer) {
      this.scheduleAiDrawing(bp.strokes);
    }

    this.timer = setInterval(() => {
      const s = this.sketch;
      if (!s || this.phase !== 'playing') return this.clearTimers();
      s.timeLeft -= 1;
      if (s.phase === 'choosing' && s.timeLeft <= 0) {
        const auto = s.wordChoices[0] || { word: '咖啡機', category: '茶水間' };
        s.secretWord = auto.word;
        s.wordCategory = auto.category;
        s.phase = 'drawing';
        s.timeLeft = 60;
        if (this.vsAi && s.drawerSlot === 0) {
          this.scheduleAiGuesser();
        }
        this.broadcast();
        return;
      }
      if (s.phase === 'drawing' && s.timeLeft <= 0) {
        s.phase = 'round_end';
        s.timeLeft = 4;
        s.revealedWord = s.secretWord;
        s.roundWinnerSlot = null;
        this.broadcast();
        return;
      }
      if (s.phase === 'round_end' && s.timeLeft <= 0) {
        this.advanceSketchRound();
        return;
      }
      this.broadcast();
    }, 1000);
  }

  private scheduleAiDrawing(strokes: DrawStroke[]) {
    strokes.forEach((st, idx) => {
      const t = setTimeout(() => {
        const s = this.sketch;
        if (!s || this.phase !== 'playing' || s.phase !== 'drawing' || s.drawerSlot !== 1) return;
        const copy: DrawStroke = {
          id: `${st.id}-${Date.now()}`,
          color: st.color,
          size: st.size,
          points: [...st.points],
        };
        s.strokes.push(copy);
        this.broadcast();
      }, 900 + idx * 800);
      this.aiTimeouts.push(t);
    });
  }

  private scheduleAiGuesser() {
    const t1 = setTimeout(() => {
      const s = this.sketch;
      if (!s || this.phase !== 'playing' || s.phase !== 'drawing' || s.drawerSlot !== 0) return;
      if (s.strokes.length >= 1) {
        const decoy = SKETCH_WORD_BANK.find((w) => w.category === s.wordCategory && w.word !== s.secretWord);
        if (decoy) {
          this.handleAction(1, { type: 'game:sketch_guess', text: decoy.word });
        }
      }
    }, 11000);

    const t2 = setTimeout(() => {
      const s = this.sketch;
      if (!s || this.phase !== 'playing' || s.phase !== 'drawing' || s.drawerSlot !== 0) return;
      if (s.strokes.length >= 3) {
        this.handleAction(1, { type: 'game:sketch_guess', text: s.secretWord });
      }
    }, 24000);

    const t3 = setTimeout(() => {
      const s = this.sketch;
      if (!s || this.phase !== 'playing' || s.phase !== 'drawing' || s.drawerSlot !== 0) return;
      if (s.strokes.length >= 2) {
        this.handleAction(1, { type: 'game:sketch_guess', text: s.secretWord });
      }
    }, 38000);

    this.aiTimeouts.push(t1, t2, t3);
  }

  private advanceSketchRound() {
    const s = this.sketch;
    if (!s) return;
    if (s.round >= s.totalRounds) {
      const [p0, p1] = s.scores;
      const winner: 0 | 1 | 'draw' = p0 > p1 ? 0 : p1 > p0 ? 1 : 'draw';
      const reason =
        winner === 'draw'
          ? `${s.totalRounds} 回合總分 ${p0} : ${p1} 平手！`
          : `${this.players[winner]?.name || '玩家'} 以總分 ${Math.max(p0, p1)} : ${Math.min(p0, p1)} 贏得你畫我猜！`;
      this.finishMatch(winner, reason);
      return;
    }
    this.setupSketchRound(s.round + 1, s.drawerSlot === 0 ? 1 : 0, [...s.scores]);
    this.broadcast();
  }

  private executeBingoPick(slot: 0 | 1, num: number) {
    const bg = this.bingo;
    if (!bg || this.phase !== 'playing' || bg.phase !== 'playing') return;
    if (bg.currentTurn !== slot) return;
    if (num < 1 || num > 25 || bg.calledNumbers.includes(num)) return;

    bg.calledNumbers.push(num);
    bg.lastPicked = { number: num, slot };

    const calledSet = new Set(bg.calledNumbers);
    const eval0 = evaluateBingoBoard(bg.boards[0], calledSet);
    const eval1 = evaluateBingoBoard(bg.boards[1], calledSet);
    bg.lines = [eval0.winningLines.length, eval1.winningLines.length];
    bg.winningLines = [eval0.winningLines, eval1.winningLines];

    const [l0, l1] = bg.lines;
    if (l0 >= bg.targetLines || l1 >= bg.targetLines) {
      const winner: 0 | 1 = l0 > l1 ? 0 : l1 > l0 ? 1 : slot;
      this.finishMatch(winner, `${this.players[winner]?.name || '玩家'} 率先達成 ${bg.lines[winner]} 條賓果連線！`);
      return;
    }
    if (bg.calledNumbers.length >= 25) {
      const winner: 0 | 1 | 'draw' = l0 > l1 ? 0 : l1 > l0 ? 1 : 'draw';
      this.finishMatch(winner, '所有號碼已開出，依最多連線數決勝負！');
      return;
    }

    bg.currentTurn = slot === 0 ? 1 : 0;
    bg.turnTimeLeft = 20;
    this.broadcast();

    if (this.vsAi && bg.currentTurn === 1) {
      const t = setTimeout(() => {
        if (!this.bingo || this.phase !== 'playing' || this.bingo.currentTurn !== 1) return;
        const aiPick = pickBingoAiNumber(this.bingo.boards[1], new Set(this.bingo.calledNumbers));
        this.executeBingoPick(1, aiPick);
      }, 800);
      this.aiTimeouts.push(t);
    }
  }

  public handleAction(slot: 0 | 1, msg: ClientMessage, onDelta?: (delta: ServerMessage) => void) {
    if (msg.type === 'room:update_profile') {
      const p = this.players[slot];
      if (p) {
        p.name = (msg.playerName || p.name).trim().slice(0, 16) || p.name;
        p.avatarId = msg.avatarId || p.avatarId;
        this.broadcast();
      }
      return;
    }

    if (msg.type === 'space:move') {
      const av = this.space.avatars[slot];
      if (av) {
        av.x = Math.max(40, Math.min(760, Math.round(msg.x)));
        av.y = Math.max(70, Math.min(320, Math.round(msg.y)));
        av.facing = msg.facing;
        this.broadcast();
      }
      return;
    }

    if (msg.type === 'space:doodle') {
      if (this.space.doodles.length < 400) {
        this.space.doodles.push(msg.stroke);
      }
      const delta: ServerMessage = { type: 'space:doodle_delta', stroke: msg.stroke };
      if (slot === 0 && !this.vsAi) this.onSendGuest(delta);
      else if (slot === 1) onDelta?.(delta);
      return;
    }

    if (msg.type === 'space:doodle_clear') {
      this.space.doodles = [];
      const delta: ServerMessage = { type: 'space:doodle_clear_delta' };
      if (slot === 0 && !this.vsAi) this.onSendGuest(delta);
      else if (slot === 1) onDelta?.(delta);
      return;
    }

    if (msg.type === 'room:select_game') {
      if (slot !== 0 || this.phase === 'playing') return;
      this.gameId = msg.gameId;
      this.phase = 'lobby';
      this.winnerSlot = null;
      this.winReason = null;
      this.broadcast();
      return;
    }

    if (msg.type === 'room:set_sketch_rounds') {
      if (slot !== 0 || this.phase === 'playing') return;
      const clamped = Math.max(1, Math.min(12, Math.round(Number(msg.rounds) || 4)));
      this.sketchRounds = clamped;
      this.broadcast();
      return;
    }

    if (msg.type === 'room:ready') {
      if (this.players[slot]) {
        this.players[slot]!.ready = Boolean(msg.ready);
        this.broadcast();
      }
      return;
    }

    if (msg.type === 'room:start') {
      if (slot !== 0) return;
      if (!this.players[0] || !this.players[1]) return;
      this.startGame();
      return;
    }

    if (msg.type === 'room:rematch') {
      if (!this.players[0] || !this.players[1]) return;
      this.startGame();
      return;
    }

    if (msg.type === 'room:return_lobby') {
      this.clearTimers();
      this.phase = 'lobby';
      this.winnerSlot = null;
      this.winReason = null;
      this.broadcast();
      return;
    }

    if (msg.type === 'room:chat') {
      const clean = (msg.text || '').trim().slice(0, 80);
      if (!clean || !this.players[slot]) return;
      this.chat.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot,
        name: this.players[slot]!.name,
        text: clean,
        ts: Date.now(),
      });
      if (this.chat.length > 40) this.chat = this.chat.slice(-40);
      const av = this.space.avatars[slot];
      if (av) {
        av.bubble = clean.slice(0, 26);
        av.bubbleTs = Date.now();
      }

      if (this.vsAi && slot === 0 && this.phase === 'lobby' && this.space.avatars[1]) {
        const replies = ['收到！準備開局吧', '今天手感不錯喔', '選好遊戲就按開始！', '水豚全力應戰中'];
        const t = setTimeout(() => {
          if (this.space.avatars[1]) {
            this.space.avatars[1].bubble = replies[Math.floor(Math.random() * replies.length)];
            this.space.avatars[1].bubbleTs = Date.now();
            this.broadcast();
          }
        }, 650);
        this.aiTimeouts.push(t);
      }

      this.broadcast();
      return;
    }

    if (msg.type === 'game:resign') {
      if (this.phase !== 'playing') return;
      const winner: 0 | 1 = slot === 0 ? 1 : 0;
      this.finishMatch(winner, `${this.players[slot]?.name || '玩家'} 主動認輸`);
      return;
    }

    if (this.phase !== 'playing') return;

    if (msg.type === 'game:basketball_shot' && this.gameId === 'basketball' && this.basketball) {
      const b = this.basketball;
      const now = Date.now();
      if (now - b.lastShotAt[slot] < 380) return;
      b.lastShotAt[slot] = now;
      if (msg.scored) {
        b.combos[slot] += 1;
        b.shotsMade[slot] += 1;
        const pts = b.combos[slot] >= 3 || msg.swish ? 3 : 2;
        b.scores[slot] += pts;
        b.lastShot = { slot, points: pts, swish: msg.swish, ts: now };
      } else {
        b.combos[slot] = 0;
      }
      this.broadcast();
      return;
    }

    if (msg.type === 'game:racing_update' && this.gameId === 'racing' && this.racing) {
      const r = this.racing;
      const clampedProg = Math.max(r.progress[slot], Math.min(r.targetDistance, Number(msg.progress) || 0));
      r.progress[slot] = clampedProg;
      r.lanes[slot] = Math.max(0, Math.min(2, Math.round(msg.lane)));
      r.speeds[slot] = Math.max(0, Math.min(420, Math.round(msg.speed)));
      r.boosts[slot] = Math.max(0, Math.min(5, Math.round(msg.boosts)));

      if ((msg.finished || clampedProg >= r.targetDistance) && r.finishedAt[slot] === null) {
        r.finishedAt[slot] = Date.now();
        r.progress[slot] = r.targetDistance;
        const other: 0 | 1 = slot === 0 ? 1 : 0;
        if (r.finishedAt[other] !== null) {
          const winner = r.finishedAt[0]! <= r.finishedAt[1]! ? 0 : 1;
          this.finishMatch(winner, `${this.players[winner]?.name || '玩家'} 搶先通過終點奪冠！`);
          return;
        } else {
          r.finishCountdown = 4;
        }
      }
      this.broadcast();
      return;
    }

    if (msg.type === 'game:sketch_choose' && this.gameId === 'sketch' && this.sketch) {
      const s = this.sketch;
      if (slot !== s.drawerSlot || s.phase !== 'choosing') return;
      const match = s.wordChoices.find((w) => w.word === msg.word);
      if (!match) return;
      s.secretWord = match.word;
      s.wordCategory = match.category;
      s.phase = 'drawing';
      s.timeLeft = 60;
      if (this.vsAi && s.drawerSlot === 0) {
        this.scheduleAiGuesser();
      }
      this.broadcast();
      return;
    }

    if (msg.type === 'game:sketch_stroke' && this.gameId === 'sketch' && this.sketch) {
      const s = this.sketch;
      if (slot !== s.drawerSlot || s.phase !== 'drawing') return;
      if (s.strokes.length < 600) s.strokes.push(msg.stroke);
      if (!this.vsAi) {
        const delta: ServerMessage = { type: 'sketch:stroke_delta', stroke: msg.stroke };
        if (slot === 0) this.onSendGuest(delta);
        else onDelta?.(delta);
      }
      return;
    }

    if (msg.type === 'game:sketch_undo' && this.gameId === 'sketch' && this.sketch) {
      const s = this.sketch;
      if (slot !== s.drawerSlot || s.phase !== 'drawing') return;
      s.strokes.pop();
      if (!this.vsAi) {
        const delta: ServerMessage = { type: 'sketch:undo_delta' };
        if (slot === 0) this.onSendGuest(delta);
        else onDelta?.(delta);
      }
      return;
    }

    if (msg.type === 'game:sketch_clear' && this.gameId === 'sketch' && this.sketch) {
      const s = this.sketch;
      if (slot !== s.drawerSlot || s.phase !== 'drawing') return;
      s.strokes = [];
      if (!this.vsAi) {
        const delta: ServerMessage = { type: 'sketch:clear_delta' };
        if (slot === 0) this.onSendGuest(delta);
        else onDelta?.(delta);
      }
      return;
    }

    if (msg.type === 'game:sketch_guess' && this.gameId === 'sketch' && this.sketch) {
      const s = this.sketch;
      if (slot === s.drawerSlot || s.phase !== 'drawing') return;
      const rawText = (msg.text || '').trim().slice(0, 30);
      if (!rawText) return;
      const isCorrect = rawText.toLowerCase() === s.secretWord.trim().toLowerCase();
      s.guesses.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot,
        name: this.players[slot]?.name || '玩家',
        text: isCorrect ? '答對了！' : rawText,
        correct: isCorrect,
      });
      if (s.guesses.length > 20) s.guesses = s.guesses.slice(-20);

      if (isCorrect) {
        s.scores[slot] += 10 + Math.ceil(s.timeLeft / 5);
        s.scores[s.drawerSlot] += 10 + Math.ceil(s.timeLeft / 8);
        s.phase = 'round_end';
        s.timeLeft = 4;
        s.revealedWord = s.secretWord;
        s.roundWinnerSlot = slot;
      }
      this.broadcast();
      return;
    }

    if (msg.type === 'game:bingo_set_board' && this.gameId === 'bingo' && this.bingo) {
      const bg = this.bingo;
      if (bg.phase !== 'setup') return;
      const validNums = msg.board.filter((n): n is number => n !== null && n >= 1 && n <= 25);
      const unique = new Set(validNums);
      if (msg.board.length === 25 && unique.size === 25) {
        bg.boards[slot] = [...msg.board];
        bg.setupReady[slot] = Boolean(msg.ready);
        if (bg.setupReady[0] && bg.setupReady[1]) {
          bg.phase = 'playing';
          bg.turnTimeLeft = 20;
        }
        this.broadcast();
      }
      return;
    }

    if (msg.type === 'game:bingo_pick' && this.gameId === 'bingo') {
      this.executeBingoPick(slot, Number(msg.number));
      return;
    }

    if (msg.type === 'game:gomoku_move' && this.gameId === 'gomoku' && this.gomoku) {
      const g = this.gomoku;
      if (g.currentTurn !== slot) return;
      const idx = Number(msg.index);
      if (!Number.isInteger(idx) || idx < 0 || idx >= 225 || g.board[idx] !== null) return;

      g.board[idx] = slot;
      g.lastMove = idx;
      g.moveCount += 1;

      const winLine = checkGomokuWin(g.board, idx, slot);
      if (winLine.length >= 5) {
        g.winningCells = winLine;
        const colorName = slot === 0 ? '黑棋' : '白棋';
        this.finishMatch(slot, `${this.players[slot]?.name || '玩家'} (${colorName}) 五子連線獲勝！`);
        return;
      }

      if (g.moveCount >= 225) {
        this.finishMatch('draw', '棋盤已滿，雙方平手！');
        return;
      }

      g.currentTurn = slot === 0 ? 1 : 0;
      this.broadcast();

      if (this.vsAi && g.currentTurn === 1) {
        const t = setTimeout(() => {
          if (!this.gomoku || this.phase !== 'playing' || this.gomoku.currentTurn !== 1) return;
          const aiIdx = pickGomokuAiMove(this.gomoku.board, 1);
          this.handleAction(1, { type: 'game:gomoku_move', index: aiIdx });
        }, 480);
        this.aiTimeouts.push(t);
      }
    }
  }
}
