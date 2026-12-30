import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Archivo, Source_Serif_4 } from "next/font/google";
import Shell from "@/components/Shell";
import { BASE } from "@/lib/base";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], weight: "600", variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: { default: "EloUp", template: "%s · EloUp" },
  description: "Tu entrenador de ajedrez, basado en tus propias partidas.",
  applicationName: "EloUp",
  appleWebApp: { capable: true, title: "EloUp", statusBarStyle: "default" },
  icons: { icon: `${BASE}/icons/icon.svg`, apple: `${BASE}/icons/apple-touch-icon.png` },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#422817" },
    { media: "(prefers-color-scheme: dark)", color: "#2b1a0f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${archivo.variable} ${serif.variable}`} style={{ "--table": `url(${BASE}/boards/table.webp)` } as React.CSSProperties}>
      <body className="font-sans">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
