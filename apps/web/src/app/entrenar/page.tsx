"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useReviewed, useSettings } from "@/components/hooks";
import Session from "@/components/Session";
import { Empty, ErrorNote, Skeleton } from "@/components/ui";
import { buildReport } from "@/lib/coach";
import { db } from "@/lib/db";
import { dueExercises, fetchPuzzles } from "@/lib/exercises";
import { LESSONS, THEME_IDS } from "@/lib/lessons";
import type { Exercise, ThemeId } from "@/lib/types";

const SIZE = 10;

export default function Page() {
  return <Suspense fallback={<Skeleton className="h-96" />}><Train /></Suspense>;
}

/** Above this, the number discourages more than it helps. */
const MANY = 30;

function Train() {
  const settings = useSettings();
  const session = useSearchParams().get("sesion");
  if (!settings) return <Skeleton className="h-96" />;
  if (!settings.username) return <Empty title="Aún no hay ejercicios"><Link href="/" className="text-accent underline">Conecta tu usuario de Chess.com</Link> y saldrán de tus propias partidas.</Empty>;
  if (session) {
    const theme = THEME_IDS.find((t) => t === session);
    return <Loader key={session} player={settings.username} theme={theme} />;
  }
  return <Menu player={settings.username} />;
}

/** Fixes the list when the session starts, so answers don't reshuffle it. */
function Loader({ player, theme }: { player: string; theme?: ThemeId }) {
  const [list, setList] = useState<Exercise[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    setList(null);
    (async () => {
      let due = await dueExercises(player, theme);
      // Own mistakes first; Lichess puzzles fill the rest of a themed session.
      if (theme && due.length < SIZE) {
        try {
          await fetchPuzzles(theme, player);
          due = await dueExercises(player, theme);
        } catch (e) {
          if (live) setError(`No se pudieron descargar más ejercicios: ${e instanceof Error ? e.message : e}`);
        }
      }
      due.sort((a, b) => Number(b.source === "own") - Number(a.source === "own"));
      if (live) setList(due.slice(0, SIZE));
    })();
    return () => void (live = false);
  }, [player, theme, round]);

  if (!list) return <Skeleton className="h-96" />;
  if (!list.length) {
    return (
      <Empty title="Nada pendiente">
        {error && <div className="my-3"><ErrorNote>{error}</ErrorNote></div>}
        Has terminado los ejercicios de hoy. <Link href="/entrenar/" className="text-accent underline">Elegir un tema</Link>
      </Empty>
    );
  }
  return <Session key={round} exercises={list} title={theme ? LESSONS[theme].name : "Ejercicios de hoy"} onAgain={() => setRound(round + 1)} />;
}

function Menu({ player }: { player: string }) {
  const data = useReviewed(player);
  const counts = useLiveQuery(async () => {
    const due = await dueExercises(player);
    const later = await db.exercises.where({ player }).count();
    const byTheme = new Map<ThemeId, number>();
    due.forEach((e) => byTheme.set(e.theme, (byTheme.get(e.theme) ?? 0) + 1));
    return { due: due.length, total: later, byTheme };
  }, [player]);
  if (!data || !counts) return <Skeleton className="h-96" />;
  const weak = buildReport(data.reviewed, data.attempts).weaknesses.map((w) => w.theme);
  const themes = [...weak, ...THEME_IDS.filter((t) => !weak.includes(t))];
  const recent = data.attempts.slice(-50);
  const solved = recent.filter((a) => a.solved).length;

  return (
    <div className="space-y-8">
      <header>
        <h1>Entrenar</h1>
        <p className="num text-sm text-soft">
          {recent.length ? `${solved} de tus últimos ${recent.length} ejercicios resueltos a la primera` : "Ejercicios sacados de tus errores"}
        </p>
      </header>
      <section className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2>{counts.due > MANY ? `${SIZE} ejercicios para hoy` : counts.due ? `${counts.due} ${counts.due === 1 ? "ejercicio toca" : "ejercicios tocan"} hoy` : "Nada pendiente hoy"}</h2>
          <p className="max-w-prose text-sm text-soft">{counts.due > MANY && `Tienes ${counts.due} esperando: primero los que fallaste y los de tus partidas recientes. `}Los que falles vuelven mañana. Los que aciertes, cada vez más tarde.</p>
        </div>
        {counts.due > 0 && <Link href="/entrenar/?sesion=hoy" className="btn-primary">Empezar</Link>}
      </section>
      <section>
        <h2 className="mb-2">Por tema</h2>
        <ul className="panel divide-y divide-line overflow-hidden">
          {themes.map((t) => (
            <li key={t}>
              <Link href={`/entrenar/?sesion=${t}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-raised/60">
                <span>
                  <span className="block font-medium">{LESSONS[t].name}</span>
                  {weak.indexOf(t) >= 0 && weak.indexOf(t) < 3 && <span className="text-sm text-accent">Entre tus tres puntos débiles</span>}
                </span>
                <span className="num text-sm text-soft">{counts.byTheme.get(t) ?? 0}<span className="sr-only"> ejercicios</span></span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-1 text-sm text-soft">Si te faltan ejercicios de un tema, EloUp añade problemas de Lichess.</p>
      </section>
    </div>
  );
}
