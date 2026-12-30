"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useReviewed, useSettings } from "@/components/hooks";
import { MiniBoard } from "@/components/Board";
import { Icon, Logo } from "@/components/icons";
import Restore from "@/components/Restore";
import Install from "@/components/Install";
import SyncButton, { syncLabel, useSync } from "@/components/SyncButton";
import { QueueStrip } from "@/components/Shell";
import { Empty, ErrorNote, formatDate, GameRow, Skeleton, TIME_CLASS } from "@/components/ui";
import { COURSE_IDS, LESSON_LIST } from "@/lib/academy";
import { turnOf } from "@/lib/chess";
import { buildReport, planToday } from "@/lib/coach";
import { RELEASES, VERSION } from "@/lib/changelog";
import { db, saveSettings } from "@/lib/db";
import { isOpen, linesOf, resumeHref } from "@/lib/lines";
import { dueExercises } from "@/lib/exercises";
import { enqueueLatest } from "@/lib/queue";
import { ratingsOf, type Rating } from "@/lib/rating";
import { startSync } from "@/lib/syncStore";

export default function Home() {
  const settings = useSettings();
  if (!settings) return <Skeleton className="h-96" />;
  return settings.username ? <Today username={settings.username} lastSync={settings.lastSync} news={settings.seenVersion !== VERSION} /> : <Welcome />;
}

function Welcome() {
  const [name, setName] = useState("");
  const { running, progress, error } = useSync();
  function start(e: React.FormEvent) {
    e.preventDefault();
    void saveSettings({ seenVersion: VERSION });
    void startSync(name);
  }
  return (
    <div className="mx-auto max-w-md">
      <div className="wood wood-top pb-8">
        <Logo className="mt-6 h-20 w-16" detailed />
        <h1 className="mt-5 text-[2.125rem]">Aprende de tus propias partidas</h1>
        <p className="mt-3 text-wood-soft">
          EloUp descarga tus partidas públicas de Chess.com, encuentra los errores que más repites y te entrena para dejar de cometerlos.
        </p>
      </div>
      <form onSubmit={start} className="mt-6 space-y-3">
        <label className="block text-sm font-semibold" htmlFor="user">Tu usuario de Chess.com</label>
        <input id="user" className="field" value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={running} required />
        <button className="btn-primary w-full" disabled={running || !name.trim()}>{running ? syncLabel(progress) : "Descargar mis partidas"}</button>
        {error && <ErrorNote>{error}</ErrorNote>}
      </form>
      <p className="mb-6 mt-4 text-sm text-soft">Sin contraseña. Todo se guarda y se analiza en este dispositivo.</p>
      <Install />
      <section className="mt-6">
        <h2>¿Ya usabas EloUp?</h2>
        <p className="mb-3 mt-1 text-sm text-soft">Recupera tus partidas, análisis y progreso desde la copia que guardaste.</p>
        <Restore className="btn-plain w-full" />
      </section>
    </div>
  );
}

/** "a las 21:05" today, "el 30 dic" before. */
function upToDate(ms: number): string {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString() ? `a las ${d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}` : `el ${formatDate(ms, false)}`;
}

const RECENT = 500;

function Today({ username, lastSync, news }: { username: string; lastSync: number; news: boolean }) {
  const data = useReviewed(username);
  const settings = useSettings();
  const learned = settings?.learned;
  const basics = useLiveQuery(async () => {
    const games = await db.games.where("[player+playedAt]").between([username, 0], [username, Infinity]).reverse().limit(RECENT).toArray();
    const due = await dueExercises(username);
    return {
      latest: games.slice(0, 5),
      ratings: ratingsOf(games),
      pending: await db.games.where({ player: username, status: "new" }).count(),
      queued: await db.games.where({ player: username, status: "queued" }).count(),
      open: (await linesOf(username)).find(isOpen) ?? null,
      due: due.length,
      first: due.find((e) => e.source === "own") ?? due[0] ?? null,
    };
  }, [username]);
  const sync = useSync();
  const report = useMemo(() => (data ? buildReport(data.reviewed, data.attempts) : null), [data]);
  if (!basics || !report || !learned) return <Skeleton className="h-96" />;

  const lastLoss = data!.reviewed.slice(0, 10).find((r) => r.game.outcome === "loss")?.game ?? null;
  const loading = sync.running && !basics.latest.length;
  const waiting = !data!.reviewed.length && (basics.queued > 0 || (!!settings?.analyzeAll && basics.pending > 0));
  const [main, ...rest] = planToday({ due: basics.due, pending: basics.queued || settings?.analyzeAll ? 0 : basics.pending, lastLoss, top: report.weaknesses[0] ?? null });
  const lesson = LESSON_LIST.find((l) => l.id === COURSE_IDS.find((id) => !learned.includes(id)));

  return (
    <div className="space-y-7">
      <Table username={username} lastSync={lastSync} ratings={basics.ratings} />

      {news && (
        <Link href="/novedades/" className="flex min-h-11 items-center justify-between gap-3 text-sm">
          <span><span className="font-semibold">Novedades de la versión {VERSION}: </span>{RELEASES[0].title.toLowerCase()}</span>
          <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />
        </Link>
      )}

      {main ? (
        <section aria-label="Lo principal de hoy">
          <div className={basics.first && main.id === "practice" ? "grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4" : ""}>
            {basics.first && main.id === "practice" && <MiniBoard fen={basics.first.fen} orientation={turnOf(basics.first.fen)} />}
            <div>
              <h2 className="text-[1.3125rem]">{main.title}</h2>
              <p className="mt-1 text-sm text-soft">{main.id === "practice" ? "Posiciones que tocan hoy, las tuyas primero" : main.detail}</p>
            </div>
          </div>
          {main.href ? <Link href={main.href} className="btn-primary mt-4 w-full">Empezar</Link> : <button className="btn-primary mt-4 w-full" onClick={() => void enqueueLatest(username, 10)}>Analizar</button>}
        </section>
      ) : (
        <Empty title={waiting || loading ? "Preparando tu plan" : "Todo al día"}>
          {waiting || loading
            ? "Tu plan aparecerá en cuanto termine el análisis de la primera partida. Mantén la app abierta."
            : "Juega alguna partida y sincroniza para seguir."}
        </Empty>
      )}

      <ul className="panel divide-y divide-line">
        {basics.open && <Row href={resumeHref(basics.open)} title="Sigue tu partida" detail={`${basics.open.title}, la dejaste a medias`} />}
        {rest.map((t) => <Row key={t.id} href={t.href} onClick={() => void enqueueLatest(username, 10)} title={t.title} detail={t.detail} />)}
        {lesson ? <Row href={`/academia/?leccion=${lesson.id}`} title={`Aprende jugando: ${lesson.name}`} detail="Tu próxima lección de la Academia" /> : <Row href="/academia/" title="Repasa la teoría" detail="Has completado todo el curso" />}
      </ul>

      <section>
        <div className="mb-1 flex items-center justify-between">
          <h2>Últimas partidas</h2>
          <Link href="/partidas/" className="-mr-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-accent">Ver todas</Link>
        </div>
        {basics.latest.length ? (
          <div className="panel divide-y divide-line">{basics.latest.map((g) => <GameRow key={g.id} game={g} />)}</div>
        ) : (
          <Empty title="Todavía no hay partidas">Sincroniza con Chess.com o <Link href="/partidas/" className="text-accent underline">importa un PGN</Link>.</Empty>
        )}
      </section>
      <QueueStrip />
    </div>
  );
}

function Row({ href, onClick, title, detail }: { href?: string; onClick?: () => void; title: string; detail: string }) {
  const body = (
    <>
      <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="line-clamp-2 text-sm text-soft">{detail}</span></span>
      <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />
    </>
  );
  const style = "flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-raised/60";
  return <li>{href ? <Link href={href} className={style}>{body}</Link> : <button className={style} onClick={onClick}>{body}</button>}</li>;
}

/** My rating, on the table: the first thing a player looks for. */
function Table({ username, lastSync, ratings }: { username: string; lastSync: number; ratings: Rating[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const r = ratings.find((x) => x.timeClass === chosen) ?? ratings[0];
  const name = (t: string) => TIME_CLASS[t] ?? t;
  return (
    <header className="wood wood-top pb-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="sr-only">Hoy</h1>
        <p className="flex items-center gap-2 font-serif text-xl font-semibold"><Logo className="h-6 w-6" /> EloUp</p>
        <div className="-mr-2 flex">
          <SyncButton username={username} compact />
          <Link href="/ajustes/" className="btn min-w-11 px-0 hover:bg-white/10 md:hidden" aria-label="Ajustes"><Icon name="settings" /></Link>
        </div>
      </div>
      {r ? (
        <div className="mt-3 flex items-end justify-between gap-5">
          <div className="shrink-0">
            <p className="num font-serif text-[3.625rem] font-semibold leading-none tracking-tight">{r.current}</p>
            <p className="num mt-2 text-sm text-wood-soft">{name(r.timeClass)}{r.change != null && `, ${r.change > 0 ? "+" : ""}${String(r.change).replace("-", "−")} este mes`}</p>
          </div>
          <Trend series={r.series} />
        </div>
      ) : (
        <p className="mt-6 font-serif text-2xl font-semibold">{username}</p>
      )}
      <div className="mt-3 flex min-h-6 flex-wrap items-center justify-between gap-x-4 text-sm text-wood-soft">
        {ratings.length > 1 && (
          <div className="-ml-2 flex" role="group" aria-label="Ritmo de juego">
            {ratings.slice(0, 3).map((x) => (
              <button key={x.timeClass} aria-pressed={x === r} onClick={() => setChosen(x.timeClass)} className="min-h-11 px-2 font-semibold underline-offset-8 aria-pressed:text-on-wood aria-pressed:underline">{name(x.timeClass)}</button>
            ))}
          </div>
        )}
        {lastSync > 0 && <p className="num">Al día {upToDate(lastSync)}</p>}
      </div>
    </header>
  );
}

function Trend({ series }: { series: number[] }) {
  if (series.length < 5) return null;
  const min = Math.min(...series), max = Math.max(...series);
  const x = (i: number) => (i / (series.length - 1)) * 100;
  const y = (v: number) => 95 - ((v - min) / (max - min || 1)) * 90;
  return (
    <div className="relative h-20 min-w-0 max-w-56 flex-1" role="img" aria-label={`Tus últimas ${series.length} partidas: entre ${min} y ${max}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <path d={series.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="absolute right-0 h-2.5 w-2.5 -translate-y-1/2 translate-x-1/2 rounded-full bg-wood-soft" style={{ top: `${y(series.at(-1)!)}%` }} />
    </div>
  );
}
