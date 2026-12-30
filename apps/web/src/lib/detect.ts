import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
import { captureGain, figurine, lineToSan, other, PIECE_VALUE, play } from "./chess";
import { mateFor } from "./score";
import { lineGain, MIN_GAIN, piecesAlong, RAYS, step, targetsOf } from "./tactics";
import type { Color, MoveAnalysis } from "./types";

// Names the chess ideas in a game, for both players. A name needs proof: either
// the engine's line wins something by that very idea, or it is a plain fact of
// the board (an absolute pin, a double check, a passed pawn). Anything else
// stays unnamed. It says what a move does, never what the player meant.

export type ConceptId =
  | "back_rank" | "smothered" | "arabian" | "opera" | "anastasia" | "boden" | "lolli" | "scholar" | "legal" | "mate"
  | "double_check" | "discovered" | "fork" | "skewer" | "pin" | "remove_defender" | "deflection" | "free_piece"
  | "passed" | "doubled" | "isolated";

/** Name and Academy lesson of each concept. */
export const CONCEPT: Record<ConceptId, { name: string; lesson: string }> = {
  back_rank: { name: "Mate del pasillo", lesson: "pasillo" },
  smothered: { name: "Mate de la coz", lesson: "coz" },
  arabian: { name: "Mate árabe", lesson: "arabe" },
  opera: { name: "Mate de la ópera", lesson: "opera" },
  anastasia: { name: "Mate de Anastasia", lesson: "anastasia" },
  boden: { name: "Mate de Boden", lesson: "boden" },
  lolli: { name: "Mate con dama y peón", lesson: "lolli" },
  scholar: { name: "Mate del pastor", lesson: "pastor" },
  legal: { name: "Mate de Legal", lesson: "legal" },
  mate: { name: "Mate forzado", lesson: "forzantes" },
  double_check: { name: "Jaque doble", lesson: "jaque-doble" },
  discovered: { name: "Ataque a la descubierta", lesson: "descubierta" },
  fork: { name: "Ataque doble", lesson: "horquilla" },
  skewer: { name: "Enfilada", lesson: "enfilada" },
  pin: { name: "Clavada", lesson: "clavada" },
  remove_defender: { name: "Eliminar al defensor", lesson: "defensor" },
  deflection: { name: "Desviación", lesson: "desviacion" },
  free_piece: { name: "Pieza mal protegida", lesson: "indefensas" },
  passed: { name: "Peón pasado", lesson: "peon-pasado" },
  doubled: { name: "Peones doblados", lesson: "doblados" },
  isolated: { name: "Peón aislado", lesson: "peon-aislado" },
};

export interface Man { square: string; piece: PieceSymbol }

export interface Concept {
  id: ConceptId;
  /** Whose idea it is; for pawns, whose pawn. */
  by: Color;
  /** The piece that does it. */
  actor?: Man;
  targets: Man[];
  /** `line`: the engine's line wins by it. `board`: it is there to be seen. */
  proof: "line" | "board";
  /** Moves that show it, from the position before (UCI). */
  line: string[];
}

const PAWNS = new Set<ConceptId>(["passed", "doubled", "isolated"]);
export const isPawnConcept = (c: Concept) => PAWNS.has(c.id);

/** Longest mate that gets a name: mate in three. */
const MATE_PLIES = 5;

function around(king: string): Square[] {
  const out: Square[] = [];
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
    const s = dx || dy ? step(king, dx, dy) : null;
    if (s) out.push(s);
  }
  return out;
}

function mateName(chess: Chess, last: Move): ConceptId {
  const me = last.color;
  const rival = other(me);
  const king = chess.findPiece({ type: "k", color: rival })[0];
  const home = rival === "w" ? "1" : "8";
  const near = around(king);
  const own = (s: Square) => chess.get(s)?.color === rival;
  const guards = (type: PieceSymbol) => chess.attackers(last.to, me).some((s) => chess.get(s)!.type === type);
  const touching = near.includes(last.to);
  const heavy = last.piece === "r" || last.piece === "q";
  // More than one checker: the picture is not the classic one.
  if (chess.attackers(king, me).length > 1) return "mate";

  if (last.piece === "n" && near.every(own)) return "smothered";
  if (last.piece === "r" && touching && "ah".includes(king[0]) && "18".includes(king[1]) && guards("n")) return "arabian";
  if (heavy && king[1] === home && last.to[1] === home) {
    if (near.filter((s) => s[1] !== home && own(s)).length >= 2) return "back_rank";
    if (last.piece === "r" && touching && guards("b")) return "opera";
  }
  if (heavy && "ah".includes(king[0]) && king[0] === last.to[0] && king[1] !== home) {
    const inner = near.filter((s) => s[0] !== king[0]);
    const knight = chess.findPiece({ type: "n", color: me }).some((n) => inner.filter((s) => chess.attackers(s, me).includes(n)).length === 2);
    if (knight && inner.some((s) => s[1] === king[1] && own(s))) return "anastasia";
  }
  if (last.piece === "b" && king[1] === home) {
    const pair = chess.findPiece({ type: "b", color: me }).find((b) => b !== last.to);
    if (pair && near.some((s) => chess.attackers(s, me).includes(pair) && !own(s))) return "boden";
  }
  if (last.piece === "q" && touching && king[1] === home) {
    if (king[0] === "e" && last.to[0] === "f" && guards("b")) return "scholar";
    if (guards("p")) return "lolli";
  }
  if (last.piece === "n" && king[0] === "e" && king[1] === (rival === "w" ? "2" : "7")) {
    const f = `f${king[1]}` as Square;
    if (chess.get(f)?.type === "b" && chess.get(f)?.color === me && chess.findPiece({ type: "n", color: me }).length === 2) return "legal";
  }
  return "mate";
}

const VALUE: Record<string, number> = { ...PIECE_VALUE, k: 0 };

/** Could this engine line win anything? Counts captures on a plain board, many
 *  times faster than playing the moves, to skip the lines that cannot. */
export function mayWin(fen: string, line: string[], max = 8): boolean {
  const board = new Map<string, string>();
  fen.split(" ")[0].split("/").forEach((row, r) => {
    let file = 0;
    for (const c of row) {
      if (c > "0" && c < "9") file += Number(c);
      else board.set(String.fromCharCode(97 + file++) + (8 - r), c);
    }
  });
  const quiet: boolean[] = [];
  const totals: number[] = [];
  let total = 0;
  for (const [i, uci] of line.slice(0, max + 1).entries()) {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const piece = board.get(from) ?? "";
    let taken = board.get(to);
    if (!taken && piece.toLowerCase() === "p" && from[0] !== to[0]) {
      taken = "p";
      board.delete(to[0] + from[1]);
    }
    const won = (taken ? VALUE[taken.toLowerCase()] : 0) + (uci[4] ? VALUE[uci[4]] - 1 : 0);
    total += i % 2 ? -won : won;
    totals.push(total);
    quiet.push(!won);
    board.delete(from);
    board.set(to, uci[4] ?? piece);
  }
  for (let i = totals.length - 2; i >= 0; i--) if (quiet[i + 1]) return totals[i] >= MIN_GAIN;
  return false;
}

/** What the side to move nets along moves already played out, at the last quiet
 *  point: the same count as `lineGain`, without playing them again. */
function gainOf(steps: Move[], over: boolean): number {
  const won = steps.slice(0, 9).map((m) => (m.captured ? PIECE_VALUE[m.captured] : 0) + (m.promotion ? PIECE_VALUE[m.promotion] - 1 : 0));
  let total = 0;
  const totals = won.map((w, i) => (total += i % 2 ? -w : w));
  for (let i = won.length - 2; i >= 0; i--) if (!won[i + 1]) return totals[i];
  return over ? (totals.at(-1) ?? 0) : 0;
}

/** The ideas that `line[0]` starts. `before` is the square captured on just
 *  before: taking back is not winning a loose piece. */
export function tacticsIn(fen: string, line: string[], before?: string): Concept[] {
  // A line this short may end in mate, so it is always played out.
  const deep = line.length <= MATE_PLIES || mayWin(fen, line);
  const old = new Chess(fen);
  const me = old.turn();
  const rival = other(me);
  const walk = new Chess(fen);
  const steps: Move[] = [];
  for (const uci of deep ? line : line.slice(0, 1)) {
    if (steps.length > 8) break;
    const m = play(walk, uci);
    if (!m) break;
    steps.push(m);
  }
  const move = steps[0];
  if (!move) return [];
  const now = new Chess(move.after);
  const man = (c: Chess, s: string): Man => ({ square: s, piece: c.get(s as Square)!.type });
  const actor = man(now, move.to);
  const out: Concept[] = [];
  const add = (id: ConceptId, proof: Concept["proof"], targets: Man[], by: Man = actor, plies = 3) =>
    out.push({ id, by: me, actor: by, targets, proof, line: line.slice(0, plies) });

  const last = steps.at(-1)!;
  const mates = walk.isCheckmate() && last.color === me && steps.length <= MATE_PLIES;
  if (mates) add(mateName(walk, last), "line", [man(walk, walk.findPiece({ type: "k", color: rival })[0])], man(walk, last.to), steps.length);

  const king = now.findPiece({ type: "k", color: rival })[0];
  const checkers = now.attackers(king, me);
  if (checkers.length > 1) add("double_check", "board", [man(now, king)], actor, 1);

  const gain = deep ? gainOf(steps, walk.isGameOver()) : 0;
  const wins = gain >= MIN_GAIN;
  /** Pieces I take in my next two moves that have not moved since. */
  const taken = [2, 4].flatMap((i) => {
    const m = steps[i];
    if (!wins || !m?.captured || m.to === move.to) return [];
    if (steps.slice(1, i).some((s) => s.to === m.to || s.from === m.to)) return [];
    return [{ ply: i, from: m.from, to: m.to, piece: m.captured }];
  });
  const lost = line[1]?.slice(2, 4) === move.to;
  /** Taken by the piece that made the move, from where it landed. */
  const byActor = lost ? [] : taken.filter((t) => t.from === move.to && !steps.slice(1, t.ply).some((s) => s.from === move.to || s.to === move.to));

  // Discovered: a line piece that did not move sees something new.
  for (const s of now.findPiece({ type: "b", color: me }).concat(now.findPiece({ type: "r", color: me }), now.findPiece({ type: "q", color: me }))) {
    if (s === move.to || old.get(s)?.type !== now.get(s)!.type) continue;
    for (const dir of RAYS[now.get(s)!.type]!) {
      const target = piecesAlong(now, s, dir)[0];
      if (!target || target.color === me || piecesAlong(old, s, dir)[0]?.square !== move.from) continue;
      const checks = target.type === "k" && checkers.length === 1;
      const hit = target.type === "p" ? undefined : taken.find((t) => t.from === s && t.to === target.square);
      if (checks || hit) add("discovered", hit ? "line" : "board", [man(now, target.square)], man(now, s), hit ? hit.ply + 1 : 1);
    }
  }

  const targets = targetsOf(now, move.to, me);
  const already = targetsOf(old, move.from, me);
  const forked = byActor.find((t) => targets.includes(t.to));
  if (forked && targets.length >= 2 && targets.some((t) => !already.includes(t))) add("fork", "line", targets.map((t) => man(now, t)), actor, forked.ply + 1);

  for (const dir of RAYS[actor.piece] ?? []) {
    const [front, back] = piecesAlong(now, move.to, dir);
    if (!front || !back || front.color === me || back.color === me || front.type === "p" || back.type === "p") continue;
    const [oldFront, oldBack] = piecesAlong(old, move.from, dir);
    if (oldFront?.square === front.square && oldBack?.square === back.square) continue;
    const pair = [man(now, front.square), man(now, back.square)];
    if (front.type === "k" || PIECE_VALUE[front.type] > PIECE_VALUE[back.type]) {
      if (byActor[0]?.ply === 2 && byActor[0].to === back.square && steps[1].from === front.square) add("skewer", "line", pair);
    } else if (PIECE_VALUE[back.type] > PIECE_VALUE[front.type]) {
      const hit = taken.find((t) => t.to === front.square && !steps.slice(1, t.ply).some((s) => s.from === back.square));
      const held = back.type === "k" && !lost && captureGain(now, move.to) === 0;
      if (hit || held) add("pin", hit ? "line" : "board", pair, actor, hit ? hit.ply + 1 : 1);
    }
  }

  // The rest is about pieces that were safe before and are not any more.
  for (const t of taken) {
    if (t.piece === "p" || !old.get(t.to) || !old.attackers(t.to, me).includes(t.from) || captureGain(old, t.to) > 0) continue;
    const guards = old.attackers(t.to, rival);
    if (move.captured && guards.includes(move.to) && captureGain(old, move.to) < MIN_GAIN) {
      add("remove_defender", "line", [man(old, move.to), man(old, t.to)], actor, t.ply + 1);
    }
    const reply = steps[1];
    const forced = lost || now.inCheck();
    if (t.ply === 2 && forced && guards.includes(reply.from) && !new Chess(reply.after).attackers(t.to, rival).includes(reply.to)) {
      add("deflection", "line", [man(old, reply.from), man(old, t.to)]);
    }
  }
  // Same idea when what was guarded is the mating square.
  if (mates && steps.length === 3 && lost && last.to !== move.to && old.attackers(last.to, rival).includes(steps[1].from) && !new Chess(steps[1].after).attackers(last.to, rival).includes(move.to)) {
    add("deflection", "line", [man(old, steps[1].from), { square: last.to, piece: "k" }]);
  }

  const loose = wins && move.captured && move.captured !== "p" ? captureGain(old, move.to) : 0;
  if (loose >= MIN_GAIN) {
    // When the capture alone explains the gain, nothing else gets the credit.
    const simple = gain - loose < MIN_GAIN && !mates;
    const rest = simple ? out.filter((c) => c.proof === "board") : [...out];
    out.length = 0;
    if (!simple) out.push(...rest);
    if (move.to !== before) add("free_piece", "line", [{ square: move.to, piece: move.captured! }], { square: move.to, piece: move.piece }, 1);
    if (simple) out.push(...rest);
  }
  return out;
}

/** Moves a change must last in the game: pawns in the middle of a trade say nothing. */
const SETTLED_PLIES = 4;

/** Lasting changes in the pawn structure made by one move, for both sides.
 *  `later` is the position a few moves on. */
export function pawnsAfter(move: Move, later = move.after): Concept[] {
  if (move.piece !== "p" && move.captured !== "p") return [];
  const read = (fen: string) => {
    const chess = new Chess(fen);
    const pawns = { w: chess.findPiece({ type: "p", color: "w" }), b: chess.findPiece({ type: "p", color: "b" }) };
    const file = (s: string) => s.charCodeAt(0);
    const passed = (s: string, c: Color) => !pawns[other(c)].some((r) => Math.abs(file(r) - file(s)) <= 1 && (c === "w" ? r[1] > s[1] : r[1] < s[1]))
      && !pawns[c].some((r) => r[0] === s[0] && (c === "w" ? r[1] > s[1] : r[1] < s[1]));
    const alone = (s: string, c: Color) => !pawns[c].some((r) => Math.abs(file(r) - file(s)) === 1);
    return { pawns, passed, alone };
  };
  const a = read(move.before);
  const b = read(move.after);
  const end = read(later);
  const uci = move.from + move.to + (move.promotion ?? "");
  const out: Concept[] = [];
  const add = (id: ConceptId, by: Color, squares: string[]) => out.push({ id, by, proof: "board", line: [uci], targets: squares.map((square) => ({ square, piece: "p" })) });
  for (const c of [move.color, other(move.color)]) {
    const lasts = (s: Square, c: Color, still: (s: string, c: Color) => boolean) => end.pawns[c].includes(s) && still(s, c);
    const past = (s: string) => (c === move.color && move.piece === "p" && s === move.to ? move.from : s);
    const fresh = b.pawns[c].filter((s) => b.passed(s, c) && !a.passed(past(s), c) && lasts(s, c, end.passed));
    if (fresh.length) add("passed", c, fresh);
    const same = b.pawns[c].filter((s) => s[0] === move.to[0] && end.pawns[c].includes(s));
    if (c === move.color && move.piece === "p" && move.captured && !move.promotion && same.length > 1) add("doubled", c, same);
    const alone = b.pawns[c].filter((s) => b.alone(s, c) && !a.alone(past(s), c) && !b.passed(s, c) && !"ah".includes(s[0]) && lasts(s, c, end.alone));
    if (alone.length) add("isolated", c, alone);
  }
  return out;
}

/** What happened at one move, and how it was answered. */
export interface Turn {
  /** What the move does. */
  did: Concept[];
  /** What the best move would have done, when this one was worse for it. */
  missed: Concept | null;
  /** What the move lets the rival do. */
  allowed: Concept | null;
  /** Did the rival use it? `other`: they found something as good. */
  answer: "used" | "missed" | "other" | null;
}

/** Reads a whole analysed game. Uses the stored lines, never the engine. */
export function readGame(moves: MoveAnalysis[]): Turn[] {
  const chess = new Chess();
  const game: Move[] = moves.map((m) => chess.move(m.san));
  const turns: Turn[] = [];
  let previous: Move | null = null;
  for (const m of moves) {
    const move = game[m.ply];
    const fen = move.before;
    const me = move.color;
    const back = previous?.captured ? previous.to : undefined;
    const played = [m.uci, ...m.reply];
    const turn: Turn = { did: [...tacticsIn(fen, played, back), ...pawnsAfter(move, game[Math.min(m.ply + SETTLED_PLIES, game.length - 1)].after)], missed: null, allowed: null, answer: null };
    if (m.severity !== "good") {
      const got = lineGain(fen, played, me);
      const could = lineGain(fen, m.best, me);
      const forced = (by: Color, line: string[]): Concept => ({ id: "mate", by, targets: [], proof: "line", line });
      const named = (list: Concept[], mate: boolean) => list.find((c) => (c.line.length > 0 && mate ? isMate(c.id) : c.proof === "line")) ?? null;
      if ((mateFor(m.after, me) ?? 1) < 0 && (mateFor(m.before, me) ?? 1) > 0) {
        turn.allowed = named(tacticsIn(move.after, m.reply), true) ?? forced(other(me), m.reply);
      } else if (could - got >= MIN_GAIN && got <= -MIN_GAIN) {
        turn.allowed = named(tacticsIn(move.after, m.reply, move.captured ? move.to : undefined), false);
      }
      if ((mateFor(m.before, me) ?? 0) > 0 && (mateFor(m.after, me) ?? 0) <= 0) {
        turn.missed = named(tacticsIn(fen, m.best), true) ?? forced(me, m.best);
      } else if (could - got >= MIN_GAIN && could >= MIN_GAIN && !(move.captured && m.best[0]?.slice(2, 4) === move.to)) {
        turn.missed = named(tacticsIn(fen, m.best, back), false);
      }
    }
    const asked = turns.at(-1);
    if (asked?.allowed) {
      const { id } = asked.allowed;
      const used = moves[m.ply - 1].reply[0] === m.uci || turn.did.some((c) => c.id === id) || (isMate(id) && (mateFor(m.after, me) ?? 0) > 0);
      asked.answer = used ? "used" : m.severity === "good" ? "other" : "missed";
    }
    turns.push(turn);
    previous = move;
  }
  return turns;
}

const MATES = new Set<ConceptId>(["back_rank", "smothered", "arabian", "opera", "anastasia", "boden", "lolli", "scholar", "legal", "mate"]);
export const isMate = (id: ConceptId) => MATES.has(id);

// ── Words ────────────────────────────────────────────────────────────────────

const PIECE: Record<PieceSymbol, string> = { p: "el peón", n: "el caballo", b: "el alfil", r: "la torre", q: "la dama", k: "el rey" };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const the = (m: Man) => (m.piece === "k" ? PIECE.k : `${PIECE[m.piece]} de ${m.square}`);
const to = (s: string) => `a ${s}`.replace(/^a el /, "al ");
const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`);

/** One sentence with the facts, true for either player. */
export function describe(c: Concept): string {
  const actor = c.actor ? the(c.actor) : "";
  const [a, b] = c.targets.map(the);
  switch (c.id) {
    case "fork": return `${cap(actor)} ataca a la vez ${list(c.targets.map((t) => to(the(t))))}.`;
    case "pin": return `${cap(actor)} clava ${to(a)}: detrás está ${b}.`;
    case "skewer": return `${cap(actor)} ataca ${to(a)} y, cuando se aparta, cae ${b}.`;
    case "discovered": return c.targets[0].piece === "k" ? `Al abrirse la línea, ${actor} da jaque.` : `Al abrirse la línea, ${actor} ataca ${to(a)}.`;
    case "double_check": return "Dos piezas dan jaque a la vez: solo se puede mover el rey.";
    case "remove_defender": return `Captura ${a}, que defendía ${to(b)}.`;
    case "deflection": return c.targets[1].piece === "k" ? `Aleja ${to(a)} de ${c.targets[1].square}, donde llega el mate.` : `Obliga ${to(a)} a dejar sin defensa ${to(b)}.`;
    case "free_piece": return `${cap(PIECE[c.actor!.piece])} captura ${a} y gana material.`;
    case "passed": return c.targets.length > 1 ? `Los peones de ${list(c.targets.map((t) => t.square))} son pasados: ningún peón rival puede frenarlos.` : `${cap(a)} es pasado: ningún peón rival puede frenarlo.`;
    case "doubled": return `Quedan peones doblados en la columna ${c.targets[0].square[0]}.`;
    case "isolated": return c.targets.length > 1 ? `Los peones de ${list(c.targets.map((t) => t.square))} quedan aislados.` : `${cap(a)} queda aislado: ningún otro peón puede defenderlo.`;
    default: return c.actor ? `${cap(actor)} da el mate.` : "Hay un mate que el rival no puede evitar.";
  }
}

export function lineText(fen: string, c: Concept, max = 5): string {
  return lineToSan(fen, c.line, max).map(figurine).join(" ");
}

// ── Many games ───────────────────────────────────────────────────────────────

/** Bump when the rules change: stored results are then worked out again. */
export const DETECTOR_VERSION = 1;

export interface Hit { ply: number; id: ConceptId; what: "used" | "missed" | "allowed" }

/** The parts of a game worth counting, for both players. Pawns and pins that
 *  win nothing are left out: they are not hits or misses. */
export function hitsOf(turns: Turn[]): Hit[] {
  return turns.flatMap((t, ply) => {
    const out: Hit[] = [];
    const did = t.did.find((c) => c.proof === "line");
    // A mate in three is one idea, not three.
    const again = did && turns[ply - 2]?.did.some((c) => c.id === did.id && c.line.length > did.line.length);
    if (did && !again) out.push({ ply, id: did.id, what: "used" });
    if (t.missed) out.push({ ply, id: t.missed.id, what: "missed" });
    if (t.allowed) out.push({ ply, id: t.allowed.id, what: "allowed" });
    return out;
  });
}

export interface Tally {
  id: ConceptId;
  used: number;
  missed: number;
  /** Given to the rival. */
  allowed: number;
  examples: { gameId: string; ply: number; what: "missed" | "allowed" }[];
}

/** My ideas over many games, the costliest first. */
export function tally(games: { gameId: string; me: Color; hits: Hit[] }[]): Tally[] {
  const rows = new Map<ConceptId, Tally>();
  for (const { gameId, me, hits } of games) {
    for (const h of hits) {
      if ((h.ply % 2 === 0) !== (me === "w")) continue;
      const row = rows.get(h.id) ?? { id: h.id, used: 0, missed: 0, allowed: 0, examples: [] };
      rows.set(h.id, row);
      row[h.what]++;
      if (h.what !== "used") row.examples.push({ gameId, ply: h.ply, what: h.what });
    }
  }
  return [...rows.values()].sort((a, b) => b.missed + b.allowed - a.missed - a.allowed || b.used - a.used);
}
