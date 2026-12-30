import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const names = ["ground", "surface", "raised", "line", "ink", "soft", "accent", "on-accent", "primary", "on-primary", "good", "inaccuracy", "mistake", "blunder", "wood", "on-wood", "wood-soft"];

// A phone on its side is as wide as a small tablet: height tells them apart.
const roomy = (width: number) => ({ raw: `(min-width: ${width}px) and (min-height: 501px)` });

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: {
    screens: { sm: roomy(640), md: roomy(768), lg: roomy(1024), wide: { raw: "(orientation: landscape) and (max-height: 500px)" } },
    extend: {
      colors: Object.fromEntries(names.map((n) => [n, token(n)])),
      fontFamily: { sans: ["var(--font-archivo)", "system-ui", "sans-serif"], serif: ["var(--font-serif)", "Georgia", "serif"] },
      fontSize: { xs: ["0.8125rem", "1.15rem"], sm: ["0.9375rem", "1.35rem"] },
    },
  },
  plugins: [],
};

export default config;
