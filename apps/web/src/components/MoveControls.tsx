import { Icon, type IconName } from "./icons";
import type { Explorer } from "./useExplorer";
import { figurine } from "@/lib/chess";

export function MoveControls({ ex, total, onFlip }: { ex: Explorer; total: number; onFlip: () => void }) {
  const button = (name: IconName, label: string, run: () => void, disabled = false) => (
    <button className="btn min-w-11 flex-1 px-0 text-ink hover:bg-raised" onClick={run} disabled={disabled} aria-label={label} title={label}>
      <Icon name={name} />
    </button>
  );
  const atStart = ex.ply < 0 && !ex.branch.active;
  const atEnd = ex.ply >= total - 1 && !ex.branch.active;
  return (
    <div className="flex">
      {button("first", "Ir al inicio", () => ex.seek(-1), atStart)}
      {button("prev", "Jugada anterior", () => ex.step(-1), ex.branch.active ? ex.branch.shown === 0 : atStart)}
      {button("next", "Jugada siguiente", () => ex.step(1), ex.branch.active ? ex.branch.shown === ex.branch.sans.length : atEnd)}
      {button("last", "Ir al final", () => ex.seek(total - 1), atEnd)}
      {button("flip", "Girar tablero", onFlip)}
    </div>
  );
}

export function BranchNotice({ ex }: { ex: Explorer }) {
  if (!ex.branch.active) return null;
  return (
    <div className="panel flex items-center gap-2 py-1 pl-4 pr-1 text-sm">
      <p className="min-w-0 flex-1">
        <span className="text-soft">Tu variante: </span>
        {ex.branch.sans.map((s, i) => (
          <button key={i} onClick={() => ex.branch.show(i + 1)} className={`px-1 py-1.5 ${i + 1 === ex.branch.shown ? "font-semibold text-accent" : ""}`}>
            {figurine(s)}
          </button>
        ))}
      </p>
      <button className="btn px-3 text-accent" onClick={ex.branch.leave}>Volver</button>
    </div>
  );
}
