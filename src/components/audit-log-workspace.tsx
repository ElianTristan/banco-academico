"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, FileDown, Search } from "lucide-react";

type AuditEvent = { id:string; created_at:string; actor_id:string|null; actor_nombre:string; actor_rol:string; accion:string; modulo:string; recurso_tipo:string|null; recurso_id:string|null; antes:unknown; despues:unknown; resultado:"correcto"|"fallido"; mensaje_error:string|null };
type AuditResponse = { items:AuditEvent[]; total:number; page:number; pageSize:number; error?:string };
type Filters = { q:string; from:string; to:string; role:string; module:string; action:string; result:string };
const emptyFilters:Filters={q:"",from:"",to:"",role:"",module:"",action:"",result:""};

export function AuditLogWorkspace(){
  const [filters,setFilters]=useState<Filters>(emptyFilters);
  const [draft,setDraft]=useState<Filters>(emptyFilters);
  const [page,setPage]=useState(1);
  const [data,setData]=useState<AuditResponse>({items:[],total:0,page:1,pageSize:50});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [expanded,setExpanded]=useState<string|null>(null);
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    const params=new URLSearchParams({page:String(page)});
    for(const [key,value] of Object.entries(filters))if(value)params.set(key,value);
    try{const response=await fetch(`/api/admin/audit-log?${params}`,{cache:"no-store"});const body=await response.json() as AuditResponse;if(!response.ok)throw new Error(body.error??"No se pudo cargar la bitácora.");setData(body);}catch(cause){setError(cause instanceof Error?cause.message:"No se pudo cargar la bitácora.");}finally{setLoading(false);}
  },[filters,page]);
  useEffect(()=>{void load();},[load]);
  function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setPage(1);setFilters(draft);}
  function exportCsv(){const header=["Fecha","Actor","Rol","Acción","Módulo","Recurso","ID recurso","Resultado","Error"];const rows=data.items.map(item=>[item.created_at,item.actor_nombre,item.actor_rol,item.accion,item.modulo,item.recurso_tipo??"",item.recurso_id??"",item.resultado,item.mensaje_error??""]);const csv=[header,...rows].map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(",")).join("\r\n");const link=document.createElement("a");link.href=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));link.download=`bitacora-${new Date().toISOString().slice(0,10)}-pagina-${page}.csv`;link.click();URL.revokeObjectURL(link.href);}
  function exportPdf(){window.print();}
  const pages=Math.max(1,Math.ceil(data.total/data.pageSize));
  const grouped=data.items.reduce<Record<string,AuditEvent[]>>((map,item)=>{const day=new Date(item.created_at).toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"long",year:"numeric"});(map[day]??=[]).push(item);return map;},{});
  return <section className="panel audit-log-workspace"><div className="module-toolbar"><div><h2>Bitácora de actividad</h2><p className="muted">Eventos registrados con contexto de usuario y cambios.</p></div><div className="audit-export-actions"><button type="button" className="button button-secondary" onClick={exportCsv} disabled={!data.items.length}><Download size={15}/> Exportar esta página a CSV</button><button type="button" className="button button-secondary" onClick={exportPdf} disabled={!data.items.length}><FileDown size={15}/> Imprimir / guardar PDF</button></div></div>
    <form className="audit-filter-grid" onSubmit={submit}><label>Buscar<input type="search" value={draft.q} onChange={e=>setDraft({...draft,q:e.target.value})} placeholder="Usuario, acción o recurso"/></label><label>Desde<input type="date" value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label><label>Hasta<input type="date" value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label><label>Rol<select value={draft.role} onChange={e=>setDraft({...draft,role:e.target.value})}><option value="">Todos</option><option value="alumno">Alumno</option><option value="docente">Docente</option><option value="administrador">Administrador</option><option value="sistema">Sistema</option></select></label><label>Módulo<input value={draft.module} onChange={e=>setDraft({...draft,module:e.target.value})} placeholder="Biblioteca"/></label><label>Acción<input value={draft.action} onChange={e=>setDraft({...draft,action:e.target.value})} placeholder="subio_material"/></label><label>Resultado<select value={draft.result} onChange={e=>setDraft({...draft,result:e.target.value})}><option value="">Todos</option><option value="correcto">Correcto</option><option value="fallido">Fallido</option></select></label><button className="button" type="submit"><Search size={15}/> Filtrar</button></form>
    {error?<div className="empty" role="alert"><p>{error}</p><button className="button button-secondary" type="button" onClick={()=>void load()}>Reintentar</button></div>:loading?<p className="muted" role="status">Cargando actividad…</p>:!data.items.length?<div className="empty">No hay eventos para esos filtros.</div>:<div className="audit-day-groups">{Object.entries(grouped).map(([day,events])=><section key={day}><h3>{day}</h3>{events.map(item=><article className="audit-event" key={item.id}><button className="audit-event-summary" type="button" aria-expanded={expanded===item.id} onClick={()=>setExpanded(expanded===item.id?null:item.id)}><span className={`audit-result audit-result-${item.resultado}`}>{item.resultado==="correcto"?"Correcto":"Fallido"}</span><span className="audit-event-text"><strong>{eventText(item)}</strong><small>{new Date(item.created_at).toLocaleTimeString("es-MX",{hour:"2-digit",minute:"2-digit"})} · {item.modulo} · {item.actor_rol}</small></span></button>{expanded===item.id&&<dl className="audit-event-detail"><dt>Recurso</dt><dd>{item.recurso_tipo??"—"} · {item.recurso_id??"—"}</dd><dt>Antes</dt><dd><pre>{formatJson(item.antes)}</pre></dd><dt>Después</dt><dd><pre>{formatJson(item.despues)}</pre></dd>{item.mensaje_error&&<><dt>Detalle del error</dt><dd>{item.mensaje_error}</dd></>}</dl>}</article>)}</section>)}</div>}
    <div className="audit-pagination"><span>{data.total} eventos · página {page} de {pages}</span><div><button className="button button-secondary" disabled={page<=1||loading} onClick={()=>setPage(v=>Math.max(1,v-1))}>Anterior</button><button className="button button-secondary" disabled={page>=pages||loading} onClick={()=>setPage(v=>Math.min(pages,v+1))}>Siguiente</button></div></div>
  </section>;
}

function eventText(item:AuditEvent){const actor=`${item.actor_nombre} (${roleName(item.actor_rol)})`;const title=objectTitle(item.despues);if(item.accion==="subio_material")return `${actor} subió el material ${title?`“${title}”`:""}`;if(item.accion==="aprobo_material")return `${actor} aprobó ${title?`“${title}”`:"un material"}`;if(item.accion==="rechazo_material")return `${actor} rechazó ${title?`“${title}”`:"un material"}`;const readable=item.accion.replaceAll("_"," ");return `${actor}: ${readable}${title?` · ${title}`:""}`;}
function roleName(role:string){return role==="alumno"?"Alumno":role==="docente"?"Docente":role==="administrador"?"Administrador":"Sistema";}
function objectTitle(value:unknown){if(!value||typeof value!=="object"||Array.isArray(value))return "";const title=(value as Record<string,unknown>).titulo;return typeof title==="string"?title:"";}
function formatJson(value:unknown){return value===null||value===undefined?"Sin cambios":JSON.stringify(value,null,2);}
