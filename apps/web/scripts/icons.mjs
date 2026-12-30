// Regenerates the logo files in public/icons and landing/. Run by hand after
// changing the drawing: node scripts/icons.mjs
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(createRequire(import.meta.url).resolve("next/package.json"));
const sharp = require("sharp");
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../public/icons");
const landing = join(here, "../../../landing");

// A pawn, the piece that promotes, whose body is made of arrows pointing up.
// Same paths as `Logo` in src/components/icons.tsx, on a 100×100 grid.
const PAWN = {
  head: '<circle cx="50" cy="20" r="14"/>',
  upper: '<path d="M50 38 70 56V68L50 50 30 68V56Z"/>',
  lower: '<path d="M50 57 68 73Q70 78 75 81H25Q30 78 32 73Z"/><rect x="19" y="85" width="62" height="10" rx="3"/>',
};

const tile = (scale, radius) => {
  const offset = (100 - 100 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${radius}" fill="#422817"/><g transform="translate(${offset} ${offset}) scale(${scale})"><g fill="#f5f1e9">${PAWN.head}${PAWN.upper}</g><g fill="#d8bd9b">${PAWN.lower}</g></g></svg>`;
};

mkdirSync(out, { recursive: true });
mkdirSync(landing, { recursive: true });
const rounded = tile(0.8, 23);
writeFileSync(join(out, "icon.svg"), rounded);
const png = (source, size, name) => sharp(Buffer.from(source), { density: 600 }).resize(size, size).png().toFile(join(out, name));
await Promise.all([
  png(rounded, 192, "icon-192.png"),
  png(rounded, 512, "icon-512.png"),
  // Android crops maskable icons to a circle: keep the drawing in the middle.
  png(tile(0.62, 0), 512, "maskable-512.png"),
  // iOS rounds the corners itself.
  png(tile(0.8, 0), 180, "apple-touch-icon.png"),
]);
copyFileSync(join(out, "icon.svg"), join(landing, "icon.svg"));
