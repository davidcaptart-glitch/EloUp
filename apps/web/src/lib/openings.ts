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

// Display only. Stored names stay as they are, so filters and old games keep working.
const WORDS: [RegExp, string][] = [
  [/^Closed$/, "cerrada"], [/^Fool's Mate$/, "mate del loco"], [/^Scholar's Mate$/, "mate del pastor"], [/^Open$/, "abierta"], [/^Main Line$/, "línea principal"],
  [/^Exchange Variation$/, "variante del cambio"], [/^Advance Variation$/, "variante del avance"],
  [/^Classical Variation$/, "variante clásica"], [/^Classical Defense$/, "defensa clásica"], [/^Classical Attack$/, "ataque clásico"],
  [/^Symmetrical Variation$/, "variante simétrica"], [/^Modern (Variation|Line)$/, "variante moderna"], [/^Modern Defense$/, "defensa moderna"],
  [/^Normal (Variation|Line)$/, "variante normal"], [/^Spanish Variation$/, "variante española"], [/^Orthodox (Variation|Defense)$/, "variante ortodoxa"],
  [/^Dragon Variation$/, "variante del Dragón"], [/^Accelerated Dragon$/, "Dragón acelerado"], [/^Yugoslav Attack$/, "ataque yugoslavo"],
  [/^Two Knights (Variation|Defense|Attack)$/, "dos caballos"], [/^Three Knights Variation$/, "tres caballos"], [/^Four Knights Variation$/, "cuatro caballos"],
  [/^English Attack$/, "ataque inglés"], [/^Four Pawns Attack$/, "ataque de los cuatro peones"], [/^Bishop's Gambit$/, "gambito de alfil"], [/^Scotch Gambit$/, "gambito escocés"],
  [/^Scandinavian (Variation|Defense)$/, "variante escandinava"], [/^Czech Variation$/, "variante checa"], [/^Positional Variation$/, "variante posicional"],
  [/^Retreat Variation$/, "variante de la retirada"], [/^King's English Variation$/, "variante de peón de rey"], [/^Wing Gambit$/, "gambito del flanco"],
  [/^Fianchetto (Variation|Line)$/, "variante del fianchetto"], [/^Berlin Defense$/, "defensa berlinesa"], [/^Meran Variation$/, "variante Merano"],
  [/^(.+) (?:Gambit|Countergambit) Accepted$/, "gambito $1 aceptado"], [/^(.+) (?:Gambit|Countergambit) Declined$/, "gambito $1 rehusado"],
  [/^(.+) (?:Variation|Line)$/, "variante $1"], [/^(.+) Defense$/, "defensa $1"], [/^(.+) Attack$/, "ataque $1"],
  [/^(.+) Countergambit$/, "contragambito $1"], [/^(.+) Gambit$/, "gambito $1"], [/^(.+) System$/, "sistema $1"],
];
const NAMES: Record<string, string> = {
  "Danish Gambit": "Gambito Danés", "Polish Opening": "Apertura Polaca", "Polish Defense": "Defensa Polaca", "Latvian Gambit": "Gambito Letón",
  "Elephant Gambit": "Gambito Elefante", "Hippopotamus Defense": "Defensa Hipopótamo", "Czech Defense": "Defensa Checa", "Portuguese Opening": "Apertura Portuguesa",
  "Danish Gambit Accepted": "Gambito Danés aceptado", "Danish Gambit Declined": "Gambito Danés rehusado", "Lion Defense": "Defensa del León", "English Defense": "Defensa Inglesa", "Irish Gambit": "Gambito Irlandés", "Rat Defense": "Defensa de la Rata",
};

/** The full name in Spanish, for the screen. */
export function spanish(name: string): string {
  const [head, ...rest] = name.split(": ");
  const word = (w: string) => WORDS.reduce<string | null>((out, [from, to]) => out ?? (from.test(w) ? w.replace(from, to) : null), null) ?? w;
  const known = NAMES[head] ?? FAMILIES[head];
  const generic = head
    .replace(/^(.+) Gambit (Accepted|Declined)$/, (_, n, how) => `Gambito ${n} ${how === "Accepted" ? "aceptado" : "rehusado"}`)
    .replace(/^(.+) Defense$/, "Defensa $1").replace(/^(.+) (?:Opening|Game)$/, "Apertura $1").replace(/^(.+) Attack$/, "Ataque $1")
    .replace(/^(.+) Countergambit$/, "Contragambito $1").replace(/^(.+) Gambit$/, "Gambito $1").replace(/^(.+) System$/, "Sistema $1");
  const tail = rest.join(": ").split(", ").filter(Boolean).map(word).join(", ");
  return [known ?? generic, tail].filter(Boolean).join(": ");
}

export interface BookEntry {
  /** SAN moves separated by spaces: the key in the book. */
  line: string;
  eco: string;
  name: string;
  /** Without accents or case, in both languages, to search in. */
  text: string;
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Every named opening once, by its shortest line; the ones with most variations first. */
export function bookIndex(book: OpeningBook): BookEntry[] {
  const byName = new Map<string, BookEntry>();
  const size = new Map<string, number>();
  for (const [line, [eco, original]] of Object.entries(book)) {
    const head = family(original);
    size.set(head, (size.get(head) ?? 0) + 1);
    const old = byName.get(original);
    if (old && old.line.length <= line.length) continue;
    const name = spanish(original);
    byName.set(original, { line, eco, name, text: plain(`${name} ${original} ${eco}`) });
  }
  return [...byName].sort((a, b) => size.get(family(b[0]))! - size.get(family(a[0]))! || a[1].line.length - b[1].line.length).map(([, e]) => e);
}

export function searchBook(index: BookEntry[], query: string): BookEntry[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return index.filter((e) => !e.name.includes(":"));
  return index.filter((e) => words.every((w) => e.text.includes(w)));
}
