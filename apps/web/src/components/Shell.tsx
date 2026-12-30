"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { db } from "@/lib/db";
import { pause, resume, runQueue } from "@/lib/queue";
import { watchAccount } from "@/lib/syncStore";
import { applyUpdate, watchUpdates } from "@/lib/update";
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
    const stop = [watchAccount(), watchUpdates()];
    return () => stop.forEach((s) => s());
  }, []);
  useEffect(() => applyUpdate(), [path]);

  const active = (href: string) =>
    href === "/" ? path === "/" : path.startsWith(href.slice(0, -1)) || (href === "/partidas/" && path.startsWith("/partida"));

  return (
    <div className="min-h-dvh md:pl-52 wide:pl-[calc(4rem+env(safe-area-inset-left))]">
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 bg-[#171614] pb-[env(safe-area-inset-bottom)] text-[#b5ada2] md:inset-y-0 md:right-auto md:w-52 md:px-3 md:py-5 wide:inset-y-0 wide:right-auto wide:w-[calc(4rem+env(safe-area-inset-left))] wide:pb-0 wide:pl-[env(safe-area-inset-left)]"
      >
        <QueueLine />
        <Link href="/" className="mb-4 hidden min-h-11 items-center gap-2 px-3 font-serif text-xl font-semibold text-[#f5f1e9] md:flex">
          <Logo /> EloUp
        </Link>
        <ul className="flex md:flex-col md:gap-1 wide:h-full wide:flex-col">
          {NAV.map((n) => (
            <li key={n.href} className={`flex-1 md:flex-none ${n.desktopOnly ? "hidden md:block" : ""}`}>
              <Link
                href={n.href}
                aria-current={active(n.href) ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded md:px-3 md:text-sm wide:h-full wide:min-h-0 ${
                  active(n.href) ? "text-white [&>svg]:text-[#d8bd9b] md:bg-white/10" : "hover:text-white"
                }`}
              >
                <Icon name={n.icon} />
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mx-auto max-w-6xl px-4 pb-28 pt-[--top] md:px-8 md:pb-10 md:pt-8 wide:mx-0 wide:max-w-none wide:pb-4 wide:pt-0">
        <main>{children}</main>
      </div>
    </div>
  );
}

/** Progress of the analysis on the edge of the menu, wherever I am. */
function QueueLine() {
  const settings = useSettings();
  const parts = Object.values(useQueue().active);
  if (!settings || settings.paused || !parts.length) return null;
  const share = parts.reduce((a, b) => a + b, 0) / parts.length;
  return <div className="absolute inset-x-0 top-0 h-0.5 origin-left bg-[#d8bd9b] transition-transform duration-300" style={{ transform: `scaleX(${share})` }} aria-hidden="true" />;
}

/** The same with words and a button, on the screens about my games. */
export function QueueStrip() {
  const settings = useSettings();
  const queue = useQueue();
  const waiting = useLiveQuery(() => db.games.where({ status: "queued" }).count()) ?? 0;
  if (!settings || !waiting) return null;
  const parts = Object.values(queue.active);
  const percent = parts.length ? Math.round((100 * parts.reduce((a, b) => a + b, 0)) / parts.length) : 0;
  return (
    <div className="panel flex items-center gap-3 py-1 pl-4 pr-1" role="status">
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
