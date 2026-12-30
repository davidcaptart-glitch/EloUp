"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BOARD_THEMES, PIECE_SETS, pieceUrl } from "@/components/Board";
import { useSettings } from "@/components/hooks";
import Install from "@/components/Install";
import SyncButton from "@/components/SyncButton";
import { ErrorNote, Skeleton } from "@/components/ui";
import { BASE } from "@/lib/base";
import { createBackup, readBackup, restoreBackup } from "@/lib/backup";
import { restartQueue, runQueue } from "@/lib/queue";
import { playSound } from "@/lib/sound";
import { VERSION } from "@/lib/changelog";
import { saveSettings, type Settings } from "@/lib/db";

export default function SettingsPage() {
  const s = useSettings();
  if (!s) return <Skeleton className="h-96" />;
  return (
    <div className="max-w-2xl space-y-8">
      <h1>Ajustes</h1>
      <Install />
      <Account key={s.username} s={s} />
      <section className="space-y-4">
        <h2>Análisis</h2>
        <Choice label="Profundidad" hint="Más profundidad encuentra más, pero tarda más y gasta batería." value={s.depth} onChange={(depth) => saveSettings({ depth })} options={[[10, "Rápida"], [12, "Normal"], [14, "Alta"], [16, "Máxima"]]} />
        <Choice label="Partidas a la vez" hint="Más a la vez termina antes, pero calienta más el móvil." value={s.workers} onChange={(workers) => void saveSettings({ workers }).then(restartQueue)} options={[[1, "1"], [2, "2"], [4, "4"]]} />
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm font-medium">
          <span>Analizar todas mis partidas<span className="block font-normal text-soft">Las nuevas primero y después todo tu historial, mientras la app está abierta.</span></span>
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-accent" checked={s.analyzeAll} onChange={(e) => void saveSettings({ analyzeAll: e.target.checked }).then(runQueue)} />
        </label>
      </section>
      <section className="space-y-3">
        <h2>Tablero</h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(BOARD_THEMES).map(([id, t]) => (
            <button key={id} aria-pressed={s.boardTheme === id} onClick={() => void saveSettings({ boardTheme: id })} className={`w-[5.5rem] rounded p-1.5 text-sm font-medium ${s.boardTheme === id ? "bg-accent text-on-accent" : "bg-raised hover:bg-line"}`}>
              <span className="mb-1 block aspect-square rounded" style={{ background: `url(${BASE}/boards/${id}.webp) 0 0 / 400% 400%` }} aria-hidden="true" />
              {t.label}
            </button>
          ))}
        </div>
        <h3 className="pt-2 text-sm font-medium">Piezas</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(PIECE_SETS).map(([id, label]) => (
            <button key={id} aria-pressed={s.pieceSet === id} onClick={() => void saveSettings({ pieceSet: id })} className={`rounded p-1.5 text-sm font-medium ${s.pieceSet === id ? "bg-accent text-on-accent" : "bg-raised hover:bg-line"}`}>
              <span className="mb-1 flex rounded bg-[#c39a6b]" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {["wN", "bQ"].map((p) => <img key={p} src={pieceUrl(id, p)} alt="" className="h-12 w-12" />)}
              </span>
              {label}
            </button>
          ))}
        </div>
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium">
          Sonido de las piezas
          <input type="checkbox" className="h-5 w-5 accent-accent" checked={s.sound} onChange={(e) => { void saveSettings({ sound: e.target.checked }); if (e.target.checked) playSound("move"); }} />
        </label>
        <Choice label="Rival al seguir una partida" hint="El nivel del motor cuando juegas contra él. Es aproximado." value={s.rivalElo} onChange={(rivalElo) => saveSettings({ rivalElo })} options={[[0, "Como el mío"], [1400, "1400"], [1900, "1900"], [3190, "Máximo"]]} />
      </section>
      <BackupSection />
      <section className="space-y-2 text-sm text-soft">
        <h2 className="text-ink">Acerca de</h2>
        <p>Versión {VERSION}. <Link className="text-accent underline" href="/novedades/">Qué ha cambiado</Link></p>
        <p>EloUp no envía tus partidas a ningún servidor. Solo consulta Chess.com para descargarlas y Lichess para añadir problemas.</p>
        <p>
          Basado en <a className="underline" href="https://github.com/PrestonYadegar/chess-coach">chess-coach</a> (MIT). Motor: <a className="underline" href="https://github.com/nmrugg/stockfish.js">Stockfish.js 19</a> (<a className="underline" href={`${BASE}/engine/LICENSE.txt`}>GPLv3</a>). Aperturas y problemas: Lichess (CC0). Piezas de <a className="underline" href={`${BASE}/pieces/LICENSES.md`}>varios autores</a>.
        </p>
      </section>
    </div>
  );
}

function Account({ s }: { s: Settings }) {
  const [name, setName] = useState(s.username);
  return (
    <section className="space-y-3">
      <h2>Chess.com</h2>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void saveSettings({ username: name.trim().toLowerCase() }); }}>
        <input className="field" aria-label="Usuario de Chess.com" value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <button className="btn-plain" disabled={name.trim().toLowerCase() === s.username || !name.trim()}>Cambiar</button>
      </form>
      {s.username && <p className="text-sm">Vinculado con <span className="font-semibold">{s.username}</span>. Con la app abierta, EloUp busca partidas nuevas cada minuto, y también al volver a ella.</p>}
      <p className="text-sm text-soft">Si cambias de usuario, las partidas del anterior se conservan y vuelven al recuperarlo.</p>
      {s.username && <SyncButton username={s.username} full />}
    </section>
  );
}

function Choice({ label, hint, value, options, onChange }: { label: string; hint: string; value: number; options: [number, string][]; onChange: (v: number) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{label}</legend>
      <p className="text-sm text-soft">{hint}</p>
      <div className="mt-2 flex rounded bg-raised">
        {options.map(([v, l]) => (
          <button key={v} aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-11 flex-1 rounded px-2 text-sm font-medium ${v === value ? "bg-primary text-on-primary" : "text-soft hover:text-ink"}`}>{l}</button>
        ))}
      </div>
    </fieldset>
  );
}

function BackupSection() {
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<string | null>(null);
  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => setUsage(e.usage ? `${(e.usage / 1_048_576).toFixed(0)} MB usados en este dispositivo.` : null));
  }, []);

  async function save() {
    setError(null);
    const file = new File([JSON.stringify(await createBackup())], `eloup-${new Date().toISOString().slice(0, 10)}.json`, { type: "application/json" });
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote("Copia creada.");
  }
  async function load(file?: File) {
    if (!file) return;
    setError(null);
    setNote("Restaurando…");
    try {
      const added = await restoreBackup(readBackup(await file.text()));
      setNote(`Restaurada: ${added.games} partidas y ${added.analyses} análisis nuevos.`);
    } catch (e) {
      setNote(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <section className="space-y-3">
      <h2>Copia de seguridad</h2>
      <p className="max-w-prose text-sm text-soft">Tus análisis y tu progreso viven solo aquí. Guarda una copia para no perderlos o para llevarlos a otro dispositivo. Restaurar añade lo que falta y no borra nada. {usage}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-plain" onClick={() => void save().catch((e: Error) => setError(e.message))}>Guardar copia</button>
        <label className="btn-plain cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-accent">
          Restaurar copia
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      <p className="text-sm" role="status">{note}</p>
      {error && <ErrorNote>{error}</ErrorNote>}
    </section>
  );
}
