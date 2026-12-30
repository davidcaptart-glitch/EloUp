"use client";

import { useSyncExternalStore } from "react";
import type { SyncProgress } from "@/lib/sync";
import { startSync, syncState } from "@/lib/syncStore";
import { Icon } from "./icons";
import { ErrorNote } from "./ui";

export function useSync() {
  return useSyncExternalStore(syncState.subscribe, syncState.get, syncState.initial);
}

export function syncLabel(p: SyncProgress | null): string {
  return p?.total ? `Mes ${Math.min(p.done + 1, p.total)} de ${p.total}, ${p.inserted} partidas nuevas` : "Conectando con Chess.com";
}

export default function SyncButton({ username, full }: { username: string; full?: boolean }) {
  const { running, progress, error, message } = useSync();
  return (
    <div>
      <button className="btn-plain" disabled={running} onClick={() => void startSync(username, { full })}>
        <Icon name="sync" className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
        {full ? "Volver a descargar todo" : "Sincronizar"}
      </button>
      <p className="num mt-1 text-sm text-soft" role="status">{running ? syncLabel(progress) : message}</p>
      {error && <div className="mt-2"><ErrorNote>{error}</ErrorNote></div>}
    </div>
  );
}
