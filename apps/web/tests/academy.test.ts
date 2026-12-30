import { Chess } from "chess.js";
import { afterAll, describe, expect, it } from "vitest";
import { COURSE_IDS, LESSON_LIST, MOTIFS, OPENINGS, PLAYS } from "../src/lib/academy";
import { turnOf } from "../src/lib/chess";
import { Engine } from "../src/lib/engine";
import { classifyOpening } from "../src/lib/openings";
import { winChance } from "../src/lib/score";
import { book, nodePort } from "./helpers";

const engines = [new Engine(nodePort), new Engine(nodePort)];
afterAll(() => engines.forEach((e) => e.close()));

/** Runs jobs on both engines at once and collects what fails. */
async function sweep<T>(jobs: T[], run: (job: T, engine: Engine) => Promise<string | null>): Promise<string[]> {
  const left = [...jobs];
  const bad: string[] = [];
  await Promise.all(engines.map(async (e) => {
    for (let job = left.shift(); job; job = left.shift()) {
      const problem = await run(job, e);
      if (problem) bad.push(problem);
    }
  }));
  return bad;
}

describe("academy", () => {
  it("has unique ids", () => {
    expect(new Set(LESSON_LIST.map((l) => l.id)).size).toBe(LESSON_LIST.length);
  });

  it("teaches every lesson once in the course", () => {
    expect([...COURSE_IDS].sort()).toEqual(LESSON_LIST.map((l) => l.id).sort());
  });

  it("opening lines are legal, named as taught and leave me to move", () => {
    for (const o of OPENINGS) {
      const chess = new Chess();
      for (const [san] of o.moves) chess.move(san);
      expect(chess.turn(), o.id).toBe(o.side);
      const sans = o.moves.map((m) => m[0]);
      const names = sans.map((_, i) => classifyOpening(sans.slice(0, i + 1), book)?.name ?? "");
      expect(names.some((n) => n.includes(o.match)), `${o.id}: ${names.at(-1)}`).toBe(true);
    }
  });

  it("never teaches an opening move that the engine calls an error", async () => {
    const bad = await sweep(OPENINGS, async (o, engine) => {
      const chess = new Chess();
      let before = (await engine.search(chess.fen(), { depth: 12 }))[0];
      for (const [san] of o.moves) {
        const color = chess.turn();
        chess.move(san);
        const after = (await engine.search(chess.fen(), { depth: 12 }))[0];
        const loss = winChance(before, color) - winChance(after, color);
        // Known to be a little worse, and the lesson says so.
        const limit = o.id === "gambito-rey" && san === "f4" ? 12 : 8;
        if (loss >= limit) return `${o.id} ${san}: ${loss.toFixed(1)}`;
        before = after;
      }
      return null;
    });
    expect(bad).toEqual([]);
  }, 120_000);

  it("solutions are legal and the engine agrees with each of my moves", async () => {
    const bad = await sweep(MOTIFS, async (m, engine) => {
      const chess = new Chess(m.fen);
      const me = chess.turn();
      for (const san of m.line) {
        if (chess.turn() === me) {
          const [best] = await engine.search(chess.fen(), { depth: 14 });
          const next = new Chess(chess.fen());
          next.move(san);
          const [mine] = await engine.search(next.fen(), { depth: 14 });
          if (winChance(best, me) - winChance(mine, me) > 3) return `${m.id} ${san}: best ${best.pv[0]}`;
          if (winChance(mine, me) < 60) return `${m.id} ${san}: only ${winChance(mine, me).toFixed(0)}`;
        }
        chess.move(san);
      }
      return m.line.at(-1)!.endsWith("#") === chess.isCheckmate() ? null : `${m.id}: mate`;
    });
    expect(bad).toEqual([]);
    for (const m of MOTIFS.filter((m) => m.group === "mates")) expect(m.line.at(-1), m.id).toMatch(/#$/);
  }, 120_000);

  it("endings really are won or drawn", async () => {
    const bad = await sweep(PLAYS, async (p, engine) => {
      const [best] = await engine.search(p.fen, { depth: 18 });
      const chance = winChance(best, turnOf(p.fen));
      const ok = p.goal === "win" ? chance > (p.group === "basic" ? 60 : 80) : p.goal === "draw" ? chance > 35 && chance < 65 : chance > 45;
      return ok ? null : `${p.id}: ${chance.toFixed(0)}`;
    });
    expect(bad).toEqual([]);
  }, 120_000);
});
