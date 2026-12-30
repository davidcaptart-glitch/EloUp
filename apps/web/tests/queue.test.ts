import { beforeEach, describe, expect, it, vi } from "vitest";
import { fillThemes } from "../src/lib/analyze";
import { db, getSettings, saveSettings } from "../src/lib/db";
import { Engine, whenIdle } from "../src/lib/engine";
import { gameFromPgn } from "../src/lib/pgn";
import { countWork, enqueue, pause, queueState, resume, runQueue } from "../src/lib/queue";
import type { Game } from "../src/lib/types";
import { book, nodePort, pgn } from "./helpers";

// The real queue with the real engine; only the browser around it is imitated.
let broken = false;
class FakeWorker {
  onmessage?: (e: { data: string }) => void;
  onerror?: (e: { message: string }) => void;
  private port = broken ? null : nodePort();
  constructor() {
    this.port?.onLine((l) => this.onmessage?.({ data: l }));
    if (!this.port) setTimeout(() => this.onerror?.({ message: "Sin memoria" }));
  }
  postMessage(c: string) { this.port?.send(c); }
  terminate() { this.port?.close(); }
}
vi.stubGlobal("Worker", FakeWorker);
vi.stubGlobal("document", { visibilityState: "visible", addEventListener() {}, removeEventListener() {} });
let held = false;
vi.stubGlobal("navigator", { locks: { request: async (_: string, __: unknown, run: (l: unknown) => Promise<void>) => {
  if (held) return run(null);
  held = true;
  try { await run({}); } finally { held = false; }
} } });

const add = async (n: number, text = "1. e4 e5 2. Nf3", patch: Partial<Game> = {}) => {
  const games = Array.from({ length: n }, (_, i) => ({ ...gameFromPgn(pgn(text), "yo", book, { id: `g${i}`, source: "chesscom", playedAt: 1000 + i }), ...patch }) as Game);
  await db.games.bulkAdd(games);
};
const statuses = async () => Object.fromEntries((await db.games.toArray()).map((g) => [g.id, g.status]));
const settled = () => vi.waitFor(async () => {
  expect(queueState.get().running).toBe(false);
  if (!(await getSettings()).paused && !queueState.get().problem) expect((await countWork()).waiting).toBe(0);
}, { timeout: 30_000, interval: 20 });

beforeEach(async () => {
  broken = false;
  await Promise.all(db.tables.map((t) => t.clear()));
  await saveSettings({ username: "yo", depth: 4 });
});

describe("the queue", () => {
  it("analyses the whole library by itself, what was asked first and then the newest", async () => {
    await add(6);
    await db.games.update("g1", { status: "queued" });
    void runQueue();
    void runQueue();
    await settled();
    expect(queueState.get().elsewhere).toBe(false);
    expect((await db.analyses.toArray()).map((a) => a.gameId)).toEqual(["g1", "g5", "g4", "g3", "g2", "g0"]);
    expect(await countWork()).toEqual({ waiting: 0, done: 6 });
    expect((await db.games.get("g0"))!.summary!.themes).toBeDefined();
  });

  it("shares the work without repeating a game", async () => {
    await saveSettings({ workers: 4 });
    await add(12);
    void runQueue();
    await settled();
    expect((await db.analyses.toArray()).map((a) => a.gameId).sort()).toEqual(Object.keys(await statuses()).sort());
  });

  it("only does what is asked when the setting is off, also for the old setting", async () => {
    await add(3);
    await db.settings.put({ key: "autoAnalyze", value: 0 });
    expect((await getSettings()).analyzeAll).toBe(false);
    await runQueue();
    expect(await db.analyses.count()).toBe(0);
    await enqueue(["g0"]);
    await settled();
    expect(await statuses()).toEqual({ g0: "done", g1: "new", g2: "new" });
    await db.settings.put({ key: "autoAnalyze", value: 10 });
    expect((await getSettings()).analyzeAll).toBe(true);
  });

  it("stays paused until told otherwise", async () => {
    await add(40, "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3");
    await saveSettings({ depth: 10 });
    void runQueue();
    await vi.waitFor(() => expect(queueState.get().running).toBe(true));
    await pause();
    await settled();
    const before = (await countWork()).waiting;
    expect(before).toBeGreaterThan(0);
    await runQueue();
    expect((await countWork()).waiting).toBe(before);
    await saveSettings({ depth: 4 });
    await resume();
    await settled();
    expect((await countWork()).done).toBe(40);
  });

  it("a broken engine stops it and never marks the library as failed", async () => {
    broken = true;
    await add(8);
    await runQueue();
    await settled();
    expect(queueState.get().problem).toBe("Sin memoria");
    expect(new Set(Object.values(await statuses()))).toEqual(new Set(["new"]));
    broken = false;
    void runQueue();
    await vi.waitFor(async () => expect((await countWork()).done).toBe(8), { timeout: 30_000 });
    expect(queueState.get().problem).toBeNull();
  });

  it("one unreadable game does not stop the rest", async () => {
    await add(6);
    for (const id of ["g3", "g4", "g5"]) await db.games.update(id, { pgn: "1. e4 e4" });
    void runQueue();
    await settled();
    expect(await statuses()).toEqual({ g0: "done", g1: "done", g2: "done", g3: "error", g4: "error", g5: "error" });
  });

  it("completes the summaries made by older versions", async () => {
    await add(1, "1. f3 e5 2. g4 Qh4#");
    void runQueue();
    await settled();
    const { summary } = (await db.games.get("g0"))!;
    expect(Object.keys(summary!.themes!).length).toBeGreaterThan(0);
    await db.games.update("g0", { summary: { ...summary!, themes: undefined } });
    await fillThemes("yo");
    expect((await db.games.get("g0"))!.summary).toEqual(summary);
  });
});

it("background work waits while somebody uses an engine", async () => {
  const mine = new Engine(nodePort);
  const back = new Engine(nodePort, true);
  const order: string[] = [];
  const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const playing = mine.search(fen, { depth: 12 }).then(() => order.push("play"));
  await Promise.all([playing, whenIdle().then(() => back.search(fen, { depth: 1 })).then(() => order.push("history"))]);
  expect(order).toEqual(["play", "history"]);
  mine.close();
  back.close();
});
