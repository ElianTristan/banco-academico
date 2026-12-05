type AccessEvent = {
  id: number;
  occurred_at: string;
  event_type: "LOGIN" | "LOGOUT" | "LOGIN_FAILED" | "PASSWORD_RESET";
  succeeded: boolean;
  person: { name: string; role: string } | null;
};

const roleLabels: Record<string, string> = {
  alumno: "Alumno",
  docente: "Docente",
  administrador: "Administrador",
};

const eventLabels: Record<AccessEvent["event_type"], string> = {
  LOGIN: "Inicio de sesión",
  LOGOUT: "Cierre de sesión",
  LOGIN_FAILED: "Intento fallido",
  PASSWORD_RESET: "Cambio de contraseña",
};

export function AccessLogWorkspace({ events, loadError }: { events: AccessEvent[]; loadError?: boolean }) {
  return (
    <section className="panel access-log-workspace" aria-labelledby="access-log-title">
      <div className="module-toolbar">
        <div>
          <h2 id="access-log-title">Historial de accesos</h2>
          <p className="muted">Últimos 100 eventos: quién inició sesión, su rol y la fecha y hora del acceso.</p>
        </div>
        <span className="pill">{events.length} eventos</span>
      </div>
      {loadError ? (
        <div className="empty" role="alert">No se pudo cargar el historial de accesos. Intenta actualizar la página.</div>
      ) : events.length === 0 ? (
        <div className="empty">Todavía no hay accesos registrados.</div>
      ) : (
        <div className="table-scroll">
          <table className="access-log-table">
            <thead><tr><th>Fecha y hora</th><th>Persona</th><th>Rol</th><th>Evento</th><th>Resultado</th></tr></thead>
            <tbody>{events.map((event) => (
              <tr key={event.id}>
                <td>{new Date(event.occurred_at).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" })}</td>
                <td>{event.person?.name ?? "Cuenta no identificada"}</td>
                <td>{event.person ? roleLabels[event.person.role] ?? event.person.role : "—"}</td>
                <td>{eventLabels[event.event_type] ?? event.event_type}</td>
                <td><span className={`audit-result ${event.succeeded ? "audit-result-correcto" : "audit-result-fallido"}`}>{event.succeeded ? "Correcto" : "Fallido"}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
