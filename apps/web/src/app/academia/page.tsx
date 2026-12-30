"use client";

import { Chess } from "chess.js";
import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";
import Guided, { useGuide } from "@/components/Guided";
import { useSettings } from "@/components/hooks";
import { Icon } from "@/components/icons";
import OpeningTrainer from "@/components/OpeningTrainer";
import { Empty, ErrorNote, Skeleton } from "@/components/ui";
import { COURSE, COURSE_IDS, GLOSSARY, LESSON_LIST, MOTIFS, OPENINGS, PLAYS, type AcademyLesson, type MotifLesson, type OpeningLesson } from "@/lib/academy";
import { figurine, turnOf } from "@/lib/chess";
import { bookIndex, loadBook, searchBook, spanish, type BookEntry, type OpeningBook } from "@/lib/openings";
import { db, getSettings, saveSettings } from "@/lib/db";
import type { Exercise } from "@/lib/types";

const TABS = {
  aperturas: "Aperturas",
  "medio-juego": "Medio juego",
  finales: "Finales",
} as const;
type Tab = keyof typeof TABS;

function tabOf(l: AcademyLesson): Tab {
  if (l.kind === "opening") return "aperturas";
  if (l.kind === "motif" || l.group === "strategy") return "medio-juego";
  return "finales";
}

async function learn(id: string) {
  const { learned } = await getSettings();
  if (!learned.includes(id)) await saveSettings({ learned: [...learned, id] });
}

export default function Page() {
  return <Suspense fallback={<Skeleton className="h-96" />}><Academy /></Suspense>;
}

function Academy() {
  const params = useSearchParams();
  const settings = useSettings();
  const id = params.get("leccion");
  if (!settings) return <Skeleton className="h-96" />;
  if (id) {
    const lesson = LESSON_LIST.find((l) => l.id === id);
    if (!lesson) return <Empty title="No encuentro esa lección"><Link className="text-accent underline" href="/academia/">Ver todas</Link></Empty>;
    return <Lesson key={id} lesson={lesson} />;
  }
  const line = params.get("linea");
  if (line) return <BookLesson key={line} line={line} />;
  if (params.has("todas")) return <Book />;
  const asked = params.get("parte");
  const tab = asked && asked in TABS ? (asked as Tab) : "aperturas";
  return <Index tab={tab} learned={settings.learned} player={settings.username} />;
}

function Index({ tab, learned, player }: { tab: Tab; learned: string[]; player: string }) {
  const played = useLiveQuery(async () => {
    const out: Record<string, { games: number; wins: number }> = {};
    if (!player) return out;
    const games = await db.games.where({ player }).toArray();
    for (const o of OPENINGS) {
      const mine = games.filter((g) => g.myColor === o.side && g.opening?.includes(o.match));
      out[o.id] = { games: mine.length, wins: mine.filter((g) => g.outcome === "win").length };
    }
    return out;
  }, [player]);
  const done = COURSE_IDS.filter((id) => learned.includes(id)).length;
  const next = LESSON_LIST.find((l) => l.id === COURSE_IDS.find((id) => !learned.includes(id)));
  const stage = next && COURSE.findIndex((c) => c.ids.includes(next.id));
  return (
    <div className="space-y-6">
      <header>
        <h1>Academia</h1>
        <p className="num text-sm text-soft">{done} de {COURSE_IDS.length} lecciones completadas</p>
        <div className="mt-2 h-1 bg-raised" aria-hidden="true"><div className="h-full bg-accent" style={{ width: `${(100 * done) / COURSE_IDS.length}%` }} /></div>
      </header>
      {next && (
        <section>
          <h2 className="text-[1.3125rem]">{done ? "Sigue con" : "Empieza por"} {next.name}</h2>
          <p className="mt-1 text-sm text-soft">Etapa {stage! + 1} de {COURSE.length}: {COURSE[stage!].name.toLowerCase()}. {next.kind === "opening" ? next.idea : next.what}</p>
          <Link className="btn-primary mt-4 w-full" href={`/academia/?leccion=${next.id}`}>Jugar la mini partida</Link>
        </section>
      )}
      <nav aria-label="Partes de la partida" className="flex border-b border-line">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link key={t} href={`/academia/?parte=${t}`} replace scroll={false} aria-current={t === tab ? "page" : undefined} className="tab -mb-px">{TABS[t]}</Link>
        ))}
      </nav>

      {tab === "aperturas" && (
        <>
          <More href="/academia/?todas" title="Todas las aperturas" detail="Busca cualquiera por su nombre y juégala en vivo" />
          {(["w", "b"] as const).map((side) => (
            <List key={side} title={side === "w" ? "Con blancas" : "Con negras"} lessons={OPENINGS.filter((o) => o.side === side)} learned={learned} note={(l) => {
              const p = played?.[l.id];
              return p?.games ? `La has jugado ${p.games} ${p.games === 1 ? "vez" : "veces"}, con ${p.wins} ${p.wins === 1 ? "victoria" : "victorias"}` : null;
            }} />
          ))}
          <More href="/entrenar/?sesion=opening" title="Ejercicios de apertura" detail="Tus errores en las primeras jugadas y problemas de Lichess" />
        </>
      )}
      {tab === "medio-juego" && (
        <>
          <List title="Tácticas" lessons={MOTIFS.filter((m) => m.group === "tactics")} learned={learned} />
          <List title="Mates con nombre" lessons={MOTIFS.filter((m) => m.group === "mates")} learned={learned} />
          <List title="Estrategia" lessons={PLAYS.filter((p) => p.group === "strategy")} learned={learned} />
          <More href="/entrenar/?sesion=calculation" title="Ejercicios de medio juego" detail="Combinaciones de tus partidas y de Lichess" />
        </>
      )}
      {tab === "finales" && (
        <>
          <List title="Dar mate con pocas piezas" lessons={PLAYS.filter((p) => p.group === "basic")} learned={learned} />
          <List title="Finales que hay que saber" lessons={PLAYS.filter((p) => p.group === "theory")} learned={learned} />
          <More href="/entrenar/?sesion=endgame" title="Ejercicios de finales" detail="Finales de tus partidas y de Lichess" />
        </>
      )}

      <details className="panel px-4 py-2">
        <summary className="fold font-semibold">Vocabulario del ajedrez</summary>
        <dl className="mt-3 space-y-3 text-sm">
          {GLOSSARY.map(([term, meaning]) => (
            <div key={term}><dt className="font-semibold">{term}</dt><dd className="max-w-prose text-soft">{meaning}</dd></div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function List({ title, lessons, learned, note }: { title: string; lessons: AcademyLesson[]; learned: string[]; note?: (l: AcademyLesson) => string | null }) {
  return (
    <section>
      <h2 className="mb-2">{title}</h2>
      <ul className="panel divide-y divide-line">
        {lessons.map((l) => {
          const extra = note?.(l);
          return (
            <li key={l.id}>
              <Link href={`/academia/?leccion=${l.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-raised/60">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{l.name}</span>
                  <span className="line-clamp-2 text-sm text-soft">{l.kind === "opening" ? l.idea : l.what}</span>
                  {extra && <span className="num block text-sm text-accent">{extra}</span>}
                </span>
                {learned.includes(l.id) ? <span className="text-good"><Icon name="check" /><span className="sr-only">Completada</span></span> : <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function More({ href, title, detail }: { href: string; title: string; detail: string }) {
  return (
    <Link href={href} className="panel flex items-center gap-4 px-4 py-4 hover:bg-raised/60">
      <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-sm text-soft">{detail}</span></span>
      <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />
    </Link>
  );
}

/** A motif is an exercise whose solution is the lesson's line. */
function toExercise(m: MotifLesson): Exercise {
  const chess = new Chess(m.fen);
  const solution = m.line.map((san) => { const v = chess.move(san); return v.from + v.to + (v.promotion ?? ""); });
  return { id: `academy:${m.id}`, player: "", source: "lichess", fen: m.fen, solution, accepted: [], theme: m.theme, rating: null, gameId: null, ply: null, played: null, level: 0, due: 0, createdAt: 0 };
}

function Lesson({ lesson }: { lesson: AcademyLesson }) {
  const guide = useGuide();
  const learned = useSettings()?.learned ?? [];
  const tab = tabOf(lesson);
  const back = { href: `/academia/?parte=${tab}`, label: TABS[tab] };
  // Next in the course that is still to do, or simply the next one.
  const after = COURSE_IDS.slice(COURSE_IDS.indexOf(lesson.id) + 1);
  const nextId = after.find((id) => !learned.includes(id)) ?? COURSE_IDS.find((id) => id !== lesson.id && !learned.includes(id)) ?? after[0];
  const next = LESSON_LIST.find((l) => l.id === nextId);
  const exercise = useMemo(() => (lesson.kind === "motif" ? toExercise(lesson) : undefined), [lesson]);
  const footer = next ? <Link className="btn-plain" href={`/academia/?leccion=${next.id}`}>Siguiente: {next.name}</Link> : null;
  if (lesson.kind === "opening") return <OpeningTrainer lesson={lesson} back={back} onLearned={() => void learn(lesson.id)} footer={footer} />;
  return (
    <Guided
      title={lesson.name}
      back={back}
      record={{ title: lesson.name, gameId: null, ply: 0 }}
      start={lesson.fen}
      exercise={exercise}
      guide={guide}
      strict={lesson.kind === "play" && lesson.goal !== "free"}
      goal={lesson.kind === "play" && lesson.goal !== "win" ? { kind: lesson.goal === "draw" ? "hold" : "mini", moves: 12 } : { kind: "win" }}
      intro={lesson.task}
      onAnswer={(ok) => ok && void learn(lesson.id)}
      onEnd={(e) => {
        if (lesson.kind === "play" && (lesson.goal === "free" || (lesson.goal === "win" ? e.result === "win" : e.result === "draw"))) void learn(lesson.id);
      }}
      footer={
        <>
          {lesson.kind === "motif" && <Link className="btn-plain" href={`/entrenar/?sesion=${lesson.theme}`}>Más ejercicios así</Link>}
          {footer}
        </>
      }
    >
      <section className="border-t border-line pt-4">
        <h2>La teoría</h2>
        <p className="mt-1 max-w-prose">{lesson.what}</p>
        <ol className="mt-2 max-w-prose list-decimal space-y-1 pl-5 text-sm">{lesson.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </section>
    </Guided>
  );
}

const BOOK_PAGE = 40;

function useBook() {
  const [book, setBook] = useState<OpeningBook | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void loadBook().then(setBook, (e) => setError(e instanceof Error ? e.message : String(e))), []);
  return { book, error };
}

/** Every opening with a name, to be played live. */
function Book() {
  const { book, error } = useBook();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(BOOK_PAGE);
  const text = useDeferredValue(query);
  const index = useMemo(() => (book ? bookIndex(book) : []), [book]);
  const found = useMemo(() => searchBook(index, text), [index, text]);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!book) return <Skeleton className="h-96" />;
  return (
    <div className="space-y-4">
      <header>
        <Link href="/academia/" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">Academia</Link>
        <h1>Todas las aperturas</h1>
        <p className="num text-sm text-soft">{index.length.toLocaleString("es")} aperturas y variantes con nombre</p>
      </header>
      <input className="field" type="search" placeholder="Siciliana Najdorf, Benko, C50…" aria-label="Buscar apertura" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(BOOK_PAGE); }} />
      {found.length ? (
        <ul className="panel divide-y divide-line">{found.slice(0, limit).map((e) => <BookRow key={e.line} entry={e} />)}</ul>
      ) : (
        <Empty title="Ninguna se llama así">Prueba con menos palabras o con el código, como B90.</Empty>
      )}
      {found.length > limit && <button className="btn-plain w-full" onClick={() => setLimit(limit + BOOK_PAGE)}>Mostrar más</button>}
    </div>
  );
}

const movesText = (line: string) => line.split(" ").map((san, i) => (i % 2 ? "" : `${i / 2 + 1}. `) + figurine(san)).join(" ");

function BookRow({ entry }: { entry: BookEntry }) {
  return (
    <li>
      <Link href={`/academia/?linea=${encodeURIComponent(entry.line)}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-raised/60">
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{entry.name}</span>
          <span className="num block truncate text-sm text-soft">{movesText(entry.line)}</span>
        </span>
        <span className="num text-sm text-soft">{entry.eco}</span>
      </Link>
    </li>
  );
}

/** An opening from the book: only its moves and the names on the way, which is all the book has. */
function BookLesson({ line }: { line: string }) {
  const { book, error } = useBook();
  const lesson = useMemo((): OpeningLesson | null => {
    if (!book || !Object.hasOwn(book, line)) return null;
    const sans = line.split(" ");
    const chess = new Chess();
    let last = "";
    const moves = sans.map((san, i): [string, string] => {
      chess.move(san);
      const name = book[sans.slice(0, i + 1).join(" ")]?.[1];
      const note = name && name !== last ? `Aquí ya se llama ${spanish(name)}.` : "";
      if (name) last = name;
      return [san, note];
    });
    // Whoever made the last move gave the opening its name.
    const side = turnOf(chess.fen()) === "w" ? "b" : "w";
    return { kind: "opening", id: line, name: spanish(book[line][1]), side, match: "", idea: movesText(line), moves, plan: [] };
  }, [book, line]);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!book) return <Skeleton className="h-96" />;
  if (!lesson) return <Empty title="No encuentro esa apertura"><Link className="text-accent underline" href="/academia/?todas">Buscar otra</Link></Empty>;
  return <OpeningTrainer lesson={lesson} back={{ href: "/academia/?todas", label: "Todas las aperturas" }} footer={<Link className="btn-plain" href="/academia/?todas">Elegir otra</Link>} />;
}
