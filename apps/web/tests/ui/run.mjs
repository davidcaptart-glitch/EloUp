// Opens the built app in a real browser, walks through every screen in five
// phone sizes and plays a mini game. Fails on overflow, small buttons, low
// contrast, console errors or a board that does not fit.
//   corepack pnpm build && corepack pnpm test:ui [folder for screenshots]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { measure } from "./measure.mjs";

const PORT = 4311;
const BASE = `http://127.0.0.1:${PORT}`;
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });

const SIZES = { "320": [320, 568], "360": [360, 640], "390": [390, 844], "430": [430, 932], apaisado: [844, 390], escritorio: [1280, 800] };

// Invented accounts, real chess: well-known short games.
const PLAYED = [
  ["1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#", "0-1"],
  ["1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#", "1-0"],
  ["1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#", "1-0"],
  ["1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 5. cxd5 exd5 6. Nxd5 Nxd5 7. Bxd8 Bb4+ 8. Qd2 Bxd2+ 9. Kxd2 Kxd8", "0-1"],
  ["1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be2 e5 7. Nb3 Be7", "1/2-1/2"],
  ["1. f3 e5 2. g4 Qh4#", "0-1"],
];
const now = Math.floor(Date.now() / 1000);
const games = PLAYED.map(([moves, result], i) => {
  const elo = 1480 + [0, 9, 18, 10, 11, 3][i];
  return {
    uuid: `demo-${i}`, url: `https://example.test/${i}`, rules: "chess", time_class: i === 4 ? "rapid" : "blitz", end_time: now - (PLAYED.length - i) * 86_400,
    pgn: `[Event "Demo"]\n[White "tu_usuario"]\n[Black "rival_${i + 1}"]\n[Result "${result}"]\n[WhiteElo "${elo}"]\n[BlackElo "${1500 + i}"]\n[TimeControl "300"]\n\n${moves} ${result}`,
  };
});

const problems = [];
const fail = (where, what) => { problems.push(`${where}: ${what}`); console.log(`MAL  ${where}: ${what}`); };
const pass = (what) => console.log(`OK   ${what}`);

const server = spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), "../../scripts/serve.mjs"), String(PORT)], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((ok, no) => { server.stdout.once("data", ok); server.once("exit", () => no(new Error("El servidor no arranca"))); });
let browser;
for (const channel of ["chrome", "msedge"]) browser ??= await chromium.launch({ channel }).catch(() => undefined);
if (!browser) throw new Error("Hace falta Chrome o Edge");

async function phone(months = { "2026/12": games }) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "es-ES", colorScheme: "light", serviceWorkers: "block" });
  await context.route("https://api.chess.com/**", (r) => r.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: r.request().url().endsWith("archives") ? { archives: Object.keys(months).map((m) => `https://api.chess.com/pub/player/tu_usuario/games/${m}`) } : { games: months[r.request().url().split("/games/")[1]] },
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Service worker:") && fail(page.url(), m.text()));
  page.on("pageerror", (e) => fail(page.url(), e.message));
  return page;
}
const square = (page, s) => page.locator(`[data-square="${s}"]`).first().click();

async function screens() {
  const page = await phone();
  await page.goto(BASE);
  await page.waitForSelector("#user");
  if (shots) await page.screenshot({ path: join(shots, "bienvenida.png") });
  for (const m of [await page.evaluate(measure)]) for (const p of m) fail("bienvenida", p);
  await page.fill("#user", "tu_usuario");
  await page.click("form button");
  await page.waitForSelector("text=Últimas partidas");
  await page.waitForFunction((n) => document.querySelectorAll("main a[href*='/partida/']").length >= 5 && !document.body.innerText.includes("En cola") && (document.body.innerText.match(/\d+ %/g) ?? []).length >= n, 5, { timeout: 60_000 });
  pass("descarga y analiza las partidas");
  await page.waitForTimeout(500);
  const elo = await page.locator("header.wood p.font-serif.num").first().innerText();
  if (elo !== "1483") fail("Hoy", `Elo ${elo}`); else pass("Hoy enseña el Elo actual");

  const list = {
    hoy: "/", partidas: "/partidas/", partida: "/partida/?id=chesscom%3Ademo-3&jugada=11", entrenar: "/entrenar/", academia: "/academia/",
    apertura: "/academia/?leccion=evans", final: "/academia/?leccion=torre", tactica: "/academia/?leccion=horquilla", todas: "/academia/?todas", area: "/academia/?area=tactica", idea: "/academia/?leccion=desviacion", historia: "/academia/?leccion=inmortal", reloj: "/academia/?leccion=reloj", coach: "/coach/", tablero: "/tablero/", ajustes: "/ajustes/", novedades: "/novedades/",
  };
  const id = await page.locator("main a[href*='/partida/?id=']").nth(2).getAttribute("href");
  list.partida = `/${id.split("/").filter(Boolean).slice(-2).join("/").replace(/^.*partida/, "partida")}&jugada=11`.replace("//", "/");
  for (const [name, path] of Object.entries(list)) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE + path);
    await page.waitForSelector("h1", { state: "attached" });
    await page.waitForTimeout(500);
    for (const [size, [width, height]] of Object.entries(SIZES)) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(120);
      for (const p of await page.evaluate(measure)) fail(`${name} ${size}`, p);
      if (shots && ["320", "390", "apaisado", "escritorio"].includes(size)) await page.screenshot({ path: join(shots, `${name}-${size}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForTimeout(250);
    for (const p of await page.evaluate(measure)) fail(`${name} oscuro`, p);
    if (shots) await page.screenshot({ path: join(shots, `${name}-oscuro.png`) });
    await page.emulateMedia({ colorScheme: "light" });
  }
  // Concepts: both players in the review, and the count in the coach.
  await page.goto(`${BASE}/partidas/`);
  const first = (await page.locator("main a[href*='demo-0']").first().getAttribute("href")).replace(/^.*partida/, "/partida").split("&")[0];
  await page.goto(`${BASE}${first}&jugada=13`);
  await page.waitForSelector("h3:has-text('Mate de la coz')");
  await page.waitForSelector("h2:has-text('Conceptos de la partida')");
  await page.click("button.tab:has-text('rival_1')");
  await page.waitForSelector("li:has-text('Mate de la coz') >> text=Aprovechado");
  for (const p of await page.evaluate(measure)) fail("conceptos", p);
  if (shots) await page.screenshot({ path: join(shots, "conceptos.png"), fullPage: true });
  await page.goto(`${BASE}${first}&jugada=12`);
  await page.waitForSelector("h3:has-text('Permite: mate de la coz')");
  await page.waitForSelector("text=Tu rival lo aprovechó.");
  if (shots) await page.screenshot({ path: join(shots, "permite.png") });
  await page.click("text=Verlo en el tablero");
  await page.waitForSelector("button:text-is('Volver')");
  await page.goto(`${BASE}/coach/`);
  await page.waitForSelector("text=Solo cuento lo que se puede demostrar");
  await page.locator("summary:has-text('se te escap'), summary:has-text('para el rival')").first().click();
  for (const p of await page.evaluate(measure)) fail("conceptos en el coach", p);
  await page.locator("h2:has-text('Conceptos en tus partidas')").scrollIntoViewIfNeeded();
  if (shots) await page.screenshot({ path: join(shots, "coach-conceptos.png"), fullPage: true });
  pass("los conceptos de los dos jugadores salen en la partida y en el coach");
  if (shots) {
    await page.goto(`${BASE}/partidas/`);
    await page.locator("main a[href*='/partida/?id=']").nth(5).click();
    await page.waitForSelector("text=Resumen");
    await page.goto(`${page.url()}&jugada=6`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(shots, "error.png") });
  }
  pass(`${Object.keys(list).length} pantallas en ${Object.keys(SIZES).length} tamaños y en oscuro`);
}

/** The three steps of an opening: with arrows, from memory and on against the engine. */
async function miniGame() {
  const page = await phone();
  const line = [["f1", "c4"], ["b2", "b4"], ["c2", "c3"], ["d2", "d4"], ["e1", "g1"]];
  const mine = [["e2", "e4"], ["g1", "f3"], ...line];
  await page.goto(`${BASE}/academia/?leccion=evans`);
  for (const step of [1, 2]) {
    await page.waitForSelector(`text=Paso ${step} de 3`);
    if (step === 1) {
      await page.waitForSelector("h2:has-text('Juega')");
      await square(page, "a2"); await square(page, "a4");
      await page.waitForSelector("text=Esa no. Sigue la flecha.");
    }
    for (const [i, [from, to]] of mine.entries()) {
      await page.waitForSelector(step === 1 ? "h2:has-text('Juega')" : "h2:has-text('Te toca')");
      await square(page, from); await square(page, to);
      if (step === 1 && i === 3) { await page.waitForSelector("text=ofreces el peón"); await page.waitForTimeout(400); if (shots) await page.screenshot({ path: join(shots, "mini-1.png") }); }
      await page.waitForFunction(() => !/Juega |Te toca/.test(document.querySelector("[aria-live=polite]").innerText));
    }
    await page.click(step === 1 ? "text=Ahora, de memoria" : "text=Jugar la mini partida");
  }
  pass("la teoría se juega con ayuda y de memoria");
  await page.waitForSelector("text=Paso 3 de 3");
  for (let i = 0; i < 8; i++) {
    await page.waitForSelector("button:text-is('Pista')");
    await page.click("button:text-is('Pista')");
    await page.click("button:text-is('Ver la jugada')");
    const from = /de ([a-h][1-8])/.exec(await page.evaluate(() => document.querySelector("[data-hint]")?.dataset.hint ?? ""))?.[1];
    const text = await page.locator("p:has-text('La jugada es')").innerText();
    const castle = /O-O(-O)?/.exec(text);
    const target = castle ? (castle[1] ? "c1" : "g1") : text.match(/[a-h][1-8]/g).at(-1);
    await square(page, from ?? (castle ? "e1" : "a1")); await square(page, target);
    if (await page.locator("[role=dialog]").count()) await page.click("[aria-label=Dama]");
    await page.waitForFunction(() => /mejor jugada|Buena|Vale|Sales|igualada|ganado/.test(document.querySelector("[aria-live=polite]").innerText));
    if (await page.locator("text=Terminas con un").count()) break;
  }
  await page.waitForSelector("text=Terminas con un");
  if (shots) await page.screenshot({ path: join(shots, "mini-3.png") });
  await page.click("text=Seguir hasta el final");
  await page.waitForSelector("button:text-is('Pista')");
  pass("la mini partida termina a las 8 jugadas y se puede seguir");
  await page.goto(`${BASE}/academia/`);
  const total = (await page.locator("header p").first().innerText()).match(/de (\d+)/)[1];
  await page.waitForSelector(`text=1 de ${total} lecciones`);
  pass("la lección queda completada");

  await page.goto(`${BASE}/academia/?todas`);
  await page.fill("input[type=search]", "siciliana najdorf");
  await page.click("main ul a");
  await page.waitForSelector("h1:has-text('Najdorf')");
  await page.waitForSelector("h2:has-text('Juega')");
  pass("cualquier apertura del libro se juega en vivo");
}

/** A wrong answer is explained and can be taken back. */
async function takeBack() {
  const page = await phone();
  await page.goto(`${BASE}/academia/?leccion=horquilla`);
  await page.waitForSelector("text=Juegan blancas");
  await square(page, "d5"); await square(page, "b4");
  await page.waitForSelector("text=Rectificar");
  await page.waitForTimeout(400);
  if (shots) await page.screenshot({ path: join(shots, "rectificar.png") });
  await page.click("text=Rectificar");
  await square(page, "d5"); await square(page, "c7");
  await page.waitForFunction(() => /correcto/.test(document.querySelector("[aria-live=polite]").innerText));
  pass("un fallo se explica y se puede rectificar");
}

/** A lesson about an idea: watch it, try something else, and answer. */
async function idea() {
  const page = await phone();
  await page.goto(`${BASE}/academia/`);
  await page.fill("input[type=search]", "desviacion");
  await page.click("main ul a:has-text('Desviación')");
  await page.click("text=Ver las jugadas");
  await page.waitForSelector("text=solo tiene un defensor");
  await page.click("text=Atrás");
  await square(page, "e2"); await square(page, "e7");
  await page.waitForSelector("h2:has-text('es peor')");
  if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: join(shots, "y-si.png") }); }
  await page.click("text=Volver a la lección");
  await square(page, "h1"); await square(page, "h8");
  for (let i = 0; i < 3; i++) await page.click("text=Siguiente jugada");
  await page.click("button:text-is('Practicar')");
  await page.waitForSelector("text=Pregunta 1 de 2");
  await square(page, "e2"); await square(page, "e7");
  await page.click("text=Rectificar");
  await square(page, "h1"); await square(page, "h8");
  await page.waitForSelector("text=correcto");
  await page.click("button:text-is('Siguiente')");
  await page.click("text=Que el rey entre en una casilla mala");
  await page.waitForSelector("text=No es esa");
  if (shots) await page.screenshot({ path: join(shots, "pregunta.png") });
  await page.click("text=Que el defensor abandone su puesto");
  await page.click("text=Terminar");
  await page.waitForSelector("text=2 fallos");
  for (const p of await page.evaluate(measure)) fail("final de lección", p);
  if (shots) await page.screenshot({ path: join(shots, "completada.png") });
  await page.goto(`${BASE}/academia/?area=tactica`);
  await page.waitForSelector("text=1 de 13 lecciones");
  pass("una idea se ve, se prueba, se practica y queda completada");
}

/** A whole library is analysed without touching anything, and shows how I changed. */
async function history() {
  const months = {};
  for (let i = 0; i < 48; i++) {
    const month = `2026/${String(3 + Math.floor(i / 6)).padStart(2, "0")}`;
    // Worse games first, better ones later.
    const [moves, result] = PLAYED[i < 24 ? [0, 3, 5][i % 3] : [1, 2, 4][i % 3]];
    (months[month] ??= []).push({
      uuid: `largo-${i}`, url: `https://example.test/l${i}`, rules: "chess", time_class: "blitz", end_time: Date.UTC(2026, 2 + Math.floor(i / 6), 3 + (i % 6) * 4, 12) / 1000,
      pgn: `[Event "Demo"]\n[White "tu_usuario"]\n[Black "rival_${i + 1}"]\n[Result "${result}"]\n[WhiteElo "${1300 + i * 4}"]\n[BlackElo "1400"]\n[TimeControl "300"]\n\n${moves} ${result}`,
    });
  }
  const page = await phone(months);
  await page.goto(BASE);
  await page.fill("#user", "tu_usuario");
  await page.click("form button");
  await page.waitForSelector("text=/Analizando tus partidas: \\d+ de 48/");
  for (const p of await page.evaluate(measure)) fail("tira de análisis", p);
  await page.locator("[role=status]:has-text('Analizando')").scrollIntoViewIfNeeded();
  if (shots) await page.screenshot({ path: join(shots, "analizando.png") });
  await page.click("[aria-label='Pausar análisis']");
  await page.waitForSelector("text=/Análisis en pausa: \\d+ de 48/");
  // Closed and opened again: it stays paused, and goes on from there when asked.
  await page.reload();
  await page.click("[aria-label='Reanudar análisis']");
  await page.waitForSelector("text=/Analizando tus partidas/");
  await page.goto(`${BASE}/coach/`);
  await page.waitForSelector("text=/48 de 48 partidas analizadas/", { timeout: 60_000 });
  pass("analiza todo el historial sin pulsar nada, con pausa y reapertura");
  await page.selectOption("select[aria-label=Ritmo]", "blitz");
  await page.waitForSelector("h3:has-text('Antes y ahora')");
  await page.click("summary:has-text('Ver por épocas')");
  await page.waitForSelector("tbody th:has-text('mar 2026')");
  for (const metric of ["Precisión", "Errores graves", "Elo"]) {
    await page.click(`button.tab:has-text('${metric}')`);
    await page.waitForSelector(`[role=img][aria-label^='${metric}']`);
    for (const [size, [width, height]] of Object.entries(SIZES)) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(80);
      for (const p of await page.evaluate(measure)) fail(`evolución ${metric} ${size}`, p);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(250);
  for (const p of await page.evaluate(measure)) fail("evolución oscuro", p);
  await page.locator("h2:has-text('Tu evolución')").scrollIntoViewIfNeeded();
  if (shots) await page.screenshot({ path: join(shots, "evolucion-oscuro.png") });
  await page.emulateMedia({ colorScheme: "light" });
  if (shots) await page.screenshot({ path: join(shots, "evolucion.png"), fullPage: true });
  pass("la evolución sale en todos los tamaños");
}

/** Save a copy, install the app again from nothing and go on where I was. */
async function reinstall() {
  const page = await phone();
  await page.goto(BASE);
  await page.fill("#user", "tu_usuario");
  await page.click("form button");
  await page.waitForSelector("text=Últimas partidas");
  await page.goto(`${BASE}/coach/`);
  await page.waitForSelector("text=/6 de 6 partidas analizadas/", { timeout: 60_000 });
  const facts = (p) => p.evaluate(() => new Promise((ok) => {
    const open = indexedDB.open("eloup");
    open.onsuccess = async () => {
      const all = (t) => new Promise((r) => { const q = open.result.transaction(t).objectStore(t).getAll(); q.onsuccess = () => r(q.result); });
      const out = {};
      for (const t of ["games", "archives", "exercises", "attempts", "lines"]) out[t] = await all(t);
      out.analyses = (await all("analyses")).map(({ id, ...a }) => a).sort((a, b) => a.gameId.localeCompare(b.gameId));
      out.settings = (await all("settings")).filter((s) => ["username", "learned", "sound", "depth"].includes(s.key));
      open.result.close();
      ok(JSON.stringify(out));
    };
  }));
  await page.goto(`${BASE}/ajustes/`);
  await page.click("label:has-text('Sonido de las piezas')");
  await page.waitForTimeout(300);
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("text=Guardar copia")]);
  await page.waitForSelector("text=/Copia creada: 6 partidas, 6 analizadas/");
  for (const p of await page.evaluate(measure)) fail("copia", p);
  const before = await facts(page);
  const file = await download.path();

  const fresh = await phone();
  await fresh.goto(BASE);
  await fresh.waitForSelector("text=¿Ya usabas EloUp?");
  await fresh.setInputFiles("input[type=file]", file);
  await fresh.waitForSelector("text=Últimas partidas");
  if (await facts(fresh) !== before) fail("reinstalar", "los datos recuperados no son iguales");
  await fresh.goto(`${BASE}/coach/`);
  await fresh.waitForSelector("text=/6 de 6 partidas analizadas/");
  pass("se guarda, se reinstala y se recupera todo igual");
}

const results = await Promise.allSettled([reinstall(), screens(), history(), miniGame(), takeBack(), idea()]);
for (const r of results) if (r.status === "rejected") fail("recorrido", String(r.reason).slice(0, 500));
await browser.close();
server.kill();
console.log(problems.length ? `\n${problems.length} problemas` : "\nTodo bien");
process.exit(problems.length ? 1 : 0);
