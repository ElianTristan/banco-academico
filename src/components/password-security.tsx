"use client";

import { useState, useTransition } from "react";
import { changeProfilePassword } from "@/app/auth/actions";

export function PasswordSecurity() {
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, startTransition] = useTransition();
  return <form className="profile-form px-5 py-7 sm:px-10 sm:py-9" action={data => {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await changeProfilePassword(data);
        setOk(result.ok);
        setMessage(result.ok ? "Contraseña actualizada correctamente." : result.error);
      } catch { setOk(false); setMessage("No se pudo completar el cambio. Intenta de nuevo."); }
    });
  }}>
    <h2>Seguridad</h2><p className="muted">Cambia tu contraseña de acceso.</p>
    <div className="form-grid">
      <label className="field fullcol"><span>Contraseña actual</span><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={256}/></label>
      <label className="field"><span>Nueva contraseña</span><input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={256}/></label>
      <label className="field"><span>Confirmar nueva contraseña</span><input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={256}/></label>
    </div>
    <p className="muted">Usa al menos 8 caracteres y una contraseña personal.</p>
    {message && <p className={ok ? "form-success" : "form-error"} role="status">{message}</p>}
    <button className="button" disabled={busy}>{busy ? "Guardando…" : "Guardar contraseña"}</button>
  </form>;
}
