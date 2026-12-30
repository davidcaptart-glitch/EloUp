"use client";

import { Chess } from "chess.js";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { figurine, lineToSan, play, turnOf } from "@/lib/chess";
import { Engine } from "@/lib/engine";
import { check, recordAttempt } from "@/lib/exercises";
import { LESSONS } from "@/lib/lessons";
import { INACCURACY_LOSS, winChance } from "@/lib/score";
import type { Exercise } from "@/lib/types";
import Board, { type BoardArrow } from "./Board";
import { Icon } from "./icons";
import { ErrorNote } from "./ui";

const JUDGE_DEPTH = 14;

export default function Session({ exercises, title, onAgain }: { exercises: Exercise[]; title: string; onAgain: () => void }) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const engine = useRef<Engine | null>(null);
  useEffect(() => () => {
    engine.current?.close();
    engine.current = null;
  }, []);
  const ex = exercises[index];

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
      <Puzzle
        key={ex.id}
        ex={ex}
        judge={() => (engine.current ??= new Engine())}
        onAnswer={(ok) => setResults((r) => [...r, ok])}
        onNext={() => setIndex(index + 1)}
      />
    </div>
  );
}

type Status = "thinking" | "judging" | "wrong" | "solved" | "revealed";

function Puzzle({ ex, judge, onAnswer, onNext }: { ex: Exercise; judge: () => Engine; onAnswer: (ok: boolean) => void; onNext: () => void }) {
  const [fen, setFen] = useState(ex.fen);
  const [last, setLast] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<Status>("thinking");
  const [error, setError] = useState<string | null>(null);
  const [alternative, setAlternative] = useState(false);
  const answered = useRef(false);
  const alive = useRef(true);
  const color = turnOf(ex.fen);
  const lesson = LESSONS[ex.theme];
  const over = status === "solved" || status === "revealed";

  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  // Only the first answer counts; later tries are for learning.
  function answer(ok: boolean) {
    if (answered.current) return;
    answered.current = true;
    onAnswer(ok);
    recordAttempt(ex, ok).catch((e) => setError(`No se pudo guardar el resultado: ${e instanceof Error ? e.message : e}`));
  }

  function after(from: string, uci: string) {
    const chess = new Chess(from);
    play(chess, uci);
    setFen(chess.fen());
    setLast(uci);
    return chess;
  }

  function accept(uci: string, exact: boolean) {
    const chess = after(fen, uci);
    const reply = ex.solution[step * 2 + 1];
    if (!exact || !reply || !ex.solution[step * 2 + 2] || chess.isGameOver()) {
      setAlternative(uci !== ex.solution[step * 2]);
      setStatus("solved");
      answer(true);
      return;
    }
    setTimeout(() => {
      if (!alive.current) return;
      after(chess.fen(), reply);
      setStep(step + 1);
      setStatus("thinking");
    }, 450);
  }

  function reject() {
    setStatus("wrong");
    answer(false);
  }

  function onMove(uci: string): boolean {
    if (over || status === "judging") return false;
    setError(null);
    const verdict = check(ex, step, fen, uci);
    if (verdict === "correct") accept(uci, ex.solution[step * 2] === uci);
    else if (verdict === "wrong") {
      reject();
      return false;
    } else {
      // The move is not in the stored answers: let the engine decide.
      setStatus("judging");
      const next = new Chess(fen);
      play(next, uci);
      (async () => {
        try {
          const [best] = await judge().search(fen, { depth: JUDGE_DEPTH });
          const [mine] = await judge().search(next.fen(), { depth: JUDGE_DEPTH });
          if (!alive.current) return;
          if (winChance(best, color) - winChance(mine, color) < INACCURACY_LOSS) accept(uci, false);
          else reject();
        } catch (e) {
          if (!alive.current) return;
          setStatus("thinking");
          setError(`El motor no pudo comprobar la jugada: ${e instanceof Error ? e.message : e}`);
        }
      })();
      return false;
    }
    return true;
  }

  function reveal() {
    answer(false);
    setStatus("revealed");
    setFen(ex.fen);
    setLast(null);
  }

  const arrows: BoardArrow[] = [];
  if (status === "revealed") {
    arrows.push({ uci: ex.solution[0], kind: "best" });
    if (ex.played) arrows.push({ uci: ex.played, kind: "played" });
  }
  const solution = lineToSan(ex.fen, ex.solution).map(figurine).join(" ");
  const played = ex.played ? figurine(lineToSan(ex.fen, [ex.played])[0] ?? "") : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-16rem))] lg:max-w-[min(100%,calc(100dvh-9rem))]">
        <Board fen={fen} orientation={color} lastMove={last} arrows={arrows} onMove={over ? undefined : onMove} tone={status === "solved" ? "good" : "neutral"} />
      </div>
      <div className="space-y-3">
        <div aria-live="polite">
          {status === "thinking" && (
            <>
              <h2>{step ? "Bien. Sigue." : `Juegan ${color === "w" ? "blancas" : "negras"}`}</h2>
              <p className="text-sm text-soft">{ex.source === "own" ? "Aquí fallaste en una partida. Busca algo mejor." : "Encuentra la mejor jugada."}</p>
            </>
          )}
          {status === "judging" && <h2>Comprobando tu jugada…</h2>}
          {status === "wrong" && (
            <>
              <h2 className="flex items-center gap-2 text-blunder"><Icon name="cross" /> No es esa</h2>
              <p className="text-sm text-soft">Pista: {lesson.trick}</p>
            </>
          )}
          {over && (
            <>
              <h2 className={`flex items-center gap-2 ${status === "solved" ? "text-good" : ""}`}>
                {status === "solved" ? <><Icon name="check" /> Correcto</> : "La solución"}
              </h2>
              <p className="mt-1">{alternative ? `También vale. La primera opción del motor era ${solution}.` : solution}</p>
              {played && <p className="mt-1 text-sm text-soft">En la partida jugaste {played}.</p>}
              <p className="mt-3 rounded-lg bg-accent/10 px-4 py-3 text-sm"><span className="font-semibold">{lesson.name}. </span>{lesson.trick}</p>
            </>
          )}
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap gap-2">
          {over ? (
            <>
              <button className="btn-primary flex-1" onClick={onNext} autoFocus>Siguiente</button>
              {ex.gameId && <Link className="btn-plain" href={`/partida/?id=${encodeURIComponent(ex.gameId)}&jugada=${ex.ply}`}>Ver partida</Link>}
            </>
          ) : (
            <button className="btn-plain" onClick={reveal} disabled={status === "judging"}>Ver solución</button>
          )}
        </div>
      </div>
    </div>
  );
}
