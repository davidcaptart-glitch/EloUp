import { Chess } from "chess.js";
import { afterAll, describe, expect, it } from "vitest";
import { Engine } from "../src/lib/engine";
import { endingOf, Guide } from "../src/lib/guide";
import { gradeMoves, sacrifice } from "../src/lib/quality";
import { soundOf } from "../src/lib/sound";
import type { MoveAnalysis } from "../src/lib/types";
import { book, nodePort } from "./helpers";

const engine = new Engine(nodePort);
const guide = new Guide(engine);
afterAll(() => engine.close());

const fenAfter = (...sans: string[]) => {
  const c = new Chess();
  sans.forEach((s) => c.move(s));
  return c.fen();
};

describe("guide", () => {
  it("explains a bad move without giving the good one away", async () => {
    const j = await guide.judge(fenAfter("e4", "e5", "Bc4", "Nc6", "Qh5"), "g8f6");
    expect(j).toMatchObject({ severity: "blunder", theme: { id: "mate" } });
    expect(j.problem).toContain("♕xf7#");
    expect(j.solution).toBeTruthy();
    expect(j.problem).not.toContain(j.solution!);
    expect(j.advice).toMatch(/jaques/);
  });
  it("accepts the engine's own move and warns about stalemate", async () => {
    const start = new Chess().fen();
    const best = (await guide.evaluate(start)).pv[0];
    expect(await guide.judge(start, best)).toMatchObject({ severity: "good", isBest: true });
    const stale = await guide.judge("7k/8/5K2/8/8/8/8/6Q1 w - - 0 1", "g1g6");
    expect(stale.severity).toBe("blunder");
    expect(stale.problem).toMatch(/Ahogas/);
  });
  it("replies legally at every strength and goes back to full strength", async () => {
    const fen = fenAfter("e4", "e5");
    for (const elo of [800, 1500, 3190]) {
      const uci = await guide.reply(fen, elo);
      expect(new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to)).toContain(uci);
    }
    expect((await engine.search("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", { depth: 8 }))[0].pv[0]).toBe("d1d8");
  });
  it("tells how a game ended", () => {
    const c = new Chess();
    ["f3", "e5", "g4", "Qh4#"].forEach((m) => c.move(m));
    expect(endingOf(c, "w")?.result).toBe("loss");
    expect(endingOf(c, "b")?.result).toBe("win");
    const r = new Chess();
    ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"].forEach((m) => r.move(m));
    expect(endingOf(r, "w")).toMatchObject({ result: "draw", reason: expect.stringMatching(/repetición/) });
    expect(endingOf(new Chess(), "w")).toBeNull();
  });
});

describe("sound", () => {
  it("matches the move and stays silent when going back", () => {
    const start = new Chess().fen();
    expect(soundOf(start, "e2e4", fenAfter("e4"))).toBe("move");
    expect(soundOf(fenAfter("e4", "d5"), "e4d5", fenAfter("e4", "d5", "exd5"))).toBe("capture");
    expect(soundOf(fenAfter("e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6"), "h5f7", fenAfter("e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"))).toBe("end");
    expect(soundOf(fenAfter("e4", "e5"), "e2e4", fenAfter("e4"))).toBeNull();
  });
});

describe("quality", () => {
  const row = (ply: number, san: string, uci: string, extra: Partial<MoveAnalysis> = {}): MoveAnalysis => ({
    ply, san, uci, before: { cp: 0, mate: null }, after: { cp: 0, mate: null }, best: [uci], reply: [], severity: "good", loss: 0, phase: "opening", ...extra,
  });
  it("sees an offered piece but not a protected one", () => {
    expect(sacrifice("r4r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1", "c4g8")).toBeGreaterThanOrEqual(5);
    expect(sacrifice(new Chess().fen(), "g1f3")).toBeLessThanOrEqual(0);
  });
  it("names theory, errors, missed chances and good answers", () => {
    const moves = [
      row(0, "e4", "e2e4"),
      row(1, "e5", "e7e5"),
      row(2, "Bc4", "f1c4", { best: ["g1f3"], loss: 1 }),
      row(3, "Nc6", "b8c6"),
      row(4, "Qh5", "d1h5", { best: ["g1f3"], loss: 6, severity: "inaccuracy" }),
      row(5, "Nf6", "g8f6", { best: ["g7g6"], loss: 60, severity: "blunder", after: { cp: null, mate: 1 } }),
      row(6, "Qxf7#", "h5f7", { before: { cp: null, mate: 1 }, after: { cp: null, mate: 1 } }),
    ];
    const g = gradeMoves(moves, book);
    expect(g.slice(0, 4)).toEqual(["book", "book", "book", "best"]);
    expect(g[5]).toBe("blunder");
    expect(g[6]).toBe("great");
    const missed = [...moves.slice(0, 6), row(6, "Nf3", "g1f3", { best: ["h5f7"], loss: 50, severity: "blunder", before: { cp: null, mate: 1 }, after: { cp: 0, mate: null } })];
    expect(gradeMoves(missed)[6]).toBe("miss");
    expect(gradeMoves(moves)[2]).toBe("excellent");
  });
  it("calls a sound piece sacrifice brilliant", () => {
    // 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4? 4.Bxf7+ gives a bishop for a pawn.
    const sans = ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nd4", "Bxf7+"];
    const c = new Chess();
    const moves = sans.map((s, i) => { const m = c.move(s); return row(i, m.san, m.from + m.to, { before: { cp: 60, mate: null }, after: { cp: 60, mate: null } }); });
    expect(gradeMoves(moves).at(-1)).toBe("brilliant");
  });
});
