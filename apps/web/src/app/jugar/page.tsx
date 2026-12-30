"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Guided, { useGuide } from "@/components/Guided";
import { Empty, Skeleton } from "@/components/ui";
import { movesOf, turnOf } from "@/lib/chess";
import { opponentOf } from "@/lib/coach";
import { db } from "@/lib/db";
import { isOpen, lineHref, linesOfGame, resumeHref } from "@/lib/lines";
import type { Exercise } from "@/lib/types";

/** ?linea=<id>[&otra=1] goes on with a saved game, or plays it again.
 *  ?id=<game>&jugada=<ply> replays my game from the move I got wrong.
 *  ?id=<game>&desde=<ply> plays on from the position after that move. */
function FromUrl() {
  const params = useSearchParams();
  const line = params.get("linea");
  if (line) return <Saved key={line} id={line} again={params.has("otra")} />;
  const from = params.get("desde");
  const id = params.get("id") ?? "";
  return from != null ? <From key={`${id}:${from}`} id={id} ply={Number(from)} /> : <Fix key={`${id}:${params.get("jugada")}`} id={id} ply={Number(params.get("jugada") ?? 0)} />;
}

const missing = (title: string) => <Empty title={title}><Link className="text-accent underline" href="/partidas/">Ver tus partidas</Link></Empty>;

function Saved({ id, again }: { id: string; again: boolean }) {
  const guide = useGuide();
  // Read once: the game writes to this same record on every move.
  const line = useOnce(async () => (await db.lines.get(id)) ?? null);
  if (line === undefined) return <Skeleton className="h-[70vh]" />;
  if (!line) return missing("No encuentro esa partida guardada");
  return (
      <Guided
        title={line.title}
        back={{ href: lineHref(line), label: "la partida" }}
        start={line.fen}
        color={line.color}
        guide={guide}
        resume={again ? undefined : line}
        record={{ title: line.title, gameId: line.gameId, ply: line.ply }}
        rivalElo={line.rivalElo}
        rivalName={line.rivalName}
        strict={line.strict}
        goal={line.goal}
        footer={<Link className="btn-plain" href={lineHref(line)}>{line.gameId ? "Ver en la partida" : "Repasarla"}</Link>}
      />
  );
}

function From({ id, ply }: { id: string; ply: number }) {
  const guide = useGuide();
  const game = useLiveQuery(async () => (await db.games.get(id)) ?? null, [id]);
  if (game === undefined) return <Skeleton className="h-[70vh]" />;
  const moves = game ? movesOf(game.pgn) : [];
  const start = ply < 0 ? moves[0]?.before : moves[ply]?.after;
  if (!game || !start) return missing("No encuentro esa posición");
  const color = game.myColor ?? turnOf(start);
  return (
      <Guided
        title={`Contra ${opponentOf(game)}, desde aquí`}
        back={{ href: `/partida/?id=${encodeURIComponent(id)}`, label: "la partida" }}
        start={start}
        color={color}
        guide={guide}
        intro="Juega la partida otra vez, a tu manera."
        record={{ title: `Contra ${opponentOf(game)}`, gameId: id, ply: ply + 1 }}
        rivalElo={(color === "w" ? game.blackElo : game.whiteElo) ?? undefined}
        rivalName={opponentOf(game)}
        footer={<Link className="btn-plain" href={`/partida/?id=${encodeURIComponent(id)}`}>Volver a la partida</Link>}
      />
  );
}

function Fix({ id, ply }: { id: string; ply: number }) {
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
  // Only what was open on arrival, not the game being played now.
  const arrived = useOnce(async () => (await linesOfGame(id)).find((l) => l.ply === ply && isOpen(l) && l.moves.length > 1) ?? null);

  if (data === undefined) return <Skeleton className="h-[70vh]" />;
  if (!data) return missing("No encuentro esa jugada");
  const { game, exercise } = data;
  return (
      <Guided
        title={`Otra oportunidad contra ${opponentOf(game)}`}
        back={{ href: `/partida/?id=${encodeURIComponent(id)}&jugada=${ply}`, label: "la partida" }}
        start={exercise.fen}
        exercise={exercise}
        guide={guide}
        record={{ title: `Contra ${opponentOf(game)}`, gameId: id, ply }}
        rivalElo={(turnOf(exercise.fen) === "w" ? game.blackElo : game.whiteElo) ?? undefined}
        rivalName={opponentOf(game)}
        footer={<Link className="btn-plain" href={`/partida/?id=${encodeURIComponent(id)}&jugada=${ply}`}>Volver a la partida</Link>}
      >
      {arrived && (
        <p className="flex border-t border-line items-center justify-between gap-3 py-1 text-sm">
          Dejaste esta partida a medias.
          <Link className="btn text-accent" href={resumeHref(arrived)}>Seguirla</Link>
        </p>
      )}
      </Guided>
  );
}

/** The result of a query when the component mounted. */
function useOnce<T>(query: () => Promise<T>): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let live = true;
    void query().then((v) => live && setValue(v));
    return () => void (live = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}

export default function Page() {
  return <Suspense fallback={<Skeleton className="h-[70vh]" />}><FromUrl /></Suspense>;
}
