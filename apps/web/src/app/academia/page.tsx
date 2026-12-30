"use client";

import { Chess } from "chess.js";
import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import Guided, { useGuide } from "@/components/Guided";
import { useSettings } from "@/components/hooks";
import { Icon } from "@/components/icons";
import OpeningTrainer from "@/components/OpeningTrainer";
import { Empty, Skeleton } from "@/components/ui";
import { GLOSSARY, LESSON_LIST, MOTIFS, OPENINGS, PLAYS, type AcademyLesson, type MotifLesson } from "@/lib/academy";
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
  const total = LESSON_LIST.filter((l) => tabOf(l) === tab);
  return (
    <div className="space-y-6">
      <header>
        <h1>Academia</h1>
        <p className="num text-sm text-soft">{total.filter((l) => learned.includes(l.id)).length} de {total.length} lecciones completadas en esta parte</p>
      </header>
      <nav aria-label="Partes de la partida" className="flex rounded-lg bg-raised p-1">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link key={t} href={`/academia/?parte=${t}`} replace scroll={false} aria-current={t === tab ? "page" : undefined} className={`grid min-h-11 flex-1 place-items-center rounded-md px-2 text-sm font-medium ${t === tab ? "bg-surface text-ink shadow-sm" : "text-soft hover:text-ink"}`}>{TABS[t]}</Link>
        ))}
      </nav>

      {tab === "aperturas" && (
        <>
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

      <details className="panel p-4">
        <summary className="cursor-pointer font-semibold">Vocabulario del ajedrez</summary>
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
      <ul className="panel divide-y divide-line overflow-hidden">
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
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent text-on-accent"><Icon name="train" /></span>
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
  const tab = tabOf(lesson);
  const siblings = LESSON_LIST.filter((l) => tabOf(l) === tab);
  const next = siblings[siblings.indexOf(lesson) + 1];
  const exercise = useMemo(() => (lesson.kind === "motif" ? toExercise(lesson) : undefined), [lesson]);
  const footer = next ? <Link className="btn-plain" href={`/academia/?leccion=${next.id}`}>Siguiente: {next.name}</Link> : null;
  return (
    <div className="space-y-3">
      <header>
        <Link href={`/academia/?parte=${tab}`} className="inline-flex min-h-8 items-center text-sm text-accent">{TABS[tab]}</Link>
        <h1 className="text-xl">{lesson.name}</h1>
      </header>
      {lesson.kind === "opening" ? (
        <OpeningTrainer lesson={lesson} onLearned={() => void learn(lesson.id)} footer={footer} />
      ) : (
        <>
          <details className="panel p-4" open>
            <summary className="cursor-pointer font-semibold">La teoría</summary>
            <p className="mt-2 max-w-prose text-sm">{lesson.what}</p>
            <ol className="mt-2 max-w-prose list-decimal space-y-1 pl-5 text-sm">{lesson.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </details>
          <Guided
            record={{ title: lesson.name, gameId: null, ply: 0 }}
            start={lesson.fen}
            exercise={exercise}
            guide={guide}
            strict={lesson.kind === "play" && lesson.goal !== "free"}
            goal={lesson.kind === "play" && lesson.goal === "draw" ? { kind: "hold", moves: 12 } : { kind: "win" }}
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
          />
        </>
      )}
    </div>
  );
}
