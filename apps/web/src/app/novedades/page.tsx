"use client";

import { useEffect } from "react";
import { formatDate } from "@/components/ui";
import { RELEASES, VERSION } from "@/lib/changelog";
import { saveSettings } from "@/lib/db";

export default function News() {
  useEffect(() => void saveSettings({ seenVersion: VERSION }), []);
  return (
    <div className="mx-auto max-w-prose space-y-8">
      <header>
        <h1>Novedades</h1>
        <p className="num text-sm text-soft">Tienes la versión {VERSION}</p>
      </header>
      {RELEASES.map((r) => (
        <section key={r.version}>
          <h2>{r.title}</h2>
          <p className="num text-sm text-soft">Versión {r.version}, {formatDate(new Date(`${r.date}T12:00`).getTime())}</p>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            {r.changes.map((c) => (
              <div key={c.what} className="py-3">
                <dt className="font-medium">{c.what}</dt>
                <dd className="text-sm text-soft">{c.why}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
