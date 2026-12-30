// Builds the public site into dist/: the landing page at the root and the app in
// app/. SITE_PATH is where it is hosted ("/EloUp" on GitHub Pages).
import { execSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(web, "../..");
const dist = join(root, "dist");
const base = `${process.env.SITE_PATH ?? "/EloUp"}/app`;

execSync("node scripts/assets.mjs && next build && node scripts/service-worker.mjs", {
  cwd: web,
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_BASE_PATH: base, PATH: `${join(web, "node_modules/.bin")}${process.platform === "win32" ? ";" : ":"}${process.env.PATH}` },
});
rmSync(dist, { recursive: true, force: true });
cpSync(join(root, "landing"), dist, { recursive: true });
cpSync(join(web, "out"), join(dist, "app"), { recursive: true });
console.log(`site: ${dist}`);
