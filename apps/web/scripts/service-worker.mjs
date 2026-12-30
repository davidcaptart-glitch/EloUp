// Writes out/sw.js with the list of files of this build. Everything the app
// needs is stored at install, so it opens and analyses without a connection.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");

// On Windows, Next 16.5 exports prefetch data as `__next.coach/__PAGE__.txt`
// although the router asks for `__next.coach.__PAGE__.txt`.
for (const dir of readdirSync(out, { recursive: true, withFileTypes: true })) {
  if (!dir.isDirectory() || !dir.name.startsWith("__next.") || basename(dir.parentPath).startsWith("__next.")) continue;
  const from = join(dir.parentPath, dir.name);
  for (const f of readdirSync(from, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const path = join(f.parentPath, f.name);
    renameSync(path, join(dir.parentPath, `${dir.name}.${relative(from, path).replace(/[\\/]/g, ".")}`));
  }
  rmSync(from, { recursive: true });
}

const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative(out, join(f.parentPath, f.name)).replaceAll("\\", "/"))
  .filter((f) => f !== "sw.js" && !f.endsWith(".map"))
  .sort();

const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
const version = hash.digest("hex").slice(0, 12);
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const urls = files.map((f) => `${base}/${f}`.replace(/\/index\.html$/, "/"));

const template = readFileSync(join(root, "scripts/sw.template.js"), "utf8");
writeFileSync(join(out, "sw.js"), template.replace("__VERSION__", version).replace("__BASE__", base).replace("__FILES__", JSON.stringify(urls)));
console.log(`service worker: ${urls.length} files, version ${version}`);
