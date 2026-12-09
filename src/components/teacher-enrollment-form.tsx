"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { enrollStudentInTeacherGroup } from "@/app/academic/teacher-enrollment-actions";

export function TeacherEnrollmentForm({ groups }: { groups: Array<{ id: string; code: string; subject: string }> }) {
  const router = useRouter();
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");
  const [controlNumber, setControlNumber] = useState("");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  return <form className="academic-info-card" onSubmit={async event => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFeedback(null);
    try {
      const result = await enrollStudentInTeacherGroup(groupId, controlNumber);
      setFeedback({ ok: result.ok, text: result.ok ? "Alumno inscrito correctamente en el grupo." : result.error ?? "No se pudo guardar la inscripción." });
      if (result.ok) { setControlNumber(""); router.refresh(); }
    } catch {
      setFeedback({ ok: false, text: "No se pudo completar la inscripción. Comprueba tu conexión e intenta nuevamente." });
    } finally { setPending(false); }
  }}>
    <h3>Agregar alumno a un grupo</h3>
    <p className="muted">Ingresa el número de control del alumno para inscribirlo en uno de tus grupos del periodo vigente.</p>
    <div className="field"><label htmlFor="teacher-enrollment-group">Grupo</label>
    <select id="teacher-enrollment-group" required disabled={pending} value={groupId} onChange={event => setGroupId(event.target.value)}>
      {groups.map(group => <option key={group.id} value={group.id}>{group.code} · {group.subject}</option>)}
    </select></div>
    <div className="field"><label htmlFor="teacher-enrollment-control">Número de control</label>
    <input id="teacher-enrollment-control" required maxLength={40} disabled={pending} value={controlNumber} onChange={event => setControlNumber(event.target.value)} autoComplete="off" /></div>
    {feedback && <p role={feedback.ok ? "status" : "alert"} className={feedback.ok ? "form-success" : "form-error"}>{feedback.text}</p>}
    <button className="button button-primary" type="submit" disabled={pending || !groupId || !controlNumber.trim()}>{pending ? "Inscribiendo…" : "Agregar alumno"}</button>
  </form>;
}
