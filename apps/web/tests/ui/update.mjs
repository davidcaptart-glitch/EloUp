// Publishes several versions of the built app one after another and checks that
// an installed one moves to each by itself, but never in the middle of something.
//   corepack pnpm build && corepack pnpm test:update
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 4312);
const BASE = `http://127.0.0.1:${PORT}`;
const site = mkdtempSync(join(tmpdir(), "eloup-update-"));
cpSync(join(here, "../../out"), site, { recursive: true });
const original = readFileSync(join(site, "sw.js"), "utf8");
const publish = (v) => writeFileSync(join(site, "sw.js"), original.replace(/"eloup-[^"]*"/, `"eloup-${v}"`));

let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? "OK  " : "MAL "} ${what}`); };
publish("v1");
const server = spawn(process.execPath, [join(here, "../../scripts/serve.mjs"), String(PORT)], { env: { ...process.env, OUT: site }, stdio: ["ignore", "pipe", "inherit"] });
let browser;
try {
  await new Promise((ok, no) => { server.stdout.once("data", ok); server.once("exit", () => no(new Error("El servidor no arranca"))); });
  for (const channel of ["chrome", "msedge"]) browser ??= await chromium.launch({ channel }).catch(() => undefined);
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  let loads = 0;
  page.on("load", () => loads++);
  // Survives moving between screens, but not a reload.
  const mark = () => page.evaluate(() => { window.mark = true; });
  const marked = () => page.evaluate(() => window.mark === true);
  const versions = () => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("eloup-")).join());
  const until = async (v) => { for (let i = 0; i < 100; i++) { if ((await versions().catch(() => "")) === v) return true; await page.waitForTimeout(100); } return false; };
  const downloaded = async () => { for (let i = 0; i < 100; i++) { if (await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)) return true; await page.waitForTimeout(100); } return false; };
  const comeBack = () => page.evaluate(() => { const now = Date.now(); Date.now = () => now + 600_000; document.dispatchEvent(new Event("visibilitychange")); });

  await page.goto(BASE);
  check(await until("eloup-v1"), "se instala");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.waitForTimeout(500);
  check(loads === 1, "la primera visita no se recarga");

  publish("v2");
  loads = 0;
  await page.goto(BASE);
  check(await until("eloup-v2"), "al abrirla pasa sola a la versión nueva");
  await page.waitForTimeout(1500);
  check(loads === 2, `se recarga una sola vez (cargas: ${loads})`);

  publish("v3");
  await page.goto(`${BASE}/academia/?leccion=desviacion`);
  await mark();
  check(await downloaded(), "en una lección la descarga por detrás");
  await comeBack();
  await page.waitForTimeout(1000);
  check(await marked(), "pero no corta la lección");
  await page.click("nav a:has-text('Coach')");
  check(await until("eloup-v3"), "y se actualiza al salir de ella");
  await page.waitForTimeout(500);
  check(page.url().includes("/coach") && !(await marked()), "sigue en la pantalla que habías abierto");

  await page.goto(BASE);
  await page.waitForSelector("#user");
  await page.fill("#user", "tu_usuario");
  await mark();
  publish("v4");
  await comeBack();
  check(await downloaded(), "al volver a la app busca versiones");
  await page.waitForTimeout(1000);
  check(await marked() && (await page.inputValue("#user")) === "tu_usuario", "no borra lo que estabas escribiendo");
  await page.fill("#user", "");
  await comeBack();
  check(await until("eloup-v4"), "y se actualiza cuando ya no hay nada a medias");
} catch (e) {
  check(false, e.message);
} finally {
  await browser?.close();
  server.kill();
  rmSync(site, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} problemas` : "\nTodo bien");
process.exit(failed ? 1 : 0);
