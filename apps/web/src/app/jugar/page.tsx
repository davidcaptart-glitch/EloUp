"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Guided, { useGuide } from "@/components/Guided";
import { Empty, Skeleton } from "@/components/ui";
import { movesOf, turnOf } from "@/lib/chess";
import { opponentOf } from "@/lib/coach";
import { db } from "@/lib/db";
import type { Exercise } from "@/lib/types";

/** Replays one of my games from the move I got wrong. */
function FromGame() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const ply = Number(params.get("jugada") ?? 0);
  const guide = useGuide();
  const data = useLiveQuery(async () => {
    const game = await db.games.get(id);
    const analysis = await db.analyses.where({ gameId: id, current: 1 }).first();
    const move = analysis?.moves[ply];
    if (!game || !move) return null;
    const exercise: Exercise = {
      id: "", player: game.player, source: "own", fen: movesOf(game.pgn)[ply].before,
      solution: move.best.slice(0, 1), accepted: move.accepted ?? [], theme: move.theme?.id ?? "positional",
      rating: null, gameId: id, ply, played: move.uci, level: 0, due: 0, createdAt: 0,
    };
    return { game, exercise };
  }, [id, ply]);

  if (data === undefined) return <Skeleton className="h-[70vh]" />;
  const back = `/partida/?id=${encodeURIComponent(id)}&jugada=${ply}`;
  if (!data) return <Empty title="No encuentro esa jugada"><Link className="text-accent underline" href="/partidas/">Ver tus partidas</Link></Empty>;
  const { game, exercise } = data;
  return (
    <div className="space-y-3">
      <h1 className="truncate text-xl">Otra oportunidad contra {opponentOf(game)}</h1>
      <Guided
        key={`${id}:${ply}`}
        start={exercise.fen}
        exercise={exercise}
        guide={guide}
        rivalElo={(turnOf(exercise.fen) === "w" ? game.blackElo : game.whiteElo) ?? undefined}
        rivalName={opponentOf(game)}
        footer={<Link className="btn-plain" href={back}>Volver a la partida</Link>}
      />
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Skeleton className="h-[70vh]" />}><FromGame /></Suspense>;
}
