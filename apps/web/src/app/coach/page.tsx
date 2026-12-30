"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useConcepts, useReviewed, useSettings } from "@/components/hooks";
import { Empty, formatDate, Skeleton, TIME_CLASS } from "@/components/ui";
import { buildReport, MIN_GAMES, type Report, type Weakness } from "@/lib/coach";
import { spanish } from "@/lib/openings";
import { LESSON_FOR } from "@/lib/academy";
import { CONCEPT, type Tally } from "@/lib/detect";
import { LESSONS } from "@/lib/lessons";

const PHASE = { opening: "Apertura", middlegame: "Medio juego", endgame: "Final" };

export default function Coach() {
  const settings = useSettings();
  const [timeClass, setTimeClass] = useState("");
  const data = useReviewed(settings?.username, timeClass);
  const concepts = useConcepts(data?.reviewed);
  const report = useMemo(() => (data ? buildReport(data.reviewed, data.attempts) : null), [data]);

  useEffect(() => {
    // The target only exists once the report is ready.
    if (report && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [!!report]); // eslint-disable-line react-hooks/exhaustive-deps

  if (settings && !settings.username) return <Empty title="Aún no te conozco"><Link href="/" className="text-accent underline">Conecta tu usuario de Chess.com</Link> para empezar.</Empty>;
  if (!report) return <Skeleton className="h-96" />;
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Coach</h1>
          <p className="text-sm text-soft">
            {report.games ? `Según tus últimas ${report.games} partidas analizadas` : "Sin partidas analizadas"}
          </p>
        </div>
        <select className="field w-auto" aria-label="Ritmo" value={timeClass} onChange={(e) => setTimeClass(e.target.value)}>
          <option value="">Todos los ritmos</option>
          {["bullet", "blitz", "rapid", "daily"].map((t) => <option key={t} value={t}>{TIME_CLASS[t]}</option>)}
        </select>
      </header>
      {!report.games ? (
        <Empty title="Necesito ver tus partidas">Analiza algunas desde <Link href="/partidas/" className="text-accent underline">Partidas</Link> y aquí verás qué errores repites y cómo corregirlos.</Empty>
      ) : (
        <>
          {report.provisional && <p className="rounded bg-raised px-4 py-3 text-sm">Diagnóstico provisional: con {MIN_GAMES} partidas analizadas será más fiable.</p>}
          <Weaknesses rows={report.weaknesses} />
          {concepts && <Concepts rows={concepts.rows} left={concepts.left} />}
          <Habits report={report} />
          <Progress report={report} />
          <Tables report={report} />
        </>
      )}
    </div>
  );
}

function Weaknesses({ rows }: { rows: Weakness[] }) {
  if (!rows.length) return <Empty title="Sin errores graves">No he encontrado errores que se repitan. Analiza más partidas para afinar.</Empty>;
  const [top, ...rest] = rows;
  return (
    <section className="space-y-3">
      <h2>Lo que más te cuesta</h2>
      <div className="panel divide-y divide-line">
        <WeaknessCard w={top} open />
        {rest.slice(0, 5).map((w) => <WeaknessCard key={w.theme} w={w} />)}
      </div>
    </section>
  );
}

function WeaknessCard({ w, open }: { w: Weakness; open?: boolean }) {
  const lesson = LESSONS[w.theme];
  const trend = w.trend && { better: ["Mejorando", "text-good"], worse: ["A peor", "text-blunder"], same: ["Estable", "text-soft"] }[w.trend];
  return (
    <details id={w.theme} open={open} className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{lesson.name}</span>
          <span className="num block text-sm text-soft">
            {w.errors} {w.errors === 1 ? "error" : "errores"} en {w.games} {w.games === 1 ? "partida" : "partidas"}
            {trend && <span className={`ml-2 font-medium ${trend[1]}`}>{trend[0]}</span>}
          </span>
        </span>
        <span className="text-sm text-accent group-open:hidden">Ver</span>
      </summary>
      <div className="space-y-4 px-4 pb-4">
        <p className="max-w-prose">{lesson.problem} Cada vez te cuesta de media <span className="num font-semibold">{Math.round(w.avgLoss)} puntos</span> de tus opciones de ganar.</p>
        <p className="max-w-prose border-y border-line py-3"><span className="font-semibold">El truco: </span>{lesson.trick}</p>
        <div>
          <h3 className="text-sm font-semibold">Antes de mover</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{lesson.steps.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">En tus partidas</h3>
          <ul className="-mx-2 mt-1">
            {w.examples.map((e) => (
              <li key={e.gameId}>
                <Link href={`/partida/?id=${encodeURIComponent(e.gameId)}&jugada=${e.ply}`} className="flex min-h-11 items-center justify-between gap-3 rounded px-2 py-1.5 text-sm hover:bg-raised">
                  <span className="truncate">Jugada {Math.floor(e.ply / 2) + 1} contra {e.opponent}</span>
                  <span className="shrink-0 text-soft">{formatDate(e.playedAt, false)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/entrenar/?sesion=${w.theme}`} className="btn-primary">Entrenar esto</Link>
          <Link href={`/academia/?leccion=${LESSON_FOR[w.theme]}`} className="btn-plain">Ver la teoría</Link>
          {w.practice.total > 0 && <span className="num text-sm text-soft">Últimos ejercicios: {w.practice.solved} de {w.practice.total}</span>}
        </div>
      </div>
    </details>
  );
}

const FIRST_ROWS = 5;

/** What I use, what I miss and what I give away, by concept. */
function Concepts({ rows, left }: { rows: Tally[]; left: number }) {
  const [all, setAll] = useState(false);
  if (!rows.length && !left) return null;
  return (
    <section>
      <h2>Conceptos en tus partidas</h2>
      <p className="max-w-prose text-sm text-soft">{left ? `Leyendo tus partidas: ${left === 1 ? "queda una" : `quedan ${left}`}.` : "Solo cuento lo que se puede demostrar en el tablero."}</p>
      {rows.length > 0 && (
        <div className="panel mt-3 divide-y divide-line">
          {rows.slice(0, all ? undefined : FIRST_ROWS).map((r) => (
            <details key={r.id} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{CONCEPT[r.id].name}</span>
                  <span className="num block text-sm text-soft">{[[r.used, "a tu favor"], [r.missed, r.missed === 1 ? "que se te escapó" : "que se te escaparon"], [r.allowed, "para el rival"]].filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(", ")}</span>
                </span>
                <span className="text-sm text-accent group-open:hidden">Ver</span>
              </summary>
              <div className="px-4 pb-4 text-sm">
                {r.examples.slice(0, 3).map((e) => (
                  <Link key={`${e.gameId}${e.ply}${e.what}`} href={`/partida/?id=${encodeURIComponent(e.gameId)}&jugada=${e.ply}`} className="flex min-h-11 items-center">
                    Jugada {Math.floor(e.ply / 2) + 1}: {e.what === "missed" ? "se te escapó" : "la tuvo el rival"}
                  </Link>
                ))}
                <Link href={`/academia/?leccion=${CONCEPT[r.id].lesson}`} className="btn-plain mt-2">Ver la lección</Link>
              </div>
            </details>
          ))}
          {rows.length > FIRST_ROWS && !all && <button className="min-h-11 w-full px-4 text-left text-sm font-semibold text-accent" onClick={() => setAll(true)}>Ver los {rows.length} conceptos</button>}
        </div>
      )}
    </section>
  );
}

/** Findings that need no board: clock and conversion. */
function Habits({ report: { clock, winning } }: { report: Report }) {
  const notes: { title: string; text: string; links?: Report["winning"]["missed"] }[] = [];
  if (clock && clock.rushed.total >= 5 && clock.rushed.errors / clock.rushed.total >= 0.2) {
    notes.push({ title: "Juegas demasiado rápido", text: `${clock.rushed.errors} de tus ${clock.rushed.total} errores graves después de la apertura los jugaste en 3 segundos o menos con tiempo de sobra. Antes de mover, mira los jaques y las capturas del rival.` });
  }
  if (clock?.pressure && clock.pressure.rate >= clock.pressure.normalRate * 1.5) {
    notes.push({ title: "Los apuros de tiempo te cuestan", text: `Con el reloj casi agotado fallas gravemente en el ${clock.pressure.rate} % de las jugadas, frente al ${clock.pressure.normalRate} % con tiempo normal. Gasta menos en la apertura.` });
  }
  if (winning.missed.length) {
    notes.push({ title: "Ventajas que se escapan", text: `Tuviste al menos un 85 % de opciones de ganar en ${winning.reached} partidas y ${winning.missed.length === 1 ? "una no la ganaste" : `${winning.missed.length} no las ganaste`}. Con ventaja, cambia piezas y para primero las amenazas del rival.`, links: winning.missed.slice(0, 3) });
  }
  if (!notes.length) return null;
  return (
    <section className="space-y-3">
      <h2>Tus hábitos</h2>
      <div className="panel divide-y divide-line">
        {notes.map((n) => (
          <div key={n.title} className="p-4">
            <h3 className="font-semibold">{n.title}</h3>
            <p className="mt-1 max-w-prose text-sm">{n.text}</p>
            {n.links && (
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
                {n.links.map((l) => <Link key={l.gameId} className="py-1.5 text-accent" href={`/partida/?id=${encodeURIComponent(l.gameId)}&jugada=${l.ply}`}>Contra {l.opponent}</Link>)}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Progress({ report }: { report: Report }) {
  const rows = report.history;
  if (rows.length < 5) return null;
  const window = Math.min(10, Math.ceil(rows.length / 3));
  // A moving average: single games jump too much to show a trend.
  const line = rows.map((_, i) => {
    const part = rows.slice(Math.max(0, i - window + 1), i + 1);
    return part.reduce((t, r) => t + r.accuracy, 0) / part.length;
  });
  const min = Math.floor(Math.min(...rows.map((r) => r.accuracy)) / 10) * 10;
  const y = (v: number) => 100 - ((v - min) / (100 - min)) * 100;
  const x = (i: number) => (i / (rows.length - 1)) * 100;
  return (
    <section>
      <h2>Tu precisión</h2>
      <p className="text-sm text-soft">Media de {report.accuracy} %. Cada punto es una partida; la línea, la media de {window}.</p>
      <div className="mt-3 flex gap-2">
        <div className="num flex h-36 flex-col justify-between text-xs text-soft"><span>100</span><span>{min}</span></div>
        <div className="relative h-36 flex-1" role="img" aria-label={`Precisión media: de ${Math.round(line[0])} % a ${Math.round(line.at(-1)!)} %`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <path d={`M0 0H100M0 100H100`} className="stroke-line" vectorEffect="non-scaling-stroke" />
            <path d={line.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join("")} fill="none" className="stroke-accent" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {rows.map((r, i) => (
            <span key={r.gameId} title={`${formatDate(r.playedAt)}: ${r.accuracy} %`} className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-soft/60" style={{ left: `${x(i)}%`, top: `${y(r.accuracy)}%` }} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Tables({ report }: { report: Report }) {
  const cell = "num px-4 py-2.5 text-right";
  const table = (title: string, head: string[], rows: { key: string; cells: (string | number)[] }[]) =>
    rows.length > 0 && (
      <section className="min-w-0">
        <h2 className="mb-2">{title}</h2>
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-soft">{head.map((h, i) => <th key={h} className={`px-4 py-2 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => <tr key={r.key}>{r.cells.map((c, i) => (i ? <td key={i} className={cell}>{c}</td> : <th key={i} scope="row" className="px-4 py-2.5 text-left font-medium">{c}</th>))}</tr>)}
            </tbody>
          </table>
        </div>
      </section>
    );
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {table("Por fase", ["Fase", "Precisión", "Jugadas"], report.phases.map((p) => ({ key: p.phase, cells: [PHASE[p.phase], `${p.accuracy} %`, p.moves] })))}
      {table("Por color", ["Color", "Precisión", "Puntos", "Partidas"], report.colors.map((c) => ({ key: c.key, cells: [c.key === "w" ? "Blancas" : "Negras", `${c.accuracy} %`, `${c.points} %`, c.games] })))}
      <div className="min-w-0 lg:col-span-2">
        {table("Por apertura", ["Apertura", "Precisión", "Puntos", "Partidas"], report.openings.slice(0, 12).map((o) => ({ key: o.key, cells: [`${spanish(o.key.slice(2))} (${o.key[0] === "w" ? "blancas" : "negras"})`, `${o.accuracy} %`, `${o.points} %`, o.games] })))}
      </div>
    </div>
  );
}
