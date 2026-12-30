import type { Game, ThemeId } from "./types";

// How I have changed over my whole history. It reads the summary stored with
// each game, never the moves, so thousands of games are quick to count.

type Row = Pick<Game, "playedAt" | "status" | "outcome" | "summary" | "myColor" | "whiteElo" | "blackElo" | "source">;

export interface Period {
  /** Start of the period. */
  from: number;
  label: string;
  games: number;
  analysed: number;
  /** null with fewer than MIN_PERIOD analysed games. */
  accuracy: number | null;
  /** Mistakes and blunders per game. */
  serious: number | null;
  /** My rating after the last game. Only with one time class. */
  elo: number | null;
}

export interface Shift {
  theme: ThemeId;
  /** Serious errors every 10 games. */
  before: number;
  now: number;
  trend: "better" | "worse" | "same";
}

export interface Evolution {
  games: number;
  analysed: number;
  first: number | null;
  periods: Period[];
  /** My first analysed games against the latest. */
  compare: { size: number; accuracy: [number, number]; serious: [number, number]; shifts: Shift[] } | null;
}

/** A single game says little about a period. */
export const MIN_PERIOD = 3;
const MAX_PERIODS = 14;
const MIN_COMPARE = 20;
const MAX_COMPARE = 100;
/** Errors of one kind needed before talking about a change. */
const MIN_ERRORS = 10;

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const round1 = (x: number) => Math.round(x * 10) / 10;

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DAY = 86_400_000;
const UNITS: { days: number; start: (d: Date) => Date; label: (d: Date) => string }[] = [
  { days: 7, start: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)), label: (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}` },
  { days: 31, start: (d) => new Date(d.getFullYear(), d.getMonth(), 1), label: (d) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}` },
  { days: 92, start: (d) => new Date(d.getFullYear(), d.getMonth() - (d.getMonth() % 3), 1), label: (d) => `${MONTHS[d.getMonth()]}-${MONTHS[d.getMonth() + 2]} ${d.getFullYear()}` },
  { days: 366, start: (d) => new Date(d.getFullYear(), 0, 1), label: (d) => String(d.getFullYear()) },
];

function group(rows: Row[]): { from: Date; label: string; rows: Row[] }[] {
  if (!rows.length) return [];
  // Weeks, months, quarters or years: the finest that fits on a phone.
  const span = (rows.at(-1)!.playedAt - rows[0].playedAt) / DAY;
  const unit = UNITS.find((u) => span <= u.days * MAX_PERIODS) ?? UNITS.at(-1)!;
  const map = new Map<number, Row[]>();
  for (const r of rows) {
    const key = unit.start(new Date(r.playedAt)).getTime();
    const list = map.get(key);
    if (list) list.push(r);
    else map.set(key, [r]);
  }
  return [...map].map(([from, list]) => ({ from: new Date(from), label: unit.label(new Date(from)), rows: list }));
}

export function evolutionOf(games: Row[], oneTimeClass: boolean): Evolution {
  const rows = games.filter((g) => g.myColor && g.status !== "unsupported" && g.playedAt).sort((a, b) => a.playedAt - b.playedAt);
  const done = rows.filter((g) => g.summary);
  const accuracy = (xs: Row[]) => round1(avg(xs.map((g) => g.summary!.accuracy)));
  const serious = (xs: Row[]) => round1(avg(xs.map((g) => g.summary!.blunders + g.summary!.mistakes)));

  const periods = group(rows).map(({ from, label, rows: all }): Period => {
    const seen = all.filter((g) => g.summary);
    const enough = seen.length >= MIN_PERIOD;
    // An imported PGN may come from another site, with another scale.
    const rated = oneTimeClass ? all.filter((g) => g.source === "chesscom").map((g) => (g.myColor === "w" ? g.whiteElo : g.blackElo)).filter((x) => x) : [];
    return { from: from.getTime(), label, games: all.length, analysed: seen.length, accuracy: enough ? accuracy(seen) : null, serious: enough ? serious(seen) : null, elo: rated.at(-1) ?? null };
  });

  const size = Math.min(MAX_COMPARE, Math.floor(done.length / 2));
  const old = done.slice(0, size);
  const late = done.slice(-size);
  return {
    games: rows.length,
    analysed: done.length,
    first: rows[0]?.playedAt ?? null,
    periods,
    compare: size < MIN_COMPARE ? null : { size, accuracy: [accuracy(old), accuracy(late)], serious: [serious(old), serious(late)], shifts: shifts(old, late) },
  };
}

function shifts(old: Row[], late: Row[]): Shift[] {
  const count = (rows: Row[]) => {
    const map = new Map<ThemeId, number>();
    for (const g of rows) for (const [t, n] of Object.entries(g.summary!.themes ?? {})) map.set(t as ThemeId, (map.get(t as ThemeId) ?? 0) + n);
    return map;
  };
  const [a, b] = [count(old), count(late)];
  return [...new Set([...a.keys(), ...b.keys()])]
    .filter((t) => (a.get(t) ?? 0) + (b.get(t) ?? 0) >= MIN_ERRORS)
    .map((theme): Shift => {
      const [x, y] = [a.get(theme) ?? 0, b.get(theme) ?? 0];
      return { theme, before: round1((10 * x) / old.length), now: round1((10 * y) / late.length), trend: y <= x * 0.7 ? "better" : y >= x * 1.4 ? "worse" : "same" };
    })
    .sort((p, q) => Math.abs(q.now - q.before) - Math.abs(p.now - p.before));
}
