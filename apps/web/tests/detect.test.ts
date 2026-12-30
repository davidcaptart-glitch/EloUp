import { afterAll, describe, expect, it } from "vitest";
import { LESSON_LIST } from "../src/lib/academy";
import { analyzeMoves } from "../src/lib/analyze";
import { movesOf } from "../src/lib/chess";
import { CONCEPT, describe as say, hitsOf, pawnsAfter, readGame, tacticsIn, tally, type ConceptId } from "../src/lib/detect";
import { Engine } from "../src/lib/engine";
import { nodePort, pgn } from "./helpers";

// Every case lists exactly the concepts expected, so each position is also a
// negative for all the others. Lines are Stockfish's; positions marked "real"
// come from amateur games.
const CASES: [name: string, fen: string, line: string, ids: ConceptId[]][] = [
  ["knight fork", "r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w - - 0 1", "d5c7 e8e7 c7a8 h8a8 e1d2 a8d8", ["fork"]],
  ["queen fork of loose pieces", "r5k1/p4ppp/8/6b1/8/7P/5PP1/3Q2K1 w - - 0 1", "d1d5 a8e8 d5g5 a7a6 g1h2 h7h6", ["fork"]],
  ["pawn fork, real", "r5k1/3n1ppp/pq2p3/1prb4/8/Q1R1PN2/PP2BPPP/5RK1 b - - 0 19", "b5b4 a3a4 b4c3 b2c3 b6c7 a4d4", ["fork"]],
  ["fork with check, real", "8/6p1/7p/4p2P/3k2P1/5P2/p1KN4/r7 w - - 0 44", "d2b3 d4e3 b3a1 e3f3 c2b2 f3g4", ["fork"]],
  ["absolute pin", "4k3/8/2n5/8/8/8/4B3/4K3 w - - 0 1", "e2b5 e8d7 e1d2 d7d6 b5c6 d6c6 d2c2", ["pin"]],
  ["pin by a rook, real", "8/1R6/4n1k1/1p3r2/1B4K1/P6P/1P4P1/8 w - - 12 46", "b7b6 f5g5 g4f3 g5f5 f3e4 f5f6", ["pin"]],
  ["pin that wins the exchange, real", "6k1/4nppp/p4b2/2p5/Pp3P2/1P1PRqP1/2P4P/2Q3K1 b - - 0 29", "f6d4 f4f5 d4e3 c1e3 f3e3 g1f1", ["pin"]],
  ["skewer", "4q3/pp4pp/8/4k3/8/8/PP4PP/3R2K1 w - - 0 1", "d1e1 e5d6 e1e8 d6c6 g2g3 g7g6", ["skewer"]],
  ["skewer, real", "8/pp6/b2nk3/7R/2r4P/PK2Pp2/2P2P2/6R1 w - - 12 39", "g1g6 e6f7 g6d6 c4g4 d6d4 f7g6", ["skewer"]],
  ["skewer after a capture, real", "8/2b3pk/p5r1/7p/PPPpN3/3Pn2P/R4KP1/8 b - - 1 34", "g6g2 f2f3 g2a2 e4c5 a2h2 c5e6", ["skewer"]],
  ["discovered attack", "rn3rk1/ppp2ppp/8/8/3q4/3B4/PPP2PPP/3Q1RK1 w - - 0 1", "d3h7 g8h7 d1d4 b8c6 d4c3 a8d8", ["discovered"]],
  ["discovered attack, real", "r1bq1rk1/3nbpp1/pp3n1p/2p5/8/1P2PNP1/PBQ2PBP/RN3RK1 w - - 0 14", "f3e5 d7e5 g2a8 c8h3 a8g2 h3g2", ["discovered"]],
  ["discovered check, real", "3r4/5pk1/5Npb/7p/3Q3P/4P1P1/5P2/3R1K2 w - - 5 44", "f6d7 g7g8 d7f6 g8g7 f6h5 g7h7", ["discovered"]],
  ["double check, real", "r7/6pk/p3p1q1/1b1p1p1P/8/2N1nP2/PP6/2K3RR w - - 0 28", "h5g6 h7g8 h1h4 b5c6 c3e2", ["free_piece", "double_check"]],
  ["double check by knight and queen", "4k3/8/8/8/4N3/8/4Q3/4K3 w - - 0 1", "e4f6 e8d8 e2e8", ["double_check"]],
  ["double check that mates", "rnbk1b1r/pp3ppp/2p5/4q3/4n3/8/PPPB1PPP/2KR1BNR w - - 0 10", "d2g5 d8c7 g5d8", ["mate", "double_check"]],
  ["takes the knight that guards a bishop", "4k3/5ppp/5n2/3b2B1/8/8/5PPP/3R2K1 w - - 0 1", "g5f6 g7f6 d1d5 e8e7 g1f1 h7h6", ["remove_defender"]],
  ["takes the bishop that guards a knight", "4k3/p4ppp/1b6/8/N2n4/8/5PPP/3R2K1 w - - 0 1", "a4b6 a7b6 d1d4 e8e7 g1f1 h7h6", ["remove_defender"]],
  ["takes the knight that guards a rook", "4k3/1p3ppp/2n5/8/3r4/5B2/5PPP/3R2K1 w - - 0 1", "f3c6 b7c6 d1d4 e8e7 g1f1 h7h6", ["remove_defender"]],
  ["check drags the king from the queen", "r4k2/4qp2/8/8/8/8/4QPP1/6KR w - - 0 1", "h1h8 f8g7 e2e7 g7h8 e7f6 h8g8", ["deflection"]],
  ["trade drags the rook, real", "2R2rk1/5pp1/1p2p1p1/pN1p4/P2P4/1q2PPnP/6P1/2RQ2K1 b - - 0 27", "b3d1 c1d1 f8c8 g1f2 g3f5 d1d2", ["deflection"]],
  ["check drags the king from the rook, real", "8/8/1R2nk2/1p3r2/1B4K1/P6P/1P4P1/8 w - - 14 47", "b4c3 f6f7 g4f5 e6g7 c3g7 b5b4", ["deflection"]],
  ["back rank", "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "d1d8", ["back_rank"]],
  ["back rank by force", "r2r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1", "d2d8 a8d8 d1d8", ["back_rank"]],
  ["back rank, real", "3r2k1/5pp1/4p2p/4P3/p7/8/NB1r1PPP/1R4K1 b - - 2 34", "d2d1 b1d1 d8d1", ["back_rank"]],
  ["smothered", "r4r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1", "c4g8 f8g8 h6f7", ["smothered", "deflection"]],
  ["opera", "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16", "b3b8 d7b8 d1d8", ["opera"]],
  ["Anastasia", "5r2/4Nppk/8/3R4/8/8/5PPP/6K1 w - - 0 1", "d5h5", ["anastasia"]],
  ["Arabian", "5r1k/R7/5N2/8/8/8/5PPP/6K1 w - - 0 1", "a7h7", ["arabian"]],
  ["Boden", "2kr4/p2n1ppp/2p5/8/5B2/8/PP2BPPP/6K1 w - - 0 1", "e2a6", ["boden"]],
  ["scholar", "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", "h5f7", ["scholar"]],
  ["queen and pawn", "5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1 w - - 0 1", "h6g7", ["lolli"]],
  ["loose piece", "4k3/8/8/4n3/8/8/5PPP/4R1K1 w - - 0 1", "e1e5 e8d7 g1f1 d7d6", ["free_piece"]],

  // Looks like it, but it is not.
  ["attacks two rooks that can leave with tempo", "4k3/2p5/3r1r2/8/4N3/8/5PPP/6K1 w - - 0 1", "e4g3 d6d1 g3f1 f6h6 f2f4 d1f1", []],
  ["pinning piece can be taken", "4k3/8/2n5/8/8/8/4R3/4K3 w - - 0 1", "e2e5 c6e5 e1e2 e8d7 e2e3", []],
  ["only a pawn is pinned", "4k3/3p4/8/8/8/8/4B3/4K3 w - - 0 1", "e2b5 e8e7 e1d2 d7d6 d2d3", []],
  ["a pawn is between the knight and the king", "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", "f1b5 a7a6 b5a4 g8f6 e1g1 f8e7", []],
  ["even trade of rooks", "3rr1k1/5pp1/7p/8/8/8/5PPP/3RR1K1 w - - 0 1", "d1d8 e8d8 g1f1 g8f8", []],
  ["even trade of knights", "4k3/3p4/2n5/8/3N4/8/5PPP/6K1 w - - 0 1", "d4c6 d7c6 g1f1 e8e7", []],
  ["line opens on a guarded pawn", "4k3/8/3p4/4p3/8/4N3/8/4R1K1 w - - 0 1", "e3f5 e8d7 g1f2 d7e6", []],
  ["defender taken, but the other piece escapes", "r1b2rk1/pp3ppp/2n2n2/q5B1/8/2PQ4/PPB2PPP/R4RK1 w - - 0 1", "g5f6 a5h5 d3g3 h5g4 g3g4 c8g4 f6h4 g4e6 f1e1", []],
  ["mate too far away to name", "8/8/8/4k3/8/8/4K3/R7 w - - 0 1", "e2d3 e5d5 a1a8 d5c5 a8a4 c5d5", []],
];

const mirror = (fen: string) => {
  const [board, turn, castling, ep] = fen.split(" ");
  const swap = (s: string) => s.replace(/[a-z]/gi, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));
  return [board.split("/").reverse().map(swap).join("/"), turn === "w" ? "b" : "w", [..."KQkq"].filter((c) => swap(castling).includes(c)).join("") || "-", ep === "-" ? "-" : ep[0] + (9 - Number(ep[1])), "0 1"].join(" ");
};
const mirrorMove = (uci: string) => uci.replace(/[1-8]/g, (n) => String(9 - Number(n)));

describe("concepts in a move", () => {
  it.each(CASES)("%s", (_, fen, line, ids) => {
    const found = tacticsIn(fen, line.split(" "));
    expect(found.map((c) => c.id)).toEqual(ids);
    const color = fen.split(" ")[1];
    for (const c of found) expect(c.by).toBe(color);
    // The same with the colours changed: nothing depends on being White.
    const other = tacticsIn(mirror(fen), line.split(" ").map(mirrorMove));
    expect(other.map((c) => c.id)).toEqual(ids);
    for (const c of other) expect(c.by).not.toBe(color);
  });

  it("does not call taking back a loose piece", () => {
    const fen = "4k3/8/8/4n3/8/8/5PPP/4R1K1 w - - 0 1";
    expect(tacticsIn(fen, ["e1e5", "e8d7", "g1f1", "d7d6"], "e5")).toEqual([]);
  });

  it("every concept has a lesson and a sentence", () => {
    for (const { lesson } of Object.values(CONCEPT)) expect(LESSON_LIST.some((l) => l.id === lesson), lesson).toBe(true);
    for (const [name, fen, line] of CASES) for (const c of tacticsIn(fen, line.split(" "))) expect(say(c), name).toMatch(/^[A-ZÁÉÍÓÚ].+\.$/);
  });
});

describe("pawn structure", () => {
  const at = (text: string, ply: number) => {
    const moves = movesOf(pgn(text));
    return pawnsAfter(moves[ply], moves[Math.min(ply + 4, moves.length - 1)].after).map((c) => `${c.id} ${c.by} ${c.targets.map((t) => t.square)}`);
  };
  it("finds doubled pawns that stay", () => {
    expect(at("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6 5. O-O f6 6. d4", 7)).toEqual(["doubled b c7,c6"]);
    expect(at("1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. a3 Bxc3+ 5. bxc3 O-O 6. e3 d6 7. Bd3", 8)).toEqual(["doubled w c4,c3"]);
    expect(at("1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Nxf6+ exf6 6. Nf3 Bd6 7. Bd3", 9)).toEqual(["doubled b f7,f6"]);
  });
  it("ignores pawns in the middle of a trade", () => {
    expect(at("1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 Be7", 6)).toEqual([]);
    expect(at("1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6", 5)).toEqual([]);
    expect(at("1. d4 d5 2. c4 dxc4 3. e3 e5 4. Bxc4 exd4 5. exd4", 3)).toEqual([]);
  });
  it("finds isolated and passed pawns, and whose they are", () => {
    expect(at("1. e4 e6 2. d4 d5 3. exd5 exd5 4. c4 dxc4 5. Bxc4 Nf6 6. Nf3 Be7", 7)).toEqual(["isolated w d4"]);
    expect(at("1. e4 d5 2. exd5 c6 3. d6 exd6 4. d4 d5 5. Nf3 Nf6", 5)).toEqual([]);
    expect(at("1. a4 b5 2. axb5 a6 3. b6 cxb6 4. d4 d5 5. e3 e6 6. Nf3 Nf6", 5)).toEqual([]);
    expect(at("1. e4 f5 2. exf5 g6 3. fxg6 Nf6 4. gxh7 Nc6 5. Nf3 e5 6. Be2 d5", 6)).toEqual(["passed w h7,g2", "doubled w h7,h2"]);
  });
});

describe("both players in a whole game", () => {
  const engine = new Engine(nodePort);
  afterAll(() => engine.close());
  const read = async (text: string, myColor: "w" | "b") => {
    const moves = await analyzeMoves({ pgn: pgn(text), myColor, timeControl: "600" }, engine, { depth: 12 });
    return { moves, turns: readGame(moves) };
  };

  it("says who did it, who allowed it and whether it was used", async () => {
    // Black sets the trap, White falls for it: 4. Nxe5 lets the queen fork e5 and g2.
    const { turns } = await read("1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#", "w");
    turns.forEach((t, ply) => {
      const mover = ply % 2 ? "b" : "w";
      for (const c of t.did) if (!["passed", "doubled", "isolated"].includes(c.id)) expect(c.by).toBe(mover);
      if (t.missed) expect(t.missed.by).toBe(mover);
      if (t.allowed) expect(t.allowed.by).not.toBe(mover);
    });
    expect(turns.at(-1)!.did[0]).toMatchObject({ id: "smothered", by: "b" });
    expect(turns.at(-2)).toMatchObject({ allowed: { id: "smothered", by: "b" }, answer: "used" });
    const mine = tally([{ gameId: "g", me: "w", hits: hitsOf(turns) }]).find((r) => r.id === "smothered");
    expect(mine).toMatchObject({ used: 0, allowed: 1, examples: [{ ply: 12, what: "allowed" }] });
    const theirs = tally([{ gameId: "g", me: "b", hits: hitsOf(turns) }]).find((r) => r.id === "smothered");
    expect(theirs).toMatchObject({ used: 1, allowed: 0 });
  }, 60_000);

  it("sees the chance that was not taken", async () => {
    // 3... Nf6 allows mate on f7 and White plays something else.
    const { turns } = await read("1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. d3 Nxh5", "w");
    expect(turns[5]).toMatchObject({ allowed: { id: "scholar", by: "w" }, answer: "missed" });
    expect(turns[6]).toMatchObject({ missed: { id: "scholar", by: "w" } });
    expect(turns[7].did[0]).toMatchObject({ id: "free_piece", by: "b" });
  }, 60_000);

  it("stays quiet in a quiet game", async () => {
    const { turns } = await read("1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 Nf6 5. O-O d6 6. c3 O-O", "w");
    expect(hitsOf(turns)).toEqual([]);
  }, 60_000);
});
