import { z } from "zod";
import { defineTool, type AgentTool } from "@/lib/agent/types";

const allRoles = ["alumno", "docente", "administrador"] as const;
const staffRoles = ["docente", "administrador"] as const;
const adminRoles = ["administrador"] as const;

function safePattern(value: string) {
  return value.replace(/[,%()_*\\]/g, " ").trim().slice(0, 80);
}

const searchMaterials = defineTool({
  name: "buscar_materiales",
  description: "Busca materiales académicos visibles para el usuario y devuelve tarjetas con descarga segura.",
  roles: allRoles,
  kind: "lectura",
  schema: z.object({
    texto: z.string().trim().max(80).optional(),
    materia: z.string().trim().max(80).optional(),
    semestre: z.number().int().min(1).max(20).optional(),
    tipo: z.enum(["Apuntes", "Guía", "Ejercicios", "Presentación", "Práctica", "Lectura", "Resumen", "Otro"]).optional(),
    estado: z.enum(["Aprobado", "Verificado", "Pendiente", "Rechazado"]).optional(),
  }),
  parameters: { type: "object", properties: { texto: { type: "string" }, materia: { type: "string" }, semestre: { type: "integer", minimum: 1, maximum: 20 }, tipo: { type: "string", enum: ["Apuntes", "Guía", "Ejercicios", "Presentación", "Práctica", "Lectura", "Resumen", "Otro"] }, estado: { type: "string", enum: ["Aprobado", "Verificado", "Pendiente", "Rechazado"] } }, additionalProperties: false },
  run: async ({ supabase }, input) => {
    const text = input.texto ? safePattern(input.texto) : "";
    let query = supabase.from("materials").select("id,title,description,material_type,semester,status,storage_path,subject_id").is("archived_at", null).order("created_at", { ascending: false }).limit(8);
    if (text) query = query.or(`title.ilike.%${text}%,description.ilike.%${text}%`);
    if (input.semestre) query = query.eq("semester", input.semestre);
    if (input.tipo) query = query.eq("material_type", input.tipo);
    if (input.estado) query = query.eq("status", input.estado);
    else if (input.estado === undefined) query = query.in("status", ["Aprobado", "Verificado"]);
    if (input.materia) {
      const subject = safePattern(input.materia);
      const { data: subjects } = await supabase.from("subjects").select("id").ilike("name", `%${subject}%`).limit(20);
      const subjectIds = (subjects ?? []).map((item) => item.id);
      if (subjectIds.length === 0) return { text: "No encontré materiales de esa materia." };
      query = query.in("subject_id", subjectIds);
    }
    const { data, error } = await query;
    if (error) return { text: "No pude consultar los materiales que tu cuenta tiene permiso de ver." };
    const rows = data ?? [];
    const subjects = [...new Set(rows.flatMap((item) => item.subject_id ? [item.subject_id] : []))];
    const subjectRows = subjects.length ? await supabase.from("subjects").select("id,name").in("id", subjects) : { data: [] };
    const subjectNames = new Map((subjectRows.data ?? []).map((item) => [item.id, item.name]));
    const paths = rows.flatMap((item) => item.storage_path ? [item.storage_path] : []);
    const signed = paths.length ? await supabase.storage.from("academic-materials").createSignedUrls(paths, 900, { download: true }) : null;
    const urls = new Map((signed?.data ?? []).flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : []));
    return {
      text: rows.length ? `Encontré ${rows.length} materiales que tu cuenta puede consultar.` : "No encontré materiales con esos filtros.",
      cards: rows.map((item) => ({
        type: "material" as const,
        id: item.id,
        title: item.title,
        description: item.description.slice(0, 240),
        subject: item.subject_id ? subjectNames.get(item.subject_id) ?? null : null,
        semester: item.semester,
        materialType: item.material_type,
        status: item.status,
        downloadUrl: item.storage_path ? urls.get(item.storage_path) ?? null : null,
      })),
    };
  },
});

const searchLinks = defineTool({
  name: "buscar_enlaces",
  description: "Busca enlaces sugeridos publicados que sean visibles para el usuario.",
  roles: allRoles,
  kind: "lectura",
  schema: z.object({ texto: z.string().trim().max(80).optional(), categoria: z.enum(["libro", "foro", "articulo", "video", "otro"]).optional(), materia: z.string().trim().max(80).optional() }),
  parameters: { type: "object", properties: { texto: { type: "string" }, categoria: { type: "string", enum: ["libro", "foro", "articulo", "video", "otro"] }, materia: { type: "string" } }, additionalProperties: false },
  run: async ({ supabase }, input) => {
    const text = input.texto ? safePattern(input.texto) : "";
    let query = supabase.from("enlaces").select("id,titulo,url,categoria,materia_nombre").eq("estado", "aprobado").is("archived_at", null).order("created_at", { ascending: false }).limit(8);
    if (text) query = query.or(`titulo.ilike.%${text}%,descripcion.ilike.%${text}%,materia_nombre.ilike.%${text}%`);
    if (input.categoria) query = query.eq("categoria", input.categoria);
    if (input.materia) query = query.ilike("materia_nombre", `%${safePattern(input.materia)}%`);
    const { data, error } = await query;
    if (error) return { text: "No pude consultar los enlaces visibles para tu cuenta." };
    const rows = data ?? [];
    return {
      text: rows.length ? `Encontré ${rows.length} enlaces publicados.` : "No encontré enlaces con esos filtros.",
      cards: rows.map((item) => ({ type: "link" as const, id: item.id, title: item.titulo, url: item.url, category: item.categoria, subject: item.materia_nombre })),
    };
  },
});

const countPending = defineTool({
  name: "contar_pendientes",
  description: "Cuenta materiales pendientes dentro del alcance autorizado por la sesión.",
  roles: allRoles,
  kind: "lectura",
  schema: z.object({}),
  parameters: { type: "object", properties: {}, additionalProperties: false },
  run: async ({ supabase, userId, role }) => {
    let query = supabase.from("materials").select("id", { count: "exact", head: true }).is("archived_at", null).eq("status", "Pendiente");
    if (role !== "administrador") query = query.eq("created_by", userId);
    const { count, error } = await query;
    return { text: error ? "No pude consultar el contador de materiales pendientes." : `Hay ${count ?? 0} materiales pendientes en el alcance de tu cuenta.` };
  },
});

const searchUsers = defineTool({
  name: "buscar_usuarios",
  description: "Busca cuentas como referencia temporal para administración; no comparte correos, matrículas ni nombres con el modelo.",
  roles: adminRoles,
  kind: "lectura",
  schema: z.object({ texto: z.string().trim().min(2).max(80), rol: z.enum(["alumno", "docente", "administrador"]).optional() }),
  parameters: { type: "object", properties: { texto: { type: "string", minLength: 2, maxLength: 80 }, rol: { type: "string", enum: ["alumno", "docente", "administrador"] } }, required: ["texto"], additionalProperties: false },
  run: async (context, input) => {
    const text = safePattern(input.texto);
    const { data, error } = await context.supabase.from("profiles").select("id,role,first_name,last_name,email").eq("is_active", true).or(`first_name.ilike.%${text}%,last_name.ilike.%${text}%,email.ilike.%${text}%`).limit(8);
    if (error) return { text: "No pude buscar cuentas con los permisos actuales." };
    const matches = (data ?? []).filter((item) => !input.rol || item.role === input.rol);
    const cards = matches.map((item) => {
      const recipientRef = `destinatario_${crypto.randomUUID()}`;
      context.recipientRefs.set(recipientRef, item.id);
      return { type: "user" as const, recipientRef, userId: item.id, displayName: [item.first_name, item.last_name].filter(Boolean).join(" ") || "Cuenta académica", role: item.role };
    });
    return { text: cards.length ? `Encontré ${cards.length} cuentas. Usa solo estas referencias opacas si necesitas preparar una comunicación: ${cards.map((card) => `${card.recipientRef} (${card.role})`).join(", ")}.` : "No encontré cuentas con esos filtros.", cards };
  },
});

const explainSection = defineTool({
  name: "explicar_seccion",
  description: "Explica cómo se usa una sección disponible de la plataforma.",
  roles: allRoles,
  kind: "lectura",
  schema: z.object({ nombre: z.enum(["biblioteca", "subir_material", "mensajes", "enlaces", "avisos", "horario", "asesorias", "perfil", "calificaciones", "grupos", "bitacora", "respaldos"]) }),
  parameters: { type: "object", properties: { nombre: { type: "string", enum: ["biblioteca", "subir_material", "mensajes", "enlaces", "avisos", "horario", "asesorias", "perfil", "calificaciones", "grupos", "bitacora", "respaldos"] } }, required: ["nombre"], additionalProperties: false },
  run: (_context, input) => Promise.resolve({ text: sectionDescriptions[input.nombre] }),
});

const pathsByRole = {
  alumno: { inicio: "/alumno", biblioteca: "/alumno/explorar", subir_material: "/alumno/subir", mensajes: "/alumno/mensajes", avisos: "/alumno/avisos", calificaciones: "/alumno/calificaciones", horario: "/alumno/horario", enlaces: "/alumno/enlaces", asesorias: "/alumno/asesorias", perfil: "/alumno/perfil", banky: "/alumno/banky" },
  docente: { inicio: "/docente", biblioteca: "/docente/materiales", subir_material: "/docente/subir", mensajes: "/docente/mensajes", avisos: "/docente/avisos", calificaciones: "/docente/calificaciones", grupos: "/docente/grupos", horario: "/docente/horario", enlaces: "/docente/enlaces", asesorias: "/docente/asesorias", perfil: "/docente/perfil", banky: "/docente/banky" },
  administrador: { inicio: "/admin", biblioteca: "/admin/materiales", subir_material: "/admin/materiales", mensajes: "/admin/mensajes", avisos: "/admin/avisos", usuarios: "/admin/usuarios", bitacora: "/admin/bitacora", respaldos: "/admin/respaldos", periodos: "/admin/periodos", enlaces: "/admin/enlaces", perfil: "/admin/perfil", banky: "/admin/banky" },
} as const;

const navigate = defineTool({
  name: "ir_a",
  description: "Muestra un botón para abrir una sección incluida en la lista blanca del rol actual.",
  roles: allRoles,
  kind: "lectura",
  schema: z.object({ ruta: z.string().min(1).max(40) }),
  parameters: { type: "object", properties: { ruta: { type: "string", maxLength: 40 } }, required: ["ruta"], additionalProperties: false },
  run: (context, input) => {
    const paths = pathsByRole[context.role];
    const href = Object.hasOwn(paths, input.ruta) ? paths[input.ruta as keyof typeof paths] : null;
    return Promise.resolve(href
      ? { text: `La sección ${input.ruta} está disponible.`, cards: [{ type: "navigation" as const, label: `Abrir ${input.ruta.replaceAll("_", " ")}`, href }] }
      : { text: "Esa sección no está disponible para tu rol." });
  },
});

const pendingRequests = defineTool({
  name: "listar_solicitudes_pendientes",
  description: "Resume solicitudes de asesoría del docente o solicitudes docentes para administración, sin datos personales.",
  roles: staffRoles,
  kind: "lectura",
  schema: z.object({}),
  parameters: { type: "object", properties: {}, additionalProperties: false },
  run: async ({ supabase, userId, role }) => {
    if (role === "administrador") {
      const { count, error } = await supabase.from("teacher_applications").select("id", { count: "exact", head: true }).eq("status", "Pendiente");
      return { text: error ? "No pude consultar las solicitudes docentes." : `Hay ${count ?? 0} solicitudes docentes pendientes de revisión. Abre /admin/solicitudes para revisarlas.` };
    }
    const { count, error } = await supabase.from("advisory_reservations").select("id,session:advisory_sessions!inner(teacher_id)", { count: "exact", head: true }).eq("status", "Reservada").eq("session.teacher_id", userId);
    return { text: error ? "No pude consultar las reservaciones de tus asesorías." : `Tienes ${count ?? 0} reservaciones activas en tus asesorías.` };
  },
});

const auditLog = defineTool({
  name: "consultar_bitacora",
  description: "Consulta eventos de bitácora con filtros predefinidos, solo para administración y sin detalles privados.",
  roles: adminRoles,
  kind: "lectura",
  schema: z.object({ modulo: z.string().trim().max(80).optional(), desde: z.string().date().optional(), hasta: z.string().date().optional(), limite: z.number().int().min(1).max(20).default(10) }),
  parameters: { type: "object", properties: { modulo: { type: "string", maxLength: 80 }, desde: { type: "string", format: "date" }, hasta: { type: "string", format: "date" }, limite: { type: "integer", minimum: 1, maximum: 20, default: 10 } }, additionalProperties: false },
  run: async ({ supabase }, input) => {
    let query = supabase.from("audit_log").select("created_at,actor_rol,accion,modulo,resultado").order("created_at", { ascending: false }).limit(input.limite);
    if (input.modulo) query = query.eq("modulo", input.modulo);
    if (input.desde) query = query.gte("created_at", `${input.desde}T00:00:00.000Z`);
    if (input.hasta) query = query.lt("created_at", `${input.hasta}T23:59:59.999Z`);
    const { data, error } = await query;
    if (error) return { text: "No pude consultar la bitácora." };
    return { text: data?.length ? `Eventos recientes: ${(data ?? []).map((item) => `${item.created_at} · ${item.actor_rol} · ${item.modulo}: ${item.accion} (${item.resultado})`).join("; ")}` : "No hay eventos con esos filtros." };
  },
});

const sectionDescriptions: Record<string, string> = {
  biblioteca: "La biblioteca permite buscar recursos académicos aprobados.",
  subir_material: "En Subir material se envía una publicación para revisión; alumnos y docentes siguen el mismo proceso normal.",
  mensajes: "Mensajes reúne conversaciones directas y grupales de tu cuenta.",
  enlaces: "Enlaces sugeridos reúne referencias académicas compartidas por la comunidad.",
  avisos: "Avisos muestra publicaciones de tus grupos o institución.",
  horario: "Horario combina los bloques institucionales y las actividades personales que agregues.",
  asesorias: "Asesorías permite consultar sesiones y reservaciones académicas.",
  perfil: "Perfil permite actualizar tus datos visibles y preferencias.",
  calificaciones: "Calificaciones muestra registros de evaluación autorizados a tu rol.",
  grupos: "Mis grupos muestra grupos académicos asignados a tu cuenta docente.",
  bitacora: "La bitácora registra acciones administrativas para consulta exclusiva de administración.",
  respaldos: "Respaldos y recuperación son herramientas de uso exclusivo de administración.",
};

export const readTools: readonly AgentTool[] = [searchMaterials, searchLinks, countPending, searchUsers, pendingRequests, auditLog, explainSection, navigate];
