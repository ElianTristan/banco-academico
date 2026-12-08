"use client";

import { useState, useTransition } from "react";
import { resetManagedUserPassword } from "@/app/admin/actions";

export function ResetManagedPassword({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, startTransition] = useTransition();
  return <div>
    <button type="button" className="button button-secondary" onClick={() => setOpen(!open)}>Restablecer a contraseña genérica</button>
    {open && <form action={data => startTransition(async () => {
      try {
        const result = await resetManagedUserPassword(data);
        setMessage(result.ok ? "Contraseña restablecida. Se exigirá cambiarla al iniciar sesión." : result.error);
        if (result.ok) setOpen(false);
      } catch { setMessage("No se pudo completar el restablecimiento. Intenta de nuevo."); }
    })}>
      <input type="hidden" name="userId" value={userId}/>
      <p>Se reemplazará la contraseña de esta cuenta. Confirma tu identidad para continuar.</p>
      <label className="field"><span>Tu contraseña actual</span><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={256}/></label>
      <button className="button" disabled={busy}>{busy ? "Restableciendo…" : "Confirmar restablecimiento"}</button>
      <button type="button" className="button button-secondary" disabled={busy} onClick={() => setOpen(false)}>Cancelar</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </div>;
}
