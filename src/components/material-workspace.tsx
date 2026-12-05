"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { BookOpen, Download, FileImage, FileSpreadsheet, FileText, Presentation, Search, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { archiveMaterial,createMaterialUploadUrl,downloadMaterial,listArchivedMaterials,publishMaterial,restoreMaterial,reviewMaterial,toggleFavorite,viewMaterial } from "@/app/academic/actions";
import { unsplashLoader, visualAssets } from "@/lib/visual-assets";

type Material = { id:string; title:string; description:string; material_type:string; status:string; semester:number|null; unit:string|null; storage_path:string|null; file_size:number|null; download_count:number; created_at:string; created_by:string; review_note:string|null; subject_id:string|null; author_name?:string; author_role?:string|null; archived_at:string|null };
type Subject = { id:string; name:string; code:string };
type Props = { items:Material[]; subjects:Subject[]; favoriteIds:string[]; role:"alumno"|"docente"|"administrador"; favoritesOnly?:boolean; mineOnly?:boolean; loadError?:string|null };
const materialTypes = ["Apuntes","Guía","Ejercicios","Presentación","Práctica","Lectura","Resumen","Otro"];
const acceptedTypes = ["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-powerpoint","application/vnd.openxmlformats-officedocument.presentationml.presentation","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","text/plain"];
const maxUploadSize = 25 * 1024 * 1024;

export function MaterialWorkspace({items,subjects,favoriteIds,role,favoritesOnly=false,mineOnly=false,loadError}:Props){
  const router=useRouter();
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const [kind,setKind]=useState("");
  const [subjectId,setSubjectId]=useState("");
  const [semester,setSemester]=useState("");
  const [view,setView]=useState<"list"|"grid">("list");
  const [message,setMessage]=useState("");
  const [showUpload,setShowUpload]=useState(false);
  const [pending,startTransition]=useTransition();
  const [preview,setPreview]=useState<{url:string;material:Material}|null>(null);
  const [archivedView,setArchivedView]=useState(false);
  const [archivedItems,setArchivedItems]=useState<Material[]|null>(null);
  const dialogRef=useRef<HTMLDialogElement>(null);
  const favoriteSet=useMemo(()=>new Set(favoriteIds),[favoriteIds]);
  const displayedItems=useMemo(()=>archivedView?(archivedItems??[]):items,[archivedView,archivedItems,items]);
  useEffect(()=>{const dialog=dialogRef.current;if(!dialog)return;if(preview&&!dialog.open)dialog.showModal();else if(!preview&&dialog.open)dialog.close();},[preview]);

  const visible=useMemo(()=>displayedItems
    .filter(m=>(!favoritesOnly||favoriteSet.has(m.id))&&(!status||m.status===status)&&(!kind||m.material_type===kind)&&(!subjectId||m.subject_id===subjectId)&&(!semester||String(m.semester??"")===semester)&&(!query||`${m.title} ${m.description} ${m.unit??""}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())))
    .sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime()),[displayedItems,favoritesOnly,favoriteSet,status,kind,subjectId,semester,query]);

  function run(action:()=>Promise<{ok:boolean;error?:string;data?:{url?:string}}>,after?: (result:{ok:boolean;error?:string;data?:{url?:string}})=>void){setMessage("");startTransition(async()=>{const result=await action();if(!result.ok)setMessage(result.error??"No se pudo completar la acción.");else {setMessage("Cambios guardados.");after?.(result);router.refresh();}})}

  async function toggleArchived(){if(!archivedView&&!archivedItems){const result=await listArchivedMaterials();if(!result.ok){setMessage(result.error);return;}setArchivedItems(result.items as Material[]);}setArchivedView(value=>!value);setMessage("");}

  return <div className="module-stack">
    {role!=="administrador"&&!favoritesOnly&&!mineOnly&&<section className="library-photo-story" aria-labelledby="library-story-title"><div className="library-photo-frame"><Image loader={unsplashLoader} src={visualAssets.library} alt="Pasillo de biblioteca universitaria con estanterías de libros" fill sizes="(max-width: 720px) 100vw, 34vw" loading="lazy"/></div><div className="library-photo-copy"><span>Banco de recursos</span><h2 id="library-story-title">Conocimiento que<br/>siempre encuentra<br/>su siguiente lector.</h2><p>Explora materiales que la comunidad académica comparte para aprender y enseñar.</p></div></section>}
    {role!=="administrador"&&!favoritesOnly&&<section className="panel material-create"><div className="module-toolbar"><div><h2>Comparte con tu comunidad</h2><p className="muted">Los materiales se revisan antes de publicarse.</p></div><button type="button" className="button material-upload-trigger" onClick={()=>setShowUpload(!showUpload)} aria-expanded={showUpload}><Upload size={17} aria-hidden="true"/>{showUpload?"Cerrar carga":"Subir material"}</button></div>{showUpload&&<MaterialForm subjects={subjects} onMessage={setMessage}/>}</section>}
    <section className="panel"><div className="module-toolbar"><div><h2>{archivedView?"Materiales archivados":favoritesOnly?"Mis favoritos":mineOnly?"Mis materiales":role==="administrador"?"Biblioteca y revisión":"Biblioteca académica"}</h2><p className="muted">{role==="administrador"?"Revisa y administra los materiales de la comunidad.":mineOnly?"Consulta el estado de tus publicaciones.":"Encuentra recursos por título, materia o estado."}</p></div><div className="material-toolbar-actions"><span className="pill">{visible.length} materiales</span>{role==="administrador"&&!favoritesOnly&&!mineOnly&&<button type="button" className="button button-secondary" onClick={()=>void toggleArchived()}>{archivedView?"Ver activos":"Ver archivados"}</button>}</div></div>
      <div className="material-filters"><label className="material-search"><Search size={16} aria-hidden="true"/><input aria-label="Buscar materiales" placeholder="Buscar por título o descripción" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Filtrar por tipo" value={kind} onChange={e=>setKind(e.target.value)}><option value="">Todos los tipos</option>{materialTypes.map(t=><option key={t}>{t}</option>)}</select><select aria-label="Filtrar por materia" value={subjectId} onChange={e=>setSubjectId(e.target.value)}><option value="">Todas las materias</option>{subjects.map(s=><option value={s.id} key={s.id}>{s.code} · {s.name}</option>)}</select><select aria-label="Filtrar por semestre" value={semester} onChange={e=>setSemester(e.target.value)}><option value="">Todos los semestres</option>{[...new Set(displayedItems.map(m=>m.semester).filter((v):v is number=>v!==null))].sort((a,b)=>a-b).map(v=><option key={v} value={v}>Semestre {v}</option>)}</select><select aria-label="Filtrar por estado" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todos los estados</option>{["Pendiente","Aprobado","Verificado","Rechazado"].map(s=><option key={s}>{s}</option>)}</select><div className="material-view-switch" role="group" aria-label="Cambiar vista"><button type="button" aria-pressed={view==="list"} onClick={()=>setView("list")}>Lista</button><button type="button" aria-pressed={view==="grid"} onClick={()=>setView("grid")}>Cuadrícula</button></div></div>
      {message&&<p className={message.startsWith("No ")?"form-error":"form-success"} role="status">{message}</p>}
      {loadError?<div className="empty" role="alert"><p>{loadError}</p><button className="button button-secondary" type="button" onClick={()=>router.refresh()}>Intentar de nuevo</button></div>:!visible.length?<div className="empty">{favoritesOnly?"Aún no guardas favoritos. Explora la biblioteca y agrega los recursos que te interesen.":role==="administrador"?"No hay materiales pendientes de revisión.":"No encontramos materiales con esos criterios."}</div>:<div className={`material-list material-list-${view}`}>{visible.map(m=>{
        const subject=subjects.find(s=>s.id===m.subject_id);
        const Icon=materialIcon(m.storage_path);
        return <article className="material-row" key={m.id}><div className="material-type-icon" aria-hidden="true"><Icon size={20}/></div><div className="material-main"><div className="material-heading"><h3>{m.title}</h3><span className={`status ${m.archived_at?"status-archived":`status-${m.status.toLocaleLowerCase()}`}`}>{m.archived_at?"Archivado":m.status}</span></div><p>{m.description||"Sin descripción adicional."}</p><div className="material-meta"><span>{m.material_type}</span>{subject&&<span>{subject.code} · {subject.name}</span>}{m.semester&&<span>Semestre {m.semester}</span>}<span>{m.author_name||"Comunidad académica"}{m.author_role?` · ${roleTitle(m.author_role)}`:""}</span><span>{new Date(m.created_at).toLocaleDateString("es-MX")}</span><span>{m.file_size?formatFileSize(m.file_size):"Sin archivo"}</span>{m.archived_at&&<span>Archivado {new Date(m.archived_at).toLocaleDateString("es-MX")}</span>}{m.unit&&<span>{m.unit}</span>}<span>{m.download_count} descargas</span></div>{m.review_note&&role!=="alumno"&&<small className="muted">Nota de revisión: {m.review_note}</small>}</div><div className="material-actions-row">
        {role==="alumno"&&m.status!=="Pendiente"&&<button className="button button-secondary" disabled={pending} onClick={()=>run(()=>toggleFavorite(m.id,favoriteSet.has(m.id)))}>{favoriteSet.has(m.id)?"Quitar favorito":"Guardar"}</button>}
        {role==="administrador"&&m.status==="Pendiente"&&!m.archived_at&&<><button className="button button-secondary" disabled={pending} onClick={()=>run(()=>reviewMaterial(m.id,"Rechazado","No cumple los criterios de publicación."))}>Rechazar</button><button className="button" disabled={pending} onClick={()=>run(()=>reviewMaterial(m.id,"Aprobado"))}>Aprobar</button></>}
        {m.storage_path&&["Aprobado","Verificado"].includes(m.status)&&!m.archived_at&&<><button className="button button-secondary" disabled={pending} onClick={()=>run(()=>viewMaterial(m.id),result=>{if(result.data?.url)setPreview({url:result.data.url,material:m})})}>Consultar</button><button className="button" disabled={pending} onClick={()=>run(()=>downloadMaterial(m.id),result=>{if(result.data?.url)window.location.assign(result.data.url)})}><Download size={15} aria-hidden="true"/> Descargar</button></>}
        {role==="administrador"&&m.archived_at&&<button className="button" disabled={pending} onClick={()=>run(()=>restoreMaterial(m.id),()=>setArchivedItems(current=>(current??[]).filter(item=>item.id!==m.id)))}>Restaurar</button>}
        {role==="administrador"&&!m.archived_at&&!archivedView&&<button className="button button-secondary" disabled={pending} onClick={()=>{if(window.confirm(`¿Archivar “${m.title}”?`))run(()=>archiveMaterial(m.id));}}>Archivar</button>}
      </div></article>;
      })}</div>}
    </section>
    <dialog ref={dialogRef} className="material-preview" aria-labelledby="material-preview-title" onClose={()=>setPreview(null)} onCancel={()=>setPreview(null)}><div className="material-preview-head"><h2 id="material-preview-title">{preview?.material.title??"Vista previa"}</h2><button className="icon-button" type="button" onClick={()=>setPreview(null)} aria-label="Cerrar vista previa"><X size={18}/></button></div>{preview&&<Preview url={preview.url} path={preview.material.storage_path??""} title={preview.material.title}/>}</dialog>
  </div>;
}

function materialIcon(path:string|null){const ext=path?.split(".").pop()?.toLowerCase();if(["ppt","pptx"].includes(ext??""))return Presentation;if(["xls","xlsx"].includes(ext??""))return FileSpreadsheet;if(["png","jpg","jpeg","webp","gif","avif"].includes(ext??""))return FileImage;if(["pdf","doc","docx","txt"].includes(ext??""))return FileText;return BookOpen;}
function Preview({url,path,title}:{url:string;path:string;title:string}){const ext=path.split(".").pop()?.toLowerCase();if(ext==="pdf")return <iframe className="material-preview-frame" src={url} title={`Vista previa de ${title}`} />;if(["png","jpg","jpeg","webp","gif","avif"].includes(ext??""))return <Image className="material-preview-image" src={url} alt={title} width={1000} height={800} unoptimized/>;return <p className="muted">La vista previa no está disponible para este formato. Usa Descargar para abrir el archivo.</p>;}

function MaterialForm({subjects,onMessage}:{subjects:Subject[];onMessage:(value:string)=>void}){
  const router=useRouter();const [pending,startTransition]=useTransition();const [fileName,setFileName]=useState("");const [uploading,setUploading]=useState(false);
  function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget;const data=new FormData(form);const file=data.get("file");const fileObject=file instanceof File&&file.size?file:null;
    startTransition(async()=>{
      let path="";
      if(fileObject){const extension=fileObject.name.split(".").pop()?.toLowerCase()??"";if((fileObject.type&&!acceptedTypes.includes(fileObject.type))||fileObject.size>maxUploadSize||fileObject.size===0){onMessage("El archivo debe ser PDF, Word, PowerPoint, Excel o texto y pesar entre 1 byte y 25 MiB.");return;}const signed=await createMaterialUploadUrl(fileObject.name,fileObject.type,fileObject.size);if(!signed.ok){onMessage(signed.error);return;}setUploading(true);let error;try{({error}=await createClient().storage.from("academic-materials").uploadToSignedUrl(signed.data.path,signed.data.token,fileObject,{contentType:fileObject.type||mimeFromExtension(extension),upsert:false}));}catch{setUploading(false);onMessage("La conexión se interrumpió durante la carga. Revisa tu conexión y vuelve a intentarlo.");return;}setUploading(false);if(error){console.error("Supabase Storage rejected an academic material upload.",{statusCode:error.statusCode,message:error.message});onMessage(error.statusCode==="413"?"El archivo supera el límite permitido por el almacenamiento.":"No se pudo cargar el archivo. Verifica tu conexión y vuelve a intentarlo.");return;}path=signed.data.path;}
      if(path){data.set("storagePath",path);data.set("fileSize",String(fileObject?.size??0));}
      const result=await publishMaterial(data);
      if(!result.ok){if(path)await createClient().storage.from("academic-materials").remove([path]);onMessage(result.error);return;}
      form.reset();setFileName("");onMessage("Material enviado. Quedará pendiente de revisión antes de publicarse.");router.refresh();
    });
  }
  return <form className="material-form" onSubmit={submit}><div className="form-grid"><label className="field"><span>Título</span><input name="title" required minLength={3} maxLength={180}/></label><label className="field"><span>Tipo de material</span><select name="materialType" required>{materialTypes.map(t=><option key={t}>{t}</option>)}</select></label><label className="field"><span>Materia</span><select name="subjectId" defaultValue=""><option value="">General</option>{subjects.map(s=><option value={s.id} key={s.id}>{s.code} · {s.name}</option>)}</select></label><label className="field"><span>Semestre (opcional)</span><input name="semester" type="number" min="1" max="20"/></label><label className="field"><span>Unidad (opcional)</span><input name="unit" maxLength={80}/></label><label className="field"><span>Archivo (máx. 25 MiB)</span><input name="file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain" onChange={e=>setFileName(e.currentTarget.files?.[0]?.name??"")}/>{fileName&&<small>{fileName}</small>}</label><label className="field fullcol"><span>Descripción</span><textarea name="description" rows={3} maxLength={4000}/></label></div><p className="muted form-hint">Los materiales se revisan antes de aparecer en la biblioteca. No subas información personal sensible.</p>{uploading&&<div className="upload-progress" role="status"><span>Subiendo archivo directamente al almacenamiento…</span><progress aria-label="Carga del archivo" /></div>}<button className="button" disabled={pending}>{pending?"Enviando…":"Enviar a revisión"}</button></form>;
}

function mimeFromExtension(extension:string){return ({pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",txt:"text/plain"} as Record<string,string>)[extension]??"application/octet-stream";}
function formatFileSize(bytes:number){return bytes<1024?`${bytes} B`:bytes<1048576?`${(bytes/1024).toFixed(0)} KB`:`${(bytes/1048576).toFixed(1)} MB`;}
function roleTitle(role:string){return role==="docente"?"Docente":role==="administrador"?"Administrador":"Alumno";}
