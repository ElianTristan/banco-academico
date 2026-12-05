"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="es"><body><main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, fontFamily: "Arial, sans-serif", color: "#18304f" }}><section style={{ maxWidth: 520 }} role="alert"><p>Banco Académico</p><h1>No se pudo cargar la aplicación.</h1><p>Ocurrió un problema al mostrar la página. Puedes volver a intentarlo o actualizarla.</p><button type="button" onClick={reset}>Reintentar</button><button type="button" onClick={() => window.location.reload()} style={{ marginLeft: 10 }}>Actualizar la página</button></section></main></body></html>;
}
