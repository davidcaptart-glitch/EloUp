import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import { createBackup, readBackup, restoreBackup } from "../src/lib/backup";
import { db, EloUpDb, saveSettings } from "../src/lib/db";
import { isOpen, linesOf, linesOfGame, saveLine, toMove, type NewLine } from "../src/lib/lines";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const line = (moves: string[], patch: Partial<NewLine> = {}): NewLine => ({ kind: "play", gameId: "g", ply: 0, title: "Contra Rival", fen: START, color: "w", moves, ending: null, fixed: 0, ...patch });

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await saveSettings({ username: "yo" });
});

describe("saved lines", () => {
  it("grows one record while a game is played and closes it at the end", async () => {
    const id = await saveLine(line(["e2e4"]), undefined, 1);
    await saveLine(line(["e2e4", "e7e5"]), id, 2);
    expect((await linesOf("yo")).filter(isOpen)).toMatchObject([{ id, moves: ["e2e4", "e7e5"], createdAt: 1, updatedAt: 2 }]);
    await saveLine(line(["e2e4", "e7e5", "d1h5"], { ending: { result: "win", reason: "Jaque mate" } }), id, 3);
    expect((await linesOf("yo")).filter(isOpen)).toEqual([]);
    expect(await linesOfGame("g")).toHaveLength(1);
  });
  it("keeps different attempts apart and does not copy equal ones", async () => {
    await saveLine(line(["e2e4", "e7e5"]));
    await saveLine(line(["d2d4"], { kind: "analysis" }));
    await saveLine(line(["d2d4"], { kind: "analysis" }));
    await saveLine(line(["e2e4", "e7e5"], { kind: "analysis" }));
    expect((await linesOfGame("g")).map((l) => [l.kind, l.moves.length]).sort()).toEqual([["analysis", 1], ["play", 2]]);
  });
  it("knows whose turn it is when a game is resumed", () => {
    expect(toMove({ fen: START, moves: [] })).toBe("w");
    expect(toMove({ fen: START, moves: ["e2e4"] })).toBe("b");
  });
  it("travels in the backup, and old backups still open", async () => {
    await saveLine(line(["e2e4"]), undefined, 5);
    const copy = JSON.parse(JSON.stringify(await createBackup()));
    await db.lines.clear();
    await restoreBackup(readBackup(JSON.stringify(copy)));
    expect(await linesOf("yo")).toHaveLength(1);
    delete copy.lines;
    expect(() => readBackup(JSON.stringify(copy))).toThrow();
    expect(readBackup(JSON.stringify({ ...copy, version: 1 })).lines).toEqual([]);
  });
  it("adds the table to an existing database without losing data", async () => {
    const old = new Dexie("viejo");
    old.version(1).stores({ games: "id, player, status, [player+playedAt], [player+status]", analyses: "++id, gameId, [gameId+current]", archives: "[player+month], player", exercises: "id, player, gameId, [player+due], [player+theme]", attempts: "++id, exerciseId, [player+at]", evals: "key", settings: "key" });
    await old.table("games").add({ id: "x", player: "yo", pgn: "1. e4 *" });
    old.close();
    const now = new EloUpDb("viejo");
    expect(await now.games.get("x")).toMatchObject({ pgn: "1. e4 *" });
    expect(await now.lines.count()).toBe(0);
    now.close();
  });
});
