"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { deletePersonalScheduleItem, savePersonalScheduleItem } from "@/app/academic/actions";

type PersonalScheduleItem = { id: string; title: string; weekday: number; starts_at: string; ends_at: string; location: string; notes: string };
const days = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function PersonalScheduleWorkspace({ items, migrationReady }: { items: PersonalScheduleItem[]; migrationReady: boolean }) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<PersonalScheduleItem | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (editing) data.set("id", editing.id);
    setError("");
    startTransition(async () => {
      const result = await savePersonalScheduleItem(data);
      if (!result.ok) { setError(result.error); return; }
      form.reset();
      setEditing(null);
      router.refresh();
    });
  }

  function remove(item: PersonalScheduleItem) {
    if (!window.confirm(`¿Eliminar “${item.title}” de tu horario?`)) return;
    setError("");
    startTransition(async () => {
      const result = await deletePersonalScheduleItem(item.id);
      if (!result.ok) { setError(result.error); return; }
      if (editing?.id === item.id) setEditing(null);
      router.refresh();
    });
  }

  return <section className="personal-schedule-workspace" aria-labelledby="personal-schedule-title">
    <div className="module-toolbar"><div><h3 id="personal-schedule-title">Mis actividades personales</h3><p className="muted">Agrega asesorías, estudio u otros bloques para organizar tu semana.</p></div><span className="pill">{items.length} actividades</span></div>
    {!migrationReady && <p className="form-error" role="status">Para guardar actividades personales, primero aplica la migración <code>add_personal_schedules</code> de Supabase.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <form key={editing?.id ?? "new"} className="material-form personal-schedule-form" onSubmit={submit}>
      <h4>{editing ? "Editar actividad" : "Agregar actividad"}</h4>
      <label className="field"><span>Actividad</span><input name="title" defaultValue={editing?.title ?? ""} maxLength={120} placeholder="Asesoría, estudio…" required disabled={!migrationReady || busy}/></label>
      <label className="field"><span>Día</span><select name="weekday" defaultValue={editing?.weekday ?? 1} required disabled={!migrationReady || busy}>{days.slice(1).map((day, index) => <option key={day} value={index + 1}>{day}</option>)}</select></label>
      <label className="field"><span>Inicio</span><input name="startsAt" type="time" defaultValue={editing?.starts_at.slice(0, 5) ?? "09:00"} required disabled={!migrationReady || busy}/></label>
      <label className="field"><span>Fin</span><input name="endsAt" type="time" defaultValue={editing?.ends_at.slice(0, 5) ?? "10:00"} required disabled={!migrationReady || busy}/></label>
      <label className="field"><span>Lugar (opcional)</span><input name="location" defaultValue={editing?.location ?? ""} maxLength={120} disabled={!migrationReady || busy}/></label>
      <label className="field fullcol"><span>Notas (opcional)</span><textarea name="notes" defaultValue={editing?.notes ?? ""} maxLength={500} rows={2} disabled={!migrationReady || busy}/></label>
      <div className="personal-schedule-actions"><button className="button" type="submit" disabled={!migrationReady || busy}>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Agregar a mi horario"}</button>{editing && <button className="button button-secondary" type="button" onClick={() => setEditing(null)} disabled={busy}>Cancelar</button>}</div>
    </form>
    {items.length > 0 && <div className="personal-schedule-list">{items.map((item) => <article className="academic-info-card" key={item.id}><span className="eyebrow">{days[item.weekday]} · {item.starts_at.slice(0, 5)}–{item.ends_at.slice(0, 5)}</span><h4>{item.title}</h4>{item.location && <p className="muted">{item.location}</p>}{item.notes && <p>{item.notes}</p>}<div className="personal-schedule-actions"><button type="button" className="button button-secondary" onClick={() => setEditing(item)} disabled={busy || !migrationReady}>Editar</button><button type="button" className="button button-secondary" onClick={() => remove(item)} disabled={busy || !migrationReady}>Eliminar</button></div></article>)}</div>}
  </section>;
}
