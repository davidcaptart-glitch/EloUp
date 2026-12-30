const PATHS = {
  home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  games: "M4 5h16M4 12h16M4 19h10",
  train: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  coach: "M4 19V9M10 19V5M16 19v-7M21 19H3",
  academy: "M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
  board: "M4 4h16v16H4zM12 4v16M4 12h16",
  sync: "M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5",
  first: "M18 6l-6 6 6 6M8 6v12",
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  last: "M6 6l6 6-6 6M16 6v12",
  flip: "M8 4v14l-3-3M16 20V6l3 3",
  check: "M5 13l4 4L19 7",
  cross: "M6 6l12 12M18 6L6 18",
  pause: "M9 5v14M15 5v14",
  play: "M8 5l11 7-11 7z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** A pawn climbing: the same drawing as the app icon (scripts/icons.mjs). */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="15 4 70 93" className={className} aria-hidden="true">
      <g className="fill-accent">
        <circle cx="50" cy="20" r="14" />
        <path d="M50 38 70 56V68L50 50 30 68V56Z" />
      </g>
      <g className="fill-accent/60">
        <path d="M50 57 68 73Q70 78 75 81H25Q30 78 32 73Z" />
        <rect x="19" y="85" width="62" height="10" rx="3" />
      </g>
    </svg>
  );
}
