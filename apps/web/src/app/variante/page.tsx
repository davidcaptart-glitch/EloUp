"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import Board, { EvalBar } from "@/components/Board";
import EnginePanel from "@/components/EnginePanel";
import { useEngineLines } from "@/components/hooks";
import { lineState } from "@/components/Lines";
import { BranchNotice, MoveControls } from "@/components/MoveControls";
import { Empty, formatDate, Skeleton } from "@/components/ui";
import { useExplorer, type MainMove } from "@/components/useExplorer";
import { Chess } from "chess.js";
import { play } from "@/lib/chess";
import { db } from "@/lib/db";
import { isOpen, resumeHref } from "@/lib/lines";
import type { Line } from "@/lib/types";

/** Replays a saved line that does not belong to one of my games. */
function FromUrl() {
  const id = useSearchParams().get("id") ?? "";
  const line = useLiveQuery(async () => (await db.lines.get(id)) ?? null, [id]);
  if (line === undefined) return <Skeleton className="h-[70vh]" />;
  if (!line) return <Empty title="No encuentro esa partida guardada"><Link className="text-accent underline" href="/partidas/?ver=guardadas">Ver las guardadas</Link></Empty>;
  return <Viewer key={id} line={line} />;
}

function Viewer({ line }: { line: Line }) {
  const main = useMemo(() => {
    const chess = new Chess(line.fen);
    return line.moves.flatMap((uci): MainMove[] => {
      const m = play(chess, uci);
      return m ? [{ san: m.san, uci, before: m.before, after: m.after }] : [];
    });
  }, [line.fen, line.moves]);
  const ex = useExplorer(line.fen, main);
  const [flipped, setFlipped] = useState(false);
  const [on, setOn] = useState(false);
  const live = useEngineLines(ex.fen, on);
  const orientation = (line.color === "w") !== flipped ? "w" : "b";
  return (
    <div className="space-y-4">
      <header>
        <h1 className="truncate text-xl">{line.title}</h1>
        <p className="num text-sm text-soft">{lineState(line)}{line.ending && `: ${line.ending.reason.toLowerCase()}`}, {formatDate(line.updatedAt)}</p>
      </header>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-13rem))]">
          <div className="flex gap-1.5">
            {on && <EvalBar score={live.lines[0] ?? null} orientation={orientation} />}
            <Board fen={ex.fen} orientation={orientation} lastMove={ex.last} onMove={ex.move} />
          </div>
          <MoveControls ex={ex} total={main.length} onFlip={() => setFlipped(!flipped)} />
        </div>
        <div className="space-y-3">
          <BranchNotice ex={ex} />
          <div className="flex flex-wrap gap-2">
            {isOpen(line) && <Link className="btn-primary flex-1" href={resumeHref(line)}>Seguir jugando</Link>}
            <Link className="btn-plain" href={`${resumeHref(line)}&otra=1`}>Jugar otra vez</Link>
          </div>
          <EnginePanel fen={ex.fen} on={on} onToggle={() => setOn(!on)} live={live} onPlay={ex.move} />
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Skeleton className="h-[70vh]" />}><FromUrl /></Suspense>;
}
