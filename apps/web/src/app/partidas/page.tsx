"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useMemo, useState } from "react";
import { LineRow } from "@/components/Lines";
import { linesOf } from "@/lib/lines";
import { useSettings } from "@/components/hooks";
import { Empty, ErrorNote, GameRow, Skeleton, TIME_CLASS } from "@/components/ui";
import { db } from "@/lib/db";
import { family, loadBook } from "@/lib/openings";
import { parseImport } from "@/lib/pgn";
import { enqueue } from "@/lib/queue";
import { insertNew } from "@/lib/sync";
import { EMPTY_FILTERS, matches, type Filters } from "@/lib/filters";

const PAGE = 50;
const BATCH = 20;

const VIEWS = { "": "Jugadas", guardadas: "Guardadas" };

export default function Page() {
  return <Suspense fallback={<Skeleton className="h-96" />}><Views /></Suspense>;
}

function Views() {
  const saved = useSearchParams().get("ver") === "guardadas";
  return (
    <div className="space-y-4">
      <nav aria-label="Tipo de partidas" className="flex rounded-lg bg-raised p-1">
        {Object.entries(VIEWS).map(([key, label]) => (
          <Link key={key} href={key ? `/partidas/?ver=${key}` : "/partidas/"} replace scroll={false} aria-current={saved === !!key ? "page" : undefined} className={`grid min-h-11 flex-1 place-items-center rounded-md px-2 text-sm font-medium ${saved === !!key ? "bg-surface text-ink shadow-sm" : "text-soft hover:text-ink"}`}>{label}</Link>
        ))}
      </nav>
      {saved ? <SavedLines /> : <Games />}
    </div>
  );
}

function SavedLines() {
  const player = useSettings()?.username;
  const lines = useLiveQuery(async () => (player === undefined ? undefined : linesOf(player)), [player]);
  if (!lines) return <Skeleton className="h-96" />;
  return (
    <div className="space-y-4">
      <h1>Guardadas</h1>
      {lines.length ? (
        <ul className="panel divide-y divide-line overflow-hidden">{lines.map((l) => <LineRow key={l.id} line={l} titled />)}</ul>
      ) : (
        <Empty title="Todavía no has guardado ninguna">Aquí aparecen las partidas que juegas contra el motor y las variantes que guardas al repasar.</Empty>
      )}
    </div>
  );
}

function Games() {
  const settings = useSettings();
  const player = settings?.username;
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [limit, setLimit] = useState(PAGE);
  const [importing, setImporting] = useState(false);
  const deferred = useDeferredValue(filters);

  const games = useLiveQuery(async () => {
    if (player === undefined) return undefined;
    return db.games.where("[player+playedAt]").between([player, 0], [player, Infinity]).reverse().toArray();
  }, [player]);

  const options = useMemo(() => {
    const count = (key: (g: NonNullable<typeof games>[number]) => string | null) => {
      const m = new Map<string, number>();
      for (const g of games ?? []) {
        const k = key(g);
        if (k) m.set(k, (m.get(k) ?? 0) + 1);
      }
      return [...m].sort((a, b) => b[1] - a[1]);
    };
    return { openings: count((g) => g.opening && family(g.opening)), times: count((g) => g.timeClass) };
  }, [games]);
  const found = useMemo(() => (games ?? []).filter((g) => matches(g, deferred)), [games, deferred]);

  if (!settings || !games) return <Skeleton className="h-96" />;
  const set = (patch: Partial<Filters>) => {
    setFilters({ ...filters, ...patch });
    setLimit(PAGE);
  };
  const filtered = Object.values(filters).some(Boolean);
  const todo = found.filter((g) => g.status === "new" || g.status === "error").slice(0, BATCH);

  const select = (key: keyof Filters, label: string, rows: [string, string][]) => (
    <label className="block text-sm">
      <span className="mb-1 block text-soft">{label}</span>
      <select className="field" value={filters[key]} onChange={(e) => set({ [key]: e.target.value })}>
        <option value="">Todas</option>
        {rows.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1>Partidas</h1>
        <div className="flex gap-2">
          <Link href="/tablero/" className="btn-plain md:hidden">Tablero</Link>
          <button className="btn-plain" onClick={() => setImporting(!importing)} aria-expanded={importing}>Importar PGN</button>
        </div>
      </header>
      {importing && <Import player={settings.username} onDone={() => setImporting(false)} />}

      <div className="space-y-3">
        <input className="field" type="search" placeholder="Buscar rival" aria-label="Buscar rival" value={filters.opponent} onChange={(e) => set({ opponent: e.target.value })} />
        <details className="group">
          <summary className="btn cursor-pointer list-none px-0 text-accent [&::-webkit-details-marker]:hidden">Más filtros</summary>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
            {select("outcome", "Resultado", [["win", "Victorias"], ["loss", "Derrotas"], ["draw", "Tablas"]])}
            {select("color", "Color", [["w", "Con blancas"], ["b", "Con negras"]])}
            {select("timeClass", "Ritmo", options.times.map(([v, n]) => [v, `${TIME_CLASS[v] ?? v} (${n})`]))}
            {select("opening", "Apertura", options.openings.map(([v, n]) => [v, `${v} (${n})`]))}
            {select("state", "Análisis", [["done", "Analizadas"], ["new", "Sin analizar"], ["error", "Con fallo"]])}
            <label className="block text-sm"><span className="mb-1 block text-soft">Desde</span><input type="date" className="field" value={filters.from} onChange={(e) => set({ from: e.target.value })} /></label>
            <label className="block text-sm"><span className="mb-1 block text-soft">Hasta</span><input type="date" className="field" value={filters.to} onChange={(e) => set({ to: e.target.value })} /></label>
          </div>
        </details>
      </div>

      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 text-sm">
        <p className="num text-soft">
          {found.length} {found.length === 1 ? "partida" : "partidas"}
          {filtered && <button className="ml-3 py-2 text-accent" onClick={() => set(EMPTY_FILTERS)}>Quitar filtros</button>}
        </p>
        {todo.length > 0 && (
          <button className="btn-plain" onClick={() => void enqueue(todo.map((g) => g.id))}>
            Analizar {todo.length === 1 ? "la pendiente" : `${todo.length} pendientes`}
          </button>
        )}
      </div>

      {found.length ? (
        <>
          <div className="panel divide-y divide-line overflow-hidden">{found.slice(0, limit).map((g) => <GameRow key={g.id} game={g} />)}</div>
          {found.length > limit && <button className="btn-plain w-full" onClick={() => setLimit(limit + PAGE)}>Mostrar más</button>}
        </>
      ) : (
        <Empty title={games.length ? "Ninguna partida coincide" : "Todavía no hay partidas"}>
          {games.length ? "Prueba con menos filtros." : "Sincroniza con Chess.com desde Hoy, o importa un PGN."}
        </Empty>
      )}
    </div>
  );
}

function Import({ player, onDone }: { player: string; onDone: () => void }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState<{ text: string; errors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      const { games, errors } = parseImport(text, player, await loadBook());
      const added = await insertNew(games);
      const known = games.length - added;
      setNote({ text: `${added} añadidas${known ? `, ${known} ya estaban` : ""}.`, errors });
      if (!errors.length && added) setText("");
    } catch (e) {
      setNote({ text: "", errors: [e instanceof Error ? e.message : String(e)] });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel space-y-3 p-4">
      <label className="block text-sm font-semibold" htmlFor="pgn">Pega una o varias partidas en PGN</label>
      <textarea id="pgn" className="field min-h-32 py-2 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} />
      <input type="file" accept=".pgn,text/plain" aria-label="Abrir archivo PGN" className="block w-full text-sm" onChange={async (e) => setText((await e.target.files?.[0]?.text()) ?? "")} />
      {note && (
        <div className="space-y-2 text-sm" role="status">
          {note.text && <p>{note.text}</p>}
          {note.errors.length > 0 && <ErrorNote>{note.errors.slice(0, 5).join(" · ")}</ErrorNote>}
        </div>
      )}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={!text.trim() || busy} onClick={() => void run()}>Importar</button>
        <button className="btn-plain" onClick={onDone}>Cerrar</button>
      </div>
    </section>
  );
}
