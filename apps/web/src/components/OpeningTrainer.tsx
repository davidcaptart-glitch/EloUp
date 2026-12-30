"use client";

import { Chess } from "chess.js";
import { useEffect, useMemo, useState } from "react";
import type { OpeningLesson } from "@/lib/academy";
import { figurine, moveNumber } from "@/lib/chess";
import { playSound } from "@/lib/sound";
import Board, { type BoardArrow } from "./Board";
import Guided, { useGuide } from "./Guided";
import { useSettings } from "./hooks";
import { Icon } from "./icons";
import Stage from "./Stage";

type Mode = "help" | "memory" | "play" | "read";

interface Props {
  lesson: OpeningLesson;
  onLearned?: () => void;
  back: { href: string; label: string };
  footer: React.ReactNode;
}

const GAME_MOVES = 8;
const REPLY_MS = 700;

/** A short live game in three steps: play the theory with help, play it from
 *  memory, and go on by myself against the engine. */
export default function OpeningTrainer({ lesson, onLearned, back, footer }: Props) {
  const [mode, setMode] = useState<Mode>("help");
  const guide = useGuide();
  const line = useMemo(() => {
    const chess = new Chess();
    const start = chess.fen();
    return { start, moves: lesson.moves.map(([san, note]) => { const m = chess.move(san); return { san: m.san, note, uci: m.from + m.to + (m.promotion ?? ""), after: m.after, color: m.color }; }) };
  }, [lesson]);

  if (mode === "play") {
    return (
      <Guided
        title={lesson.name}
        note="Paso 3 de 3"
        back={back}
        record={{ title: lesson.name, gameId: null, ply: 0 }}
        start={line.moves.at(-1)!.after}
        color={lesson.side}
        guide={guide}
        goal={{ kind: "mini", moves: GAME_MOVES }}
        intro="Se acabó la teoría. Ahora decides tú."
        onEnd={onLearned}
        footer={<><button className="btn-plain" onClick={() => setMode("help")}>Desde el principio</button>{footer}</>}
      >
        <Plan lesson={lesson} />
      </Guided>
    );
  }
  if (mode === "read") return <Read lesson={lesson} line={line} back={back} onPlay={() => setMode("help")} />;
  return <Live key={mode} help={mode === "help"} lesson={lesson} line={line} back={back} go={setMode} onLearned={onLearned} />;
}

interface Line { start: string; moves: { san: string; note: string; uci: string; after: string; color: "w" | "b" }[] }

function Plan({ lesson }: { lesson: OpeningLesson }) {
  if (!lesson.plan.length) return null;
  return (
    <section>
      <h2>El plan desde aquí</h2>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{lesson.plan.map((p) => <li key={p}>{p}</li>)}</ul>
    </section>
  );
}

/** Both sides move on the board. With `help`, each of my moves is shown first. */
function Live({ help, lesson, line, back, go, onLearned }: { help: boolean; lesson: OpeningLesson; line: Line; back: Props["back"]; go: (m: Mode) => void; onLearned?: () => void }) {
  const muted = useSettings()?.sound === false;
  const [at, setAt] = useState(0);
  const [misses, setMisses] = useState(0);
  const [total, setTotal] = useState(0);
  const next = line.moves[at];
  const mine = next?.color === lesson.side;
  const shown = line.moves[at - 1];

  useEffect(() => {
    // The rival answers alone, with time to read what I have just played.
    if (!next || mine) return;
    const timer = setTimeout(() => setAt(at + 1), REPLY_MS);
    return () => clearTimeout(timer);
  }, [at, next, mine]);

  function onMove(uci: string): boolean {
    if (!mine) return false;
    if (uci !== next.uci) {
      if (!muted) playSound("wrong");
      setMisses(misses + 1);
      setTotal(total + 1);
      return false;
    }
    setMisses(0);
    setAt(at + 1);
    return true;
  }
  const done = !next;
  useEffect(() => {
    if (done && !help) onLearned?.();
    // Once, when the line is finished.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, help]);

  const arrows: BoardArrow[] = mine && (help || misses >= 2) ? [{ uci: next.uci, kind: "best" }] : [];
  const steps = `Paso ${help ? 1 : 2} de 3`;

  return (
    <Stage
      title={lesson.name}
      note={steps}
      back={back}
      board={<Board fen={shown?.after ?? line.start} orientation={lesson.side} lastMove={shown?.uci} arrows={arrows} hint={mine && !help && misses === 1 ? next.uci.slice(0, 2) : null} onMove={mine ? onMove : undefined} />}
    >
      {done && (
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary flex-1" onClick={() => go(help ? "memory" : "play")} autoFocus>{help ? "Ahora, de memoria" : "Jugar la mini partida"}</button>
          <button className="btn-plain" onClick={() => { setAt(0); setTotal(0); }}>Repetir</button>
        </div>
      )}
      <div className="min-h-28 space-y-2" aria-live="polite">
        {done ? (
          <>
            <h2 className="flex items-center gap-2 text-good"><Icon name="check" /> {help ? "Ya conoces la línea" : total ? "Línea completada" : "Perfecta, sin fallos"}</h2>
            <p className="text-sm">{help ? "Juégala otra vez sin flechas: así se queda." : `${total ? `${total === 1 ? "Un fallo" : `${total} fallos`}. ` : ""}Sigue desde aquí contra el motor, ${GAME_MOVES} jugadas.`}</p>
          </>
        ) : mine ? (
          <>
            {shown && <p className="text-sm text-soft">Rival: {figurine(shown.san)}. {shown.note}</p>}
            {misses > 0 && <p className="text-sm font-semibold text-blunder">{help ? "Esa no. Sigue la flecha." : "Esa no es la de la teoría."}</p>}
            <h2 className="text-[1.3125rem]">{help ? `Juega ${figurine(next.san)}` : "Te toca"}</h2>
            {(help || misses > 0) && next.note && <p>{next.note}</p>}
            {!help && misses > 0 && <p className="text-sm text-soft">{misses === 1 ? `Mueve la pieza de ${next.uci.slice(0, 2)}.` : `Es ${figurine(next.san)}.`}</p>}
          </>
        ) : (
          <>
            {!shown ? <p>{lesson.idea}</p> : <><h2 className="text-[1.3125rem]">{moveNumber(at - 1)} {figurine(shown.san)}</h2><p>{shown.note}</p></>}
          </>
        )}
      </div>
      {!at && mine && <p className="border-t border-line pt-3 text-sm">{lesson.idea}</p>}
      {done && <Plan lesson={lesson} />}
      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        {help && !done && <button className="btn-plain" onClick={() => go("memory")}>Ya me la sé</button>}
        {!help && <button className="btn-plain" onClick={() => go("help")}>Con ayuda</button>}
        <button className="btn-plain" onClick={() => go("read")}>Solo leer</button>
      </div>
    </Stage>
  );
}

function Read({ lesson, line, back, onPlay }: { lesson: OpeningLesson; line: Line; back: Props["back"]; onPlay: () => void }) {
  const [at, setAt] = useState(0);
  const move = line.moves[at - 1];
  const end = at === line.moves.length;
  return (
    <Stage title={lesson.name} back={back} board={<Board fen={move?.after ?? line.start} orientation={lesson.side} lastMove={move?.uci} />}>
      <div className="flex gap-2">
        <button className="btn-plain" onClick={() => setAt(at - 1)} disabled={!at}><Icon name="prev" /> Atrás</button>
        <button className="btn-primary flex-1" onClick={end ? onPlay : () => setAt(at + 1)}>{end ? "Jugarla" : at ? "Siguiente jugada" : "Empezar"}</button>
      </div>
      <div className="min-h-28" aria-live="polite">
        {move ? (
          <>
            <h2 className="text-[1.3125rem]">{moveNumber(at - 1)} {figurine(move.san)} <span className="font-sans text-sm font-normal text-soft">{move.color === lesson.side ? "tu jugada" : "el rival"}</span></h2>
            <p className="mt-1">{move.note}</p>
          </>
        ) : <p>{lesson.idea}</p>}
      </div>
      {end && <Plan lesson={lesson} />}
      <p className="num -mx-1 flex flex-wrap border-t border-line pt-2">
        {line.moves.map((m, i) => (
          <button key={i} onClick={() => setAt(i + 1)} aria-current={i + 1 === at ? "true" : undefined} className={`min-h-11 min-w-11 rounded px-2 ${i + 1 === at ? "bg-ink font-semibold text-ground" : i < at ? "" : "text-soft"}`}>
            {i % 2 === 0 && `${i / 2 + 1}. `}{figurine(m.san)}
          </button>
        ))}
      </p>
      {!end && <button className="btn-plain" onClick={onPlay}>Jugarla</button>}
    </Stage>
  );
}
