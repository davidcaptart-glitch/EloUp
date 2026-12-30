export type Color = "w" | "b";
export type Outcome = "win" | "loss" | "draw";
export type Severity = "good" | "inaccuracy" | "mistake" | "blunder";
export type Phase = "opening" | "middlegame" | "endgame";

/** Engine score from White's point of view. Exactly one field is set. */
export interface Score {
  cp: number | null;
  mate: number | null;
}

export interface EngineLine extends Score {
  /** Full line in UCI, starting with the move to play. Empty if the game is over. */
  pv: string[];
}

/** new → queued → done | error. `unsupported`: variants, kept but never analysed. */
export type GameStatus = "new" | "queued" | "done" | "error" | "unsupported";

export interface Game {
  id: string;
  /** Lower-case username this library entry belongs to. */
  player: string;
  source: "chesscom" | "pgn";
  playedAt: number;
  timeClass: string;
  timeControl: string;
  white: string;
  black: string;
  whiteElo: number | null;
  blackElo: number | null;
  result: string;
  /** null when the player's name does not appear in an imported PGN. */
  myColor: Color | null;
  outcome: Outcome | null;
  eco: string | null;
  opening: string | null;
  plies: number;
  variant: string;
  /** The exact text received. Never rewritten. */
  pgn: string;
  url: string | null;
  status: GameStatus;
  error?: string;
  summary?: GameSummary;
}

export interface GameSummary {
  accuracy: number;
  acpl: number;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
  /** Mistakes and blunders of each kind. Missing in summaries made before 0.7. */
  themes?: Partial<Record<ThemeId, number>>;
}

export type ThemeId =
  | "mate"
  | "back_rank"
  | "hanging"
  | "free_piece"
  | "fork"
  | "pin"
  | "skewer"
  | "discovered"
  | "calculation"
  | "king_safety"
  | "opening"
  | "endgame"
  | "positional";

/** Why a move was wrong, with the facts that prove it. */
export interface Theme {
  id: ThemeId;
  /** `missed`: my best move did this. `allowed`: my move let the rival do it. */
  side: "missed" | "allowed";
  squares: string[];
  piece?: string;
}

export interface MoveAnalysis {
  ply: number;
  san: string;
  uci: string;
  before: Score;
  after: Score;
  /** Engine's best line from the position before the move (UCI). */
  best: string[];
  /** Engine's reply to the move actually played (UCI). */
  reply: string[];
  severity: Severity;
  /** Winning-probability points the mover gave away (0–100). */
  loss: number;
  phase: Phase;
  /** Moves about as good as the best one. Only for verified errors. */
  accepted?: string[];
  theme?: Theme;
  /** Seconds left after the move, and seconds spent on it. */
  clock?: number;
  spent?: number;
}

export interface Analysis {
  id?: number;
  gameId: string;
  /** 1 for the analysis in use, 0 for the ones kept as history. */
  current: 0 | 1;
  engine: string;
  depth: number;
  classifier: number;
  createdAt: number;
  moves: MoveAnalysis[];
}

export interface Exercise {
  id: string;
  player: string;
  source: "own" | "lichess";
  /** Position to solve; the side to move is the one training. */
  fen: string;
  /** UCI moves starting with the solver's move. */
  solution: string[];
  accepted: string[];
  theme: ThemeId;
  rating: number | null;
  gameId: string | null;
  ply: number | null;
  /** What was played in the game (own exercises). */
  played: string | null;
  /** Spaced repetition: consecutive successes and next review date. */
  level: number;
  due: number;
  createdAt: number;
}

/** What counts as done when there is no mate to reach: `hold` keeps the draw
 *  and `mini` stops after some moves to see how I stand. */
export type Goal = { kind: "win" } | { kind: "hold"; moves: number } | { kind: "mini"; moves: number };

/** My own continuation: a game played on against the engine, or a variation. */
export interface Line {
  id: string;
  player: string;
  /** Game it comes from and index of the game move that its first move replaces. */
  gameId: string | null;
  ply: number;
  title: string;
  kind: "play" | "analysis";
  fen: string;
  /** My side. */
  color: Color;
  moves: string[];
  ending: { result: Outcome; reason: string } | null;
  /** Moves corrected on the way. */
  fixed: number;
  rivalElo?: number;
  rivalName?: string;
  strict?: boolean;
  goal?: Goal;
  createdAt: number;
  updatedAt: number;
}

export interface Attempt {
  id?: number;
  exerciseId: string;
  player: string;
  theme: ThemeId;
  solved: 0 | 1;
  at: number;
}

export interface Archive {
  player: string;
  month: string;
  status: "ok" | "error";
  attempts: number;
  games: number;
  fetchedAt: number;
  error: string | null;
}

export interface Setting {
  key: string;
  value: unknown;
}

export interface CachedEval {
  key: string;
  lines: EngineLine[];
}
