// Serves the built app on this computer: node scripts/serve.mjs [port]
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const out = process.env.OUT ?? join(dirname(fileURLToPath(import.meta.url)), "../out");
const port = Number(process.argv[2] ?? process.env.PORT ?? 3000);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".md": "text/plain; charset=utf-8",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8",
};

if (!existsSync(join(out, "index.html"))) {
  console.error("Falta la compilación. Ejecuta antes: corepack pnpm build");
  process.exit(1);
}

createServer((req, res) => {
  let path;
  try {
    path = normalize(join(out, decodeURIComponent(new URL(req.url, "http://localhost").pathname)));
  } catch {
    return res.writeHead(400).end();
  }
  if (path !== out && !path.startsWith(out + sep)) return res.writeHead(403).end();
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, "index.html");
  const found = existsSync(path);
  if (!found) path = join(out, "404.html");
  res.writeHead(found ? 200 : 404, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
  createReadStream(path).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`EloUp en http://localhost:${port}`));
