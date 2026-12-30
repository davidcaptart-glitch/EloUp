import { describe, expect, it } from "vitest";
import { bookIndex, searchBook, spanish } from "../src/lib/openings";
import { ratingsOf } from "../src/lib/rating";
import { book } from "./helpers";

describe("opening names", () => {
  it("are shown in Spanish and never lose the original when unknown", () => {
    expect(spanish("Defensa Siciliana: Closed")).toBe("Defensa Siciliana: cerrada");
    expect(spanish("Horwitz Defense")).toBe("Defensa Horwitz");
    expect(spanish("Sicilian Defense: Najdorf Variation, English Attack")).toBe("Defensa Siciliana: variante Najdorf, ataque inglés");
    expect(spanish("Danish Gambit Accepted")).toBe("Gambito Danés aceptado");
    expect(spanish("Creepy Crawly Formation")).toBe("Creepy Crawly Formation");
  });

  it("the famous ones are all found by their usual name", () => {
    const index = bookIndex(book);
    expect(index.length).toBeGreaterThan(2500);
    for (const q of ["siciliana najdorf", "gambito de dama", "espanola", "caro-kann", "francesa", "india de rey", "nimzoindia", "gambito de rey", "italiana", "evans", "benko", "holandesa", "catalana", "inglesa", "reti", "petrov", "pirc", "alekhine", "grunfeld", "londres", "budapest", "B90"]) {
      expect(searchBook(index, q).length, q).toBeGreaterThan(0);
    }
  });
});

describe("rating", () => {
  const now = Date.UTC(2026, 11, 30);
  const day = 86_400_000;
  const g = (daysAgo: number, elo: number, extra = {}) => ({ source: "chesscom" as const, variant: "standard", myColor: "w" as const, timeClass: "blitz", playedAt: now - daysAgo * day, whiteElo: elo, blackElo: 999, ...extra });

  it("compares with the rating I had a month ago", () => {
    const [r] = ratingsOf([g(1, 1893), g(40, 1850), g(60, 1800), g(20, 1870)], now);
    expect(r).toMatchObject({ timeClass: "blitz", current: 1893, change: 43, series: [1800, 1850, 1870, 1893] });
  });
  it("reads my side and ignores imports and variants", () => {
    const rows = ratingsOf([g(1, 1500, { myColor: "b", blackElo: 1200 }), g(2, 2500, { source: "pgn" }), g(3, 2600, { variant: "chess960" }), g(4, 2700, { myColor: null })], now);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ current: 1200, change: null });
  });
  it("claims no monthly change without games this month", () => {
    expect(ratingsOf([g(50, 1500), g(90, 1400)], now)[0].change).toBeNull();
  });
});
