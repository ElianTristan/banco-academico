import "server-only";

import { isIP } from "node:net";
import { headers } from "next/headers";
import { createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server";

type AuditInput = {
  actorId?: string | null;
  action: string;
  module: string;
  resourceType?: string | null;
  resourceId?: string | null;
  before?: unknown;
  after?: unknown;
  result?: "correcto" | "fallido";
  errorMessage?: string | null;
};

export async function recordAuditEvent(input: AuditInput) {
  if (!hasSupabaseServiceRoleConfig()) {
    console.error("Audit event was not stored because server-side Supabase credentials are missing.", { action: input.action, module: input.module });
    return false;
  }

  const service = createServiceRoleClient();
  const [requestHeaders, profileResult] = await Promise.all([
    headers(),
    input.actorId
      ? service.from("profiles").select("first_name,last_name,role").eq("id", input.actorId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (profileResult.error) console.error("Could not load audit actor details.", profileResult.error);
  const profile = profileResult.data;
  const actorName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || "Sistema";
  const forwardedIp = requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    ?? requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? null;
  const ip = forwardedIp && isIP(forwardedIp) ? forwardedIp : null;
  const { error } = await service.rpc("registrar_evento", {
    target_actor_id: input.actorId ?? null,
    target_actor_nombre: actorName,
    target_actor_rol: profile?.role ?? "sistema",
    target_accion: input.action,
    target_modulo: input.module,
    target_recurso_tipo: input.resourceType ?? null,
    target_recurso_id: input.resourceId ?? null,
    target_antes: input.before ?? null,
    target_despues: input.after ?? null,
    target_ip: ip,
    target_user_agent: requestHeaders.get("user-agent")?.slice(0, 1000) ?? null,
    target_resultado: input.result ?? "correcto",
    target_mensaje_error: input.errorMessage?.slice(0, 1000) ?? null,
  });
  if (error) {
    console.error("Could not write a structured audit event.", { action: input.action, module: input.module, code: error.code, message: error.message });
    return false;
  }
  return true;
}
