"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { db } from "@/lib/db";
import { evolutionOf, type Evolution as Data, type Period, type Shift } from "@/lib/evolution";
import { LESSONS } from "@/lib/lessons";
import { decimal, formatDate, Skeleton } from "./ui";

const METRICS = {
  accuracy: { label: "Precisión", unit: " %", better: "up" },
  serious: { label: "Errores graves", unit: " por partida", better: "down" },
  elo: { label: "Elo", unit: "", better: "up" },
} as const;
type Metric = keyof typeof METRICS;

/** My whole history, not only the latest games. */
export default function Evolution({ player, timeClass }: { player: string; timeClass: string }) {
  const games = useLiveQuery(
    async () => (await db.games.where({ player }).toArray()).filter((g) => !timeClass || g.timeClass === timeClass),
    [player, timeClass],
  );
  const data = useMemo(() => (games ? evolutionOf(games, !!timeClass) : null), [games, timeClass]);
  if (!data) return <Skeleton />;
  return (
    <section className="space-y-4">
      <div>
        <h2>Tu evolución</h2>
        <p className="num max-w-prose text-sm text-soft">
          {data.analysed} de {data.games} {data.games === 1 ? "partida analizada" : "partidas analizadas"}
          {data.first ? `, desde el ${formatDate(data.first)}.` : "."}
          {!timeClass && " Elige un ritmo arriba para comparar mejor y ver tu Elo."}
        </p>
      </div>
      <Chart periods={data.periods} withElo={!!timeClass} />
      {data.compare && <Compare c={data.compare} />}
    </section>
  );
}

function Chart({ periods, withElo }: { periods: Period[]; withElo: boolean }) {
  const [chosen, setMetric] = useState<Metric>("accuracy");
  const metric = chosen === "elo" && !withElo ? "accuracy" : chosen;
  const points = periods.flatMap((p) => (p[metric] == null ? [] : [{ from: p.from, label: p.label, value: p[metric]! }]));
  const { unit, label } = METRICS[metric];
  const values = points.map((p) => p.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const gap = (high - low || 1) * 0.15;
  const y = (v: number) => 100 - ((v - low + gap) / (high - low + 2 * gap || 1)) * 100;
  const start = points[0]?.from ?? 0;
  const span = (points.at(-1)?.from ?? 0) - start || 1;
  const x = (from: number) => ((from - start) / span) * 100;
  return (
    <div>
      <div className="flex border-b border-line" role="group" aria-label="Qué ver">
        {(Object.keys(METRICS) as Metric[]).filter((m) => m !== "elo" || withElo).map((m) => (
          <button key={m} className="tab" aria-pressed={m === metric} onClick={() => setMetric(m)}>{METRICS[m].label}</button>
        ))}
      </div>
      {points.length < 2 ? (
        <p className="py-4 text-sm text-soft">La línea aparecerá cuando haya partidas analizadas de dos épocas distintas.</p>
      ) : (
        <div className="mt-4">
          <div className="flex gap-2">
            <div className="num relative h-36 w-10 shrink-0 text-right text-xs text-soft">
              {[...new Set([high, low])].map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{decimal(v)}</span>)}
            </div>
            <div className="relative mr-2 h-36 min-w-0 flex-1" role="img" aria-label={`${label}: de ${decimal(values[0])}${unit} en ${points[0].label} a ${decimal(values.at(-1)!)}${unit} en ${points.at(-1)!.label}`}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                <path d="M0 100H100" className="stroke-line" vectorEffect="non-scaling-stroke" />
                <path d={points.map((p, i) => `${i ? "L" : "M"}${x(p.from)} ${y(p.value)}`).join("")} fill="none" className="stroke-accent" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {points.map((p) => (
                <span key={p.from} title={`${p.label}: ${decimal(p.value)}${unit}`} className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${x(p.from)}%`, top: `${y(p.value)}%` }} />
              ))}
            </div>
          </div>
          <div className="mt-1 flex justify-between pl-12 text-xs text-soft"><span>{points[0].label}</span><span>{points.at(-1)!.label}</span></div>
        </div>
      )}
      <details className="group mt-2">
        <summary className="fold text-sm font-semibold text-accent">Ver por épocas</summary>
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-soft">{["Desde", "Analizadas", "Precisión", "Errores"].map((h, i) => <th key={h} className={`px-2 py-2 font-medium first:pl-4 last:pr-4 ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody className="num divide-y divide-line">
              {[...periods].reverse().map((p) => (
                <tr key={p.from}>
                  <th scope="row" className="py-2.5 pl-4 pr-2 text-left font-medium">{p.label}</th>
                  <td className="px-2 py-2.5 text-right">{p.analysed} de {p.games}</td>
                  <td className="px-2 py-2.5 text-right">{p.accuracy == null ? "Pocas" : `${decimal(p.accuracy)} %`}</td>
                  <td className="py-2.5 pl-2 pr-4 text-right">{p.serious == null ? "" : decimal(p.serious)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

const WORD: Record<Shift["trend"], [string, string]> = { better: ["Mejor", "text-good"], worse: ["Peor", "text-blunder"], same: ["Igual", "text-soft"] };

/** My first games against the latest, and which errors changed. */
function Compare({ c }: { c: NonNullable<Data["compare"]> }) {
  const row = (name: string, from: number, to: number, unit = "") => (
    <li key={name} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2">
      <span className="font-medium">{name}</span>
      <span className="num shrink-0 text-sm">{decimal(from)}{unit} → <span className="font-semibold">{decimal(to)}{unit}</span></span>
    </li>
  );
  return (
    <div>
      <h3 className="font-semibold">Antes y ahora</h3>
      <p className="num max-w-prose text-sm text-soft">Tus {c.size} partidas analizadas más antiguas, frente a las {c.size} últimas.</p>
      <ul className="panel mt-2 divide-y divide-line">
        {row("Precisión", ...c.accuracy, " %")}
        {row("Errores graves por partida", ...c.serious)}
      </ul>
      {c.shifts.length > 0 && (
        <>
          <p className="mt-4 text-sm text-soft">Errores graves cada 10 partidas, por tipo</p>
          <ul className="panel mt-2 divide-y divide-line">
            {c.shifts.slice(0, 6).map((s) => (
              <li key={s.theme} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">{LESSONS[s.theme].name}</span>
                  <span className={`text-sm font-medium ${WORD[s.trend][1]}`}>{WORD[s.trend][0]}</span>
                </span>
                <span className="num shrink-0 text-sm">{decimal(s.before)} → <span className="font-semibold">{decimal(s.now)}</span></span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
