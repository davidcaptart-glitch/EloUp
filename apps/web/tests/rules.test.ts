import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { captureGain } from "../src/lib/chess";
import { classifyOpening } from "../src/lib/openings";
import { clocksOf, gameFromPgn, parseImport, sanTokens, splitPgn } from "../src/lib/pgn";
import { classify, scoreLabel, winChance } from "../src/lib/score";
import { explain, findTactic } from "../src/lib/tactics";
import { book, pgn } from "./helpers";

const cp = (n: number) => ({ cp: n, mate: null });
const mate = (n: number) => ({ cp: null, mate: n });

describe("classification", () => {
  it("never marks the engine's own move as an error", () => {
    expect(classify(cp(300), cp(-300), "w", { isBest: true }).severity).toBe("good");
  });
  it("ignores big swings that keep the game won", () => {
    expect(classify(cp(1500), cp(900), "w", { isBest: false }).severity).toBe("good");
  });
  it("punishes swings that change the result, for both colours", () => {
    expect(classify(cp(100), cp(-250), "w", { isBest: false }).severity).toBe("blunder");
    expect(classify(cp(-100), cp(250), "b", { isBest: false }).severity).toBe("blunder");
  });
  it("handles mates: walking into one, losing one, keeping a won game", () => {
    expect(classify(mate(2), mate(-1), "w", { isBest: false }).severity).toBe("blunder");
    expect(classify(cp(0), mate(-3), "w", { isBest: false }).severity).toBe("blunder");
    expect(classify(mate(1), cp(1200), "w", { isBest: false }).severity).toBe("inaccuracy");
    expect(classify(mate(2), mate(5), "w", { isBest: false }).severity).toBe("good");
  });
  it("is symmetric and labels from White's side", () => {
    expect(winChance(cp(150), "w") + winChance(cp(150), "b")).toBeCloseTo(100);
    expect([scoreLabel(cp(140)), scoreLabel(cp(-30)), scoreLabel(mate(-2)), scoreLabel(cp(0))]).toEqual(["+1.4", "−0.3", "−M2", "0.0"]);
  });
});

describe("tactics", () => {
  it("counts recaptures and pins", () => {
    // Defended knight: rook takes, pawn takes back.
    expect(captureGain(new Chess("4k3/8/3p4/4n3/8/8/8/4R1K1 w - - 0 1"), "e5")).toBe(0);
    expect(captureGain(new Chess("4k3/8/8/4n3/8/8/8/4R1K1 w - - 0 1"), "e5")).toBe(3);
  });
  it("finds a fork only when it wins material", () => {
    const f = findTactic("4k3/8/8/3N4/8/8/8/r3K3 w - - 0 1", ["d5c7", "e8d7"]);
    expect(f).toBeNull();
    const royal = findTactic("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", ["d5c7", "e8d7", "c7a8", "d7e6", "a8c7", "e6e5"]);
    expect(royal).toMatchObject({ id: "fork", piece: "n" });
  });
  it("finds a skewer, a pin and free material", () => {
    expect(findTactic("8/8/8/3k3q/8/8/8/R3K3 w - - 0 1", ["a1a5", "d5e4", "a5h5", "e4f4", "h5h4", "f4g5"])?.id).toBe("skewer");
    expect(findTactic("4k3/4r3/8/8/8/8/5PPP/3R2K1 w - - 0 1", ["d1e1", "e8f8", "e1e7", "f8e7", "g1f1"])).toBeNull();
    expect(findTactic("4k3/8/8/4n3/8/8/5PPP/4R1K1 w - - 0 1", ["e1e5", "e8d7", "g1f1"])?.id).toBe("free_piece");
  });
  it("recognises the back rank mate", () => {
    expect(findTactic("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", ["d1d8"])?.id).toBe("back_rank");
  });
  it("explains a hanging piece from the rival's reply", () => {
    const t = explain({
      fen: "4k3/8/8/8/8/2N5/5PPP/r5K1 w - - 0 1".replace("r5K1", "6K1").replace("4k3/8", "4k3/4r3"),
      color: "w", played: "c3e4", before: cp(-150), after: cp(-600),
      best: ["g1f1", "e7d7"], reply: ["e7e4", "f2f3", "e4e2"], phase: "endgame",
    });
    expect(t).toMatchObject({ id: "hanging", side: "allowed", piece: "n", squares: ["e4"] });
  });
});

describe("explanations from real games", () => {
  const base = { before: cp(0), after: cp(0), phase: "middlegame" as const };
  it("does not call an even trade a hanging piece", () => {
    const t = explain({ ...base, fen: "3rk2r/pp4pp/2p2n2/8/8/1Bq1PQ1P/P4PP1/R2R2K1 w k - 2 19", color: "w", played: "d1d8",
      best: ["f3f5", "f6d5", "f5e6", "e8f8", "e3e4"], reply: ["e8d8", "a1d1", "d8c7", "f3f4", "c3e5"] });
    expect(t.id).toBe("positional");
  });
  it("does not say a piece was missed when it was taken another way", () => {
    const t = explain({ ...base, fen: "4Rrk1/1R3pp1/p2q1n1p/2p5/P2b4/1B1P1Q2/2P2PPP/6K1 b - - 0 21", color: "b", played: "f6e8",
      best: ["f8e8", "f3b7", "e8e1"], reply: ["b7f7", "g8h7", "f7f8", "d6e5"] });
    expect(t.id).not.toBe("free_piece");
  });
});

describe("PGN", () => {
  it("keeps each game's text exactly", () => {
    const a = pgn("1. e4 {[%clk 0:09:58]} e5 2. Nf3 $1 (2. f4 exf4 (2... d5)) Nc6");
    const b = pgn("1. d4 d5", { White: "Otro" });
    expect(splitPgn(`${a}\n\n\n${b}\n`)).toEqual([a, b]);
    expect(sanTokens(a)).toEqual(["e4", "e5", "Nf3", "Nc6"]);
  });
  it("reads clocks only when every move has one", () => {
    const text = "1. e4 {[%clk 0:09:58.5]} 1... e5 {[%clk 0:09:50]}";
    expect(clocksOf(text, 2)).toEqual([598.5, 590]);
    expect(clocksOf(text, 3)).toEqual([]);
  });
  it("names openings and spots variants", () => {
    expect(classifyOpening(["e4", "c5"], book)).toEqual({ eco: "B20", name: "Defensa Siciliana" });
    const g = gameFromPgn(pgn("1. e4 e5", { Variant: "Chess960" }), "yo", book);
    expect(g).toMatchObject({ variant: "chess960", status: "unsupported" });
    expect(gameFromPgn(pgn("1. e4 e5"), "YO", book)).toMatchObject({ myColor: "w", outcome: "win", timeClass: "rapid" });
  });
  it("reports illegal games and still imports the good ones", () => {
    const r = parseImport(`${pgn("1. e4 e5")}\n\n${pgn("1. e4 Ke4")}`, "yo", book);
    expect(r.games).toHaveLength(1);
    expect(r.errors).toHaveLength(1);
  });
});
