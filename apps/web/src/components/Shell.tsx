"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BASE } from "@/lib/base";
import { db } from "@/lib/db";
import { pause, resume, runQueue } from "@/lib/queue";
import { watchAccount } from "@/lib/syncStore";
import { useQueue, useSettings } from "./hooks";
import { Icon, Logo, type IconName } from "./icons";

const NAV: { href: string; label: string; icon: IconName; desktopOnly?: boolean }[] = [
  { href: "/", label: "Hoy", icon: "home" },
  { href: "/partidas/", label: "Partidas", icon: "games" },
  { href: "/entrenar/", label: "Entrenar", icon: "train" },
  { href: "/academia/", label: "Academia", icon: "academy" },
  { href: "/coach/", label: "Coach", icon: "coach" },
  { href: "/tablero/", label: "Tablero", icon: "board", desktopOnly: true },
  { href: "/ajustes/", label: "Ajustes", icon: "settings", desktopOnly: true },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  useEffect(() => {
    // Pick up the queue left by a closed app.
    void runQueue();
    return watchAccount();
  }, []);

  const active = (href: string) =>
    href === "/" ? path === "/" : path.startsWith(href.slice(0, -1)) || (href === "/partidas/" && path.startsWith("/partida"));

  return (
    <div className="min-h-dvh md:pl-52">
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-52 md:border-r md:border-t-0 md:px-3 md:py-5"
      >
        <Link href="/" className="mb-6 hidden items-center gap-2 px-3 text-lg font-bold [font-stretch:118%] md:flex">
          <Logo /> EloUp
        </Link>
        <ul className="flex md:flex-col md:gap-1">
          {NAV.map((n) => (
            <li key={n.href} className={`flex-1 ${n.desktopOnly ? "hidden md:block" : ""}`}>
              <Link
                href={n.href}
                aria-current={active(n.href) ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-sm ${
                  active(n.href) ? "text-accent md:bg-raised" : "text-soft hover:text-ink"
                }`}
              >
                <Icon name={n.icon} />
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-[max(1rem,env(safe-area-inset-top))] md:px-8 md:pb-10 md:pt-8">
        <UpdateNotice />
        <QueueStrip />
        <main>{children}</main>
      </div>
    </div>
  );
}

function QueueStrip() {
  const settings = useSettings();
  const queue = useQueue();
  const waiting = useLiveQuery(() => db.games.where({ status: "queued" }).count()) ?? 0;
  if (!settings || !waiting) return null;
  const parts = Object.values(queue.active);
  const percent = parts.length ? Math.round((100 * parts.reduce((a, b) => a + b, 0)) / parts.length) : 0;
  return (
    <div className="panel mb-4 flex items-center gap-3 py-1 pl-4 pr-1" role="status">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">
          {settings.paused
            ? `Análisis en pausa: ${waiting} ${waiting === 1 ? "partida pendiente" : "partidas pendientes"}`
            : queue.elsewhere
              ? "El análisis sigue en otra pestaña"
              : `Analizando: ${waiting === 1 ? "queda 1 partida" : `quedan ${waiting} partidas`}`}
        </p>
        {!settings.paused && !queue.elsewhere && (
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-raised">
            <div className="h-full origin-left bg-accent transition-transform duration-300" style={{ transform: `scaleX(${percent / 100})` }} />
          </div>
        )}
      </div>
      <button
        className="btn min-w-11 px-0 text-soft hover:text-ink"
        onClick={() => void (settings.paused ? resume() : pause())}
        aria-label={settings.paused ? "Reanudar análisis" : "Pausar análisis"}
      >
        <Icon name={settings.paused ? "play" : "pause"} />
      </button>
    </div>
  );
}

/** Registers the service worker and offers new versions without forcing a reload. */
function UpdateNotice() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let reloading = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController && !reloading) {
        reloading = true;
        location.reload();
      }
    });
    navigator.serviceWorker
      .register(`${BASE}/sw.js`, { updateViaCache: "none" })
      .then((reg) => {
        if (reg.waiting) setWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const sw = reg.installing;
          sw?.addEventListener("statechange", () => {
            if (sw.state === "installed" && navigator.serviceWorker.controller) setWaiting(sw);
          });
        });
      })
      .catch((e) => console.error("Service worker:", e));
  }, []);
  if (!waiting) return null;
  return (
    <div className="panel mb-4 flex items-center justify-between gap-3 py-1 pl-4 pr-1" role="status">
      <p className="text-sm">Hay una versión nueva de EloUp.</p>
      <button className="btn text-accent" onClick={() => waiting.postMessage("skipWaiting")}>
        Actualizar
      </button>
    </div>
  );
}
