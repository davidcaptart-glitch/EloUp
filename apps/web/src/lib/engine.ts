import { BASE } from "./base";
import { assertPlayable, turnOf } from "./chess";
import type { EngineLine } from "./types";

export const ENGINE_ID = "Stockfish 19 Lite";
const ENGINE_URL = `${BASE}/engine/stockfish-19-lite-single.js`;

/** The part of Worker the engine needs; tests plug a child process in. */
export interface UciPort {
  send(command: string): void;
  onLine(listener: (line: string) => void): void;
  onError(listener: (error: Error) => void): void;
  close(): void;
}

export function workerPort(): UciPort {
  const worker = new Worker(ENGINE_URL);
  return {
    send: (c) => worker.postMessage(c),
    onLine: (l) => (worker.onmessage = (e) => l(String(e.data))),
    onError: (l) => (worker.onerror = (e) => l(new Error(e.message || "El motor se ha detenido"))),
    close: () => worker.terminate(),
  };
}

/** One "info" line → rank and score for the side to move. Null for partial results. */
export function parseInfo(line: string): { depth: number; rank: number; cp: number | null; mate: number | null; pv: string[] } | null {
  if (!line.startsWith("info ") || / (lower|upper)bound /.test(line)) return null;
  const score = / score (cp|mate) (-?\d+)/.exec(line);
  const pv = / pv (.+)$/.exec(line);
  const depth = / depth (\d+)/.exec(line);
  if (!score || !pv || !depth) return null;
  return {
    depth: Number(depth[1]),
    rank: Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1),
    cp: score[1] === "cp" ? Number(score[2]) : null,
    mate: score[1] === "mate" ? Number(score[2]) : null,
    pv: pv[1].trim().split(/\s+/),
  };
}

export interface SearchOptions {
  depth: number;
  multipv?: number;
  /** Play at about this rating. Only for choosing a rival's move. */
  elo?: number;
  signal?: AbortSignal;
  onLines?: (lines: EngineLine[], depth: number) => void;
}

/** Range of Stockfish's UCI_Elo option. */
const MIN_ELO = 1320;
export const MAX_ELO = 3190;

const SEARCH_TIMEOUT = 120_000;

// Searches somebody is waiting for on the screen. Background work gives way.
let waited = 0;
const idle = new Set<() => void>();

/** Resolves once nobody on the screen is waiting for an engine. */
export async function whenIdle(signal?: AbortSignal): Promise<void> {
  while (waited && !signal?.aborted) {
    await new Promise<void>((resolve) => {
      const go = () => {
        idle.delete(go);
        signal?.removeEventListener("abort", go);
        resolve();
      };
      idle.add(go);
      signal?.addEventListener("abort", go, { once: true });
    });
  }
}

/** A Stockfish process. Searches run one at a time; a dead engine is replaced
 *  on the next search. All scores come out from White's point of view. */
export class Engine {
  private port: UciPort | null = null;
  private ready: Promise<void> | null = null;
  private listener: ((line: string) => void) | null = null;
  private fail: ((e: Error) => void) | null = null;
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private readonly open: () => UciPort = workerPort, private readonly background = false) {}

  search(fen: string, opts: SearchOptions): Promise<EngineLine[]> {
    return this.enqueue(fen, opts).then((r) => r.lines);
  }

  /** The move the engine would play, weakened to `elo` if given. */
  async pick(fen: string, opts: SearchOptions): Promise<string> {
    const { best } = await this.enqueue(fen, opts);
    if (!best) throw new Error("La partida ya ha terminado");
    return best;
  }

  private enqueue(fen: string, opts: SearchOptions) {
    const run = this.tail.then(() => this.run(fen, opts));
    this.tail = run.catch(() => {});
    if (!this.background) {
      waited++;
      void this.tail.then(() => {
        if (!--waited) [...idle].forEach((go) => go());
      });
    }
    return run;
  }

  close(): void {
    this.fail?.(new Error("Motor cerrado"));
    this.port?.close();
    this.port = null;
    this.ready = null;
  }

  private start(): Promise<void> {
    this.ready ??= new Promise<void>((resolve, reject) => {
      const port = this.open();
      this.port = port;
      this.fail = reject;
      port.onError((e) => {
        // A late event from an engine that was already replaced.
        if (this.port !== port) return;
        const fail = this.fail;
        this.port = null;
        this.ready = null;
        port.close();
        fail?.(e);
      });
      port.onLine((line) => {
        if (line === "uciok") {
          port.send("setoption name Hash value 16");
          port.send("isready");
        } else if (line === "readyok") resolve();
        else this.listener?.(line);
      });
      port.send("uci");
    });
    return this.ready;
  }

  private async run(fen: string, opts: SearchOptions): Promise<{ lines: EngineLine[]; best: string | null }> {
    opts.signal?.throwIfAborted();
    const chess = assertPlayable(fen);
    // The result is known without searching once the game is over.
    // A finished mate is stored as ±1 so the sign still says who won.
    if (chess.isCheckmate()) return { lines: [{ cp: null, mate: chess.turn() === "w" ? -1 : 1, pv: [] }], best: null };
    if (chess.isStalemate() || chess.isInsufficientMaterial()) return { lines: [{ cp: 0, mate: null, pv: [] }], best: null };
    await this.start();
    opts.signal?.throwIfAborted();
    const port = this.port;
    if (!port) throw new Error("El motor se ha detenido");

    const sign = turnOf(fen) === "w" ? 1 : -1;
    const lines: EngineLine[] = [];
    let best: string | null = null;
    const weak = opts.elo != null && opts.elo < MAX_ELO;
    const stop = () => port.send("stop");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await new Promise<void>((resolve, reject) => {
        this.fail = reject;
        timer = setTimeout(() => {
          reject(new Error("El motor no responde"));
          this.close();
        }, SEARCH_TIMEOUT);
        this.listener = (line) => {
          if (line.startsWith("bestmove")) {
            best = line.split(/\s+/)[1] ?? null;
            return resolve();
          }
          const info = parseInfo(line);
          if (!info) return;
          lines[info.rank - 1] = {
            cp: info.cp == null ? null : info.cp * sign || 0,
            mate: info.mate == null ? null : info.mate * sign,
            pv: info.pv,
          };
          if (info.rank === (opts.multipv ?? 1)) opts.onLines?.([...lines], info.depth);
        };
        opts.signal?.addEventListener("abort", stop, { once: true });
        port.send(`setoption name MultiPV value ${opts.multipv ?? 1}`);
        port.send(`setoption name UCI_LimitStrength value ${weak}`);
        if (weak) port.send(`setoption name UCI_Elo value ${Math.max(MIN_ELO, Math.round(opts.elo!))}`);
        port.send(`position fen ${fen}`);
        port.send(`go depth ${opts.depth}`);
      });
    } finally {
      clearTimeout(timer);
      this.listener = null;
      this.fail = null;
      opts.signal?.removeEventListener("abort", stop);
    }
    // A stopped search is shallower than asked for: never store it as complete.
    opts.signal?.throwIfAborted();
    if (!lines.length) throw new Error("El motor no devolvió ninguna línea");
    return { lines, best };
  }
}
