"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { db, getSettings, type Settings } from "@/lib/db";
import { Engine } from "@/lib/engine";
import { pairReviewed, type Reviewed } from "@/lib/coach";
import type { Tally } from "@/lib/detect";
import { queueState } from "@/lib/queue";
import type { Attempt, EngineLine } from "@/lib/types";

/** undefined while loading. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings);
}

export function useQueue() {
  return useSyncExternalStore(queueState.subscribe, queueState.get, queueState.initial);
}

const COACH_GAMES = 100;

/** Concepts of my latest analysed games. New games are read one at a time, so
 *  the screen never freezes, and kept for the next visit. */
export function useConcepts(reviewed: Reviewed[] | undefined): { rows: Tally[]; left: number } | null {
  const [state, setState] = useState<{ rows: Tally[]; left: number } | null>(null);
  useEffect(() => {
    if (!reviewed) return;
    let live = true;
    void (async () => {
      const { DETECTOR_VERSION, hitsOf, readGame, tally } = await import("@/lib/detect");
      const order = new Map(reviewed.map((r) => [r.game.id, r.game.playedAt]));
      const analyses = (await db.analyses.where("[gameId+current]").anyOf([...order.keys()].map((id) => [id, 1])).toArray()).sort((a, b) => order.get(b.gameId)! - order.get(a.gameId)!);
      const stored = new Map((await db.concepts.bulkGet(analyses.map((a) => a.id!))).flatMap((c) => (c?.version === DETECTOR_VERSION ? [[c.analysisId, c.hits] as const] : [])));
      const me = new Map(reviewed.map((r) => [r.game.id, r.game.myColor!]));
      const show = () => live && setState({ rows: tally(analyses.flatMap((a) => (stored.has(a.id!) ? [{ gameId: a.gameId, me: me.get(a.gameId)!, hits: stored.get(a.id!)! }] : []))), left: analyses.length - stored.size });
      show();
      for (const a of analyses) {
        if (stored.has(a.id!)) continue;
        await new Promise((r) => setTimeout(r, 0));
        if (!live) return;
        const hits = hitsOf(readGame(a.moves));
        stored.set(a.id!, hits);
        await db.concepts.put({ analysisId: a.id!, gameId: a.gameId, version: DETECTOR_VERSION, hits });
        if (stored.size % 5 === 0) show();
      }
      show();
    })().catch((e) => console.error("Concepts:", e));
    return () => { live = false; };
  }, [reviewed]);
  return state;
}

/** My latest analysed games, optionally of one time class. */
export function useReviewed(player: string | undefined, timeClass = ""): { reviewed: Reviewed[]; attempts: Attempt[] } | undefined {
  return useLiveQuery(async () => {
    if (!player) return undefined;
    const done = await db.games.where("[player+status+playedAt]").between([player, "done", -Infinity], [player, "done", Infinity]).reverse()
      .filter((g) => !!g.myColor && (!timeClass || g.timeClass === timeClass))
      .limit(COACH_GAMES)
      .toArray();
    const analyses = await db.analyses.where("[gameId+current]").anyOf(done.map((g) => [g.id, 1])).toArray();
    const attempts = await db.attempts.where("[player+at]").between([player, 0], [player, Infinity]).toArray();
    return { reviewed: pairReviewed(done, analyses), attempts };
  }, [player, timeClass]);
}

/** Live engine lines for a position while `on`. Results arrive as it deepens. */
export function useEngineLines(fen: string, on: boolean, multipv = 3) {
  const engine = useRef<Engine | null>(null);
  const [state, setState] = useState<{ fen: string; lines: EngineLine[]; depth: number; error: string | null }>({ fen: "", lines: [], depth: 0, error: null });

  useEffect(() => () => {
    engine.current?.close();
    engine.current = null;
  }, []);

  useEffect(() => {
    if (!on) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      engine.current ??= new Engine();
      engine.current
        .search(fen, {
          depth: 20, multipv, signal: abort.signal,
          onLines: (lines, depth) => !abort.signal.aborted && setState({ fen, lines, depth, error: null }),
        })
        .then((lines) => !abort.signal.aborted && setState((s) => ({ ...s, fen, lines })))
        .catch((e: Error) => !abort.signal.aborted && setState({ fen, lines: [], depth: 0, error: e.message }));
    }, 120);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [fen, on, multipv]);

  // Never show lines that belong to another position.
  return on && state.fen === fen ? state : { fen, lines: [], depth: 0, error: null };
}
