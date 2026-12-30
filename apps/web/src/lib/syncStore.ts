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
const STALE = 60 * 60 * 1000;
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

/** `quiet` is for the automatic sync: being offline is not worth an alert. */
export async function startSync(username: string, opts: { full?: boolean; quiet?: boolean } = {}): Promise<void> {
  if (state.running) return;
  const player = username.trim().toLowerCase();
  set({ ...IDLE, running: true });
  let queued = false;
  try {
    const { autoAnalyze } = await getSettings();
    const r = await syncPlayer(player, {
      book: await loadBook(),
      full: opts.full,
      onProgress: (progress) => {
        // Chess.com knows the player: from here the app is usable.
        if (!state.progress) void saveSettings({ username: player });
        set({ progress });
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
    set({
      message: r.inserted === 0 ? "No hay partidas nuevas" : r.inserted === 1 ? "1 partida nueva" : `${r.inserted} partidas nuevas`,
      error: r.failed.length
        ? `${r.failed.length === 1 ? "No se pudo descargar 1 mes" : `No se pudieron descargar ${r.failed.length} meses`}. Se reintentará en la próxima sincronización.`
        : null,
    });
  } catch (e) {
    if (!opts.quiet) set({ error: e instanceof Error ? e.message : String(e) });
  } finally {
    set({ running: false, progress: null });
  }
}

/** On opening the app: fetch new games if the last sync is over an hour old. */
export async function syncIfStale(): Promise<void> {
  const { username, lastSync } = await getSettings();
  if (username && navigator.onLine && Date.now() - lastSync > STALE) await startSync(username, { quiet: true });
}
