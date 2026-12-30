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
    background_color: "#2952d6",
    theme_color: "#0d121f",
    categories: ["games", "education"],
    icons: [
      { src: `${BASE}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${BASE}/icons/icon-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${BASE}/icons/maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Entrenar", url: `${BASE}/entrenar/?sesion=hoy` },
      { name: "Partidas", url: `${BASE}/partidas/` },
    ],
  };
}
