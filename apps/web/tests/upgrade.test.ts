import Dexie from "dexie";
import { expect, it } from "vitest";
import { EloUpDb } from "../src/lib/db";

it("an app already installed keeps its games when concepts arrive", async () => {
  const old = new Dexie("upgrade");
  old.version(1).stores({ games: "id, player, status, [player+playedAt], [player+status]", analyses: "++id, gameId, [gameId+current]", archives: "[player+month], player", exercises: "id, player, gameId, [player+due], [player+theme]", attempts: "++id, exerciseId, [player+at]", evals: "key", settings: "key" });
  old.version(2).stores({ lines: "id, player, gameId, [player+updatedAt]" });
  await old.table("games").add({ id: "a", player: "yo", status: "done", playedAt: 1, pgn: "1. e4 e5" });
  await old.table("analyses").add({ gameId: "a", current: 1, moves: [] });
  await old.table("settings").add({ key: "learned", value: ["coz"] });
  old.close();

  const db = new EloUpDb("upgrade");
  expect(await db.games.get("a")).toMatchObject({ pgn: "1. e4 e5" });
  expect(await db.analyses.count()).toBe(1);
  expect(await db.settings.get("learned")).toMatchObject({ value: ["coz"] });
  await db.concepts.put({ analysisId: 1, gameId: "a", version: 1, hits: [] });
  expect(await db.concepts.count()).toBe(1);
  db.close();
});
