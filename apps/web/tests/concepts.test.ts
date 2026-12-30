import { Chess } from "chess.js";
import { afterAll, describe, expect, it } from "vitest";
import { ACCEPT_LOSS, AREAS, areaOf, LESSON_FOR, LESSON_LIST } from "../src/lib/academy";
import { turnOf } from "../src/lib/chess";
import { CONCEPTS } from "../src/lib/concepts";
import { Engine } from "../src/lib/engine";
import { winChance } from "../src/lib/score";
import { nodePort } from "./helpers";

const DEPTH = 14;
const engines = Array.from({ length: 3 }, () => new Engine(nodePort));
afterAll(() => engines.forEach((e) => e.close()));

/** Winning chances for `me`, also when the game is already over. */
async function chance(engine: Engine, fen: string, me: "w" | "b") {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return chess.turn() === me ? 0 : 100;
  if (chess.isGameOver()) return 50;
  return winChance((await engine.search(fen, { depth: DEPTH }))[0], me);
}

async function sweep<T>(jobs: T[], run: (job: T, engine: Engine) => Promise<string[]>) {
  const left = [...jobs];
  const bad: string[] = [];
  await Promise.all(engines.map(async (e) => {
    for (let job = left.shift(); job; job = left.shift()) bad.push(...(await run(job, e)));
  }));
  return bad;
}

describe("concepts", () => {
  it("fill the twelve areas and are complete", () => {
    expect(Object.keys(AREAS)).toHaveLength(12);
    const used = new Set(LESSON_LIST.map(areaOf));
    for (const area of Object.keys(AREAS)) expect(used.has(area as never), area).toBe(true);
    for (const c of CONCEPTS) {
      expect(c.practice.length, c.id).toBeGreaterThan(0);
      for (const text of [c.what, c.spot, c.mistake]) expect(text.length, c.id).toBeGreaterThan(20);
      for (const q of c.practice) if (q.kind === "pick") expect(new Set(q.options).size, c.id).toBe(q.options.length);
    }
    for (const id of Object.values(LESSON_FOR)) expect(LESSON_LIST.some((l) => l.id === id), id).toBe(true);
  });

  it("only show legal moves in legal positions", () => {
    const bad: string[] = [];
    for (const c of CONCEPTS) {
      try {
        const chess = new Chess(c.demo?.fen);
        for (const m of c.demo?.moves ?? []) {
          const san = chess.move(m.san).san;
          if (san !== m.san) bad.push(`${c.id}: ${m.san} is ${san}`);
        }
      } catch (e) { bad.push(`${c.id}: ${e}`); }
      for (const q of c.practice) {
        try {
          const chess = new Chess(q.fen);
          if (q.kind === "move") for (const san of q.answers) if (new Chess(chess.fen()).move(san).san !== san) bad.push(`${c.id}: ${san}`);
        } catch (e) { bad.push(`${c.id}, ${q.ask}: ${e}`); }
      }
    }
    expect(bad).toEqual([]);
  });

  it("history questions come from the game shown", () => {
    for (const c of CONCEPTS.filter((c) => c.history)) {
      const chess = new Chess(c.demo!.fen);
      const boards = [chess.fen(), ...c.demo!.moves.map((m) => { chess.move(m.san); return chess.fen(); })].map((f) => f.split(" ").slice(0, 2).join(" "));
      for (const q of c.practice) if (q.fen) expect(boards, c.id).toContain(q.fen.split(" ").slice(0, 2).join(" "));
    }
  });

  it("the engine agrees with what is taught and with what is called a mistake", async () => {
    const bad = await sweep(CONCEPTS.filter((c) => c.demo && !c.history), async (c, engine) => {
      const out: string[] = [];
      const chess = new Chess(c.demo!.fen);
      for (const m of c.demo!.moves) {
        const mine = chess.turn() === c.side;
        const before = mine ? await chance(engine, chess.fen(), c.side) : 0;
        chess.move(m.san);
        if (!mine) continue;
        const loss = before - (await chance(engine, chess.fen(), c.side));
        if (m.wrong ? loss < 10 : loss >= 8) out.push(`${c.id} ${m.san}: ${loss.toFixed(1)}`);
      }
      return out;
    });
    expect(bad).toEqual([]);
  }, 120_000);

  it("the engine accepts every answer", async () => {
    const jobs = CONCEPTS.flatMap((c) => c.practice.flatMap((q) => (q.kind === "move" ? [{ id: c.id, q }] : [])));
    const bad = await sweep(jobs, async ({ id, q }, engine) => {
      const out: string[] = [];
      const me = turnOf(q.fen);
      const [best] = await engine.search(q.fen, { depth: DEPTH });
      // Nothing to teach in a lost position.
      if (winChance(best, me) < 40) out.push(`${id}: lost, ${winChance(best, me).toFixed(0)}`);
      for (const san of q.answers) {
        const chess = new Chess(q.fen);
        chess.move(san);
        const loss = winChance(best, me) - (await chance(engine, chess.fen(), me));
        if (loss >= ACCEPT_LOSS) out.push(`${id} ${san}: ${loss.toFixed(1)}, best ${best.pv[0]}`);
      }
      return out;
    });
    expect(bad).toEqual([]);
  }, 120_000);
});
