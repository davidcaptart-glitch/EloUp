import { describe, expect, it } from "vitest";
import { evolutionOf } from "../src/lib/evolution";
import type { Game } from "../src/lib/types";

const game = (date: Date, accuracy: number | null, extra: Partial<Game> = {}) =>
  ({ playedAt: date.getTime(), status: accuracy == null ? "new" : "done", myColor: "w", whiteElo: 1200, blackElo: 1900, source: "chesscom", outcome: "win",
    summary: accuracy == null ? undefined : { accuracy, acpl: 0, blunders: 1, mistakes: 1, inaccuracies: 0, themes: { fork: 1 } }, ...extra }) as Game;
const many = (n: number, make: (i: number) => Game) => Array.from({ length: n }, (_, i) => make(i));

describe("evolution", () => {
  it("groups by the finest period that fits", () => {
    const labels = (games: Game[]) => evolutionOf(games, true).periods.map((p) => p.label);
    expect(labels(many(8, (i) => game(new Date(2026, 5, 1 + i), 80)))).toEqual(["1 jun", "8 jun"]);
    expect(labels(many(8, (i) => game(new Date(2026, i, 9), 80)))[0]).toBe("ene 2026");
    expect(labels(many(24, (i) => game(new Date(2024, i, 9), 80)))[0]).toBe("ene-mar 2024");
    expect(labels(many(72, (i) => game(new Date(2020, i, 9), 80)))).toEqual(["2020", "2021", "2022", "2023", "2024", "2025"]);
  });

  it("gives no figure for a period with too few analysed games", () => {
    const { periods, analysed, games, compare } = evolutionOf([...many(2, (i) => game(new Date(2026, 0, 5 + i), 50)), ...many(4, (i) => game(new Date(2026, 5, 5 + i), 80 + i)), game(new Date(2026, 5, 9), null)], true);
    expect(periods.map((p) => [p.analysed, p.games, p.accuracy, p.serious])).toEqual([[2, 2, null, null], [4, 5, 81.5, 2]]);
    expect([analysed, games, compare]).toEqual([6, 7, null]);
  });

  it("reads my own rating, only from Chess.com and only for one time class", () => {
    const games = [game(new Date(2026, 0, 5), 80), game(new Date(2026, 0, 6), 80, { myColor: "b" }), game(new Date(2026, 0, 7), 80, { source: "pgn", whiteElo: 2500 })];
    expect(evolutionOf(games, true).periods[0].elo).toBe(1900);
    expect(evolutionOf(games, false).periods[0].elo).toBeNull();
  });

  it("compares the first games with the last ones, by kind of error", () => {
    const themes = (i: number) => (i < 20 ? { fork: 2, mate: 1 } : { fork: 1, mate: 1, pin: i === 39 ? 9 : 0 });
    const { compare } = evolutionOf(many(40, (i) => game(new Date(2026, 0, 1 + i), i < 20 ? 70 : 85, { summary: { accuracy: i < 20 ? 70 : 85, acpl: 0, blunders: 1, mistakes: 0, inaccuracies: 0, themes: themes(i) } })), true);
    expect(compare).toMatchObject({ size: 20, accuracy: [70, 85] });
    // Nine pins are too few to talk about.
    expect(compare!.shifts).toEqual([{ theme: "fork", before: 20, now: 10, trend: "better" }, { theme: "mate", before: 10, now: 10, trend: "same" }]);
  });

  it("ignores variants and games that are not mine", () => {
    expect(evolutionOf([game(new Date(2026, 0, 5), 80, { myColor: null }), game(new Date(2026, 0, 5), null, { status: "unsupported" })], true)).toMatchObject({ games: 0, first: null, periods: [] });
  });
});
