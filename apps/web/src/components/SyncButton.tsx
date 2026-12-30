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

export default function SyncButton({ username, full, compact }: { username: string; full?: boolean; compact?: boolean }) {
  const { running, progress, error, message } = useSync();
  if (compact) {
    return (
      <div className="flex items-center gap-1">
        <p className="num max-w-44 text-right text-sm leading-tight text-wood-soft" role="status">{running ? syncLabel(progress) : error ? "No se pudo sincronizar" : message}</p>
        <button className="btn min-w-11 px-0 hover:bg-white/10" disabled={running} onClick={() => void startSync(username)} aria-label="Sincronizar" title={error ?? undefined}>
          <Icon name="sync" className={`h-5 w-5 ${running ? "animate-spin" : ""}`} />
        </button>
      </div>
    );
  }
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
