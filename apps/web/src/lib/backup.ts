import { db, saveSettings } from "./db";
import type { Analysis, Archive, Attempt, Exercise, Game, Line, Setting } from "./types";

const FORMAT = "eloup-backup";
// 2: adds lines.
const VERSION = 2;

interface Backup {
  format: typeof FORMAT;
  version: number;
  createdAt: number;
  games: Game[];
  analyses: Analysis[];
  archives: Archive[];
  exercises: Exercise[];
  attempts: Attempt[];
  lines: Line[];
  settings: Setting[];
}

export async function createBackup(): Promise<Backup> {
  return db.transaction("r", [db.games, db.analyses, db.archives, db.exercises, db.attempts, db.lines, db.settings], async () => ({
    format: FORMAT,
    version: VERSION,
    createdAt: Date.now(),
    games: await db.games.toArray(),
    analyses: await db.analyses.toArray(),
    archives: await db.archives.toArray(),
    exercises: await db.exercises.toArray(),
    attempts: await db.attempts.toArray(),
    lines: await db.lines.toArray(),
    settings: await db.settings.toArray(),
  }));
}

/** The same as a file, written in pieces: a whole library in one text could
 *  be more than a phone can hold. */
export async function backupFile(): Promise<{ blob: Blob; games: number; analysed: number }> {
  const parts: Blob[] = [new Blob([`{"format":"${FORMAT}","version":${VERSION},"createdAt":${Date.now()}`])];
  const names = ["games", "analyses", "archives", "exercises", "attempts", "lines", "settings"] as const;
  return db.transaction("r", names.map((n) => db.table(n)), async () => {
    for (const name of names) {
      let rows: string[] = [];
      let first = true;
      const flush = () => {
        if (rows.length) parts.push(new Blob([first ? "" : ",", rows.join(",")]));
        if (rows.length) first = false;
        rows = [];
      };
      parts.push(new Blob([`,"${name}":[`]));
      await db.table(name).each((row) => {
        rows.push(JSON.stringify(row));
        if (rows.length === 100) flush();
      });
      flush();
      parts.push(new Blob(["]"]));
    }
    const games = await db.games.count();
    const analysed = await db.games.where({ status: "done" }).count();
    return { blob: new Blob([...parts, "}"], { type: "application/json" }), games, analysed };
  });
}

export function readBackup(text: string): Backup {
  let data: Partial<Backup>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("El archivo no es una copia de EloUp");
  }
  if (data?.format !== FORMAT) throw new Error("El archivo no es una copia de EloUp");
  if ((data.version ?? 0) > VERSION) throw new Error("La copia es de una versión más nueva de EloUp");
  if (data.version === 1) data.lines ??= [];
  for (const key of ["games", "analyses", "archives", "exercises", "attempts", "lines", "settings"] as const) {
    if (!Array.isArray(data[key])) throw new Error(`La copia está incompleta: falta "${key}"`);
  }
  return data as Backup;
}

/** Merge a backup into this device. Nothing already here is lost: where both
 *  have the same record, the one with more progress wins. */
export async function restoreBackup(b: Backup): Promise<{ games: number; analyses: number }> {
  const added = { games: 0, analyses: 0 };
  await db.transaction("rw", [db.games, db.analyses, db.archives, db.exercises, db.attempts, db.lines, db.settings], async () => {
    const mine = new Map((await db.games.toArray()).map((g) => [g.id, g]));
    for (const g of b.games) {
      const here = mine.get(g.id);
      if (!here) added.games++;
      if (!here || (!here.summary && g.summary)) await db.games.put(g);
    }

    const stamp = (a: Analysis) => `${a.gameId}|${a.createdAt}`;
    const known = new Set((await db.analyses.toArray()).map(stamp));
    const touched = new Set<string>();
    for (const { id: _id, ...a } of b.analyses) {
      if (known.has(stamp(a))) continue;
      await db.analyses.add(a);
      touched.add(a.gameId);
      added.analyses++;
    }
    // Exactly one current analysis per game: the latest.
    for (const gameId of touched) {
      const rows = (await db.analyses.where({ gameId }).toArray()).sort((x, y) => y.createdAt - x.createdAt);
      for (const [i, row] of rows.entries()) await db.analyses.update(row.id!, { current: i === 0 ? 1 : 0 });
    }

    for (const a of b.archives) {
      const here = await db.archives.get([a.player, a.month]);
      if (!here || (here.status === "error" && a.status === "ok")) await db.archives.put(a);
    }
    for (const e of b.exercises) {
      const here = await db.exercises.get(e.id);
      if (!here || e.due > here.due) await db.exercises.put(e);
    }
    const attempts = new Set((await db.attempts.toArray()).map((a) => `${a.exerciseId}|${a.at}`));
    for (const { id: _id, ...a } of b.attempts) {
      if (!attempts.has(`${a.exerciseId}|${a.at}`)) await db.attempts.add(a);
    }
    for (const l of b.lines) {
      const here = await db.lines.get(l.id);
      if (!here || l.updatedAt > here.updatedAt) await db.lines.put(l);
    }
    const settings = new Set((await db.settings.toArray()).map((s) => s.key));
    await saveSettings(Object.fromEntries(b.settings.filter((s) => !settings.has(s.key)).map((s) => [s.key, s.value])));
  });
  return added;
}
