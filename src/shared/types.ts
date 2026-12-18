export type GameId = 'basketball' | 'racing' | 'sketch' | 'bingo' | 'gomoku';

export type AvatarId =
  | 'human-coder'
  | 'human-designer'
  | 'human-barista'
  | 'animal-shiba'
  | 'animal-cat'
  | 'animal-capybara';

export interface PlayerInfo {
  id: string;
  name: string;
  avatarId: AvatarId;
  slot: 0 | 1;
  ready: boolean;
  connected: boolean;
  score: number;
  isAi?: boolean;
}

export interface LobbyRoomSummary {
  code: string;
  gameId: GameId;
  hostName: string;
  playerCount: number;
  status: 'waiting' | 'playing';
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  slot: 0 | 1;
  name: string;
  text: string;
  ts: number;
}

export interface DrawPoint {
  x: number;
  y: number;
}

export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  points: DrawPoint[];
}

export interface SpaceAvatarState {
  slot: 0 | 1;
  x: number; // 0..800 logical space
  y: number; // 0..360 logical space
  facing: 'left' | 'right';
  bubble: string | null;
  bubbleTs: number;
}

export interface SpaceState {
  avatars: [SpaceAvatarState | null, SpaceAvatarState | null];
  doodles: DrawStroke[];
}

export interface BasketballState {
  durationSec: number;
  timeLeft: number;
  scores: [number, number];
  combos: [number, number];
  shotsMade: [number, number];
  lastShot: {
    slot: 0 | 1;
    points: number;
    swish: boolean;
    ts: number;
  } | null;
}

export interface RacingState {
  seed: number;
  targetDistance: number;
  durationSec: number;
  timeLeft: number;
  progress: [number, number];
  lanes: [number, number];
  speeds: [number, number];
  boosts: [number, number];
  finishedAt: [number | null, number | null];
}

export interface SketchGuessItem {
  id: string;
  slot: 0 | 1;
  name: string;
  text: string;
  correct: boolean;
}

export interface SketchState {
  round: number;
  totalRounds: number;
  drawerSlot: 0 | 1;
  phase: 'choosing' | 'drawing' | 'round_end';
  timeLeft: number;
  scores: [number, number];
  wordLength: number;
  wordCategory: string;
  hintText: string;
  wordChoices?: { word: string; category: string }[];
  secretWord?: string;
  revealedWord?: string;
  strokes: DrawStroke[];
  guesses: SketchGuessItem[];
  roundWinnerSlot: 0 | 1 | null;
}

export interface BingoState {
  phase: 'setup' | 'playing';
  setupReady: [boolean, boolean];
  calledNumbers: number[];
  currentTurn: 0 | 1;
  turnTimeLeft: number;
  lines: [number, number];
  markedCounts: [number, number];
  targetLines: number;
  lastPicked: { number: number; slot: 0 | 1 } | null;
  myBoard: (number | null)[];
  myWinningLines: number[][];
  opponentBoard?: (number | null)[];
  opponentWinningLines?: number[][];
}

export interface GomokuState {
  board: (0 | 1 | null)[];
  currentTurn: 0 | 1;
  lastMove: number | null;
  moveCount: number;
  winningCells: number[];
}

export type GameStatePayload =
  | { kind: 'basketball'; data: BasketballState }
  | { kind: 'racing'; data: RacingState }
  | { kind: 'sketch'; data: SketchState }
  | { kind: 'bingo'; data: BingoState }
  | { kind: 'gomoku'; data: GomokuState };

export interface RoomSnapshot {
  code: string;
  gameId: GameId;
  vsAi: boolean;
  sketchRounds: number;
  phase: 'lobby' | 'playing' | 'finished';
  players: [PlayerInfo | null, PlayerInfo | null];
  mySlot: 0 | 1 | null;
  winnerSlot: 0 | 1 | 'draw' | null;
  winReason: string | null;
  space: SpaceState;
  game: GameStatePayload | null;
  chat: ChatMessage[];
}

export type ClientMessage =
  | { type: 'lobby:subscribe' }
  | { type: 'room:create'; gameId: GameId; playerName: string; avatarId: AvatarId; clientId: string; sketchRounds?: number }
  | { type: 'room:join'; code: string; playerName: string; avatarId: AvatarId; clientId: string }
  | { type: 'room:leave' }
  | { type: 'room:select_game'; gameId: GameId }
  | { type: 'room:set_sketch_rounds'; rounds: number }
  | { type: 'room:update_profile'; playerName: string; avatarId: AvatarId }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:start' }
  | { type: 'room:rematch' }
  | { type: 'room:return_lobby' }
  | { type: 'room:chat'; text: string }
  | { type: 'space:move'; x: number; y: number; facing: 'left' | 'right' }
  | { type: 'space:doodle'; stroke: DrawStroke }
  | { type: 'space:doodle_clear' }
  | { type: 'game:basketball_shot'; scored: boolean; swish: boolean }
  | { type: 'game:racing_update'; progress: number; lane: number; speed: number; boosts: number; finished: boolean }
  | { type: 'game:sketch_choose'; word: string }
  | { type: 'game:sketch_stroke'; stroke: DrawStroke }
  | { type: 'game:sketch_undo' }
  | { type: 'game:sketch_clear' }
  | { type: 'game:sketch_guess'; text: string }
  | { type: 'game:bingo_set_board'; board: (number | null)[]; ready: boolean }
  | { type: 'game:bingo_pick'; number: number }
  | { type: 'game:gomoku_move'; index: number }
  | { type: 'game:resign' };

export type ServerMessage =
  | { type: 'lobby:list'; rooms: LobbyRoomSummary[] }
  | { type: 'room:state'; room: RoomSnapshot }
  | { type: 'room:closed'; reason: string }
  | { type: 'space:doodle_delta'; stroke: DrawStroke }
  | { type: 'space:doodle_clear_delta' }
  | { type: 'sketch:stroke_delta'; stroke: DrawStroke }
  | { type: 'sketch:clear_delta' }
  | { type: 'sketch:undo_delta' }
  | { type: 'error'; message: string };
