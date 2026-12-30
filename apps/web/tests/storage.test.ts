import { beforeEach, describe, expect, it } from "vitest";
import { backupFile, createBackup, readBackup, restoreBackup } from "../src/lib/backup";
import { saveAnalysis } from "../src/lib/analyze";
import { db } from "../src/lib/db";
import { check, exercisesFrom, fromLichess, recordAttempt, schedule } from "../src/lib/exercises";
import { gameFromPgn } from "../src/lib/pgn";
import { isClosed, SyncError, syncPlayer } from "../src/lib/sync";
import type { Exercise, MoveAnalysis } from "../src/lib/types";
import { book, pgn } from "./helpers";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const base = "https://api.chess.com/pub/player/yo/games";
const raw = (id: string) => ({ uuid: id, url: `https://x/${id}`, pgn: pgn("1. e4 e5"), rules: "chess", time_class: "rapid", end_time: 1_772_700_000 });

/** Fake Chess.com. A value that is a number is an HTTP error. */
function api(months: Record<string, unknown[] | number>) {
  const calls: string[] = [];
  const fetchFn = (async (url: string) => {
    calls.push(url);
    if (url.endsWith("/archives")) return Response.json({ archives: Object.keys(months).map((m) => `${base}/${m}`) });
    const data = months[url.slice(base.length + 1)];
    return typeof data === "number" ? new Response("", { status: data }) : Response.json({ games: data });
  }) as unknown as typeof fetch;
  return { calls, opts: { book, fetchFn, sleep: async () => {}, now: () => Date.UTC(2026, 3, 10) } };
}

describe("sync", () => {
  it("recovers a failed month on the next sync and never duplicates", async () => {
    const first = api({ "2026/02": 500, "2026/03": [raw("b")], "2026/04": [raw("c")] });
    expect(await syncPlayer("Yo", first.opts)).toEqual({ inserted: 2, months: 3, failed: ["2026-02"] });
    const second = api({ "2026/02": [raw("a")], "2026/03": [raw("b")], "2026/04": [raw("c"), raw("d")] });
    expect(await syncPlayer("Yo", second.opts)).toEqual({ inserted: 2, months: 2, failed: [] });
    expect(second.calls).not.toContain(`${base}/2026/03`);
    expect(await db.games.count()).toBe(4);
  });
  it("retries rate limits and explains an unknown user", async () => {
    let n = 0;
    const flaky = (async () => (n++ < 2 ? new Response("", { status: 429 }) : Response.json({ archives: [] }))) as unknown as typeof fetch;
    await expect(syncPlayer("yo", { book, fetchFn: flaky, sleep: async () => {} })).resolves.toMatchObject({ inserted: 0 });
    const missing = (async () => new Response("", { status: 404 })) as unknown as typeof fetch;
    await expect(syncPlayer("nadie", { book, fetchFn: missing })).rejects.toThrow(SyncError);
  });
  it("downloads a month again until it was fetched after closing", () => {
    const a = (at: number) => ({ player: "yo", month: "2026-12", status: "ok" as const, attempts: 1, games: 1, fetchedAt: at, error: null });
    expect(isClosed(a(Date.UTC(2026, 11, 31)), "2026-12")).toBe(false);
    expect(isClosed(a(Date.UTC(2027, 0, 1, 12)), "2026-12")).toBe(false);
    expect(isClosed(a(Date.UTC(2027, 0, 2)), "2026-12")).toBe(true);
  });
});

const game = gameFromPgn(pgn("1. e4 e5 2. Qh5 Nc6"), "yo", book);
const moves: MoveAnalysis[] = [
  { ply: 0, san: "e4", uci: "e2e4", before: { cp: 30, mate: null }, after: { cp: 30, mate: null }, best: ["e2e4"], reply: ["e7e5"], severity: "good", loss: 0, phase: "opening" },
  { ply: 1, san: "e5", uci: "e7e5", before: { cp: 30, mate: null }, after: { cp: 30, mate: null }, best: ["e7e5"], reply: ["g1f3"], severity: "good", loss: 0, phase: "opening" },
  { ply: 2, san: "Qh5", uci: "d1h5", before: { cp: 30, mate: null }, after: { cp: -150, mate: null }, best: ["g1f3", "b8c6"], reply: ["b8c6"], severity: "blunder", loss: 16, phase: "opening", accepted: ["g1f3"], theme: { id: "opening", side: "allowed", squares: ["h5"] } },
];

describe("analysis storage", () => {
  it("keeps old analyses and practised exercises", async () => {
    await db.games.add(game);
    await saveAnalysis(game, moves, 12);
    const [ex] = await db.exercises.toArray();
    await recordAttempt(ex, true, 1000);
    await saveAnalysis(game, moves, 16);
    const runs = await db.analyses.toArray();
    expect(runs.map((r) => [r.depth, r.current])).toEqual([[12, 0], [16, 1]]);
    expect((await db.exercises.toArray()).map((e) => e.level)).toEqual([1]);
    expect(await db.games.get(game.id)).toMatchObject({ status: "done", summary: { blunders: 1 } });
  });
  it("restores a backup without duplicating or losing anything", async () => {
    await db.games.add(game);
    await saveAnalysis(game, moves, 12);
    const copy = readBackup(JSON.stringify(await createBackup()));
    expect(await restoreBackup(copy)).toEqual({ games: 0, analyses: 0 });
    await Promise.all(db.tables.map((t) => t.clear()));
    expect(await restoreBackup(copy)).toEqual({ games: 1, analyses: 1 });
    expect((await db.games.get(game.id))?.pgn).toBe(game.pgn);
    expect(() => readBackup("{}")).toThrow();
    const { blob, ...counts } = await backupFile();
    expect({ ...JSON.parse(await blob.text()), createdAt: 0 }).toEqual({ ...(await createBackup()), createdAt: 0 });
    expect(counts).toEqual({ games: 1, analysed: 1 });
  });
});

describe("exercises", () => {
  const [ex] = exercisesFrom(game, moves);
  it("starts before my error and accepts equivalent moves", () => {
    expect(ex.fen.split(" ")[1]).toBe("w");
    expect(check(ex, 0, ex.fen, "g1f3")).toBe("correct");
    expect(check(ex, 0, ex.fen, "d1h5")).toBe("wrong");
    expect(check(ex, 0, ex.fen, "b1c3")).toBe("unknown");
  });
  it("spaces reviews and resets after a failure", () => {
    const day = 86_400_000;
    expect(schedule({ level: 1 }, true, 0)).toEqual({ level: 2, due: 3 * day });
    expect(schedule({ level: 4 }, false, 0)).toEqual({ level: 0, due: day });
  });
  it("reads Lichess puzzles from the right position", () => {
    // After 1.f3 e5 2.g4 Black mates; initialPly points at 2.g4.
    const p = fromLichess({ game: { pgn: "f3 e5 g4 Qh4#" }, puzzle: { id: "x", initialPly: 2, solution: ["d8h4"], rating: 600 } }, "mate", "yo") as Exercise;
    expect(p.fen.split(" ")[1]).toBe("b");
    expect(check(p, 0, p.fen, "d8h4")).toBe("correct");
    expect(fromLichess({ game: { pgn: "f3 e5 g4" }, puzzle: { id: "y", initialPly: 1, solution: ["d8h4"], rating: 600 } }, "mate", "yo")).toBeNull();
  });
});
