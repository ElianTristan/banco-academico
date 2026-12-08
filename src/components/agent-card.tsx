"use client";

import Link from "next/link";
import { useState } from "react";
import type { AgentCard as Card } from "@/lib/agent/types";

export function AgentCard({ card }: { card: Card }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [finished, setFinished] = useState(false);
  if (card.type === "navigation") return <Link className="assistant-action" href={card.href}>{card.label} ↗</Link>;
  if (card.type === "material") return <div className="assistant-tool-card"><strong>{card.title}</strong><p>{card.description}</p>{card.downloadUrl && <a className="assistant-action" href={card.downloadUrl} target="_blank" rel="noreferrer">Descargar material</a>}</div>;
  if (card.type === "link") return /^https?:\/\//.test(card.url) ? <a className="assistant-action" href={card.url} target="_blank" rel="noreferrer">{card.title}</a> : null;
  if (card.type === "user") return <div className="assistant-tool-card">{card.displayName} · {card.role}{card.userId && <p>Identificador para restablecimiento: <code>{card.userId}</code></p>}</div>;
  const action = card;
  const creating = action.summary.startsWith("Crear cuenta");
  const resetting = action.summary.startsWith("Restablecer contraseña");
  async function confirm(cancel: boolean, fields: Record<string, string> = {}) {
    setBusy(true); setResult("");
    try {
      const response = await fetch("/api/chat/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: action.id, token: action.token, cancel, fields }) });
      const body = await response.json();
      setResult(body.message ?? body.error ?? "No se pudo procesar la acción.");
      // Tokens are consumed before execution; never retry a failed mutation automatically.
      setFinished(true);
    } catch { setResult("No pude confirmar el resultado. Revisa tus datos antes de solicitar otra tarjeta."); setFinished(true); }
    finally { setBusy(false); }
  }
  return <div className="assistant-tool-card">
    <strong>{action.summary}</strong><p>Solo se ejecutará cuando confirmes. La tarjeta vence en 10 minutos.</p>
    {!finished && <form onSubmit={event => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      void confirm(false, Object.fromEntries([...data].map(([key,value]) => [key,String(value)])));
    }}>
      {creating && <>
        <label className="field"><span>Nombre(s)</span><input name="firstName" required maxLength={80}/></label>
        <label className="field"><span>Apellidos</span><input name="lastName" required maxLength={100}/></label>
        <label className="field"><span>Correo</span><input name="email" type="email" required maxLength={254}/></label>
        {action.summary.endsWith("alumno") && <label className="field"><span>Número de control</span><input name="controlNumber" required maxLength={40}/></label>}
        {action.summary.endsWith("docente") && <><label className="field"><span>Número de trabajador</span><input name="employeeNumber" required maxLength={40}/></label><label className="field"><span>Departamento</span><input name="department" required maxLength={120}/></label></>}
      </>}
      {resetting && <label className="field"><span>Identificador de cuenta (UUID)</span><input name="userId" required maxLength={36}/></label>}
      {(creating || resetting) && <><label className="field"><span>Tu contraseña actual</span><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={256}/></label><small>Estos campos se envían al servidor del Banco Académico y no al modelo de IA.</small></>}
      <div className="assistant-card-buttons"><button className="button" disabled={busy}>{busy ? "Procesando…" : "Confirmar"}</button><button type="button" className="button button-secondary" disabled={busy} onClick={() => void confirm(true)}>Cancelar</button></div>
    </form>}
    {result && <p role="status">{result}</p>}
  </div>;
}
