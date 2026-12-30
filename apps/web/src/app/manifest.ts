import type { MetadataRoute } from "next";
import { BASE } from "@/lib/base";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${BASE}/`,
    name: "EloUp",
    short_name: "EloUp",
    description: "Tu entrenador de ajedrez, basado en tus propias partidas.",
    lang: "es",
    start_url: `${BASE}/`,
    // The landing page sits one level up and must be able to install the app.
    scope: `${BASE.replace(/\/app$/, "")}/`,
    display: "standalone",
    background_color: "#422817",
    theme_color: "#422817",
    categories: ["games", "education"],
    // Installed apps only take a new icon when its address changes: rename the files.
    icons: [
      { src: `${BASE}/icons/logo-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${BASE}/icons/logo-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${BASE}/icons/logo-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Entrenar", url: `${BASE}/entrenar/?sesion=hoy` },
      { name: "Partidas", url: `${BASE}/partidas/` },
    ],
  };
}
