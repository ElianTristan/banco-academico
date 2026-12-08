import { z } from "zod";
import { defineTool, type AgentTool } from "./types";

export const academicTools: readonly AgentTool[] = [
  defineTool({
    name: "consultar_materias", description: "Consulta grupos y horarios disponibles, visibles con las políticas de la sesión.", roles: ["alumno", "docente", "administrador"], kind: "lectura",
    schema: z.object({}), parameters: { type: "object", properties: {} },
    run: async ({ supabase }) => {
      const { data, error } = await supabase.from("groups").select("id,code,subjects(name),schedules(weekday,starts_at,ends_at)").eq("active", true).limit(30);
      return { text: error ? "No pude consultar las materias disponibles." : JSON.stringify(data) };
    },
  }),
  defineTool({
    name: "consultar_carga", description: "Consulta la carga y los horarios del alumno actual.", roles: ["alumno"], kind: "lectura",
    schema: z.object({}), parameters: { type: "object", properties: {} },
    run: async ({ supabase, userId }) => {
      const { data, error } = await supabase.from("enrollments").select("group_id,status,groups(code,subjects(name),schedules(weekday,starts_at,ends_at))").eq("student_id", userId).eq("status", "active").limit(30);
      return { text: error ? "No pude consultar tu carga actual." : JSON.stringify(data) };
    },
  }),
  defineTool({
    name: "consultar_mis_grupos", description: "Consulta grupos propios del docente y cantidad de alumnos activos; nunca revela datos personales al modelo.", roles: ["docente"], kind: "lectura",
    schema: z.object({}), parameters: { type: "object", properties: {} },
    run: async ({ supabase, userId }) => {
      const { data, error } = await supabase.from("teacher_groups").select("group_id,groups(code,subjects(name),enrollments(status))").eq("teacher_id", userId).limit(30);
      if (error) return { text: "No pude consultar tus grupos." };
      return { text: JSON.stringify(data), cards: [{ type: "navigation", label: "Ver mis grupos y alumnos", href: "/docente/grupos" }] };
    },
  }),
  ...(["inscribir_materia", "baja_materia"] as const).map(name => defineTool({
    name, description: "Prepara una inscripción o baja propia. Siempre requiere una tarjeta de confirmación antes de ejecutarse.", roles: ["alumno"], kind: "escritura",
    schema: z.object({ groupId: z.string().uuid() }).strict(), parameters: { type: "object", properties: { groupId: { type: "string", format: "uuid" } }, required: ["groupId"], additionalProperties: false },
    run: async (context, input) => ({ text: "Acción preparada; todavía no se ha modificado tu carga.", cards: [await context.proposeAction(name, input, `${name === "inscribir_materia" ? "Inscribirme al" : "Dar de baja el"} grupo ${input.groupId}`)] }),
  })),
  defineTool({
    name: "crear_usuario", description: "Prepara el alta de un usuario. El administrador completa los datos y su contraseña en una tarjeta privada, sin compartirlos con el modelo.", roles: ["administrador"], kind: "escritura",
    schema: z.object({ role: z.enum(["alumno", "docente", "administrador"]) }).strict(), parameters: { type: "object", properties: { role: { type: "string", enum: ["alumno", "docente", "administrador"] } }, required: ["role"], additionalProperties: false },
    run: async (context, input) => ({ text: "Completa y confirma la tarjeta privada para crear la cuenta.", cards: [await context.proposeAction("crear_usuario", input, `Crear cuenta de ${input.role}`)] }),
  }),
  defineTool({
    name: "restablecer_contrasena", description: "Prepara un restablecimiento de contraseña; el administrador selecciona el UUID de cuenta en la tarjeta privada y confirma su contraseña actual.", roles: ["administrador"], kind: "escritura",
    schema: z.object({}).strict(), parameters: { type: "object", properties: {}, additionalProperties: false },
    run: async (context) => ({ text: "Confirma la cuenta y tu identidad en la tarjeta privada.", cards: [await context.proposeAction("restablecer_contrasena", {}, "Restablecer contraseña de una cuenta")] }),
  }),
  defineTool({
    name: "consultar_mi_material", description: "Consulta material subido por el usuario actual y su estado de revisión.", roles: ["docente", "alumno"], kind: "lectura",
    schema: z.object({}), parameters: { type: "object", properties: {} },
    run: async ({ supabase, userId }) => {
      const { data, error } = await supabase.from("materials").select("title,status,material_type").eq("created_by", userId).is("archived_at", null).limit(20);
      return { text: error ? "No pude consultar tu material." : JSON.stringify(data) };
    },
  }),
];
