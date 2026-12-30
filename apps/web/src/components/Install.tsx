"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Chrome fires this once, often before the button is on screen: keep it.
let saved: InstallPrompt | null = null;
const listeners = new Set<() => void>();
function save(e: InstallPrompt | null) {
  saved = e;
  listeners.forEach((l) => l());
}
if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    save(e as InstallPrompt);
  });
  addEventListener("appinstalled", () => save(null));
}

type Platform = "ios" | "android" | "desktop" | "installed";

function platform(): Platform {
  if (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return "installed";
  // iPadOS presents itself as a Mac with a touch screen.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(navigator.userAgent) ? "android" : "desktop";
}

/** Hidden once the app is installed, and on computers that can't install it. */
export default function Install() {
  const prompt = useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => saved, () => null);
  const [where, setWhere] = useState<Platform | null>(null);
  useEffect(() => setWhere(platform()), []);
  if (!where || where === "installed" || (where === "desktop" && !prompt)) return null;
  return (
    <section className="panel p-4">
      <h2>Instala EloUp</h2>
      {prompt ? (
        <>
          <p className="mt-1 text-sm text-soft">Se abre como una app y funciona sin conexión.</p>
          <button className="btn-primary mt-3 w-full" onClick={() => void prompt.prompt().then(() => save(null))}>Instalar</button>
        </>
      ) : where === "ios" ? (
        <p className="mt-1 text-sm text-soft">
          En Safari, toca <strong className="text-ink">Compartir</strong> y luego <strong className="text-ink">Añadir a pantalla de inicio</strong>. Hazlo antes de descargar tus partidas: en iPhone, la app instalada guarda sus datos aparte.
        </p>
      ) : (
        <p className="mt-1 text-sm text-soft">
          En Chrome, abre el menú <strong className="text-ink">⋮</strong> y toca <strong className="text-ink">Instalar aplicación</strong> o <strong className="text-ink">Añadir a pantalla de inicio</strong>.
        </p>
      )}
    </section>
  );
}
