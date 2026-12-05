"use client";

import { useEffect } from "react";

export function RouteError({ error, reset, title = "No se pudo cargar esta sección." }: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
}) {
  useEffect(() => {
    console.error("A route boundary caught an application error.", { message: error.message, digest: error.digest });
  }, [error]);

  return <main className="route-error" role="alert" aria-labelledby="route-error-title">
    <div className="route-error-card">
      <span className="eyebrow">Banco Académico</span>
      <h1 id="route-error-title">{title}</h1>
      <p className="muted">Ocurrió un problema al mostrar la información. Puedes volver a intentarlo o actualizar la página.</p>
      <div className="route-error-actions">
        <button className="button" type="button" onClick={reset}>Reintentar</button>
        <button className="button button-secondary" type="button" onClick={() => window.location.reload()}>Actualizar la página</button>
      </div>
    </div>
  </main>;
}
