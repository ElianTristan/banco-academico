"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/lib/audit";

export async function enrollStudentInTeacherGroup(groupId: string, controlNumber: string) {
  const parsed = z.object({
    groupId: z.string().uuid(),
    controlNumber: z.string().trim().min(1).max(40).regex(/^[\p{L}\p{N}-]+$/u),
  }).safeParse({ groupId, controlNumber });
  if (!parsed.success) return { ok: false, error: "Selecciona un grupo e ingresa un número de control válido." };

  const session = await createClient();
  const { data: { user }, error: authError } = await session.auth.getUser();
  if (authError || !user || user.app_metadata?.must_change_password === true || user.user_metadata?.must_change_password === true) {
    return { ok: false, error: "Inicia sesión con tu cuenta docente para inscribir alumnos." };
  }
  const { data: actor, error: actorError } = await session.from("profiles").select("role,is_active").eq("id", user.id).maybeSingle();
  if (actorError || actor?.role !== "docente" || !actor.is_active) {
    return { ok: false, error: "Solo una cuenta docente activa puede realizar esta acción." };
  }
  // Authorize using the user's session before accessing any privileged student data.
  const { data: assignment, error: assignmentError } = await session.from("teacher_groups")
    .select("id").eq("teacher_id", user.id).eq("group_id", parsed.data.groupId).maybeSingle();
  if (assignmentError || !assignment) return { ok: false, error: "No tienes asignado este grupo." };
  if (!hasSupabaseServiceRoleConfig()) return { ok: false, error: "El servicio de inscripciones no está disponible. Intenta más tarde." };

  // Exact control-number lookup only; never expose the student directory to the browser.
  const service = createServiceRoleClient();
  const { data: group, error: groupError } = await service.from("groups")
    .select("id,active,subjects(career_id,semester),academic_periods(is_current)").eq("id", parsed.data.groupId).maybeSingle();
  if (groupError || !group) return { ok: false, error: "No se pudo consultar el grupo seleccionado." };
  const period = Array.isArray(group.academic_periods) ? group.academic_periods[0] : group.academic_periods;
  if (!group.active || !period?.is_current) return { ok: false, error: "Solo puedes inscribir en grupos activos del periodo vigente." };
  const { data: student, error: studentError } = await service.from("students")
    .select("id,career_id,semester").eq("control_number", parsed.data.controlNumber).maybeSingle();
  if (studentError) return { ok: false, error: "No se pudo consultar el número de control. Intenta nuevamente." };
  if (!student) return { ok: false, error: "No se encontró un alumno con ese número de control." };
  const { data: profile, error: profileError } = await service.from("profiles")
    .select("id").eq("id", student.id).eq("role", "alumno").eq("is_active", true).maybeSingle();
  if (profileError || !profile) return { ok: false, error: "El alumno debe tener una cuenta activa." };
  const subject = Array.isArray(group.subjects) ? group.subjects[0] : group.subjects;
  if (!subject || subject.career_id !== student.career_id) return { ok: false, error: "La carrera del alumno no corresponde a la materia del grupo." };
  if (subject.semester != null && subject.semester !== student.semester) return { ok: false, error: "El semestre del alumno no corresponde al de la materia." };
  const { data: existing, error: existingError } = await service.from("enrollments")
    .select("id,status").eq("student_id", student.id).eq("group_id", group.id).maybeSingle();
  if (existingError) return { ok: false, error: "No se pudo verificar la inscripción del alumno." };
  if (existing?.status === "active") return { ok: false, error: "El alumno ya está inscrito en este grupo." };
  if (existing && existing.status !== "withdrawn") return { ok: false, error: "La inscripción está concluida y su historial no se puede reabrir." };
  const result = existing
    ? await service.from("enrollments").update({ status: "active" }).eq("id", existing.id).eq("status", "withdrawn").select("id").maybeSingle()
    : await service.from("enrollments").insert({ student_id: student.id, group_id: group.id, status: "active" }).select("id").maybeSingle();
  if (result.error || !result.data) {
    console.error("Teacher enrollment could not be saved.", { code: result.error?.code });
    return { ok: false, error: result.error?.code === "23505" ? "El alumno ya está inscrito en este grupo." : "No se pudo guardar la inscripción. Actualiza la página e intenta nuevamente." };
  }
  await recordAuditEvent({ actorId: user.id, action: "Inscribió alumno en su grupo", module: "Grupos", resourceType: "enrollment", resourceId: result.data.id, after: { student_id: student.id, group_id: group.id, status: "active" } });
  for (const path of ["/docente/grupos", "/docente/alumnos", "/docente/calificaciones", "/admin/grupos", "/admin/alumnos", "/alumno"]) revalidatePath(path, "layout");
  return { ok: true };
}
