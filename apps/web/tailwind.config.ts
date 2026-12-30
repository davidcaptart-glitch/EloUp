import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: {
    extend: {
      colors: {
        ground: token("ground"),
        surface: token("surface"),
        raised: token("raised"),
        line: token("line"),
        ink: token("ink"),
        soft: token("soft"),
        accent: token("accent"),
        "on-accent": token("on-accent"),
        good: token("good"),
        inaccuracy: token("inaccuracy"),
        mistake: token("mistake"),
        blunder: token("blunder"),
      },
      fontFamily: { sans: ["var(--font-archivo)", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};

export default config;
