import Dexie, { type EntityTable, type Table } from "dexie";
import type { Hit } from "./detect";
import type { Analysis, Archive, Attempt, CachedEval, Exercise, Game, Line, Setting } from "./types";

/** Concepts found in one analysis. A copy: it can always be worked out again. */
export interface StoredConcepts {
  analysisId: number;
  gameId: string;
  version: number;
  hits: Hit[];
}

// Schema changes go in a new `version(n)` block with an upgrade function; never
// edit a published one. Dexie runs them in order and keeps existing data.
export class EloUpDb extends Dexie {
  games!: EntityTable<Game, "id">;
  analyses!: EntityTable<Analysis, "id">;
  archives!: Table<Archive, [string, string]>;
  exercises!: EntityTable<Exercise, "id">;
  attempts!: EntityTable<Attempt, "id">;
  evals!: EntityTable<CachedEval, "key">;
  lines!: EntityTable<Line, "id">;
  concepts!: EntityTable<StoredConcepts, "analysisId">;
  settings!: EntityTable<Setting, "key">;

  constructor(name = "eloup") {
    super(name);
    this.version(1).stores({
      games: "id, player, status, [player+playedAt], [player+status]",
      analyses: "++id, gameId, [gameId+current]",
      archives: "[player+month], player",
      exercises: "id, player, gameId, [player+due], [player+theme]",
      attempts: "++id, exerciseId, [player+at]",
      evals: "key",
      settings: "key",
    });
    this.version(2).stores({ lines: "id, player, gameId, [player+updatedAt]" });
    this.version(3).stores({ concepts: "analysisId, gameId" });
    // Finds the newest game with a status without reading the whole library.
    this.version(4).stores({ games: "id, player, status, [player+playedAt], [player+status], [player+status+playedAt]" });
  }
}

export const db = new EloUpDb();

export interface Settings {
  username: string;
  depth: number;
  workers: number;
  /** Analyse the whole library by itself, newest first. */
  analyzeAll: boolean;
  boardTheme: string;
  pieceSet: string;
  sound: boolean;
  /** Strength of the engine when a game is played on. 0: like my opponent. */
  rivalElo: number;
  /** Finished lessons of the academy. */
  learned: string[];
  paused: boolean;
  lastSync: number;
  /** Last version whose news were shown. */
  seenVersion: string;
}

export const DEFAULT_SETTINGS: Settings = {
  username: "",
  depth: 12,
  workers: 1,
  analyzeAll: true,
  boardTheme: "wood",
  pieceSet: "celtic",
  sound: true,
  rivalElo: 0,
  learned: [],
  paused: false,
  lastSync: 0,
  seenVersion: "",
};

export async function getSettings(): Promise<Settings> {
  const stored = Object.fromEntries((await db.settings.toArray()).map((r) => [r.key, r.value]));
  // Before 0.7 the setting was a number of games, and 0 meant none.
  return { ...DEFAULT_SETTINGS, analyzeAll: stored.autoAnalyze !== 0, ...stored };
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await db.settings.bulkPut(Object.entries(patch).map(([key, value]) => ({ key, value })));
}
