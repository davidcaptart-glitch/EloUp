// Regenerates every logo file from brand/logo.png and the drawing in
// src/lib/logo.ts. Run by hand after changing either: node scripts/icons.mjs
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MARK, TINY } from "../src/lib/logo.ts";

const require = createRequire(createRequire(import.meta.url).resolve("next/package.json"));
const sharp = require("sharp");
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const out = join(here, "../public/icons");
const brand = join(root, "brand");
mkdirSync(out, { recursive: true });

const IVORY = "#f7e8d6";
const GOLD = "#eab02c";
const WOOD = "#2b1209";
const paths = (mark, piece, arrow) => `<path fill="${piece}" fill-rule="evenodd" d="${mark.knight}"/><path fill="${arrow}" d="${mark.arrow}"/>`;
const bare = (mark, piece, arrow) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${mark.box}">${paths(mark, piece, arrow)}</svg>`;
/** On a rounded wooden tile. `fill` is the share of the height it takes. */
const tile = (mark, fill) => {
  const [x, y, w, h] = mark.box.split(" ").map(Number);
  const side = Math.round(h / fill);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${Math.round(x + w / 2 - side / 2)} ${Math.round(y + h / 2 - side / 2)} ${side} ${side}"><rect x="${Math.round(x + w / 2 - side / 2)}" y="${Math.round(y + h / 2 - side / 2)}" width="${side}" height="${side}" rx="${Math.round(side * 0.2)}" fill="${WOOD}"/>${paths(mark, IVORY, GOLD)}</svg>`;
};

// ── Simple versions ──────────────────────────────────────────────────────────
const favicon = tile(TINY, 0.9);
writeFileSync(join(out, "icon.svg"), favicon);
copyFileSync(join(out, "icon.svg"), join(root, "landing/icon.svg"));
writeFileSync(join(brand, "favicon.svg"), favicon);
writeFileSync(join(brand, "logo-simple.svg"), tile(MARK, 0.82));
writeFileSync(join(brand, "logo-fondo-oscuro.svg"), bare(MARK, IVORY, GOLD));
writeFileSync(join(brand, "logo-fondo-claro.svg"), bare(MARK, WOOD, "#b67a10"));
writeFileSync(join(brand, "logo-un-color.svg"), bare(MARK, "#000", "#000"));

// An .ico is a list of PNG files behind a small index.
const SIZES = [16, 32, 48];
const pngs = await Promise.all(SIZES.map((n) => sharp(Buffer.from(favicon), { density: 300 }).resize(n, n).png().toBuffer()));
const head = Buffer.alloc(6 + 16 * SIZES.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(SIZES.length, 4);
let offset = head.length;
SIZES.forEach((n, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(n, at);
  head.writeUInt8(n, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(pngs[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += pngs[i].length;
});
writeFileSync(join(root, "landing/favicon.ico"), Buffer.concat([head, ...pngs]));

// ── The full logo, for the phone ─────────────────────────────────────────────
const art = join(brand, "logo.png");
const small = { palette: true, quality: 92, effort: 10 };
const full = (size) => sharp(art).resize(size, size).removeAlpha();
const rounded = async (size, name) => {
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.2}"/></svg>`);
  await sharp(await full(size).png().toBuffer()).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png(small).toFile(join(out, name));
};
// Android crops maskable icons to a circle of 80 %: the wood grows around the drawing.
// Three thin mirrored strips, so that only wood is ever reflected.
let wide = await sharp(art).removeAlpha().png().toBuffer();
for (let i = 0; i < 3; i++) wide = await sharp(wide).extend({ top: 58, bottom: 58, left: 58, right: 58, extendWith: "mirror" }).png().toBuffer();
await Promise.all([
  rounded(192, "logo-192.png"),
  rounded(512, "logo-512.png"),
  sharp(wide).resize(512, 512).png(small).toFile(join(out, "logo-maskable-512.png")),
  // iOS rounds the corners itself.
  full(180).png(small).toFile(join(out, "apple-touch-icon.png")),
]);
