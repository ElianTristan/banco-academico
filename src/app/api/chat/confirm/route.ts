import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hashPendingActionToken } from "@/lib/agent/pending-actions";
import { recordAuditEvent } from "@/lib/audit";
import { createManagedUser, createManagedAdministrator, resetManagedUserPassword } from "@/app/admin/actions";

const schema = z.object({ id: z.string().uuid(), token: z.string().min(40).max(100), cancel: z.boolean().default(false), fields: z.record(z.string(), z.string().max(256)).default({}) }).strict();
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  let sameOrigin = false;
  try {
    const source = new URL(origin ?? "");
    // Next's internal request URL can use localhost behind its proxy. Host is the public request authority.
    const host = request.headers.get("host") ?? new URL(request.url).host;
    sameOrigin = ["http:", "https:"].includes(source.protocol) && source.host === host;
  } catch { /* Missing or malformed Origin is always rejected. */ }
  if (!sameOrigin) return NextResponse.json({ error: "Origen de solicitud no permitido." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "La confirmación no es válida." }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión de nuevo." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role,is_active").eq("id", user.id).maybeSingle();
  if (!profile?.is_active || user.app_metadata?.must_change_password === true || user.user_metadata?.must_change_password === true) return NextResponse.json({ error: "Tu cuenta no puede ejecutar esta acción." }, { status: 403 });
  // Conditional UPDATE consumes a token once, even when two requests arrive together.
  const { data: pending, error } = await supabase.from("assistant_pending_actions").update({ used_at: new Date().toISOString() })
    .eq("id", parsed.data.id).eq("user_id", user.id).eq("token_hash", hashPendingActionToken(parsed.data.token))
    .is("used_at", null).gt("expires_at", new Date().toISOString()).select("tool_name,arguments").maybeSingle();
  if (error || !pending) return NextResponse.json({ error: "La acción venció, ya se atendió o no está habilitada. Pide una nueva tarjeta a Banky." }, { status: 409 });
  const audit = async (ok: boolean, phase: string) => recordAuditEvent({ actorId: user.id, action: `banky_${pending.tool_name}`, module: "Asistente", resourceType: "accion", resourceId: parsed.data.id, result: ok ? "correcto" : "fallido", after: { fase: phase } });
  if (parsed.data.cancel) { await audit(true, "cancelada"); return NextResponse.json({ message: "Acción cancelada. No se modificaron datos." }); }
  // Record intent before making any domain change; fail closed when audit is unavailable.
  if (!await audit(true, "confirmada")) return NextResponse.json({ error: "No se pudo registrar la confirmación en bitácora. No se ejecutó la acción." }, { status: 503 });
  let result: { ok: boolean; error?: string } = { ok: false, error: "La herramienta no está permitida para tu rol." };
  try {
    if (["inscribir_materia", "baja_materia"].includes(pending.tool_name) && profile.role === "alumno") {
      const args = z.object({ groupId: z.string().uuid() }).strict().safeParse(pending.arguments);
      if (args.success) {
        const { data, error } = await supabase.rpc("banky_set_own_enrollment", { target_group_id: args.data.groupId, enroll: pending.tool_name === "inscribir_materia" });
        result = { ok: !error && data === true, error: error ? "No se pudo actualizar tu carga. El grupo puede no estar disponible o falta habilitar las inscripciones." : undefined };
      }
    }
    if (pending.tool_name === "crear_usuario" && profile.role === "administrador") {
      const args = z.object({ role: z.enum(["alumno", "docente", "administrador"]) }).strict().safeParse(pending.arguments);
      if (args.success) {
        const fields = parsed.data.fields;
        // Explicit allowlist: never forward additional form keys to server actions.
        const data = new FormData();
        for (const key of ["firstName", "lastName", "email"]) data.set(key, fields[key] ?? "");
        if (args.data.role === "administrador") {
          data.set("currentPassword", fields.currentPassword ?? "");
          result = await createManagedAdministrator(data);
        } else {
          data.set("role", args.data.role);
          for (const key of ["controlNumber", "employeeNumber", "department"]) data.set(key, fields[key] ?? "");
          // All agent account writes require reauthentication, including non-admin accounts.
          const { createPasswordVerificationClient } = await import("@/lib/supabase/server");
          const verifier = createPasswordVerificationClient();
          const verified = await verifier.auth.signInWithPassword({ email: user.email ?? "", password: fields.currentPassword ?? "" });
          if (verified.error || verified.data.user?.id !== user.id) result = { ok: false, error: "Tu contraseña actual no es correcta o no se pudo verificar." };
          else { await verifier.auth.signOut({ scope: "local" }); result = await createManagedUser(data); }
        }
      }
    }
    if (pending.tool_name === "restablecer_contrasena" && profile.role === "administrador") {
      const data = new FormData();
      data.set("userId", parsed.data.fields.userId ?? ""); data.set("currentPassword", parsed.data.fields.currentPassword ?? "");
      result = await resetManagedUserPassword(data);
    }
    const logged = await audit(result.ok, "ejecutada");
    if (!result.ok) return NextResponse.json({ error: result.error ?? "No se pudo ejecutar la acción." }, { status: 400 });
    return NextResponse.json({ message: logged ? "Acción completada correctamente." : "Acción completada; no se pudo registrar el resultado en bitácora." });
  } catch {
    await audit(false, "error");
    return NextResponse.json({ error: "No pude completar la acción. Revisa el resultado antes de volver a intentarlo." }, { status: 500 });
  }
}
