import { getSettings, saveSettings } from "./db";
import { loadBook } from "./openings";
import { enqueueLatest } from "./queue";
import { syncPlayer, type SyncProgress } from "./sync";

// Runs the sync outside React so it goes on while moving between pages.

export interface SyncState {
  running: boolean;
  progress: SyncProgress | null;
  message: string | null;
  error: string | null;
}

const IDLE: SyncState = { running: false, progress: null, message: null, error: null };
/** Chess.com caches a month for seconds and an unchanged one costs a 304. */
const EVERY = 60 * 1000;
let lastTry = 0;
let busy: Promise<void> | null = null;
let state = IDLE;
const listeners = new Set<() => void>();

function set(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const syncState = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  get: () => state,
  initial: () => IDLE,
};

/** `quiet` is for the automatic check: it only shows up when there is something new. */
export async function startSync(username: string, opts: { full?: boolean; quiet?: boolean } = {}): Promise<void> {
  if (state.running || (busy && opts.quiet)) return;
  if (!opts.quiet) set({ ...IDLE, running: true });
  await busy; // Asked by hand during an automatic check: go right after it.
  busy = sync(username, opts);
  await busy;
}

async function sync(username: string, opts: { full?: boolean; quiet?: boolean }): Promise<void> {
  lastTry = Date.now();
  const player = username.trim().toLowerCase();
  let queued = false;
  try {
    const { autoAnalyze } = await getSettings();
    const r = await syncPlayer(player, {
      book: await loadBook(),
      full: opts.full,
      onProgress: (progress) => {
        // Chess.com knows the player: from here the app is usable.
        if (!opts.quiet) {
          if (!state.progress) void saveSettings({ username: player });
          set({ progress });
        }
        // Months arrive newest first, so analysis can start before the rest.
        const enough = progress.inserted >= autoAnalyze || progress.done === progress.total;
        if (!queued && autoAnalyze && progress.inserted && enough) {
          queued = true;
          void enqueueLatest(player, Math.min(autoAnalyze, progress.inserted));
        }
      },
    });
    // Ask the browser not to evict the library when space runs low.
    void navigator.storage?.persist?.();
    if (!opts.quiet || r.inserted) set({
      message: r.inserted === 0 ? "No hay partidas nuevas" : r.inserted === 1 ? "1 partida nueva" : `${r.inserted} partidas nuevas`,
      error: r.failed.length && !opts.quiet
        ? `${r.failed.length === 1 ? "No se pudo descargar 1 mes" : `No se pudieron descargar ${r.failed.length} meses`}. Se reintentará en la próxima sincronización.`
        : null,
    });
  } catch (e) {
    if (!opts.quiet) set({ error: e instanceof Error ? e.message : String(e) });
  } finally {
    busy = null;
    if (!opts.quiet) set({ running: false, progress: null });
  }
}

async function look(): Promise<void> {
  if (busy || document.visibilityState !== "visible" || !navigator.onLine || Date.now() - lastTry < EVERY) return;
  const { username } = await getSettings();
  if (username) await startSync(username, { quiet: true });
}

/** Follow the Chess.com account: on opening, on coming back to the app, on
 *  recovering the connection and every minute while it is on screen. */
export function watchAccount(): () => void {
  const run = () => void look();
  run();
  const timer = setInterval(run, EVERY / 4);
  document.addEventListener("visibilitychange", run);
  addEventListener("online", run);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", run);
    removeEventListener("online", run);
  };
}
