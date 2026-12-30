"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useReviewed, useSettings } from "@/components/hooks";
import { Icon, Logo } from "@/components/icons";
import Install from "@/components/Install";
import SyncButton, { syncLabel, useSync } from "@/components/SyncButton";
import { Empty, ErrorNote, formatDate, GameRow, Skeleton } from "@/components/ui";
import { buildReport, planToday } from "@/lib/coach";
import { RELEASES, VERSION } from "@/lib/changelog";
import { db, saveSettings } from "@/lib/db";
import { isOpen, linesOf, resumeHref } from "@/lib/lines";
import { dueExercises } from "@/lib/exercises";
import { enqueueLatest } from "@/lib/queue";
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
    <div className="mx-auto max-w-md pt-[6vh]">
      <Logo className="h-14 w-14" />
      <h1 className="mt-5 text-3xl">Aprende de tus propias partidas</h1>
      <p className="mt-3 text-soft">
        EloUp descarga tus partidas públicas de Chess.com, encuentra los errores que más repites y te entrena para dejar de cometerlos.
      </p>
      <form onSubmit={start} className="mt-6 space-y-3">
        <label className="block text-sm font-semibold" htmlFor="user">Tu usuario de Chess.com</label>
        <input id="user" className="field" value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={running} required />
        <button className="btn-primary w-full" disabled={running || !name.trim()}>{running ? syncLabel(progress) : "Descargar mis partidas"}</button>
        {error && <ErrorNote>{error}</ErrorNote>}
      </form>
      <p className="mb-6 mt-4 text-sm text-soft">Sin contraseña. Todo se guarda y se analiza en este dispositivo.</p>
      <Install />
    </div>
  );
}

/** "a las 21:05" today, "el 30 dic" before. */
function upToDate(ms: number): string {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString() ? `a las ${d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}` : `el ${formatDate(ms, false)}`;
}

function Today({ username, lastSync, news }: { username: string; lastSync: number; news: boolean }) {
  const data = useReviewed(username);
  const basics = useLiveQuery(async () => ({
    latest: await db.games.where("[player+playedAt]").between([username, 0], [username, Infinity]).reverse().limit(6).toArray(),
    pending: await db.games.where({ player: username, status: "new" }).count(),
    queued: await db.games.where({ player: username, status: "queued" }).count(),
    open: (await linesOf(username)).find(isOpen) ?? null,
    due: (await dueExercises(username)).length,
  }), [username]);
  const sync = useSync();
  const report = useMemo(() => (data ? buildReport(data.reviewed, data.attempts) : null), [data]);
  if (!basics || !report) return <Skeleton className="h-96" />;

  const lastLoss = data!.reviewed.slice(0, 10).find((r) => r.game.outcome === "loss")?.game ?? null;
  const loading = sync.running && !basics.latest.length;
  const tasks = planToday({ due: basics.due, pending: basics.queued ? 0 : basics.pending, lastLoss, top: report.weaknesses[0] ?? null });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1>Hoy</h1>
          <p className="text-sm text-soft">{username}{lastSync > 0 && `, al día ${upToDate(lastSync)}`}</p>
        </div>
        <div className="flex items-start gap-2">
          <SyncButton username={username} />
          <Link href="/ajustes/" className="btn-plain min-w-11 px-0 md:hidden" aria-label="Ajustes"><Icon name="settings" /></Link>
        </div>
      </header>

      {news && (
        <Link href="/novedades/" className="flex min-h-11 items-center justify-between gap-3 text-sm">
          <span><span className="font-semibold">Novedades de la versión {VERSION}: </span>{RELEASES[0].title.toLowerCase()}</span>
          <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />
        </Link>
      )}

      {basics.open && (
        <Link href={resumeHref(basics.open)} className="panel flex items-center gap-4 px-4 py-4 hover:bg-raised/60">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent text-on-accent"><Icon name="play" /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">Sigue tu partida</span><span className="block truncate text-sm text-soft">{basics.open.title}, la dejaste a medias</span></span>
          <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />
        </Link>
      )}

      <section aria-label="Plan de hoy">
        {tasks.length ? (
          <ul className="panel divide-y divide-line overflow-hidden">
            {tasks.map((t, i) => {
              const body = (
                <>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${i === 0 ? "bg-accent text-on-accent" : "bg-raised text-ink"}`}>
                    <Icon name={{ practice: "train", review: "games", weakness: "coach", analyze: "play", sync: "sync" }[t.id] as "train"} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t.title}</span>
                    <span className="block text-sm text-soft">{t.detail}</span>
                  </span>
                  <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />
                </>
              );
              const style = "flex w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-raised/60";
              return (
                <li key={t.id}>
                  {t.href ? <Link href={t.href} className={style}>{body}</Link> : <button className={style} onClick={() => void enqueueLatest(username, 10)}>{body}</button>}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title={basics.queued || loading ? "Preparando tu plan" : "Todo al día"}>
            {basics.queued || loading
              ? "Tu plan aparecerá en cuanto termine el análisis de la primera partida. Mantén la app abierta."
              : "Juega alguna partida y sincroniza para seguir."}
          </Empty>
        )}
      </section>

      <Link href="/academia/" className="panel flex items-center gap-4 px-4 py-4 hover:bg-raised/60">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-raised"><Icon name="academy" /></span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">Aprende teoría</span><span className="block text-sm text-soft">Aperturas, tácticas, mates y finales</span></span>
        <Icon name="next" className="h-5 w-5 shrink-0 text-soft" />
      </Link>

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2>Últimas partidas</h2>
          <Link href="/partidas/" className="text-sm text-accent">Ver todas</Link>
        </div>
        {basics.latest.length ? (
          <div className="panel divide-y divide-line overflow-hidden">{basics.latest.map((g) => <GameRow key={g.id} game={g} />)}</div>
        ) : (
          <Empty title="Todavía no hay partidas">Sincroniza con Chess.com o <Link href="/partidas/" className="text-accent underline">importa un PGN</Link>.</Empty>
        )}
      </section>
    </div>
  );
}
