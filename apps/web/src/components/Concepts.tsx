"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { figurine, moveNumber } from "@/lib/chess";
import { CONCEPT, describe, hitsOf, isPawnConcept, lineText, type Concept, type Turn } from "@/lib/detect";
import type { Color, MoveAnalysis } from "@/lib/types";
import type { MainMove } from "./useExplorer";

/** At most two ideas per move: more would hide the one that matters. */
const SHOWN = 2;

interface Row { key: string; title: string; text: string; concept: Concept; from: number; line?: string }

/** What a move does, what it misses and what it lets the other player do. */
export function MoveConcepts({ turn, ply, main, me, onShow }: { turn: Turn; ply: number; main: MainMove[]; me: Color | null; onShow: (from: number, line: string[]) => void }) {
  const color: Color = ply % 2 ? "b" : "w";
  const mine = me === color;
  const rows: Row[] = turn.did.slice(0, SHOWN).map((c) => ({
    key: `did-${c.id}`, title: `${CONCEPT[c.id].name}${isPawnConcept(c) && c.by !== color ? (mine ? " del rival" : me ? " tuyo" : " del otro bando") : ""}`, text: describe(c), concept: c, from: ply - 1,
  }));
  if (turn.missed) {
    rows.push({ key: "missed", title: `${mine ? "Se te escapó" : "Se le escapó"}: ${lower(turn.missed)}`, text: describe(turn.missed), concept: turn.missed, from: ply - 1, line: lineText(main[ply].before, turn.missed) });
  }
  if (turn.allowed) {
    const answer = { used: mine ? "Tu rival lo aprovechó." : me ? "Lo aprovechaste." : "El rival lo aprovechó.", missed: mine ? "Tu rival no lo vio." : me ? "No lo viste." : "El rival no lo vio.", other: mine ? "Tu rival jugó algo igual de bueno." : me ? "Jugaste algo igual de bueno." : "El rival jugó algo igual de bueno." };
    rows.push({ key: "allowed", title: `${mine || !me ? "Permite" : "Te permite"}: ${lower(turn.allowed)}`, text: `${describe(turn.allowed)}${turn.answer ? ` ${answer[turn.answer]}` : ""}`, concept: turn.allowed, from: ply, line: lineText(main[ply].after, turn.allowed) });
  }
  if (!rows.length) return null;
  return (
    <ul className="divide-y divide-line border-y border-line" aria-label="Conceptos de esta jugada">
      {rows.map((r) => (
        <li key={r.key} className="py-3">
          <h3 className="font-semibold">{r.title}</h3>
          <p className="text-sm">{r.text}</p>
          {r.line && <p className="num mt-0.5 text-sm text-soft">{r.line}</p>}
          <p className="flex flex-wrap gap-x-5 text-sm">
            <Link className="inline-flex min-h-11 items-center font-semibold text-accent" href={`/academia/?leccion=${CONCEPT[r.concept.id].lesson}`}>Ver la lección</Link>
            {(r.line || r.concept.line.length > 1) && <button className="min-h-11 font-semibold text-accent" onClick={() => onShow(r.from, r.concept.line)}>Verlo en el tablero</button>}
          </p>
        </li>
      ))}
    </ul>
  );
}

const lower = (c: Concept) => { const n = CONCEPT[c.id].name; return n[0].toLowerCase() + n.slice(1); };

/** The ideas of the whole game, one player at a time. */
export function GameConcepts({ turns, moves, me, rival, onSeek }: { turns: Turn[]; moves: MoveAnalysis[]; me: Color; rival: string; onSeek: (ply: number) => void }) {
  const [side, setSide] = useState<Color>(me);
  const rows = hitsOf(turns).filter((h) => (h.ply % 2 ? "b" : "w") === side && h.what !== "allowed");
  return (
    <section>
      <h2>Conceptos de la partida</h2>
      <div className="mt-1 flex border-b border-line" role="group" aria-label="Jugador">
        {([[me, "Tú"], [me === "w" ? "b" : "w", rival]] as const).map(([c, name]) => (
          <button key={c} className="tab -mb-px max-w-[60%] truncate" aria-pressed={side === c} onClick={() => setSide(c)}>{name}</button>
        ))}
      </div>
      {rows.length ? (
        <ul className="divide-y divide-line">
          {rows.map(({ ply, id, what }) => (
            <li key={`${ply}${what}`}>
              <button className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm" onClick={() => onSeek(ply)}>
                <span><span className="font-semibold">{CONCEPT[id].name}</span> <span className="num text-soft">{moveNumber(ply)} {figurine(moves[ply].san)}</span></span>
                <span className={what === "missed" ? "text-blunder" : "text-good"}>{what === "missed" ? "Se escapó" : "Aprovechado"}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="py-3 text-sm text-soft">No he encontrado golpes tácticos claros. Solo pongo nombre a lo que puedo demostrar.</p>}
    </section>
  );
}

/** Reads the game after painting: on a phone it takes a moment. */
export function useTurns(moves: MoveAnalysis[] | undefined): Turn[] | null {
  const [state, setState] = useState<{ of: MoveAnalysis[]; turns: Turn[] } | null>(null);
  useEffect(() => {
    if (!moves) return;
    let live = true;
    const timer = setTimeout(() => void import("@/lib/detect").then(({ readGame }) => live && setState({ of: moves, turns: readGame(moves) })), 0);
    return () => { live = false; clearTimeout(timer); };
  }, [moves]);
  return state && state.of === moves ? state.turns : null;
}
