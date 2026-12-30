"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { db, getSettings, type Settings } from "@/lib/db";
import { Engine } from "@/lib/engine";
import { pairReviewed, type Reviewed } from "@/lib/coach";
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

/** My latest analysed games, optionally of one time class. */
export function useReviewed(player: string | undefined, timeClass = ""): { reviewed: Reviewed[]; attempts: Attempt[] } | undefined {
  return useLiveQuery(async () => {
    if (!player) return undefined;
    const done = (await db.games.where({ player, status: "done" }).toArray())
      .filter((g) => g.myColor && (!timeClass || g.timeClass === timeClass))
      .sort((a, b) => b.playedAt - a.playedAt)
      .slice(0, COACH_GAMES);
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
