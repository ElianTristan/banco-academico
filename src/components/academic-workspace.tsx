import Link from "next/link";
import { PersonalScheduleWorkspace } from "@/components/personal-schedule-workspace";
import { TeacherEnrollmentForm } from "@/components/teacher-enrollment-form";

type AcademicGroup = { id: string; code: string; subject: string; period: string };
type AcademicStudent = { id: string; name: string; email: string; group: string };
type AcademicSchedule = { id: string; group: string; subject: string; weekday: number; starts_at: string; ends_at: string; classroom: string };
type PersonalSchedule = { id: string; title: string; weekday: number; starts_at: string; ends_at: string; location: string; notes: string };

const weekdays = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function AcademicWorkspace({ section, groups, students, schedule, personalSchedule, personalScheduleReady, loadError, role }: {
  section: "grupos" | "materias" | "alumnos" | "horario";
  groups: AcademicGroup[];
  students: AcademicStudent[];
  schedule: AcademicSchedule[];
  personalSchedule: PersonalSchedule[];
  personalScheduleReady: boolean;
  loadError?: boolean;
  role: "alumno" | "docente";
}) {
  const subjects = [...new Map(groups.map((group) => [group.subject, group])).values()];
  const titles = { grupos: "Mis grupos", materias: "Mis materias", alumnos: "Alumnos de mis grupos", horario: "Horario académico" };
  const description = section === "horario"
    ? "Aquí aparecen los horarios registrados para tus grupos o materias inscritas."
    : section === "alumnos"
      ? "Alumnado con inscripción activa en los grupos que tienes asignados."
      : "Información académica asociada a tus grupos y materias.";

  return <section className="panel academic-workspace">
    <div className="module-toolbar"><div><h2>{titles[section]}</h2><p className="muted">{description}</p></div>
      {section === "grupos" && <span className="pill">{groups.length} grupos</span>}
      {section === "materias" && <span className="pill">{subjects.length} materias</span>}
      {section === "alumnos" && <span className="pill">{students.length} alumnos</span>}
      {section === "horario" && <span className="pill">{schedule.length} bloques</span>}
    </div>
    {loadError ? <div className="empty" role="alert">No se pudo cargar la información académica. Actualiza la página para intentarlo de nuevo.</div> : <>
      {role === "docente" && ["grupos", "alumnos"].includes(section) && groups.length > 0 && <TeacherEnrollmentForm groups={groups}/>}
      {section === "grupos" && (groups.length ? <div className="academic-card-grid">{groups.map((group) => <article className="academic-info-card" key={group.id}><span className="eyebrow">Grupo {group.code}</span><h3>{group.subject}</h3><p className="muted">{group.period}</p></article>)}</div> : <div className="empty">Todavía no tienes grupos asignados.</div>)}
      {section === "materias" && (subjects.length ? <div className="academic-card-grid">{subjects.map((group) => <article className="academic-info-card" key={group.id}><h3>{group.subject}</h3><p className="muted">Grupo {group.code} · {group.period}</p></article>)}</div> : <div className="empty">Todavía no tienes materias inscritas o asignadas.</div>)}
      {section === "alumnos" && (students.length ? <div className="table-scroll"><table className="access-log-table"><thead><tr><th>Matrícula</th><th>Grupo</th></tr></thead><tbody>{students.map((student) => <tr key={`${student.id}-${student.group}`}><td>{student.name}</td><td>{student.group}</td></tr>)}</tbody></table></div> : <div className="empty">No hay alumnos con inscripción activa en tus grupos.</div>)}
      {section === "horario" && <>
        {schedule.length ? <div className="table-scroll"><table className="access-log-table"><thead><tr><th>Día</th><th>Hora</th><th>Materia / grupo</th><th>Aula</th></tr></thead><tbody>{schedule.map((item) => <tr key={item.id}><td>{weekdays[item.weekday] ?? "Día sin definir"}</td><td>{item.starts_at.slice(0, 5)}–{item.ends_at.slice(0, 5)}</td><td>{item.subject} · {item.group}</td><td>{item.classroom || "Sin aula asignada"}</td></tr>)}</tbody></table><p className="muted">Horarios de materias y grupos asignados por la institución.</p></div> : <div className="empty">No hay horarios institucionales registrados para tus grupos.</div>}
        <PersonalScheduleWorkspace items={personalSchedule} migrationReady={personalScheduleReady}/>
      </>}
    </>}
    {role === "docente" && section === "grupos" && groups.length > 0 && <p className="muted academic-advisory-note">Tus asesorías se administran desde el apartado <Link href="/docente/asesorias">Asesorías</Link>.</p>}
  </section>;
}
