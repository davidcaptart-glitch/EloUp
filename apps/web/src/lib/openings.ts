import { BASE } from "./base";

export type OpeningBook = Record<string, [eco: string, name: string]>;

let cached: Promise<OpeningBook> | null = null;

export function loadBook(): Promise<OpeningBook> {
  cached ??= fetch(`${BASE}/data/openings.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`No se pudo cargar el libro de aperturas (${r.status})`);
      return r.json() as Promise<OpeningBook>;
    })
    .catch((e) => {
      cached = null;
      throw e;
    });
  return cached;
}

const MAX_PLIES = 40;

/** Deepest book line the game followed. */
export function classifyOpening(sans: string[], book: OpeningBook): { eco: string; name: string } | null {
  let key = "";
  let found: [string, string] | null = null;
  for (const san of sans.slice(0, MAX_PLIES)) {
    key = key ? `${key} ${san}` : san;
    if (Object.hasOwn(book, key)) found = book[key];
  }
  return found && { eco: found[0], name: translate(found[1]) };
}

// Only the family (before the colon) is translated; variation names stay as in
// the Lichess book, which is how most sources cite them.
const FAMILIES: Record<string, string> = {
  "Alekhine Defense": "Defensa Alekhine",
  "Benko Gambit": "Gambito Benko",
  "Benoni Defense": "Defensa Benoni",
  "Bird Opening": "Apertura Bird",
  "Bishop's Opening": "Apertura de Alfil",
  "Bogo-Indian Defense": "Defensa Bogoindia",
  "Caro-Kann Defense": "Defensa Caro-Kann",
  "Catalan Opening": "Apertura Catalana",
  "Center Game": "Apertura del Centro",
  "Dutch Defense": "Defensa Holandesa",
  "English Opening": "Apertura Inglesa",
  "Englund Gambit": "Gambito Englund",
  "Four Knights Game": "Apertura de los Cuatro Caballos",
  "French Defense": "Defensa Francesa",
  "Grünfeld Defense": "Defensa Grünfeld",
  "Hungarian Opening": "Apertura Húngara",
  "Indian Defense": "Defensa India",
  "Italian Game": "Apertura Italiana",
  "King's Gambit": "Gambito de Rey",
  "King's Gambit Accepted": "Gambito de Rey aceptado",
  "King's Gambit Declined": "Gambito de Rey rehusado",
  "King's Indian Attack": "Ataque Indio de Rey",
  "King's Indian Defense": "Defensa India de Rey",
  "King's Knight Opening": "Apertura de Caballo de Rey",
  "King's Pawn Game": "Apertura de Peón de Rey",
  "King's Pawn Opening": "Apertura de Peón de Rey",
  "London System": "Sistema Londres",
  "Modern Defense": "Defensa Moderna",
  "Nimzo-Indian Defense": "Defensa Nimzoindia",
  "Nimzo-Larsen Attack": "Ataque Nimzo-Larsen",
  "Nimzowitsch Defense": "Defensa Nimzowitsch",
  "Old Indian Defense": "Defensa India Antigua",
  "Owen Defense": "Defensa Owen",
  "Petrov's Defense": "Defensa Petrov",
  "Philidor Defense": "Defensa Philidor",
  "Pirc Defense": "Defensa Pirc",
  "Ponziani Opening": "Apertura Ponziani",
  "Queen's Gambit": "Gambito de Dama",
  "Queen's Gambit Accepted": "Gambito de Dama aceptado",
  "Queen's Gambit Declined": "Gambito de Dama rehusado",
  "Queen's Indian Defense": "Defensa India de Dama",
  "Queen's Pawn Game": "Apertura de Peón de Dama",
  "Ruy Lopez": "Apertura Española",
  "Réti Opening": "Apertura Réti",
  "Scandinavian Defense": "Defensa Escandinava",
  "Scotch Game": "Apertura Escocesa",
  "Semi-Slav Defense": "Defensa Semieslava",
  "Sicilian Defense": "Defensa Siciliana",
  "Slav Defense": "Defensa Eslava",
  "Tarrasch Defense": "Defensa Tarrasch",
  "Three Knights Opening": "Apertura de los Tres Caballos",
  "Trompowsky Attack": "Ataque Trompowsky",
  "Van't Kruijs Opening": "Apertura Van 't Kruijs",
  "Vienna Game": "Apertura Vienesa",
  "Zukertort Opening": "Apertura Zukertort",
};

export function translate(name: string): string {
  const [family, ...rest] = name.split(": ");
  return [FAMILIES[family] ?? family, ...rest].join(": ");
}

/** "Defensa Siciliana: Najdorf Variation" → "Defensa Siciliana". */
export function family(name: string): string {
  return name.split(":")[0];
}
