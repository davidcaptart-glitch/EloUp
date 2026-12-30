import type { Game } from "./types";

/** My rating in one time class, read from the games themselves. */
export interface Rating {
  timeClass: string;
  current: number;
  /** Points won or lost in the last 30 days, or null without an earlier game to compare. */
  change: number | null;
  /** Oldest first. */
  series: number[];
  games: number;
}

const MONTH = 30 * 86_400_000;
const POINTS = 60;

/** One entry per time class, the one played most lately first. */
export function ratingsOf(games: Pick<Game, "source" | "myColor" | "variant" | "timeClass" | "playedAt" | "whiteElo" | "blackElo">[], now = Date.now()): Rating[] {
  const byClass = new Map<string, { at: number; elo: number }[]>();
  for (const g of games) {
    const elo = g.myColor === "w" ? g.whiteElo : g.myColor === "b" ? g.blackElo : null;
    // An imported PGN may come from another site, with another scale.
    if (!elo || g.source !== "chesscom" || g.variant !== "standard") continue;
    const rows = byClass.get(g.timeClass) ?? [];
    rows.push({ at: g.playedAt, elo });
    byClass.set(g.timeClass, rows);
  }
  const recent = (rows: { at: number }[]) => rows.filter((r) => r.at > now - MONTH).length;
  return [...byClass]
    .sort((a, b) => recent(b[1]) - recent(a[1]) || b[1].length - a[1].length)
    .map(([timeClass, rows]) => {
      rows.sort((a, b) => a.at - b.at);
      const current = rows.at(-1)!.elo;
      // The rating I had when the month began: the last game before it.
      const before = rows.filter((r) => r.at <= now - MONTH).at(-1) ?? (rows.length > 1 && rows[0].at > now - MONTH ? rows[0] : null);
      return { timeClass, current, change: before && rows.at(-1)!.at > now - MONTH ? current - before.elo : null, series: rows.slice(-POINTS).map((r) => r.elo), games: rows.length };
    });
}
