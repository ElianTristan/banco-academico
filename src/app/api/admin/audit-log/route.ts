import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión como administrador." }, { status: 401 });
  const { data: profile, error: profileError } = await supabase.from("profiles").select("role,is_active").eq("id", user.id).maybeSingle();
  if (profileError || profile?.role !== "administrador" || profile.is_active !== true) return NextResponse.json({ error: "No tienes permiso para consultar la bitácora." }, { status: 403 });

  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.get("page") ?? "1", 10) || 1));
  const pageSize = 50;
  const search = (params.get("q") ?? "").replace(/[^\p{L}\p{N}@._ -]/gu, " ").trim().slice(0, 80);
  const role = params.get("role");
  const moduleName = (params.get("module") ?? "").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 80);
  const action = (params.get("action") ?? "").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 120);
  const result = params.get("result");
  const from = params.get("from");
  const to = params.get("to");
  let query = supabase.from("audit_log").select("id,created_at,actor_id,actor_nombre,actor_rol,accion,modulo,recurso_tipo,recurso_id,antes,despues,resultado,mensaje_error", { count: "exact" }).order("created_at", { ascending: false });
  if (search) query = query.or(`actor_nombre.ilike.%${search}%,accion.ilike.%${search}%,modulo.ilike.%${search}%,recurso_id.ilike.%${search}%`);
  if (["alumno", "docente", "administrador", "sistema"].includes(role ?? "")) query = query.eq("actor_rol", role!);
  if (moduleName) query = query.eq("modulo", moduleName);
  if (action) query = query.eq("accion", action);
  if (["correcto", "fallido"].includes(result ?? "")) query = query.eq("resultado", result!);
  if (from && !Number.isNaN(Date.parse(from))) query = query.gte("created_at", new Date(from).toISOString());
  if (to && !Number.isNaN(Date.parse(to))) {
    const until = new Date(`${to}T00:00:00Z`);
    until.setUTCDate(until.getUTCDate() + 1);
    query = query.lt("created_at", until.toISOString());
  }
  const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  if (error) {
    console.error("Could not load the structured audit log.", { code: error.code, message: error.message });
    return NextResponse.json({ error: "No se pudo cargar la bitácora. Confirma que esté aplicada la migración 0019." }, { status: 500 });
  }
  return NextResponse.json({ items: data ?? [], total: count ?? 0, page, pageSize }, { headers: { "Cache-Control": "no-store" } });
}
