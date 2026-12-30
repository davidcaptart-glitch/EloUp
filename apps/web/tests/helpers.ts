import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { UciPort } from "../src/lib/engine";
import type { OpeningBook } from "../src/lib/openings";

export const book: OpeningBook = JSON.parse(readFileSync(new URL("../public/data/openings.json", import.meta.url), "utf8"));

/** The same engine build the browser uses, run by Node. */
export function nodePort(): UciPort {
  const path = createRequire(import.meta.url)("stockfish").findEngine("lite-single");
  const child = spawn(process.execPath, [path], { stdio: ["pipe", "pipe", "ignore"] });
  let buffer = "";
  let onLine = (_: string) => {};
  child.stdout.on("data", (d) => {
    buffer += d;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop()!;
    lines.forEach((l) => onLine(l));
  });
  return {
    send: (c) => {
      // Forget earlier positions: the same search must always give the same answer,
      // whatever ran before it and however the work is shared out.
      if (c.startsWith("position")) child.stdin.write("ucinewgame\n");
      child.stdin.write(`${c}\n`);
    },
    onLine: (l) => (onLine = l),
    onError: (l) => child.on("exit", () => l(new Error("exit"))),
    close: () => child.kill(),
  };
}

export function pgn(moves: string, headers: Record<string, string> = {}): string {
  const h = { Event: "Test", White: "Yo", Black: "Rival", Result: "1-0", UTCDate: "2026.03.05", UTCTime: "10:00:00", TimeControl: "600", ...headers };
  return `${Object.entries(h).map(([k, v]) => `[${k} "${v}"]`).join("\n")}\n\n${moves} ${h.Result}`;
}
