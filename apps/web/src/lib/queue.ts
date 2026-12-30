import { analyzeMoves, saveAnalysis } from "./analyze";
import { db, getSettings, saveSettings } from "./db";
import { Engine } from "./engine";

// The queue is the `queued` status stored with each game, so it survives a
// closed app. A Web Lock lets only one tab work on it.

export interface QueueState {
  running: boolean;
  /** Another tab holds the lock. */
  elsewhere: boolean;
  active: Record<string, number>;
}

const IDLE: QueueState = { running: false, elsewhere: false, active: {} };
let state = IDLE;
const listeners = new Set<() => void>();
let controller: AbortController | null = null;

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

export async function enqueue(gameIds: string[]): Promise<void> {
  await db.games.where("id").anyOf(gameIds).and((g) => g.status !== "unsupported").modify({ status: "queued" });
  await saveSettings({ paused: false });
  void runQueue();
}

/** Queue the latest games that were never analysed. */
export async function enqueueLatest(player: string, count: number): Promise<number> {
  const rows = await db.games.where({ player, status: "new" }).toArray();
  const ids = rows.sort((a, b) => b.playedAt - a.playedAt).slice(0, count).map((g) => g.id);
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

/** Take waiting games out of the queue. Finished analyses are not touched. */
export async function clearQueue(): Promise<void> {
  await db.games.where({ status: "queued" }).modify((g) => {
    g.status = g.summary ? "done" : "new";
  });
  controller?.abort();
}

export async function runQueue(): Promise<void> {
  if (state.running || (await getSettings()).paused) return;
  if (!(await db.games.where({ status: "queued" }).count())) return;
  if (state.running) return;
  await navigator.locks.request("eloup-analysis", { ifAvailable: true }, async (lock) => {
    if (!lock) return set({ elsewhere: true });
    controller = new AbortController();
    set({ running: true, elsewhere: false });
    const wake = await keepAwake();
    try {
      await work(controller.signal);
    } finally {
      wake();
      controller = null;
      set({ running: false, active: {} });
    }
  });
  // Games may have been queued while the last one was finishing.
  if (!state.elsewhere && !(await getSettings()).paused && (await db.games.where({ status: "queued" }).count())) {
    void runQueue();
  }
}

async function work(signal: AbortSignal): Promise<void> {
  const { workers, depth } = await getSettings();
  const claimed = new Set<string>();

  const next = async () => {
    const queued = await db.games.where({ status: "queued" }).toArray();
    const game = queued.filter((g) => !claimed.has(g.id)).sort((a, b) => b.playedAt - a.playedAt)[0];
    if (game) claimed.add(game.id);
    return game;
  };

  const loop = async () => {
    const engine = new Engine();
    try {
      for (let game = await next(); game && !signal.aborted; game = await next()) {
        const { id } = game;
        const show = (ply: number, total: number) => set({ active: { ...state.active, [id]: ply / total } });
        try {
          for (let attempt = 1; ; attempt++) {
            try {
              const moves = await analyzeMoves(game, engine, { depth, signal, onProgress: (p) => show(p.ply, p.total) });
              await saveAnalysis(game, moves, depth);
              break;
            } catch (e) {
              // A crashed engine is replaced once; cached positions are reused.
              if (signal.aborted || attempt === 2) throw e;
              engine.close();
            }
          }
        } catch (e) {
          if (signal.aborted) return;
          await db.games.update(id, { status: "error", error: e instanceof Error ? e.message : String(e) });
        } finally {
          const { [id]: _done, ...rest } = state.active;
          set({ active: rest });
        }
      }
    } finally {
      engine.close();
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, workers) }, loop));
}

/** Keep the screen on while analysing: phones suspend the app otherwise. */
async function keepAwake(): Promise<() => void> {
  let lock: WakeLockSentinel | null = null;
  const take = async () => {
    if (document.visibilityState !== "visible") return;
    try {
      lock = (await navigator.wakeLock?.request("screen")) ?? null;
    } catch {
      lock = null; // Denied on low battery; analysis goes on without it.
    }
  };
  document.addEventListener("visibilitychange", take);
  await take();
  return () => {
    document.removeEventListener("visibilitychange", take);
    void lock?.release();
  };
}
