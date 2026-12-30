import { db, getSettings } from "./db";
import { turnOf } from "./chess";
import type { Color, Line } from "./types";

/** Lines are my own continuations: games played on against the engine and
 *  variations tried on the board. They never modify the original game. */
export type NewLine = Omit<Line, "id" | "player" | "createdAt" | "updatedAt">;

/** Create or update a line. A new one identical to a stored one reuses it, so
 *  repeating the same moves does not fill the list with copies. */
export async function saveLine(line: NewLine, id?: string, now = Date.now()): Promise<string> {
  const { username } = await getSettings();
  return db.transaction("rw", db.lines, async () => {
    const old = id ? await db.lines.get(id) : (await sameStart(line, username)).find((l) => l.moves.join() === line.moves.join());
    // An analysis never downgrades a game that reached the same position.
    if (old && !id && line.kind === "analysis") return old.id;
    const key = old?.id ?? id ?? crypto.randomUUID();
    await db.lines.put({ ...line, id: key, player: old?.player ?? username, createdAt: old?.createdAt ?? now, updatedAt: now });
    return key;
  });
}

async function sameStart(line: NewLine, player: string): Promise<Line[]> {
  const rows = line.gameId ? await db.lines.where({ gameId: line.gameId }).toArray() : await db.lines.where({ player }).toArray();
  return rows.filter((l) => l.gameId === line.gameId && l.fen === line.fen && l.color === line.color);
}

export async function linesOfGame(gameId: string): Promise<Line[]> {
  return (await db.lines.where({ gameId }).toArray()).sort((a, b) => a.ply - b.ply || b.updatedAt - a.updatedAt);
}

export function linesOf(player: string): Promise<Line[]> {
  return db.lines.where("[player+updatedAt]").between([player, 0], [player, Infinity]).reverse().toArray();
}

/** A game against the engine that was left halfway. */
export function isOpen(l: Line): boolean {
  return l.kind === "play" && !l.ending;
}

export function lineHref(l: Line): string {
  return l.gameId ? `/partida/?id=${encodeURIComponent(l.gameId)}&variante=${l.id}` : `/variante/?id=${l.id}`;
}

export function resumeHref(l: Pick<Line, "id">): string {
  return `/jugar/?linea=${l.id}`;
}

export function toMove(l: { fen: string; moves: string[] }): Color {
  const first = turnOf(l.fen);
  return l.moves.length % 2 ? (first === "w" ? "b" : "w") : first;
}
