import { useEffect, useState } from "react";
import { Icon, type IconName } from "./icons";
import type { Explorer } from "./useExplorer";
import { figurine } from "@/lib/chess";

export function MoveControls({ ex, total, onFlip }: { ex: Explorer; total: number; onFlip: () => void }) {
  const button = (name: IconName, label: string, run: () => void, disabled = false) => (
    <button className="btn min-h-11 min-w-0 flex-1 px-0 hover:bg-white/10" onClick={run} disabled={disabled} aria-label={label} title={label}>
      <Icon name={name} />
    </button>
  );
  const atStart = ex.ply < 0 && !ex.branch.active;
  const atEnd = ex.ply >= total - 1 && !ex.branch.active;
  const done = ex.branch.active ? ex.branch.shown === ex.branch.sans.length : atEnd;
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (done) return setPlaying(false);
    const timer = setTimeout(() => ex.step(1), 1000);
    return () => clearTimeout(timer);
  }, [playing, done, ex]);
  function toggle() {
    if (!playing && done) {
      if (ex.branch.active) ex.branch.show(0);
      else ex.seek(-1);
    }
    setPlaying(!playing);
  }
  return (
    <div className="flex">
      {button("first", "Ir al inicio", () => ex.seek(-1), atStart)}
      {button("prev", "Jugada anterior", () => ex.step(-1), ex.branch.active ? ex.branch.shown === 0 : atStart)}
      {button(playing ? "pause" : "play", playing ? "Parar" : "Reproducir la partida", toggle, !total && !ex.branch.active)}
      {button("next", "Jugada siguiente", () => ex.step(1), ex.branch.active ? ex.branch.shown === ex.branch.sans.length : atEnd)}
      {button("last", "Ir al final", () => ex.seek(total - 1), atEnd)}
      {button("flip", "Girar tablero", onFlip)}
    </div>
  );
}

export function BranchNotice({ ex, saved, onSave }: { ex: Explorer; saved?: boolean; onSave?: () => void }) {
  if (!ex.branch.active) return null;
  return (
    <div className="panel flex items-center gap-2 py-1 pl-4 pr-1 text-sm">
      <p className="max-h-28 min-w-0 flex-1 overflow-y-auto">
        <span className="text-soft">Tu variante: </span>
        {ex.branch.sans.map((s, i) => (
          <button key={i} onClick={() => ex.branch.show(i + 1)} className={`px-1 py-1.5 ${i + 1 === ex.branch.shown ? "font-semibold text-accent" : ""}`}>
            {figurine(s)}
          </button>
        ))}
      </p>
      {onSave && <button className="btn px-3 text-accent" onClick={onSave} disabled={saved}>{saved ? "Guardada" : "Guardar"}</button>}
      <button className="btn px-3 text-accent" onClick={ex.branch.leave}>Volver</button>
    </div>
  );
}
