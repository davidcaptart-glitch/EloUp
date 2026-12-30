import Link from "next/link";
import { opponentOf } from "@/lib/coach";
import { spanish } from "@/lib/openings";
import type { Game, Outcome, Severity } from "@/lib/types";

export const TIME_CLASS: Record<string, string> = {
  bullet: "Bala", blitz: "Blitz", rapid: "Rápida", daily: "Diaria", other: "Otro ritmo",
};

export const SEVERITY: Record<Severity, { label: string; mark: string; text: string; bg: string }> = {
  good: { label: "Buena", mark: "", text: "text-ink", bg: "bg-good" },
  inaccuracy: { label: "Imprecisión", mark: "?!", text: "text-inaccuracy", bg: "bg-inaccuracy" },
  mistake: { label: "Error", mark: "?", text: "text-mistake", bg: "bg-mistake" },
  blunder: { label: "Error grave", mark: "??", text: "text-blunder", bg: "bg-blunder" },
};

export function formatDate(ms: number, year = true): string {
  if (!ms) return "Sin fecha";
  return new Date(ms).toLocaleDateString("es", { day: "numeric", month: "short", year: year ? "numeric" : undefined });
}

/** 88.2 → "88,2" */
export const decimal = (x: number) => String(x).replace(".", ",");

/** The score as written on a scoresheet: 1, ½ or 0. */
export function Result({ outcome }: { outcome: Outcome | null }) {
  const view = {
    win: { mark: "1", label: "Victoria", style: "text-good" },
    draw: { mark: "½", label: "Tablas", style: "text-soft" },
    loss: { mark: "0", label: "Derrota", style: "text-blunder" },
  };
  const v = outcome ? view[outcome] : { mark: "–", label: "Sin resultado", style: "text-soft" };
  return (
    <span className={`num grid h-8 w-6 shrink-0 place-items-center font-serif text-xl font-semibold ${v.style}`} title={v.label}>
      <span aria-hidden="true">{v.mark}</span>
      <span className="sr-only">{v.label}</span>
    </span>
  );
}

const errors = (n: number) => (n ? `${n} ${n === 1 ? "error" : "errores"}` : "sin errores");

export function GameRow({ game }: { game: Game }) {
  const s = game.summary;
  const rating = game.myColor === "b" ? game.whiteElo : game.blackElo;
  return (
    <Link href={`/partida/?id=${encodeURIComponent(game.id)}`} className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors hover:bg-raised/60">
      <Result outcome={game.outcome} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {game.myColor ? opponentOf(game) : `${game.white} – ${game.black}`}
          {rating && <span className="num ml-1.5 text-sm font-normal text-soft">{rating}</span>}
        </span>
        <span className="block truncate text-sm text-soft">
          {formatDate(game.playedAt, false)}, {(TIME_CLASS[game.timeClass] ?? game.timeClass).toLowerCase()}
          {game.opening && `, ${spanish(game.opening)}`}
        </span>
      </span>
      <span className="shrink-0 text-right text-sm">
        {s ? (
          <>
            <span className="num block font-semibold">{Math.round(s.accuracy)} %</span>
            <span className="num block text-soft">{errors(s.blunders + s.mistakes)}</span>
          </>
        ) : (
          <span className={game.status === "error" ? "text-blunder" : "text-soft"}>
            {{ new: "Sin analizar", queued: "En cola", error: "Falló", unsupported: "Variante", done: "Analizada" }[game.status]}
          </span>
        )}
      </span>
    </Link>
  );
}

export function Skeleton({ className = "h-40" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-raised/60 ${className}`} aria-label="Cargando" role="status" />;
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="panel px-4 py-8">
      <p className="font-serif text-lg font-semibold">{title}</p>
      <div className="mt-1 max-w-prose text-soft">{children}</div>
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded bg-blunder/10 px-4 py-3 text-sm text-blunder">
      {children}
    </p>
  );
}
