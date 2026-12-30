"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { commentGame, explainMove, opponentOf } from "@/lib/coach";
import { figurine, moveNumber, movesOf } from "@/lib/chess";
import { db } from "@/lib/db";
import { gradeMoves, QUALITY, type Quality } from "@/lib/quality";
import { loadBook, spanish, type OpeningBook } from "@/lib/openings";
import { LESSON_FOR } from "@/lib/academy";
import { LESSONS } from "@/lib/lessons";
import { linesOfGame, resumeHref, saveLine, type NewLine } from "@/lib/lines";
import { enqueue } from "@/lib/queue";
import { scoreLabel, winChance } from "@/lib/score";
import type { Analysis, Game, Line } from "@/lib/types";
import { GameConcepts, MoveConcepts, useTurns } from "./Concepts";
import Board, { EvalBar, type BoardArrow } from "./Board";
import EnginePanel from "./EnginePanel";
import EvalGraph from "./EvalGraph";
import { useEngineLines, useQueue } from "./hooks";
import { LineRow } from "./Lines";
import { QualityMark, QualityTable } from "./Quality";
import { BranchNotice, MoveControls } from "./MoveControls";
import { Empty, ErrorNote, formatDate, Result, SEVERITY, Skeleton, TIME_CLASS } from "./ui";
import Stage from "./Stage";
import { useExplorer, type MainMove } from "./useExplorer";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function Review({ id, initialPly, variant }: { id: string; initialPly: number | null; variant: string | null }) {
  const data = useLiveQuery(async () => {
    const game = await db.games.get(id);
    const analysis = await db.analyses.where({ gameId: id, current: 1 }).first();
    return { game, analysis, lines: await linesOfGame(id) };
  }, [id]);

  const parsed = useMemo(() => {
    if (!data?.game) return null;
    try {
      const main: MainMove[] = movesOf(data.game.pgn).map((m) => ({
        san: m.san, uci: m.from + m.to + (m.promotion ?? ""), before: m.before, after: m.after,
      }));
      return { main, error: null };
    } catch (e) {
      return { main: [], error: e instanceof Error ? e.message : String(e) };
    }
    // The PGN never changes, but the record does while it is being analysed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.game?.pgn]);

  if (!data) return <Skeleton className="h-[70vh]" />;
  if (!data.game) {
    return (
      <Empty title="No encuentro esta partida">
        Puede que esté en otro dispositivo. <Link className="text-accent underline" href="/partidas/">Ver tus partidas</Link>
      </Empty>
    );
  }
  if (parsed?.error || data.game.status === "unsupported") {
    return (
      <div className="space-y-4">
        <Header game={data.game} />
        <Empty title="Esta partida no se puede reproducir">
          {parsed?.error ?? "EloUp solo analiza ajedrez estándar. La partida se conserva en tu biblioteca."}
          {data.game.url && <> <a className="text-accent underline" href={data.game.url} target="_blank" rel="noreferrer">Verla en Chess.com</a></>}
        </Empty>
      </div>
    );
  }
  return <Loaded key={id} game={data.game} analysis={data.analysis} main={parsed!.main} lines={data.lines} initialPly={initialPly} variant={variant} />;
}

function Header({ game }: { game: Game }) {
  return (
    <header className="flex items-start gap-3">
      <Result outcome={game.outcome} />
      <div className="min-w-0">
        <h1 className="truncate text-xl">{game.myColor ? `Contra ${opponentOf(game)}` : `${game.white} – ${game.black}`}</h1>
        <p className="text-sm text-soft">
          {formatDate(game.playedAt)}, {(TIME_CLASS[game.timeClass] ?? game.timeClass).toLowerCase()}
          {game.opening && `, ${spanish(game.opening)}`}
        </p>
      </div>
    </header>
  );
}

function Loaded({ game, analysis, main, lines, initialPly, variant }: { game: Game; analysis?: Analysis; main: MainMove[]; lines: Line[]; initialPly: number | null; variant: string | null }) {
  // Opened from a lesson: show the position before the error, where I can still think.
  const ex = useExplorer(main[0]?.before ?? START, main, initialPly == null ? -1 : initialPly);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const fail = (e: unknown) => setError(`No se pudo guardar: ${e instanceof Error ? e.message : e}`);
  useEffect(() => {
    const l = lines.find((l) => l.id === variant);
    if (l) ex.load(l.ply - 1, l.moves);
    // Only when the page opens on a variation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant]);
  const onBoard = ex.branch.active ? lines.find((l) => l.ply === ex.ply + 1 && l.moves.join() === ex.branch.moves.join()) : undefined;
  const asLine = (kind: NewLine["kind"], moves: string[]): NewLine => ({
    kind, moves, gameId: game.id, ply: ex.ply + 1, fen: ex.base, color: game.myColor ?? "w", title: game.myColor ? `Contra ${opponentOf(game)}` : `${game.white} – ${game.black}`,
    ending: null, fixed: 0, rivalElo: (game.myColor === "b" ? game.whiteElo : game.blackElo) ?? undefined, rivalName: game.myColor ? opponentOf(game) : undefined,
  });
  function playHere() {
    if (!ex.branch.shown) return router.push(`/jugar/?id=${encodeURIComponent(game.id)}&desde=${ex.ply}`);
    saveLine(asLine("play", ex.branch.moves.slice(0, ex.branch.shown))).then((id) => router.push(resumeHref({ id })), fail);
  }
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(variant ? "variants" : "summary");
  /** Go to a move from the text, bringing the board back into view. */
  const show = (ply: number) => {
    ex.seek(ply);
    toTop();
  };
  const [flipped, setFlipped] = useState(false);
  const [engineOn, setEngineOn] = useState(false);
  const live = useEngineLines(ex.fen, engineOn);
  const orientation = (game.myColor ?? "w") === "w" !== flipped ? "w" : "b";
  const moves = analysis?.moves;
  const current = !ex.branch.active && ex.ply >= 0 ? moves?.[ex.ply] : undefined;
  const [book, setBook] = useState<OpeningBook | null>(null);
  useEffect(() => void loadBook().then(setBook, () => {}), []);
  const grades = useMemo(() => (moves ? gradeMoves(moves, book) : null), [moves, book]);
  const turns = useTurns(moves);
  const turn = current && turns ? turns[ex.ply] : undefined;
  const concepts = turn && (
    <MoveConcepts key={`c${ex.ply}`} turn={turn} ply={ex.ply} main={main} me={game.myColor} onShow={(from, line) => { ex.load(from, line); toTop(); }} />
  );
  const quality = current && grades ? grades[ex.ply] : undefined;
  const review = useMemo(() => (moves && game.myColor ? commentGame({ game, moves }) : null), [game, moves]);

  const score = live.lines[0] ?? current?.after ?? (ex.ply < 0 && !ex.branch.active ? moves?.[0]?.before : undefined) ?? null;
  const bad = current && current.severity !== "good";
  const arrows: BoardArrow[] = [];
  if (engineOn) live.lines.slice(0, 1).forEach((l) => l.pv[0] && arrows.push({ uci: l.pv[0], kind: "engine" }));

  const side = (color: "w" | "b") => {
    const white = color === "w";
    const clock = moves?.[lastPlyOf(ex.ply, color)]?.clock;
    return (
      <div className="flex min-h-7 items-center justify-between text-sm wide:hidden">
        <span className="truncate font-medium">
          {white ? game.white : game.black} <span className="num font-normal text-wood-soft">{(white ? game.whiteElo : game.blackElo) ?? ""}</span>
        </span>
        {clock != null && !ex.branch.active && <span className="num text-wood-soft">{formatClock(clock)}</span>}
      </div>
    );
  };

  return (
    <Stage
      title={game.myColor ? `Contra ${opponentOf(game)}` : `${game.white} – ${game.black}`}
      note={<span className="[&>span]:h-auto [&>span]:text-on-wood"><Result outcome={game.outcome} /></span>}
      back={{ href: "/partidas/", label: "Partidas" }}
      board={
        <>
          {side(orientation === "w" ? "b" : "w")}
            <Board fen={ex.fen} orientation={orientation} lastMove={ex.last} arrows={arrows} onMove={ex.move} quality={quality} tone={bad ? "bad" : "neutral"} />
            <EvalBar score={score} orientation={orientation} />
          {side(orientation)}
        </>
      }
      controls={<MoveControls ex={ex} total={main.length} onFlip={() => setFlipped(!flipped)} />}
    >
          <BranchNotice ex={ex} saved={!!onBoard} onSave={() => void saveLine(asLine("analysis", ex.branch.moves)).catch(fail)} />
          {error && <ErrorNote>{error}</ErrorNote>}
          {moves ? (
            <>
              {current && !bad && quality && <GoodNote key={ex.ply} san={current.san} ply={ex.ply} quality={quality} />}
              {bad && <MoveNote key={ex.ply} quality={quality} move={current} fen={main[ex.ply].before} mine={(ex.ply % 2 === 0) === (game.myColor === "w")} tryHref={`/jugar/?id=${encodeURIComponent(game.id)}&jugada=${ex.ply}`} named={!!(turn?.missed || turn?.allowed)}>{concepts}</MoveNote>}
              {!bad && concepts}
            </>
          ) : (
            <Pending game={game} />
          )}
          <button className="btn-plain w-full" onClick={playHere}>Jugar desde esta posición</button>
          <nav aria-label="Detalles de la partida" className="flex border-b border-line">
            {TABS.map(([key, label]) => (
              <button key={key} className="tab -mb-px" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}{key === "variants" && lines.length > 0 && ` (${lines.length})`}</button>
            ))}
          </nav>
          {tab === "summary" && (
            <div className="space-y-6">
              <p className="text-sm text-soft">
                {formatDate(game.playedAt)}, {(TIME_CLASS[game.timeClass] ?? game.timeClass).toLowerCase()}{game.opening && `, ${spanish(game.opening)}`}
              </p>
              {moves && <EvalGraph moves={moves} color={game.myColor ?? "w"} ply={ex.ply} onSeek={ex.seek} />}
              {review && (
                <section>
                  <h2>Tu entrenador</h2>
                  <p className="mt-1">{review.summary}</p>
                  <ul className="panel mt-3 divide-y divide-line">
                    {review.comments.map((c) => (
                      <li key={c.ply}>
                        <button onClick={() => show(c.ply)} className="w-full px-4 py-3 text-left text-sm hover:bg-raised/60">
                          <span className="font-semibold">{c.title}</span>
                          <span className="mt-0.5 block text-soft">{c.text}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {turns && moves && game.myColor && <GameConcepts turns={turns} moves={moves} me={game.myColor} rival={opponentOf(game)} onSeek={show} />}
              {grades && game.myColor && <QualityTable grades={grades} me={game.myColor} ply={ex.ply} onSeek={show} />}
              {analysis && (
                <p className="text-xs text-soft">
                  Analizada con {analysis.engine}, profundidad {analysis.depth}, el {formatDate(analysis.createdAt)}.{" "}
                  <button className="min-h-11 underline" onClick={() => void enqueue([game.id])}>Repetir análisis</button>
                </p>
              )}
            </div>
          )}
          {tab === "moves" && <MoveList main={main} grades={grades} analysis={analysis} ply={ex.branch.active ? null : ex.ply} onSeek={ex.seek} />}
          {tab === "variants" && (
            <div className="space-y-4">
              {lines.length > 0 ? (
                <section>
                  <h2 className="mb-2">Tus variantes</h2>
                  <ul className="panel divide-y divide-line overflow-hidden">
                    {lines.map((l) => <LineRow key={l.id} line={l} active={l.id === onBoard?.id} onOpen={() => { ex.load(l.ply - 1, l.moves); toTop(); }} />)}
                  </ul>
                </section>
              ) : (
                <p className="text-sm text-soft">Mueve una pieza en el tablero para probar otro camino, y guárdalo para volver a verlo.</p>
              )}
              <EnginePanel fen={ex.fen} on={engineOn} onToggle={() => setEngineOn(!engineOn)} live={live} onPlay={ex.move} />
            </div>
          )}
    </Stage>
  );
}

const TABS = [["summary", "Resumen"], ["moves", "Jugadas"], ["variants", "Variantes"]] as const;
const toTop = () => scrollTo({ top: 0, behavior: "smooth" });

function lastPlyOf(ply: number, color: "w" | "b") {
  return (ply % 2 === 0) === (color === "w") ? ply : ply - 1;
}

function formatClock(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function GoodNote({ san, ply, quality }: { san: string; ply: number; quality: Quality }) {
  return (
    <section className="flex items-center gap-3" aria-live="polite">
      <QualityMark quality={quality} className="h-8 w-8 text-sm" />
      <div>
        <h2>{moveNumber(ply)} {figurine(san)} · {QUALITY[quality].label}</h2>
        <p className="text-sm text-soft">{QUALITY[quality].meaning}</p>
      </div>
    </section>
  );
}

function MoveNote({ quality, move, fen, mine, tryHref, named, children }: { quality?: Quality; move: Analysis["moves"][number]; fen: string; mine: boolean; tryHref: string; named: boolean; children?: React.ReactNode }) {
  const s = SEVERITY[move.severity];
  const color = move.ply % 2 === 0 ? "w" : "b";
  return (
    <section aria-live="polite">
      <h2 className={`text-[1.3125rem] flex items-center gap-2 ${s.text}`}>
        {quality && <QualityMark quality={quality} className="h-7 w-7 text-xs" />}
        {moveNumber(move.ply)} {figurine(move.san)} · {quality ? QUALITY[quality].label : s.label}
      </h2>
      {/* With a concept below, only the best move is left to say. */}
      {explainMove(named ? { ...move, theme: undefined } : move, fen).map((t) => <p key={t} className="mt-1 text-sm">{t}</p>)}
      <p className="num mt-1 text-sm text-soft">
        {mine ? "Tus" : "Sus"} opciones: {Math.round(winChance(move.before, color))} % → {Math.round(winChance(move.after, color))} %. Evaluación {scoreLabel(move.after)}.
      </p>
      {mine && move.theme && !named && <p className="mt-2 text-sm"><span className="font-semibold">Recuerda: </span>{LESSONS[move.theme.id].trick} <Link className="inline-flex min-h-11 items-center font-semibold text-accent" href={`/academia/?leccion=${LESSON_FOR[move.theme.id]}`}>Ver la lección</Link></p>}
      {children && <div className="mt-3">{children}</div>}
      {mine && <Link className="btn-primary mt-3 w-full" href={tryHref}>Corregirla y seguir la partida</Link>}
    </section>
  );
}

function Pending({ game }: { game: Game }) {
  const progress = useQueue().active[game.id];
  return (
    <section>
      {game.status === "error" && <div className="mb-3"><ErrorNote>El análisis falló: {game.error}</ErrorNote></div>}
      {game.status === "queued" || progress != null ? (
        <p className="text-sm">{progress == null ? "En cola para analizar." : `Analizando esta partida: ${Math.round(progress * 100)} %`}</p>
      ) : (
        <>
          <p className="text-sm text-soft">Analízala para ver tus errores, qué jugar y por qué.</p>
          <button className="btn-primary mt-3 w-full" onClick={() => void enqueue([game.id])}>Analizar partida</button>
        </>
      )}
    </section>
  );
}

/** Marking every move would hide the ones worth a look. */
const NOTABLE = new Set<Quality>(["brilliant", "great", "inaccuracy", "miss", "mistake", "blunder"]);

function MoveList({ main, grades, analysis, ply, onSeek }: { main: MainMove[]; grades: Quality[] | null; analysis?: Analysis; ply: number | null; onSeek: (p: number) => void }) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Scroll the list only, never the page.
    const list = box.current;
    const el = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && el) list.scrollTo({ top: el.offsetTop - list.clientHeight / 2, behavior: "smooth" });
  }, [ply]);
  const cell = (i: number) => {
    const m = main[i];
    if (!m) return <span className="flex-1" />;
    const s = SEVERITY[analysis?.moves[i]?.severity ?? "good"];
    return (
      <button
        onClick={() => onSeek(i)}
        aria-current={ply === i ? "true" : undefined}
        className={`flex min-h-11 flex-1 items-center gap-1.5 rounded px-2 text-left ${ply === i ? "bg-ink text-ground" : `${s.text} hover:bg-raised`} ${s.mark ? "font-semibold" : ""}`}
      >
        {figurine(m.san)}
        {grades && NOTABLE.has(grades[i]) && <QualityMark quality={grades[i]} className="h-5 w-5 text-[11px]" />}
      </button>
    );
  };
  return (
    <ol ref={box} className="num relative max-h-96 overflow-y-auto overscroll-contain text-sm">
      {Array.from({ length: Math.ceil(main.length / 2) }, (_, i) => (
        <li key={i} className="flex items-center gap-1">
          <span className="w-8 text-right text-soft">{i + 1}.</span>
          {cell(i * 2)}
          {cell(i * 2 + 1)}
        </li>
      ))}
    </ol>
  );
}
