import { family } from "./openings";
import type { Game } from "./types";

export interface Filters {
  opponent: string;
  outcome: string;
  color: string;
  timeClass: string;
  opening: string;
  state: string;
  /** yyyy-mm-dd, local time, both ends included. */
  from: string;
  to: string;
}

export const EMPTY_FILTERS: Filters = { opponent: "", outcome: "", color: "", timeClass: "", opening: "", state: "", from: "", to: "" };

export function matches(g: Game, f: Filters): boolean {
  const names = g.myColor === "w" ? g.black : g.myColor === "b" ? g.white : `${g.white} ${g.black}`;
  return (
    (!f.opponent || names.toLowerCase().includes(f.opponent.trim().toLowerCase())) &&
    (!f.outcome || g.outcome === f.outcome) &&
    (!f.color || g.myColor === f.color) &&
    (!f.timeClass || g.timeClass === f.timeClass) &&
    (!f.opening || (!!g.opening && family(g.opening) === f.opening)) &&
    (!f.state || g.status === f.state) &&
    (!f.from || g.playedAt >= new Date(`${f.from}T00:00:00`).getTime()) &&
    (!f.to || g.playedAt <= new Date(`${f.to}T23:59:59.999`).getTime())
  );
}
