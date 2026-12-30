"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel space-y-3 p-5" role="alert">
      <h1 className="text-xl">Algo ha fallado</h1>
      <p className="text-sm text-soft">Tus partidas y análisis siguen guardados. Detalle: {error.message}</p>
      <button className="btn-primary" onClick={reset}>Reintentar</button>
    </div>
  );
}
