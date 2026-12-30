"use client";

import { Chess } from "chess.js";
import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ACCEPT_LOSS, type ConceptLesson, type Question } from "@/lib/academy";
import { figurine, fenAfter, lineToSan, turnOf } from "@/lib/chess";
import { db, getSettings } from "@/lib/db";
import type { Judgement } from "@/lib/guide";
import { winChance } from "@/lib/score";
import { playSound } from "@/lib/sound";
import Board, { type BoardArrow } from "./Board";
import Guided, { useGuide } from "./Guided";
import { useSettings } from "./hooks";
import { Icon } from "./icons";
import Stage from "./Stage";
import { formatDate } from "./ui";

interface Props {
  lesson: ConceptLesson;
  back: { href: string; label: string };
  onLearned: () => void;
  footer: React.ReactNode;
}

/** A move of mine that is not in the lesson, and what the engine says of it. */
interface Trial { fen: string; uci: string; san: string; verdict?: Judgement; error?: boolean }

const GAME_MOVES = 8;

/** One idea from start to end: read it, watch it, try other moves, answer
 *  questions about it, and see where it came up in my own games. */
export default function ConceptTrainer({ lesson, back, onLearned, footer }: Props) {
  const guide = useGuide();
  const [step, setStep] = useState<"watch" | "ask" | "end" | "play">("watch");
  const [misses, setMisses] = useState(0);
  const line = useMemo(() => {
    const chess = new Chess(lesson.demo?.fen);
    const start = chess.fen();
    const moves = (lesson.demo?.moves ?? []).map((m) => { const v = chess.move(m.san); return { ...m, uci: v.from + v.to + (v.promotion ?? ""), before: v.before, after: v.after, color: v.color }; });
    return { start, moves, end: chess.fen(), over: chess.isGameOver() };
  }, [lesson]);

  if (step === "play") {
    return (
      <Guided title={lesson.name} back={back} record={{ title: lesson.name, gameId: null, ply: 0 }} start={line.end} color={lesson.side} guide={guide} goal={{ kind: "mini", moves: GAME_MOVES }}
        intro="Sigue tú desde aquí, con la idea en la cabeza." footer={footer} />
    );
  }
  if (step === "ask") return <Ask lesson={lesson} board={line.start} guide={guide} back={back} onDone={(n) => { setMisses(n); setStep("end"); onLearned(); }} />;
  if (step === "end") {
    return (
      <Stage title={lesson.name} note="Completada" back={back} board={<Board fen={line.end} orientation={lesson.side} lastMove={line.moves.at(-1)?.uci} />}>
        <div className="flex flex-wrap gap-2">
          {footer}
          {lesson.demo && !line.over && !lesson.history && <button className="btn-plain" onClick={() => setStep("play")}>Jugar desde esta posición</button>}
          <button className="btn-plain" onClick={() => setStep("watch")}>Repetir</button>
        </div>
        <h2 className="flex items-center gap-2 text-[1.3125rem] text-good"><Icon name="check" /> {misses ? "Lección completada" : "Sin un solo fallo"}</h2>
        {misses > 0 && <p className="text-sm text-soft">{misses === 1 ? "Un fallo" : `${misses} fallos`} por el camino. Vuelve a pasarla otro día.</p>}
        <Remember lesson={lesson} />
        <MyGames lesson={lesson} />
      </Stage>
    );
  }
  return <Watch lesson={lesson} line={line} guide={guide} back={back} onPractice={() => setStep("ask")} />;
}

function Remember({ lesson }: { lesson: ConceptLesson }) {
  const rows = [[lesson.history || lesson.area === "competicion" ? "En qué fijarte" : "Cómo reconocerlo", lesson.spot], [lesson.history ? "Qué aprender" : "El error habitual", lesson.mistake], ["Cómo defenderte", lesson.defend]];
  return (
    <dl className="space-y-3 border-t border-line pt-4">
      {rows.map(([title, text]) => text && <div key={title}><dt className="font-semibold">{title}</dt><dd className="max-w-prose text-sm">{text}</dd></div>)}
    </dl>
  );
}

interface Shown { start: string; end: string; over: boolean; moves: { san: string; note: string; wrong: boolean; uci: string; before: string; after: string; color: "w" | "b" }[] }

function Watch({ lesson, line, guide, back, onPractice }: { lesson: ConceptLesson; line: Shown; guide: ReturnType<typeof useGuide>; back: Props["back"]; onPractice: () => void }) {
  const [at, setAt] = useState(0);
  const { trial, tryMove, clear } = useTrial(guide);
  const move = line.moves[at - 1];
  const next = line.moves[at];
  const fen = move?.after ?? line.start;
  const total = line.moves.length;

  function go(to: number) {
    clear();
    setAt(to);
  }
  function onMove(uci: string): boolean {
    if (uci === next?.uci) go(at + 1);
    else void tryMove(fen, uci);
    return true;
  }

  return (
    <Stage
      title={lesson.name}
      note={total ? `${at} de ${total}` : undefined}
      back={back}
      board={<Board fen={trial?.fen ?? fen} orientation={lesson.side} lastMove={trial?.uci ?? move?.uci} arrows={replyTo(trial)} onMove={!trial && total ? onMove : undefined} tone={move?.wrong && !trial ? "bad" : "neutral"} />}
    >
      <div className="flex gap-2">
        {trial ? (
          <button className="btn-primary flex-1" onClick={clear} autoFocus>Volver a la lección</button>
        ) : (
          <>
            {total > 0 && <button className="btn-plain" onClick={() => go(at - 1)} disabled={!at}><Icon name="prev" /> Atrás</button>}
            {next ? <button className="btn-primary flex-1" onClick={() => go(at + 1)}>{at ? "Siguiente jugada" : "Ver las jugadas"}</button> : <button className="btn-primary flex-1" onClick={onPractice}>Practicar</button>}
          </>
        )}
      </div>
      <div className="min-h-28 space-y-2" aria-live="polite">
        {trial ? <WhatIf trial={trial} /> : move ? (
          <>
            <h2 className={`text-[1.3125rem] ${move.wrong ? "text-blunder" : ""}`}>{numberOf(move.before)} {figurine(move.san)}{move.wrong && ", un error"}</h2>
            {move.note && <p className="max-w-prose">{move.note}</p>}
          </>
        ) : <p className="max-w-prose">{lesson.what}</p>}
      </div>
      {total > 0 && !trial && <p className="text-sm text-soft">{next ? "¿Y si…? Mueve otra pieza en el tablero y verás qué pasa." : "Esa era la idea. Ahora te toca a ti."}</p>}
      {(!at || !next) && <Remember lesson={lesson} />}
      {at > 0 && next && <button className="btn-plain" onClick={onPractice}>Ir a practicar</button>}
    </Stage>
  );
}

function numberOf(fen: string) {
  const [, turn, , , , n] = fen.split(" ");
  return turn === "w" ? `${n}.` : `${n}…`;
}

function replyTo(trial: Trial | null): BoardArrow[] {
  const uci = trial?.verdict?.after.pv[0];
  return uci ? [{ uci, kind: "played" }] : [];
}

/** Plays a move of mine on the side and asks the engine about it. */
function useTrial(guide: ReturnType<typeof useGuide>) {
  const [trial, setTrial] = useState<Trial | null>(null);
  const turn = useRef(0);
  useEffect(() => () => void turn.current++, []);
  async function tryMove(fen: string, uci: string): Promise<Judgement | null> {
    const id = ++turn.current;
    const base = { fen: fenAfter(fen, [uci]), uci, san: figurine(lineToSan(fen, [uci])[0] ?? "") };
    setTrial(base);
    try {
      const verdict = await guide().judge(fen, uci);
      if (id !== turn.current) return null;
      setTrial({ ...base, verdict });
      return verdict;
    } catch {
      if (id === turn.current) setTrial({ ...base, error: true });
      return null;
    }
  }
  const clear = () => { turn.current++; setTrial(null); };
  return { trial, tryMove, clear };
}

function WhatIf({ trial }: { trial: Trial }) {
  const v = trial.verdict;
  if (trial.error) return <p className="text-blunder">El motor no ha podido comprobar esta jugada. Vuelve e inténtalo otra vez.</p>;
  if (!v) return <h2>Mirando {trial.san}…</h2>;
  const color = turnOf(trial.fen) === "w" ? "b" : "w";
  const good = v.loss < ACCEPT_LOSS;
  const reply = v.after.pv.length ? figurine(lineToSan(trial.fen, v.after.pv, 3).join(" ")) : null;
  return (
    <>
      <h2 className={`text-[1.3125rem] ${good ? "text-good" : "text-blunder"}`}>{trial.san}{good ? " también es buena" : " es peor"}</h2>
      {!good && <p>{v.problem}</p>}
      <p className="num text-sm text-soft">Opciones de ganar: {Math.round(winChance(v.before, color))} % → {Math.round(winChance(v.after, color))} %.{reply && ` El rival seguiría con ${reply}.`}</p>
    </>
  );
}

/** The same order every time, but not always the right answer first. */
function shuffled(q: Extract<Question, { kind: "pick" }>): string[] {
  const key = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
  return [...q.options].sort((a, b) => key(q.ask + a) - key(q.ask + b));
}

function Ask({ lesson, board, guide, back, onDone }: { lesson: ConceptLesson; board: string; guide: ReturnType<typeof useGuide>; back: Props["back"]; onDone: (misses: number) => void }) {
  const muted = useSettings()?.sound === false;
  const [at, setAt] = useState(0);
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const { trial, tryMove, clear } = useTrial(guide);
  const q = lesson.practice[at];
  const fen = q.fen ?? board;
  const answers = useMemo(() => (q.kind === "move" ? q.answers.map((san) => { const v = new Chess(q.fen).move(san); return v.from + v.to + (v.promotion ?? ""); }) : []), [q]);
  const failed = q.kind === "move" && !solved && !!trial && (!!trial.verdict || !!trial.error);

  function miss() {
    if (!muted) playSound("wrong");
    setMisses((n) => n + 1);
  }
  function onMove(uci: string): boolean {
    if (answers.includes(uci)) {
      setSolved(uci);
      return true;
    }
    void tryMove(fen, uci).then((v) => {
      if (!v) return;
      if (v.loss < ACCEPT_LOSS) setSolved(uci);
      else miss();
    });
    return true;
  }
  function choose(option: string) {
    if (q.kind !== "pick" || wrong.includes(option)) return;
    if (option === q.options[0]) setSolved(option);
    else { miss(); setWrong([...wrong, option]); }
  }
  function next() {
    if (at + 1 === lesson.practice.length) return onDone(misses);
    clear();
    setSolved(null);
    setWrong([]);
    setShown(false);
    setAt(at + 1);
  }
  function reveal() {
    setMisses((n) => n + 1);
    setShown(true);
    clear();
    setSolved(answers[0]);
  }

  const played = q.kind === "move" && solved ? solved : trial?.uci;
  return (
    <Stage
      title={lesson.name}
      note={`Pregunta ${at + 1} de ${lesson.practice.length}`}
      back={back}
      board={<Board fen={played ? fenAfter(fen, [played]) : fen} orientation={q.fen ? turnOf(q.fen) : lesson.side} lastMove={played} arrows={failed ? replyTo(trial) : []} onMove={q.kind === "move" && !solved && !trial ? onMove : undefined} tone={solved && q.kind === "move" ? "good" : failed ? "bad" : "neutral"} />}
    >
      <h2 className="text-[1.3125rem]" id="pregunta">{q.ask}</h2>
      {q.kind === "pick" && (
        <div className="space-y-2" role="group" aria-labelledby="pregunta">
          {shuffled(q).map((o) => {
            const right = solved === o;
            const bad = wrong.includes(o);
            return (
              <button key={o} className={`btn w-full justify-between border text-left ${right ? "border-good text-good" : bad ? "border-line text-soft line-through" : "border-line hover:bg-raised"}`} disabled={!!solved && !right} aria-disabled={bad || right} onClick={() => !solved && choose(o)}>
                {o}{right && <Icon name="check" />}{bad && <Icon name="cross" />}
              </button>
            );
          })}
        </div>
      )}
      <div className="space-y-2" aria-live="polite">
        {solved ? (
          <>
            {q.kind === "move" && <p className="flex items-center gap-2 font-semibold text-good"><Icon name="check" /> {figurine(lineToSan(fen, [solved])[0] ?? "")}{shown ? " era la jugada" : answers.includes(solved) ? ", correcto" : ", también vale"}</p>}
            <p className="max-w-prose">{q.why}</p>
          </>
        ) : trial ? <WhatIf trial={trial} /> : wrong.length ? <p className="font-semibold text-blunder">No es esa. Prueba otra vez.</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {solved && <button className="btn-primary flex-1" onClick={next} autoFocus>{at + 1 === lesson.practice.length ? "Terminar" : "Siguiente"}</button>}
        {failed && <button className="btn-primary flex-1" onClick={clear} autoFocus>Rectificar</button>}
        {q.kind === "move" && !solved && (!trial || failed) && <button className="btn-plain" onClick={reveal}>Ver la respuesta</button>}
      </div>
    </Stage>
  );
}

/** Where this came up in my last analysed games. */
function MyGames({ lesson }: { lesson: ConceptLesson }) {
  const theme = lesson.theme;
  const rows = useLiveQuery(async () => {
    if (!theme) return [];
    const { username } = await getSettings();
    const mine = (await db.exercises.where({ player: username, theme }).toArray()).filter((e) => e.source === "own" && e.gameId);
    const games = await db.games.bulkGet([...new Set(mine.map((e) => e.gameId!))]);
    return games.flatMap((g) => (g ? [{ game: g, ply: mine.find((e) => e.gameId === g.id)!.ply ?? 0 }] : [])).sort((a, b) => b.game.playedAt - a.game.playedAt).slice(0, 3);
  }, [theme]);
  if (!theme || !rows) return null;
  return (
    <section className="border-t border-line pt-4">
      <h2>En tus partidas</h2>
      {rows.length ? (
        <ul>
          {rows.map(({ game, ply }) => (
            <li key={game.id}>
              <Link href={`/partida/?id=${encodeURIComponent(game.id)}&jugada=${ply}`} className="flex min-h-11 items-center justify-between gap-3 text-sm">
                <span className="truncate">Jugada {Math.floor(ply / 2) + 1} contra {game.myColor === "w" ? game.black : game.white}</span>
                <span className="shrink-0 text-soft">{formatDate(game.playedAt, false)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-1 text-sm text-soft">Todavía no he encontrado errores de este tipo en tus partidas analizadas.</p>}
      <Link className="btn-plain mt-2" href={`/entrenar/?sesion=${theme}`}>Más ejercicios relacionados</Link>
    </section>
  );
}
