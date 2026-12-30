// Copies the engine and builds the opening book into public/. Both are derived
// files (gitignored): the engine comes from npm, the book from the vendored
// Lichess TSVs.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stockfish = dirname(createRequire(import.meta.url).resolve("stockfish/package.json"));

mkdirSync(join(root, "public/engine"), { recursive: true });
for (const ext of ["js", "wasm"]) {
  copyFileSync(
    join(stockfish, `bin/stockfish-19-lite-single.${ext}`),
    join(root, `public/engine/stockfish-19-lite-single.${ext}`),
  );
}
copyFileSync(join(stockfish, "Copying.txt"), join(root, "public/engine/LICENSE.txt"));

const book = {};
for (const letter of "abcde") {
  const tsv = readFileSync(join(root, `../api/data/openings/${letter}.tsv`), "utf8");
  for (const line of tsv.split(/\r?\n/).slice(1)) {
    const [eco, name, pgn] = line.split("\t");
    if (!pgn) continue;
    const key = pgn.replace(/\d+\.+\s*/g, "").replace(/[+#]/g, "").trim();
    book[key] = [eco, name];
  }
}
mkdirSync(join(root, "public/data"), { recursive: true });
writeFileSync(join(root, "public/data/openings.json"), JSON.stringify(book));
console.log(`assets: engine + ${Object.keys(book).length} openings`);
