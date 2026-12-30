import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { analyzeMoves, saveAnalysis } from "../src/lib/analyze";
import { buildReport, commentGame, explainMove, pairReviewed } from "../src/lib/coach";
import { db } from "../src/lib/db";
import { Engine, parseInfo } from "../src/lib/engine";
import { gameFromPgn } from "../src/lib/pgn";
import { book, nodePort, pgn } from "./helpers";

const engine = new Engine(nodePort);
afterAll(() => engine.close());
beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe("engine", () => {
  it("reports scores from White's side whoever moves", async () => {
    const up = "4k3/8/8/8/8/8/8/3QK3";
    for (const turn of ["w", "b"]) {
      const [line] = await engine.search(`${up} ${turn} - - 0 1`, { depth: 8 });
      expect(line.mate ?? line.cp).toBeGreaterThan(0);
    }
  });
  it("answers finished and impossible positions without searching", async () => {
    expect(await engine.search("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3", { depth: 8 })).toEqual([{ cp: null, mate: -1, pv: [] }]);
    await expect(engine.search("4k3/8/8/8/8/8/4R3/4K3 w - - 0 1", { depth: 8 })).rejects.toThrow(/jaque/);
    await expect(engine.search("nada", { depth: 8 })).rejects.toThrow(/FEN/);
  });
  it("returns several lines, can be stopped, and survives a crash", async () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const lines = await engine.search(start, { depth: 8, multipv: 3 });
    expect(new Set(lines.map((l) => l.pv[0])).size).toBe(3);
    const c = new AbortController();
    const long = engine.search(start, { depth: 40, signal: c.signal });
    setTimeout(() => c.abort(), 200);
    await expect(long).rejects.toThrow();
    const doomed = engine.search(start, { depth: 40 });
    setTimeout(() => engine.close(), 200);
    await expect(doomed).rejects.toThrow();
    expect(await engine.search(start, { depth: 6 })).toHaveLength(1);
  });
  it("skips partial info lines", () => {
    expect(parseInfo("info depth 9 score cp 20 lowerbound nodes 1 pv e2e4")).toBeNull();
    expect(parseInfo("info depth 9 multipv 2 score mate -3 nodes 1 pv e2e4 e7e5")).toMatchObject({ rank: 2, mate: -3, pv: ["e2e4", "e7e5"] });
  });
});

describe("whole game", () => {
  it("finds the mate I allowed, explains it and builds an exercise", async () => {
    const game = gameFromPgn(pgn("1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#", { White: "Rival", Black: "Yo" }), "yo", book);
    await db.games.add(game);
    const moves = await analyzeMoves(game, engine, { depth: 10 });
    const bad = moves[5];
    expect(bad).toMatchObject({ san: "Nf6", severity: "blunder", theme: { id: "mate", side: "allowed" } });
    expect(bad.accepted).not.toContain("g8f6");
    expect(moves[6]).toMatchObject({ san: "Qxf7#", severity: "good", after: { mate: 1 } });

    await saveAnalysis(game, moves, 10);
    expect(await db.exercises.count()).toBe(1);
    // Opening positions stay cached; nothing else does.
    expect(await db.evals.count()).toBe(8);

    const reviewed = pairReviewed(await db.games.toArray(), await db.analyses.toArray());
    const report = buildReport(reviewed, []);
    expect(report.weaknesses[0]).toMatchObject({ theme: "mate", errors: 1, allowed: 1 });
    expect(report.provisional).toBe(true);
    const { summary, comments } = commentGame(reviewed[0]);
    expect(summary).toMatch(/^Perdiste/);
    expect(comments[0].ply).toBe(5);
    expect(explainMove(bad, "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3")[0]).toContain("♕xf7#");
  });
});
