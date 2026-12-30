"use client";

import Link from "next/link";
import { useState } from "react";
import { figurine, lineToSan, turnOf } from "@/lib/chess";
import { db } from "@/lib/db";
import { isOpen, lineHref, resumeHref } from "@/lib/lines";
import type { Line } from "@/lib/types";
import { formatDate } from "./ui";

const RESULT = { win: "Ganaste", loss: "Perdiste", draw: "Tablas" };

export function lineState(l: Line): string {
  if (l.kind === "analysis") return "Variante de análisis";
  return l.ending ? RESULT[l.ending.result] : "A medias";
}

/** "12. ♗xf7+ ♔xf7 13. …" with real move numbers. */
export function lineText(l: Pick<Line, "fen" | "moves">, max = 6): string {
  const first = Number(l.fen.split(" ")[5]) || 1;
  const offset = turnOf(l.fen) === "w" ? 0 : 1;
  const text = lineToSan(l.fen, l.moves, max).map((san, i) => {
    const n = first + Math.floor((i + offset) / 2);
    const white = (i + offset) % 2 === 0;
    return `${white ? `${n}. ` : i === 0 ? `${n}… ` : ""}${figurine(san)}`;
  });
  return text.join(" ") + (l.moves.length > max ? " …" : "");
}

/** `onOpen` shows the line on the current board instead of leaving the page. */
export function LineRow({ line, active, titled, onOpen }: { line: Line; active?: boolean; titled?: boolean; onOpen?: () => void }) {
  const [asking, setAsking] = useState(false);
  const body = (
    <>
      {titled && <span className="block truncate font-medium">{line.title}</span>}
      <span className={`num block truncate text-sm ${titled ? "" : "font-medium"}`}>{lineText(line)}</span>
      <span className="num block truncate text-sm text-soft">{lineState(line)}, {line.moves.length} {line.moves.length === 1 ? "jugada" : "jugadas"}, {formatDate(line.updatedAt, false)}</span>
    </>
  );
  const style = `min-w-0 flex-1 px-4 py-2 text-left hover:bg-raised/60 ${active ? "bg-raised" : ""}`;
  return (
    <li>
      <div className="flex min-h-16 items-stretch">
        {onOpen ? <button className={style} onClick={onOpen} aria-pressed={active}>{body}</button> : <Link className={style} href={lineHref(line)}>{body}</Link>}
        {isOpen(line) && <Link className="btn px-3 text-accent" href={resumeHref(line)}>Seguir</Link>}
        <button className="btn px-3 text-soft hover:text-blunder" onClick={() => setAsking(!asking)} aria-expanded={asking} aria-label={`Borrar ${line.title}, ${lineText(line, 1)}`}>Borrar</button>
      </div>
      {asking && (
        <div className="flex items-center justify-between gap-2 bg-blunder/10 py-1 pl-4 pr-1 text-sm">
          <span>¿Borrarla? No se puede deshacer.</span>
          <span className="flex">
            <button className="btn px-3 text-blunder" onClick={() => void db.lines.delete(line.id)}>Borrar</button>
            <button className="btn px-3" onClick={() => setAsking(false)}>Conservar</button>
          </span>
        </div>
      )}
    </li>
  );
}
