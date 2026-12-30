"use client";

import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { figurine, lineToSan, play, turnOf } from "@/lib/chess";
import { Engine, MAX_ELO } from "@/lib/engine";
import { check } from "@/lib/exercises";
import { endingOf, Guide, type Ending, type Judgement } from "@/lib/guide";
import { saveLine, toMove } from "@/lib/lines";
import { LESSONS } from "@/lib/lessons";
import { INACCURACY_LOSS, winChance } from "@/lib/score";
import { playSound } from "@/lib/sound";
import type { Color, Exercise, Goal, Line, Score } from "@/lib/types";
import Board, { EvalBar, type BoardArrow } from "./Board";
import { useSettings } from "./hooks";
import { Icon } from "./icons";
import Stage from "./Stage";
import { ErrorNote } from "./ui";

/** One engine for a whole session, started on first use. */
export function useGuide(): () => Guide {
  const engine = useRef<Engine | null>(null);
  const guide = useRef<Guide | null>(null);
  useEffect(() => () => {
    engine.current?.close();
    engine.current = guide.current = null;
  }, []);
  return useCallback(() => (guide.current ??= new Guide((engine.current ??= new Engine()))), []);
}

interface Props {
  /** Heading over the board, with a short note beside it. */
  title: string;
  note?: string;
  back?: { href: string; label: string };
  start: string;
  /** My side; by default, the one to move. */
  color?: Color;
  /** How the game is filed. It is saved on every move, so closing the app loses nothing. */
  record: { title: string; gameId: string | null; ply: number };
  /** Saved game to go on with. */
  resume?: Line;
  /** With an exercise, its solution comes first and the game goes on after it. */
  exercise?: Exercise;
  guide: () => Guide;
  /** Rating the engine plays at when the setting is "like mine". */
  rivalElo?: number;
  rivalName?: string;
  /** Always play at full strength, for theoretical endings. */
  strict?: boolean;
  goal?: Goal;
  intro?: string;
  /** First answer to the exercise. */
  onAnswer?: (ok: boolean) => void;
  onEnd?: (ending: Ending) => void;
  /** Buttons for when this position is finished. */
  footer: React.ReactNode;
  /** Theory and the like, below everything else. */
  children?: React.ReactNode;
}

const WON = 60;

type Phase = "move" | "judging" | "fix" | "solved" | "rival" | "end";

export default function Guided({ title, note, back, start, color: mine, record, resume, exercise: ex, guide, rivalElo = 1500, rivalName, strict, goal = { kind: "win" }, intro, onAnswer, onEnd, footer, children }: Props) {
  const color = mine ?? turnOf(start);
  const settings = useSettings();
  const elo = strict ? MAX_ELO : settings?.rivalElo || rivalElo;

  const [moves, setMoves] = useState<string[]>(resume?.moves ?? []);
  const [stage, setStage] = useState<"solve" | "play">(ex ? "solve" : "play");
  const [phase, setPhase] = useState<Phase>(resume?.ending ? "end" : toMove({ fen: start, moves: resume?.moves ?? [] }) === color ? "move" : "rival");
  const [verdict, setVerdict] = useState<Judgement | null>(null);
  /** Advice that stays on screen while the move is tried again. */
  const [advice, setAdvice] = useState<Judgement | null>(null);
  const [hint, setHint] = useState<{ level: 1 | 2; uci: string } | null>(null);
  const [praise, setPraise] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [ending, setEnding] = useState<Ending | null>(resume?.ending ?? null);
  const [fixed, setFixed] = useState(resume?.fixed ?? 0);
  const [score, setScore] = useState<Score | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** A mini game that goes on to the end. */
  const [long, setLong] = useState(goal.kind !== "mini");
  const answered = useRef(false);
  /** Bumped whenever pending engine work stops being relevant. */
  const turn = useRef(0);
  useEffect(() => () => void turn.current++, []);

  /** Saved record of this run. Writes are chained so they land in order. */
  const file = useRef<{ id?: string; writes: Promise<void> }>({ id: resume?.id, writes: Promise.resolve() });
  // "judging" and "fix" are skipped on purpose: what is stored is the position
  // before the move in doubt. A plain exercise is not a game until it is played on.
  const worthSaving = moves.length > 0 && (stage === "play" ? phase === "move" || phase === "rival" || phase === "end" : phase === "solved" && !!record.gameId && !revealed);
  useEffect(() => {
    if (!worthSaving) return;
    const run = file.current;
    const line = { ...record, kind: "play" as const, fen: start, color, moves, ending, fixed, rivalElo, rivalName, strict, goal: goal.kind === "mini" && long ? { kind: "win" as const } : goal };
    run.writes = run.writes.then(async () => void (run.id = await saveLine(line, run.id))).catch((e) => setError(`No se pudo guardar la partida: ${message(e)}`));
    // The rest is fixed for the whole game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worthSaving, moves, phase, ending, fixed]);

  useEffect(() => {
    // It was the engine's turn when the game was left, or it moves first.
    if (phase === "rival" && stage === "play") void rival(moves);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chess = useMemo(() => replay(start, moves), [start, moves]);
  const fen = chess.fen();
  const last = moves.at(-1) ?? null;

  useEffect(() => {
    // Think ahead while I do, so the answer to my move comes sooner.
    if (phase === "move") guide().evaluate(fen).then((l) => setScore(l), () => {});
  }, [phase, fen, guide]);

  function answer(ok: boolean) {
    if (answered.current) return;
    answered.current = true;
    onAnswer?.(ok);
  }

  function finish(e: Ending) {
    setEnding(e);
    setPhase("end");
    onEnd?.(e);
  }

  /** End the game if it is over after `line`; true if it was. */
  function settle(line: string[]): boolean {
    const now = replay(start, line);
    const e = endingOf(now, color);
    if (e) finish(e);
    else if (goal.kind === "hold" && now.turn() !== color && line.length >= goal.moves * 2 - 1) {
      finish({ result: "draw", reason: `Has aguantado ${goal.moves} jugadas` });
      return true;
    }
    return !!e;
  }

  /** Stop a mini game after my last move and say how I stand. */
  function closeMini(line: string[], after: Score): boolean {
    if (goal.kind !== "mini" || long) return false;
    const mine = Math.floor((line.length + (turnOf(start) === color ? 1 : 0)) / 2);
    if (mine < goal.moves) return false;
    const chance = Math.round(winChance(after, color));
    finish({ result: chance >= WON ? "win" : chance <= 100 - WON ? "loss" : "draw", reason: `Terminas con un ${chance} % de opciones de ganar` });
    return true;
  }

  function playToTheEnd() {
    setLong(true);
    setEnding(null);
    setPraise(null);
    void rival(moves);
  }

  async function rival(line: string[]) {
    const id = ++turn.current;
    setPhase("rival");
    setError(null);
    try {
      const wait = new Promise((r) => setTimeout(r, 450));
      const uci = await guide().reply(replay(start, line).fen(), elo);
      await wait;
      if (id !== turn.current) return;
      const next = [...line, uci];
      setMoves(next);
      if (!settle(next)) setPhase("move");
    } catch (e) {
      if (id === turn.current) setError(`El motor no pudo responder: ${message(e)}`);
    }
  }

  function solved(line: string[], uci: string) {
    const step = line.length - 1;
    const exact = ex!.solution[step] === uci;
    setAdvice(null);
    if (exact && ex!.solution[step + 2] && !replay(start, line).isGameOver()) {
      const id = ++turn.current;
      setPhase("rival");
      setTimeout(() => {
        if (id !== turn.current) return;
        setMoves([...line, ex!.solution[step + 1]]);
        setPraise("Bien. Sigue.");
        setPhase("move");
      }, 500);
      return;
    }
    answer(true);
    if (!settle(line)) setPhase("solved");
  }

  function onMove(uci: string): boolean {
    if (phase !== "move") return false;
    const line = [...moves, uci];
    const solving = stage === "solve" && ex;
    const known = solving ? check(ex, moves.length / 2, fen, uci) : "unknown";
    setMoves(line);
    setHint(null);
    setPraise(null);
    setError(null);
    if (known === "correct") {
      solved(line, uci);
      return true;
    }
    setPhase("judging");
    const id = ++turn.current;
    guide().judge(fen, uci).then((j) => {
      if (id !== turn.current) return;
      setScore(j.after);
      const wrong = solving
        ? known === "wrong" || j.loss >= INACCURACY_LOSS
        : (j.severity === "mistake" || j.severity === "blunder") &&
          // In won theoretical endings the score wobbles; only losing the win counts.
          (!strict || goal.kind !== "win" || winChance(j.after, color) < WON);
      if (wrong) {
        if (solving) answer(false);
        playSoundIfOn("wrong");
        setVerdict(j);
        setPhase("fix");
      } else if (solving) solved(line, uci);
      else {
        setAdvice(null);
        setPraise(j.isBest ? "La mejor jugada." : j.severity === "inaccuracy" ? `Vale, pero había algo más preciso. ${j.solution ?? ""}` : "Buena jugada.");
        if (!settle(line) && !closeMini(line, j.after)) void rival(line);
      }
    }, (e) => {
      if (id !== turn.current) return;
      setMoves(moves);
      setPhase("move");
      setError(`El motor no pudo comprobar la jugada: ${message(e)}`);
    });
    return true;
  }

  function playSoundIfOn(s: "wrong") {
    if (settings?.sound !== false) playSound(s);
  }

  function retry() {
    setMoves(moves.slice(0, -1));
    setAdvice(verdict);
    setVerdict(null);
    setFixed(fixed + 1);
    setPhase("move");
  }

  /** Accept the bad move and live with it. */
  function keep() {
    const after = verdict!.after;
    setVerdict(null);
    setAdvice(null);
    setPraise(null);
    if (!settle(moves) && !closeMini(moves, after)) void rival(moves);
  }

  /** Start over. The finished game stays saved and this one gets its own record. */
  function again() {
    turn.current++;
    file.current = { writes: Promise.resolve() };
    setMoves([]);
    setStage(ex ? "solve" : "play");
    setLong(goal.kind !== "mini");
    setEnding(null);
    setAdvice(null);
    setPraise(null);
    setFixed(0);
    setRevealed(false);
    if (turnOf(start) === color) setPhase("move");
    else void rival([]);
  }

  function askHint() {
    if (hint) return setHint({ ...hint, level: 2 });
    const id = turn.current;
    const stored = stage === "solve" ? ex?.solution[moves.length] : undefined;
    if (stored) return setHint({ level: 1, uci: stored });
    guide().evaluate(fen).then((l) => id === turn.current && l.pv[0] && setHint({ level: 1, uci: l.pv[0] }), (e) => setError(message(e)));
  }

  /** Play the right move on the board, so the game can go on from it. */
  function reveal() {
    answer(false);
    const base = phase === "fix" ? moves.slice(0, -1) : moves;
    setVerdict(null);
    setAdvice(null);
    setHint(null);
    setRevealed(true);
    const line = [...base, ex!.solution[base.length]];
    setMoves(line);
    if (!settle(line)) setPhase("solved");
  }

  function goOn() {
    setStage("play");
    setRevealed(false);
    void rival(moves);
  }

  const arrows: BoardArrow[] = [];
  if (phase === "fix" && verdict?.after.pv[0]) arrows.push({ uci: verdict.after.pv[0], kind: "played" });
  if (phase === "move" && hint?.level === 2) arrows.push({ uci: hint.uci, kind: "best" });
  const tone = phase === "fix" ? "bad" : phase === "solved" ? "good" : "neutral";
  const lesson = ex && LESSONS[ex.theme];
  const beforeLast = phase === "solved" || phase === "fix" ? replay(start, moves.slice(0, -1)).fen() : fen;
  const lastSan = last && beforeLast !== fen ? figurine(lineToSan(beforeLast, [last])[0] ?? "") : "";
  const hinted = hint && chess.get(hint.uci.slice(0, 2) as "a1");

  const mini = goal.kind === "mini" && !long;
  return (
    <Stage
      title={title}
      note={note}
      back={back}
      board={
        <>
          <Board fen={fen} orientation={color} lastMove={last} arrows={arrows} hint={phase === "move" ? hint?.uci.slice(0, 2) : null} onMove={phase === "move" ? onMove : undefined} tone={tone} />
          {stage === "play" && <EvalBar score={score} orientation={color} />}
        </>
      }
    >
        <div className="flex min-h-11 flex-wrap gap-2">
          {phase === "fix" && (
            <>
              <button className="btn-primary flex-1" onClick={retry} autoFocus>Rectificar</button>
              {stage === "play" ? <button className="btn-plain" onClick={keep}>Jugarla igual</button> : <button className="btn-plain" onClick={reveal}>Ver solución</button>}
            </>
          )}
          {phase === "move" && <button className="btn-plain" onClick={askHint} disabled={hint?.level === 2}>{hint ? "Ver la jugada" : "Pista"}</button>}
          {phase === "move" && stage === "solve" && <button className="btn-plain" onClick={reveal}>Ver solución</button>}
          {phase === "rival" && error && <button className="btn-primary" onClick={() => void rival(moves)}>Reintentar</button>}
          {phase === "solved" && <button className="btn-primary flex-1" onClick={goOn} autoFocus>Seguir la partida</button>}
          {phase === "end" && mini && !chess.isGameOver() && <button className="btn-primary basis-full" onClick={playToTheEnd} autoFocus>Seguir hasta el final</button>}
          {phase === "end" && <button className="btn-plain" onClick={again}>Repetir</button>}
          {(phase === "solved" || phase === "end" || stage === "play") && footer}
        </div>
        <div aria-live="polite" className="space-y-2">
          {phase === "move" && (
            <>
              <h2>{praise ?? (advice ? "Prueba otra vez" : `Juegan ${color === "w" ? "blancas" : "negras"}`)}</h2>
              {advice ? (
                <p><span className="font-semibold">Consejo: </span>{advice.advice}</p>
              ) : !moves.length ? (
                <p className="text-sm text-soft">{intro ?? (ex?.source === "own" ? "Aquí fallaste en una partida. Busca algo mejor." : "Encuentra la mejor jugada.")}</p>
              ) : null}
              {hint && hinted && <p className="text-sm" data-hint={`de ${hint.uci.slice(0, 2)}`}>{hint.level === 1 ? `Mueve ${PIECE[hinted.type]} de ${hint.uci.slice(0, 2)}.` : `La jugada es ${figurine(lineToSan(fen, [hint.uci])[0] ?? "")}.`}</p>}
            </>
          )}
          {phase === "judging" && <h2>Mirando tu jugada…</h2>}
          {phase === "rival" && (
            <>
              <h2>{praise ?? "Responde el rival…"}</h2>
              {praise && <p className="text-sm text-soft">Responde el rival…</p>}
            </>
          )}
          {phase === "fix" && verdict && (
            <section className="space-y-2">
              <h2 className="flex items-center gap-2 text-[1.3125rem] text-blunder"><Icon name="cross" /> {lastSan} no es buena</h2>
              {ex?.played === last && moves.length === 1 && <p className="text-sm">Es lo mismo que jugaste en la partida.</p>}
              <p className="text-sm">{verdict.problem}</p>
              {verdict.loss >= INACCURACY_LOSS && (
                <p className="num text-sm text-soft">Tus opciones: {Math.round(winChance(verdict.before, color))} % → {Math.round(winChance(verdict.after, color))} %.</p>
              )}
              <p className="border-t border-line pt-3"><span className="font-semibold">Consejo: </span>{verdict.advice}</p>
            </section>
          )}
          {phase === "solved" && ex && (
            <>
              <h2 className={`flex items-center gap-2 ${revealed ? "" : "text-good"}`}>
                {revealed ? `La jugada era ${lastSan}` : <><Icon name="check" /> {lastSan}, correcto</>}
              </h2>
              {!revealed && moves.length === 1 && last !== ex.solution[0] && <p className="text-sm text-soft">También vale. La primera opción del motor era {figurine(lineToSan(ex.fen, ex.solution, 1)[0] ?? "")}.</p>}
              {ex.played && <p className="text-sm text-soft">En la partida jugaste {figurine(lineToSan(ex.fen, [ex.played])[0] ?? "")}.</p>}
              <p className="border-t border-line pt-3"><span className="font-semibold">{lesson!.name}. </span>{lesson!.trick}</p>
            </>
          )}
          {phase === "end" && ending && (
            <section>
              <h2 className={`text-[1.3125rem] ${ending.result === "loss" ? "text-blunder" : ending.result === "win" || goal.kind === "hold" ? "text-good" : ""}`}>
                {mini && !chess.isGameOver() ? (ending.result === "win" ? "Sales mejor" : ending.result === "loss" ? "Sales peor" : "Posición igualada") : ending.result === "win" ? "¡Has ganado!" : ending.result === "loss" ? "Has perdido" : goal.kind === "hold" ? "¡Conseguido!" : "Tablas"}
              </h2>
              <p className="mt-1 text-sm">{ending.reason}.</p>
              <p className="mt-1 text-sm text-soft">{fixed ? `Has rectificado ${fixed} ${fixed === 1 ? "jugada" : "jugadas"} por el camino.` : "Sin rectificar ninguna jugada."}</p>
            </section>
          )}
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}

        {stage === "play" && phase !== "end" && (
          <p className="text-sm text-soft">
            {strict ? "El rival juega a su máximo nivel." : elo >= MAX_ELO ? "El motor juega a su máximo nivel." : rivalName && !settings?.rivalElo ? `El motor juega por ${rivalName}, a un nivel parecido.` : `El motor juega a un nivel aproximado de ${elo}.`} Si fallas, te aviso y puedes rectificar. La partida se guarda sola.
          </p>
        )}
        {children}
    </Stage>
  );
}

const PIECE: Record<string, string> = { p: "el peón", n: "el caballo", b: "el alfil", r: "la torre", q: "la dama", k: "el rey" };

function replay(start: string, line: string[]): Chess {
  const chess = new Chess(start);
  for (const uci of line) play(chess, uci);
  return chess;
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
