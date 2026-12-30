import { BASE } from "./base";

// New versions download in the background and take over by themselves, but only
// when nothing can be lost: never during a game, an exercise or a lesson, nor
// with text half written.

/** Screens with nothing in progress. */
const QUIET = ["/", "/partidas", "/academia", "/coach", "/novedades"];
/** Just after opening or coming back, a reload goes unnoticed. */
const FRESH = 15_000;
const CHECK_EVERY = 5 * 60_000;
/** Long enough for a screen that was just opened to finish loading its files. */
const SETTLE = 800;
const TRIES = 5;

let registration: ServiceWorkerRegistration | undefined;
/** The new version already took over, but this screen was busy. */
let stale = false;
let arrived = 0;
let checked = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

export function isQuiet(path: string, search: string, typed: boolean): boolean {
  const route = path.slice(BASE.length).replace(/\/$/, "") || "/";
  return QUIET.includes(route) && !search && !typed;
}

/**
 * Switch to the version already downloaded, if this is a good moment.
 * Chrome can ignore the request for good when it arrives while the old version
 * is still serving files, so it waits for the screen to settle and insists.
 */
export function applyUpdate(tries = TRIES): void {
  clearTimeout(timer);
  if (!stale && !registration?.waiting) return;
  timer = setTimeout(() => {
    change();
    if (tries > 1) applyUpdate(tries - 1);
  }, SETTLE);
}

function change(): void {
  const typed = [...document.querySelectorAll<HTMLInputElement>("textarea, input")].some((f) => !!f.value);
  if (!isQuiet(location.pathname, location.search, typed)) return;
  if (stale) location.reload();
  else registration?.waiting?.postMessage("skipWaiting");
}

export function watchUpdates(): () => void {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return () => {};
  const workers = navigator.serviceWorker;
  // On the very first visit there is no older version to replace.
  let had = !!workers.controller;
  arrived = checked = Date.now();
  const onChange = () => {
    if (!had) return void (had = true);
    stale = true;
    change();
  };
  const onVisible = () => {
    if (!document.hidden) {
      arrived = Date.now();
      if (arrived - checked > CHECK_EVERY) {
        checked = arrived;
        // Offline: it is tried again next time.
        registration?.update().catch(() => {});
      }
    }
    applyUpdate();
  };
  workers.addEventListener("controllerchange", onChange);
  document.addEventListener("visibilitychange", onVisible);
  workers
    .register(`${BASE}/sw.js`, { updateViaCache: "none" })
    .then((reg) => {
      registration = reg;
      const follow = (sw: ServiceWorker | null) => sw?.addEventListener("statechange", () => {
        if (sw.state === "installed" && workers.controller && Date.now() - arrived < FRESH) applyUpdate();
      });
      follow(reg.installing);
      reg.addEventListener("updatefound", () => follow(reg.installing));
      applyUpdate();
    })
    .catch((e) => console.error("Service worker:", e));
  return () => {
    clearTimeout(timer);
    workers.removeEventListener("controllerchange", onChange);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
