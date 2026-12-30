import { db, saveSettings } from "./db";
import { gameFromPgn } from "./pgn";
import type { OpeningBook } from "./openings";
import type { Archive, Game } from "./types";

const API = "https://api.chess.com/pub/player";
const MAX_ATTEMPTS = 4;

export class SyncError extends Error {}

export interface SyncProgress {
  done: number;
  total: number;
  month: string;
  inserted: number;
}

export interface SyncResult {
  inserted: number;
  months: number;
  failed: string[];
}

interface Options {
  book: OpeningBook;
  full?: boolean;
  signal?: AbortSignal;
  onProgress?: (p: SyncProgress) => void;
  /** Overridable in tests. */
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

interface ChessComGame {
  url?: string;
  uuid?: string;
  pgn?: string;
  rules?: string;
  time_class?: string;
  end_time?: number;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** GET with retries on rate limits, server errors and network failures. */
async function getJson(url: string, opts: Options): Promise<unknown> {
  const doFetch = opts.fetchFn ?? fetch;
  const sleep = opts.sleep ?? wait;
  for (let attempt = 1; ; attempt++) {
    opts.signal?.throwIfAborted();
    let problem: string;
    try {
      // "no-cache" revalidates, so unchanged months cost a 304.
      const r = await doFetch(url, { signal: opts.signal, cache: "no-cache" });
      if (r.ok) return await r.json();
      if (r.status === 404) throw new SyncError("Chess.com no encuentra ese usuario");
      problem = `Chess.com respondió ${r.status}`;
      if (r.status !== 429 && r.status < 500) throw new SyncError(problem);
    } catch (e) {
      if (e instanceof SyncError || opts.signal?.aborted) throw e;
      problem = "No se pudo conectar con Chess.com. Comprueba tu conexión o prueba en unos minutos";
    }
    if (attempt === MAX_ATTEMPTS) throw new SyncError(problem!);
    await sleep(1000 * 2 ** (attempt - 1));
  }
}

/** ".../games/2024/03" → "2024-03" */
export function monthOf(url: string): string {
  const [year, month] = url.replace(/\/$/, "").split("/").slice(-2);
  return `${year}-${month}`;
}

/** A month needs no more downloads once it was fetched after it ended, with a
 *  day of margin for daily games that finish around midnight UTC. */
export function isClosed(archive: Archive | undefined, month: string): boolean {
  if (archive?.status !== "ok") return false;
  const [y, m] = month.split("-").map(Number);
  return archive.fetchedAt >= Date.UTC(y, m, 2);
}

function toGame(raw: ChessComGame, player: string, book: OpeningBook): Game | null {
  if (!raw.pgn) return null;
  return gameFromPgn(raw.pgn, player, book, {
    id: `cc:${player}:${raw.uuid ?? raw.url}`,
    source: "chesscom",
    timeClass: raw.time_class,
    playedAt: raw.end_time ? raw.end_time * 1000 : undefined,
    url: raw.url ?? null,
    rules: raw.rules,
  });
}

/** Insert games that are not in the library yet; existing ones are untouched. */
export async function insertNew(games: Game[]): Promise<number> {
  return db.transaction("rw", db.games, async () => {
    const existing = await db.games.bulkGet(games.map((g) => g.id));
    const fresh = games.filter((_, i) => !existing[i]);
    await db.games.bulkAdd(fresh);
    return fresh.length;
  });
}

/** Downloads every month not known to be complete, newest first. Each month is
 *  saved on its own: a failure or a closed app only leaves that month pending. */
export async function syncPlayer(username: string, opts: Options): Promise<SyncResult> {
  const player = username.trim().toLowerCase();
  const now = opts.now ?? Date.now;
  const list = (await getJson(`${API}/${encodeURIComponent(player)}/games/archives`, opts)) as {
    archives?: string[];
  };
  const known = new Map(
    (await db.archives.where({ player }).toArray()).map((a) => [a.month, a] as const),
  );
  const urls = (list.archives ?? [])
    .filter((u) => opts.full || !isClosed(known.get(monthOf(u)), monthOf(u)))
    .reverse();

  let inserted = 0;
  const failed: string[] = [];
  for (const [i, url] of urls.entries()) {
    const month = monthOf(url);
    opts.onProgress?.({ done: i, total: urls.length, month, inserted });
    const attempts = (known.get(month)?.attempts ?? 0) + 1;
    try {
      const fetchedAt = now();
      const data = (await getJson(url, opts)) as { games?: ChessComGame[] };
      const games = (data.games ?? []).flatMap((g) => toGame(g, player, opts.book) ?? []);
      await db.transaction("rw", db.games, db.archives, async () => {
        inserted += await insertNew(games);
        await db.archives.put({
          player, month, status: "ok", attempts, games: games.length, fetchedAt, error: null,
        });
      });
    } catch (e) {
      if (opts.signal?.aborted) throw e;
      failed.push(month);
      await db.archives.put({
        player, month, status: "error", attempts, games: known.get(month)?.games ?? 0,
        fetchedAt: now(), error: e instanceof Error ? e.message : String(e),
      });
    }
  }
  opts.onProgress?.({ done: urls.length, total: urls.length, month: "", inserted });
  await saveSettings({ lastSync: now() });
  return { inserted, months: urls.length, failed };
}
