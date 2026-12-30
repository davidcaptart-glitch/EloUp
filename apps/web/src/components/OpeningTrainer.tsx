"use client";

import { Chess } from "chess.js";
import { useMemo, useState } from "react";
import type { OpeningLesson } from "@/lib/academy";
import { figurine, moveNumber } from "@/lib/chess";
import { playSound } from "@/lib/sound";
import Board, { type BoardArrow } from "./Board";
import Guided, { useGuide } from "./Guided";
import { useSettings } from "./hooks";
import { Icon } from "./icons";

type Mode = "learn" | "drill" | "play";

/** First watch the line with its ideas, then play it from memory, then play on. */
export default function OpeningTrainer({ lesson, onLearned, footer }: { lesson: OpeningLesson; onLearned: () => void; footer: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("learn");
  const guide = useGuide();
  const line = useMemo(() => {
    const chess = new Chess();
    const start = chess.fen();
    return { start, moves: lesson.moves.map(([san, note]) => { const m = chess.move(san); return { san: m.san, note, uci: m.from + m.to, after: m.after, color: m.color }; }) };
  }, [lesson]);

  if (mode === "play") {
    return <Guided record={{ title: lesson.name, gameId: null, ply: 0 }} start={line.moves.at(-1)!.after} guide={guide} intro={`Ya estás en la posición de la ${lesson.name}. Sigue el plan.`} footer={<><button className="btn-plain" onClick={() => setMode("learn")}>Volver a la teoría</button>{footer}</>} />;
  }
  return mode === "learn"
    ? <Learn key="learn" lesson={lesson} line={line} onDrill={() => setMode("drill")} />
    : <Drill key="drill" lesson={lesson} line={line} onLearned={onLearned} onBack={() => setMode("learn")} onPlay={() => setMode("play")} footer={footer} />;
}

interface Line { start: string; moves: { san: string; note: string; uci: string; after: string; color: "w" | "b" }[] }

function Layout({ board, children }: { board: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-16rem))] lg:max-w-[min(100%,calc(100dvh-9rem))]">{board}</div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Learn({ lesson, line, onDrill }: { lesson: OpeningLesson; line: Line; onDrill: () => void }) {
  const [at, setAt] = useState(0);
  const move = line.moves[at - 1];
  const end = at === line.moves.length;
  return (
    <Layout board={<Board fen={move?.after ?? line.start} orientation={lesson.side} lastMove={move?.uci} />}>
      <div className="flex gap-2">
        <button className="btn-plain" onClick={() => setAt(at - 1)} disabled={!at}><Icon name="prev" /> Atrás</button>
        <button className="btn-primary flex-1" onClick={end ? onDrill : () => setAt(at + 1)}>{end ? "Practicarla de memoria" : at ? "Siguiente jugada" : "Empezar"}</button>
      </div>
      <section className="panel min-h-28 p-4" aria-live="polite">
        {move ? (
          <>
            <h2>{moveNumber(at - 1)} {figurine(move.san)} <span className="text-sm font-normal text-soft">{move.color === lesson.side ? "tu jugada" : "el rival"}</span></h2>
            <p className="mt-1 text-sm">{move.note}</p>
          </>
        ) : <p className="text-sm">{lesson.idea}</p>}
      </section>
      {end && (
        <section className="panel p-4">
          <h2>El plan desde aquí</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{lesson.plan.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      )}
      <p className="num text-sm leading-7">
        {line.moves.map((m, i) => (
          <button key={i} onClick={() => setAt(i + 1)} aria-current={i + 1 === at ? "true" : undefined} className={`mr-1 rounded px-1 ${i + 1 === at ? "bg-accent text-on-accent" : i < at ? "" : "text-soft"}`}>
            {i % 2 === 0 && `${i / 2 + 1}. `}{figurine(m.san)}
          </button>
        ))}
      </p>
      {!end && <button className="btn px-0 text-accent" onClick={onDrill}>Ya me la sé, practicar</button>}
    </Layout>
  );
}

function Drill({ lesson, line, onLearned, onBack, onPlay, footer }: { lesson: OpeningLesson; line: Line; onLearned: () => void; onBack: () => void; onPlay: () => void; footer: React.ReactNode }) {
  const muted = useSettings()?.sound === false;
  // With black, the first move is the rival's.
  const [at, setAt] = useState(lesson.side === "w" ? 0 : 1);
  const [misses, setMisses] = useState(0);
  const [total, setTotal] = useState(0);
  const next = line.moves[at];
  const done = !next;
  const mine = next?.color === lesson.side;
  const move = line.moves[at - 1];
  const previous = [...line.moves.slice(0, at)].reverse().find((m) => m.color === lesson.side);

  function advance(to: number) {
    setAt(to);
    setMisses(0);
    if (to >= line.moves.length) return onLearned();
    if (line.moves[to].color !== lesson.side) setTimeout(() => advance(to + 1), 550);
  }
  function onMove(uci: string): boolean {
    if (!mine) return false;
    if (uci === next.uci) {
      advance(at + 1);
      return true;
    }
    if (!muted) playSound("wrong");
    setMisses(misses + 1);
    setTotal(total + 1);
    return false;
  }
  const arrows: BoardArrow[] = mine && misses >= 2 ? [{ uci: next.uci, kind: "best" }] : [];

  return (
    <Layout board={<Board fen={move?.after ?? line.start} orientation={lesson.side} lastMove={move?.uci} arrows={arrows} hint={mine && misses === 1 ? next.uci.slice(0, 2) : null} onMove={mine ? onMove : undefined} />}>
      <section className="panel min-h-28 p-4" aria-live="polite">
        {done ? (
          <>
            <h2 className="flex items-center gap-2 text-good"><Icon name="check" /> {total ? "Línea completada" : "Perfecta, sin fallos"}</h2>
            {total > 0 && <p className="mt-1 text-sm">{total === 1 ? "Un fallo" : `${total} fallos`}. Repítela hasta que salga limpia.</p>}
            <p className="mt-2 text-sm text-soft">Ahora juega la partida desde aquí con el entrenador.</p>
          </>
        ) : misses ? (
          <>
            <h2 className="text-blunder">Esa no es la de la teoría</h2>
            <p className="mt-1 text-sm"><span className="font-semibold">Piensa en esto: </span>{next.note}</p>
            <p className="mt-1 text-sm text-soft">{misses === 1 ? `Mueve la pieza de ${next.uci.slice(0, 2)}.` : `Es ${figurine(next.san)}.`}</p>
          </>
        ) : (
          <>
            <h2>{mine ? "Te toca" : "Responde el rival…"}</h2>
            <p className="mt-1 text-sm text-soft">{previous ? `${figurine(previous.san)}: ${previous.note}` : "Juega la línea de memoria. Si fallas, te ayudo."}</p>
          </>
        )}
      </section>
      <div className="flex flex-wrap gap-2">
        {done && <button className="btn-primary flex-1" onClick={onPlay}>Seguir la partida</button>}
        {done && <button className="btn-plain" onClick={() => { setAt(lesson.side === "w" ? 0 : 1); setTotal(0); setMisses(0); }}>Repetir</button>}
        <button className="btn-plain" onClick={onBack}>Ver la teoría</button>
        {done && footer}
      </div>
    </Layout>
  );
}
