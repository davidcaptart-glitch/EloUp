import { countQualities, QUALITIES, QUALITY, type Quality } from "@/lib/quality";
import type { Color } from "@/lib/types";

export function QualityMark({ quality, className = "h-5 w-5 text-[10px]" }: { quality: Quality; className?: string }) {
  const q = QUALITY[quality];
  return (
    <span className={`inline-grid shrink-0 place-items-center rounded-full font-bold leading-none text-white ${className}`} style={{ background: q.color }} aria-hidden="true">
      {q.mark}
    </span>
  );
}

/** How many moves of each kind both players made. Tapping a number walks through them. */
export function QualityTable({ grades, me, ply, onSeek }: { grades: Quality[]; me: Color; ply: number; onSeek: (ply: number) => void }) {
  const rival = me === "w" ? "b" : "w";
  const mine = countQualities(grades, me);
  const theirs = countQualities(grades, rival);
  const next = (q: Quality, color: Color) => {
    const all = grades.flatMap((g, i) => (g === q && (i % 2 === 0) === (color === "w") ? [i] : []));
    onSeek(all.find((i) => i > ply) ?? all[0]);
  };
  const cell = (q: Quality, color: Color, n = 0) => (
    <button
      className="num min-h-10 w-14 rounded-md font-semibold hover:bg-raised disabled:font-normal disabled:text-soft disabled:hover:bg-transparent"
      disabled={!n}
      onClick={() => next(q, color)}
      aria-label={`${QUALITY[q].plural}, ${color === me ? "tuyas" : "del rival"}: ${n}`}
    >
      {n}
    </button>
  );
  return (
    <section className="panel p-4">
      <div className="flex items-center text-sm">
        <h2 className="flex-1">Tipos de jugada</h2>
        <span className="w-14 text-center text-soft">Tú</span>
        <span className="w-14 text-center text-soft">Rival</span>
      </div>
      <ul className="mt-1 text-sm">
        {QUALITIES.filter((q) => mine[q] || theirs[q]).map((q) => (
          <li key={q} className="flex items-center gap-2">
            <QualityMark quality={q} />
            <span className="flex-1">{QUALITY[q].plural}</span>
            {cell(q, me, mine[q])}
            {cell(q, rival, theirs[q])}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-soft">Toca un número para ver esas jugadas.</p>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-2 text-accent">Qué significa cada tipo</summary>
        <dl className="space-y-2 pt-1">
          {QUALITIES.map((q) => (
            <div key={q} className="flex gap-2">
              <QualityMark quality={q} />
              <div><dt className="inline font-semibold">{QUALITY[q].label}. </dt><dd className="inline text-soft">{QUALITY[q].meaning}</dd></div>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
