"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useState } from "react";
import { opponentOf } from "@/lib/coach";
import { db } from "@/lib/db";
import { recordAttempt } from "@/lib/exercises";
import type { Exercise } from "@/lib/types";
import Guided, { useGuide } from "./Guided";
import { ErrorNote } from "./ui";

export default function Session({ exercises, title, onAgain }: { exercises: Exercise[]; title: string; onAgain: () => void }) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [error, setError] = useState<string | null>(null);
  const guide = useGuide();
  const ex = exercises[index];
  const game = useLiveQuery(async () => (ex?.gameId ? await db.games.get(ex.gameId) : undefined), [ex?.gameId]);

  if (!ex) {
    const good = results.filter(Boolean).length;
    return (
      <div className="mx-auto max-w-md space-y-4 pt-10">
        <h1>{good} de {results.length} a la primera</h1>
        <p className="text-soft">{good === results.length ? "Sesión perfecta. Volverán dentro de unos días para fijarlos." : "Los que fallaste vuelven mañana."}</p>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={onAgain}>Seguir entrenando</button>
          <Link href="/" className="btn-plain">Terminar</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <header className="flex items-center justify-between gap-3">
        <h1 className="truncate text-xl">{title}</h1>
        <p className="num shrink-0 text-sm text-soft">{index + 1} de {exercises.length}</p>
      </header>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Guided
        key={ex.id}
        start={ex.fen}
        exercise={ex}
        guide={guide}
        record={{ title: game ? `Contra ${opponentOf(game)}` : "Ejercicio de Lichess", gameId: ex.gameId, ply: ex.ply ?? 0 }}
        rivalElo={(game && (game.myColor === "w" ? game.blackElo : game.whiteElo)) ?? ex.rating ?? undefined}
        rivalName={game ? opponentOf(game) : undefined}
        onAnswer={(ok) => {
          setResults((r) => [...r, ok]);
          recordAttempt(ex, ok).catch((e) => setError(`No se pudo guardar el resultado: ${e instanceof Error ? e.message : e}`));
        }}
        footer={
          <>
            <button className="btn-plain" onClick={() => setIndex(index + 1)}>Siguiente ejercicio</button>
            {ex.gameId && <Link className="btn-plain" href={`/partida/?id=${encodeURIComponent(ex.gameId)}&jugada=${ex.ply}`}>Ver partida</Link>}
          </>
        }
      />
    </div>
  );
}
