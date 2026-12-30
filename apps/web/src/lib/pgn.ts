import type { Color, Game, Outcome } from "./types";
import { movesOf } from "./chess";
import { classifyOpening, type OpeningBook } from "./openings";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";

/** Split a file with several games into the exact text of each one. */
export function splitPgn(text: string): string[] {
  const clean = text.replace(/^\uFEFF/, "");
  const starts: number[] = [];
  let inHeaders = false;
  let offset = 0;
  for (const line of clean.split("\n")) {
    const isTag = /^\s*\[[A-Za-z0-9_]+\s+"/.test(line);
    if (isTag && !inHeaders) starts.push(offset);
    if (isTag) inHeaders = true;
    else if (line.trim()) inHeaders = false;
    offset += line.length + 1;
  }
  if (!starts.length) return clean.trim() ? [clean.trim()] : [];
  return starts.map((s, i) => clean.slice(s, starts[i + 1]).trim());
}

export function headersOf(pgn: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of pgn.matchAll(/^\s*\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\]/gm)) {
    out[m[1]] = m[2].replace(/\\(.)/g, "$1");
  }
  return out;
}

function moveText(pgn: string): string {
  let text = pgn.replace(/^\s*\[[A-Za-z0-9_]+\s+"(?:[^"\\]|\\.)*"\]\s*$/gm, "").replace(/\{[^}]*\}/g, " ");
  for (let prev = ""; prev !== text; ) {
    prev = text;
    text = text.replace(/\([^()]*\)/g, " ");
  }
  return text;
}

/** SAN tokens without checking legality: fast enough for thousands of games. */
export function sanTokens(pgn: string): string[] {
  return moveText(pgn)
    .replace(/\$\d+/g, " ")
    .replace(/\d+\.(\.\.)?/g, " ")
    .split(/\s+/)
    .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*|…|\.+)$/.test(t))
    .map((t) => t.replace(/[+#!?]+$/g, ""));
}

/** Seconds left after each ply, or [] if the game has no complete clock data. */
export function clocksOf(pgn: string, plies: number): number[] {
  const clocks = [...pgn.matchAll(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map(
    (m) => Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]),
  );
  return clocks.length === plies ? clocks : [];
}

/** "180+2" → {base: 180, increment: 2}. Daily games ("1/86400") have no clock. */
export function parseTimeControl(tc: string): { base: number; increment: number } | null {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(tc);
  return m ? { base: Number(m[1]), increment: Number(m[2] ?? 0) } : null;
}

export function timeClassOf(tc: string): string {
  if (tc.includes("/")) return "daily";
  const parsed = parseTimeControl(tc);
  if (!parsed) return "other";
  const estimate = parsed.base + 40 * parsed.increment;
  return estimate < 180 ? "bullet" : estimate < 600 ? "blitz" : "rapid";
}

export function outcomeFor(result: string, color: Color | null): Outcome | null {
  if (result === "1/2-1/2") return "draw";
  if (!color || (result !== "1-0" && result !== "0-1")) return null;
  return (result === "1-0") === (color === "w") ? "win" : "loss";
}

/** "standard", or why the game must stay out of the engine. */
export function variantOf(headers: Record<string, string>, rules?: string): string {
  if (rules && rules !== "chess") return rules;
  const variant = (headers.Variant ?? "").trim().toLowerCase();
  if (variant && variant !== "standard" && variant !== "chess") return variant;
  if (headers.FEN && headers.FEN.split(" ").slice(0, 4).join(" ") !== START) return "custom";
  return "standard";
}

function num(value: string | undefined): number | null {
  return value && /^\d+$/.test(value) ? Number(value) : null;
}

function playedAt(h: Record<string, string>): number {
  const date = (h.UTCDate ?? h.Date ?? "").replace(/\./g, "-");
  const time = Date.parse(`${date}T${h.UTCTime ?? "00:00:00"}Z`);
  return Number.isNaN(time) ? 0 : time;
}

/** Stable id for a pasted game: importing it twice must not duplicate it. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

export function gameFromPgn(
  pgn: string,
  player: string,
  book: OpeningBook,
  meta: Partial<Pick<Game, "id" | "source" | "timeClass" | "playedAt" | "url">> & { rules?: string } = {},
): Game {
  const h = headersOf(pgn);
  const white = h.White ?? "?";
  const black = h.Black ?? "?";
  const me = player.toLowerCase();
  const myColor: Color | null = white.toLowerCase() === me ? "w" : black.toLowerCase() === me ? "b" : null;
  const variant = variantOf(h, meta.rules);
  const sans = sanTokens(pgn);
  const opening = variant === "standard" ? classifyOpening(sans, book) : null;
  const tc = h.TimeControl ?? "";
  const result = h.Result ?? "*";
  return {
    id: meta.id ?? `pgn:${hash([me, white, black, h.UTCDate ?? h.Date, h.UTCTime, ...sans].join("|"))}`,
    player: me,
    source: meta.source ?? "pgn",
    playedAt: meta.playedAt ?? playedAt(h),
    timeClass: meta.timeClass ?? timeClassOf(tc),
    timeControl: tc,
    white,
    black,
    whiteElo: num(h.WhiteElo),
    blackElo: num(h.BlackElo),
    result,
    myColor,
    outcome: outcomeFor(result, myColor),
    eco: opening?.eco ?? h.ECO ?? null,
    opening: opening?.name ?? null,
    plies: sans.length,
    variant,
    pgn,
    url: meta.url ?? null,
    status: variant === "standard" && sans.length > 0 ? "new" : "unsupported",
  };
}

/** Parse pasted text. Games that are not legal chess are reported, not hidden. */
export function parseImport(text: string, player: string, book: OpeningBook) {
  const games: Game[] = [];
  const errors: string[] = [];
  splitPgn(text).forEach((pgn, i) => {
    try {
      const game = gameFromPgn(pgn, player, book);
      if (game.variant === "standard" && movesOf(pgn).length === 0) throw new Error("no tiene jugadas");
      games.push(game);
    } catch (e) {
      errors.push(`Partida ${i + 1}: ${e instanceof Error ? e.message : String(e)}`);
    }
  });
  return { games, errors };
}
