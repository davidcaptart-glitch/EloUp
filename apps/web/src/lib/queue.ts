import Dexie from "dexie";
import { analyzeMoves, fillThemes, saveAnalysis } from "./analyze";
import { movesOf } from "./chess";
import { db, getSettings, saveSettings } from "./db";
import { Engine, whenIdle, workerPort } from "./engine";
import type { Game } from "./types";

// What is left to do is the status stored with each game, so it survives a
// closed app: `queued` was asked by hand and goes first; `new` is the rest of
// the library, newest first. A Web Lock lets only one tab work on it.

export interface QueueState {
  running: boolean;
  /** Another tab holds the lock. */
  elsewhere: boolean;
  /** Share done of each game being analysed. */
  active: Record<string, number>;
  /** Average milliseconds between finished games, once it means something. */
  pace: number | null;
  /** Keep the screen on until told otherwise, to leave the phone working. */
  awake: boolean;
  /** Why the analysis stopped by itself. */
  problem: string | null;
}

const IDLE: QueueState = { running: false, elsewhere: false, active: {}, pace: null, awake: false, problem: null };
/** Failures in a row that point to the engine or the storage, not to a game. */
const MAX_FAILURES = 3;
/** Games timed before estimating what is left. */
const TIMED = 3;
/** A longer gap means that the phone suspended the app. */
const SUSPENDED = 10 * 60_000;

let state = IDLE;
const listeners = new Set<() => void>();
let controller: AbortController | null = null;
let starting = false;

function set(patch: Partial<QueueState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const queueState = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  get: () => state,
  initial: () => IDLE,
};

/** Analyse these games before the rest. */
export async function enqueue(gameIds: string[]): Promise<void> {
  await db.games.where("id").anyOf(gameIds).and((g) => g.status !== "unsupported").modify({ status: "queued" });
  await saveSettings({ paused: false });
  void runQueue();
}

/** Queue the latest games that were never analysed. */
export async function enqueueLatest(player: string, count: number): Promise<number> {
  const ids = await newGames(player).reverse().limit(count).primaryKeys();
  if (ids.length) await enqueue(ids);
  return ids.length;
}

export async function pause(): Promise<void> {
  await saveSettings({ paused: true });
  controller?.abort();
}

export async function resume(): Promise<void> {
  await saveSettings({ paused: false });
  void runQueue();
}

/** Start again with the settings just changed. Finished positions are kept. */
export function restartQueue(): void {
  if (controller) controller.abort();
  else void runQueue();
}

const newGames = (player: string) =>
  db.games.where("[player+status+playedAt]").between([player, "new", Dexie.minKey], [player, "new", Dexie.maxKey]);

/** Games waiting, and how many are done. */
export async function countWork(): Promise<{ waiting: number; done: number }> {
  const { username, analyzeAll } = await getSettings();
  const [queued, fresh, done] = await Promise.all([
    db.games.where({ status: "queued" }).count(),
    analyzeAll && username ? newGames(username).count() : 0,
    db.games.where({ player: username, status: "done" }).count(),
  ]);
  return { waiting: queued + fresh, done };
}

export async function runQueue(): Promise<void> {
  if (state.running || starting) return;
  starting = true;
  try {
    if ((await getSettings()).paused || !(await countWork()).waiting) return;
    await analyse();
  } finally {
    starting = false;
  }
  // Work may have arrived, or settings changed, while the last game was finishing.
  if (!state.elsewhere && !state.problem) void runQueue();
}

async function analyse(): Promise<void> {
  await navigator.locks.request("eloup-analysis", { ifAvailable: true }, async (lock) => {
    if (!lock) return set({ elsewhere: true });
    controller = new AbortController();
    set({ running: true, elsewhere: false, problem: null, pace: null });
    try {
      await work(controller);
    } finally {
      controller = null;
      set({ running: false, active: {} });
      void holdScreen();
    }
  });
}

/** Go on when the app opens and whenever it comes back to the screen. */
export function watchQueue(): () => void {
  const wake = () => {
    if (document.visibilityState !== "visible") return;
    void runQueue();
    void holdScreen();
  };
  void getSettings().then(({ username }) => (username ? fillThemes(username) : undefined)).catch((e) => console.error("Summaries:", e));
  wake();
  document.addEventListener("visibilitychange", wake);
  return () => document.removeEventListener("visibilitychange", wake);
}

async function work(run: AbortController): Promise<void> {
  const { signal } = run;
  const { workers } = await getSettings();
  const claimed = new Set<string>();
  let failed: Game[] = [];
  let timed = 0;
  let last = Date.now();

  /** Read again for every game: a run over a whole library can last hours. */
  const next = async (): Promise<Game | undefined> => {
    for (;;) {
      const free = (g: Game) => !claimed.has(g.id);
      const { username, analyzeAll } = await getSettings();
      const asked = (await db.games.where({ status: "queued" }).toArray()).filter(free);
      const game = asked.sort((a, b) => b.playedAt - a.playedAt)[0]
        ?? (analyzeAll && username ? await newGames(username).reverse().filter(free).first() : undefined);
      if (!game) return undefined;
      // Another worker may have taken it while this one was reading.
      if (!free(game)) continue;
      claimed.add(game.id);
      return game;
    }
  };

  const loop = async () => {
    const engine = new Engine(workerPort, true);
    // Whoever is playing or training now has the processor first.
    const polite = { search: async (...args: Parameters<Engine["search"]>) => {
      await whenIdle(args[1].signal);
      return engine.search(...args);
    } };
    try {
      for (let game = await next(); game && !signal.aborted; game = await next()) {
        const { id } = game;
        const show = (share: number) => set({ active: { ...state.active, [id]: share } });
        show(0);
        void holdScreen();
        try {
          if (!readable(game)) {
            await db.games.update(id, { status: "error", error: "No se pueden leer sus jugadas" });
            continue;
          }
          for (let attempt = 1; ; attempt++) {
            try {
              const { depth } = await getSettings();
              const moves = await analyzeMoves(game, polite, { depth, signal, onProgress: (p) => show(p.ply / p.total) });
              await saveAnalysis(game, moves, depth);
              break;
            } catch (e) {
              // A crashed engine is replaced once; cached positions are reused.
              if (signal.aborted || attempt === 2) throw e;
              engine.close();
            }
          }
          failed = [];
          const took = Date.now() - last;
          last = Date.now();
          if (took < SUSPENDED) {
            timed++;
            pace.add(took);
            if (timed >= TIMED) set({ pace: pace.value });
          }
        } catch (e) {
          if (signal.aborted) return;
          const error = e instanceof Error ? e.message : String(e);
          await db.games.update(id, { status: "error", error });
          failed.push(game);
          if (failed.length >= MAX_FAILURES) {
            // Never mark a whole library as failed: these wait for the next try.
            for (const g of failed) await db.games.update(g.id, { status: g.status, error: undefined });
            set({ problem: error });
            run.abort();
            return;
          }
        } finally {
          claimed.delete(id);
          const { [id]: _done, ...rest } = state.active;
          set({ active: rest });
        }
      }
    } finally {
      engine.close();
    }
  };

  const pace = { value: 0, n: 0, add(ms: number) { this.n = Math.min(this.n + 1, 20); this.value += (ms - this.value) / this.n; } };
  await Promise.all(Array.from({ length: Math.max(1, workers) }, loop));
}

function readable(game: Game): boolean {
  try {
    return movesOf(game.pgn).length > 0;
  } catch {
    return false;
  }
}

// ── Screen ───────────────────────────────────────────────────────────────────
// Phones suspend an app when the screen goes off. The history can take hours,
// so the screen is only held when asked.

let wakeLock: WakeLockSentinel | null = null;
let asking = false;

export function keepAwake(on: boolean): void {
  set({ awake: on });
  void holdScreen();
}

async function holdScreen(): Promise<void> {
  const wanted = () => state.running && state.awake && document.visibilityState === "visible";
  if (!wanted()) {
    void wakeLock?.release();
    wakeLock = null;
    return;
  }
  if (wakeLock || asking) return;
  asking = true;
  try {
    const lock = (await navigator.wakeLock?.request("screen")) ?? null;
    // The system takes it back when the app goes to the background.
    lock?.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
    wakeLock = lock;
  } catch {
    // Denied on low battery; analysis goes on without it.
  } finally {
    asking = false;
  }
  if (!wanted()) void holdScreen();
}
