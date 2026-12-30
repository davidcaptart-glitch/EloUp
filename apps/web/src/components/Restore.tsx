"use client";

import { useState } from "react";
import { readBackup, restoreBackup } from "@/lib/backup";
import { restartQueue } from "@/lib/queue";
import { ErrorNote } from "./ui";

/** Picks a backup and adds it to this device. */
export default function Restore({ className = "btn-plain" }: { className?: string }) {
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function load(file?: File) {
    if (!file) return;
    setError(null);
    setNote("Restaurando… No cierres la app.");
    try {
      const added = await restoreBackup(readBackup(await file.text()));
      setNote(`Restaurada: ${added.games} partidas y ${added.analyses} análisis nuevos.`);
      restartQueue();
    } catch (e) {
      setNote(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <>
      <label className={`${className} cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-accent`}>
        Restaurar copia
        <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <p className="w-full text-sm empty:hidden" role="status">{note}</p>
      {error && <div className="w-full"><ErrorNote>{error}</ErrorNote></div>}
    </>
  );
}
