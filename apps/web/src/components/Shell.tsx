"use client";

import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { countWork, keepAwake, pause, resume, watchQueue } from "@/lib/queue";
import { watchAccount } from "@/lib/syncStore";
import { applyUpdate, watchUpdates } from "@/lib/update";
import { useQueue, useSettings } from "./hooks";
import { Icon, Logo, type IconName } from "./icons";

/** With only a few left it is not worth asking. */
const MANY = 5;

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
    const stop = [watchQueue(), watchAccount(), watchUpdates()];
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

/** "unas 3 horas", from the games just finished. */
function timeLeft(ms: number): string {
  const minutes = ms / 60_000;
  if (minutes < 1.5) return "menos de 2 minutos";
  if (minutes < 90) return `unos ${Math.round(minutes)} minutos`;
  const hours = Math.round(minutes / 60);
  return `unas ${hours} horas`;
}

/** The same with words and a button, on the screens about my games. */
export function QueueStrip() {
  const settings = useSettings();
  const queue = useQueue();
  const work = useLiveQuery(countWork);
  if (!settings || !work?.waiting) return null;
  const { waiting, done } = work;
  const { paused } = settings;
  const working = !paused && !queue.elsewhere && !queue.problem;
  const partial = Object.values(queue.active).reduce((a, b) => a + b, 0);
  const total = waiting + done;
  return (
    <div className="panel py-1" role="status">
      <div className="flex items-center gap-3 pl-4 pr-1">
        <div className="min-w-0 flex-1 py-2">
          <p className="num text-sm font-semibold">
            {paused ? "Análisis en pausa" : queue.elsewhere ? "El análisis sigue en otra pestaña" : queue.problem ? "El análisis se ha parado" : "Analizando tus partidas"}: {done} de {total}
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised">
            <div className="h-full origin-left bg-accent transition-transform duration-300" style={{ transform: `scaleX(${(done + partial) / total})` }} />
          </div>
          <p className="num mt-2 text-sm text-soft">
            {queue.problem && !paused
              ? `${queue.problem}. Lo intentaré otra vez cuando vuelvas a abrir la app.`
              : working && queue.pace
                ? `Quedan ${timeLeft(queue.pace * waiting)} con la app abierta. Sigue donde lo dejó.`
                : "Avanza mientras la app está abierta y sigue donde lo dejó."}
          </p>
        </div>
        <button
          className="btn min-w-11 self-start px-0 text-soft hover:text-ink"
          onClick={() => void (paused || queue.problem ? resume() : pause())}
          aria-label={paused || queue.problem ? "Reanudar análisis" : "Pausar análisis"}
        >
          <Icon name={paused || queue.problem ? "play" : "pause"} />
        </button>
      </div>
      {working && waiting > MANY && (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-line px-4 text-sm">
          <span>Mantener la pantalla encendida</span>
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-accent" checked={queue.awake} onChange={(e) => keepAwake(e.target.checked)} />
        </label>
      )}
    </div>
  );
}
