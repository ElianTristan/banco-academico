import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { BookOpen, CalendarDays, ClipboardList, GraduationCap, LayoutDashboard, Megaphone, Settings, Shield, Users, UserRound, ScrollText, Library, LogOut, ChevronDown, Database, MessageCircle, Link2, Bot } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { MaterialSection } from "@/components/material-section";
import { AdvisorySection } from "@/components/advisory-section";
import { ReportSection } from "@/components/report-section";
import { BackupRecoveryWorkspace } from "@/components/backup-recovery-workspace";
import { ProfileEditor } from "@/components/profile-editor";
import { ActivityDashboard } from "@/components/activity-dashboard";
import { TeacherApplicationsWorkspace, TeacherRequestForm } from "@/components/teacher-application-workspace";
import { CommandMenu } from "@/components/command-menu";
import { NotificationBell } from "@/components/notification-bell";
import { ChatInboxBell } from "@/components/chat-inbox-bell";
import { LinksWorkspace } from "@/components/links-workspace";
import { AssistantWidget } from "@/components/assistant-widget";
import { PortalBreadcrumb } from "@/components/portal-breadcrumb";
import { SidebarToggle } from "@/components/sidebar-toggle";
import { ProfileMenu } from "@/components/profile-menu";
import { PostWorkspace } from "@/components/post-workspace";
import { ChatWorkspace } from "@/components/chat-workspace";
import { ChatUnreadCount } from "@/components/chat-unread-count";
import { ScrollReveal } from "@/components/scroll-reveal";
import { CampusHero } from "@/components/campus-hero";
import { CampusPhotoStory } from "@/components/campus-photo-story";
import { PageTransition } from "@/components/page-transition";
import { BrandLockup } from "@/components/brand-lockup";
import { AdminUsersWorkspace } from "@/components/admin-users-workspace";
import { AdminAdministratorsWorkspace } from "@/components/admin-administrators-workspace";
import { AdminAcademicSection } from "@/components/admin-academic-section";
import { AdminToolsWorkspace } from "@/components/admin-tools-workspace";
import { AuditLogWorkspace } from "@/components/audit-log-workspace";
import { GradebookSection } from "@/components/gradebook-section";
import { InstitutionalFooter } from "@/components/institutional-footer";
import { InstitutionalLogos } from "@/components/institutional-logos";
import { AccessLogWorkspace } from "@/components/access-log-workspace";
import { AcademicWorkspace } from "@/components/academic-workspace";
import { appInfo } from "@/lib/app-info";
import type { AppRole } from "@/lib/roles";
import { isAppRole, roleHomes } from "@/lib/roles";

const nav: Record<AppRole,{label:string;href:string;icon:typeof LayoutDashboard}[]> = {
  alumno:[{label:"Inicio",href:"/alumno",icon:LayoutDashboard},{label:"Banky",href:"/alumno/banky",icon:Bot},{label:"Biblioteca",href:"/alumno/explorar",icon:Library},{label:"Enlaces sugeridos",href:"/alumno/enlaces",icon:Link2},{label:"Mis materias",href:"/alumno/materias",icon:BookOpen},{label:"Favoritos",href:"/alumno/favoritos",icon:Library},{label:"Subir material",href:"/alumno/subir",icon:Megaphone},{label:"Mis materiales",href:"/alumno/mis-materiales",icon:Library},{label:"Asesorías",href:"/alumno/asesorias",icon:Users},{label:"Avisos",href:"/alumno/avisos",icon:Megaphone},{label:"Mensajes",href:"/alumno/mensajes",icon:MessageCircle},{label:"Calificaciones",href:"/alumno/calificaciones",icon:ClipboardList},{label:"Horario",href:"/alumno/horario",icon:CalendarDays},{label:"Perfil",href:"/alumno/perfil",icon:UserRound}],
  docente:[{label:"Inicio",href:"/docente",icon:LayoutDashboard},{label:"Banky",href:"/docente/banky",icon:Bot},{label:"Mis grupos",href:"/docente/grupos",icon:Users},{label:"Mis materias",href:"/docente/materias",icon:BookOpen},{label:"Materiales",href:"/docente/materiales",icon:Library},{label:"Subir material",href:"/docente/subir",icon:Megaphone},{label:"Mis materiales",href:"/docente/mis-materiales",icon:Library},{label:"Enlaces sugeridos",href:"/docente/enlaces",icon:Link2},{label:"Asesorías",href:"/docente/asesorias",icon:Users},{label:"Avisos",href:"/docente/avisos",icon:Megaphone},{label:"Mensajes",href:"/docente/mensajes",icon:MessageCircle},{label:"Calificaciones",href:"/docente/calificaciones",icon:ClipboardList},{label:"Alumnos",href:"/docente/alumnos",icon:GraduationCap},{label:"Horario",href:"/docente/horario",icon:CalendarDays},{label:"Estadísticas",href:"/docente/estadisticas",icon:ScrollText},{label:"Perfil",href:"/docente/perfil",icon:UserRound}],
  administrador:[
    {label:"Inicio",href:"/admin",icon:LayoutDashboard},
    {label:"Banky",href:"/admin/banky",icon:Bot},
    {label:"Herramientas",href:"/admin/herramientas",icon:Settings},
    {label:"Usuarios",href:"/admin/usuarios",icon:Users},
    {label:"Administradores",href:"/admin/administradores",icon:Shield},
    {label:"Alumnos",href:"/admin/alumnos",icon:GraduationCap},
    {label:"Docentes",href:"/admin/docentes",icon:UserRound},
    {label:"Solicitudes docentes",href:"/admin/solicitudes",icon:Shield},
    {label:"Materias",href:"/admin/materias",icon:BookOpen},
    {label:"Carreras",href:"/admin/carreras",icon:Library},
    {label:"Grupos",href:"/admin/grupos",icon:ClipboardList},
    {label:"Ciclos escolares",href:"/admin/periodos",icon:CalendarDays},
    {label:"Materiales y aprobaciones",href:"/admin/materiales",icon:Library},
    {label:"Enlaces sugeridos",href:"/admin/enlaces",icon:Link2},
    {label:"Asesorías",href:"/admin/asesorias",icon:Users},
    {label:"Avisos",href:"/admin/avisos",icon:Megaphone},
    {label:"Mensajes",href:"/admin/mensajes",icon:MessageCircle},
    {label:"Reportes",href:"/admin/reportes",icon:ScrollText},
    {label:"Bitácora",href:"/admin/bitacora",icon:ScrollText},
    {label:"Accesos",href:"/admin/accesos",icon:Shield},
    {label:"Generar respaldo",href:"/admin/respaldos",icon:Database},
    {label:"Restaurar respaldo",href:"/admin/recuperacion",icon:Database},
    {label:"Historial de respaldos",href:"/admin/historial-respaldos",icon:ScrollText},
    {label:"Perfil",href:"/admin/perfil",icon:UserRound},
  ],
};
const roleLabel:Record<AppRole,string>={alumno:"Alumno",docente:"Docente",administrador:"Administrador"};
const roleHome:Record<AppRole,string>={alumno:"alumno",docente:"docente",administrador:"admin"};

function groupNavigation(items:typeof nav[AppRole]){
  const groups:{label:string;items:typeof nav[AppRole]}[]=[];
  const labels:Record<string,string>={Inicio:"Resumen",Banky:"Banky","Explorar material":"Biblioteca",Biblioteca:"Biblioteca",Favoritos:"Biblioteca","Enlaces sugeridos":"Biblioteca","Compartir material":"Biblioteca","Subir material":"Biblioteca",Materiales:"Biblioteca","Mis materiales":"Biblioteca","Mis materias":"Académico","Mis grupos":"Académico",Horario:"Académico",Calificaciones:"Académico",Grupos:"Académico",Alumnos:"Académico",Materias:"Académico",Carreras:"Académico",Periodos:"Académico","Ciclos escolares":"Académico",Asesorías:"Comunidad",Avisos:"Comunidad","Tareas y anuncios":"Comunidad",Mensajes:"Comunidad",Publicaciones:"Comunidad",Usuarios:"Institución",Administradores:"Institución",Docentes:"Institución",Solicitudes:"Institución","Solicitudes docentes":"Institución","Libros / Catálogo":"Biblioteca","Materiales y aprobaciones":"Biblioteca","Biblioteca y revisión":"Biblioteca",Reportes:"Control",Bitácora:"Control",Accesos:"Control","Generar respaldo":"Respaldos","Restaurar respaldo":"Respaldos","Historial de respaldos":"Respaldos",Respaldos:"Respaldos",Recuperación:"Respaldos",Herramientas:"Control",Estadísticas:"Académico",Perfil:"Cuenta"};
  for(const item of items){const label=labels[item.label]??(item.label==="Ciclos escolares"?"Académico":"General");let group=groups.find(candidate=>candidate.label===label);if(!group){group={label,items:[]};groups.push(group)}group.items.push(item)}
  return groups;
}

function RoleQuickActions({role}:{role:"alumno"|"docente"}){
  const actions=role==="alumno"?[
    {label:"Explorar materiales",href:"/alumno/explorar",icon:Library},
    {label:"Consultar horario",href:"/alumno/horario",icon:CalendarDays},
    {label:"Ver calificaciones",href:"/alumno/calificaciones",icon:ClipboardList},
  ]:[
    {label:"Ver mis grupos",href:"/docente/grupos",icon:Users},
    {label:"Compartir material",href:"/docente/subir",icon:Megaphone},
    {label:"Abrir calificaciones",href:"/docente/calificaciones",icon:ClipboardList},
  ];
  return <nav className="role-quick-actions" aria-label="Accesos rápidos">{actions.map(action=>{const Icon=action.icon;return <Link key={action.href} href={action.href}><Icon size={16}/><span>{action.label}</span><span aria-hidden="true">↗</span></Link>})}</nav>;
}

const pageInfo:Record<string,{title:string;description:string;table?:string;column?:string}>={
  banky:{title:"Banky",description:"Pregunta por materiales, enlaces y secciones de tu espacio académico."},
  enlaces:{title:"Enlaces sugeridos",description:"Consulta recursos compartidos por la comunidad y envía nuevas referencias."},
  herramientas:{title:"Herramientas",description:"Accesos directos a los módulos administrativos."},recuperacion:{title:"Recuperación de información",description:"Valida un respaldo antes de iniciar una recuperación."},"historial-respaldos":{title:"Historial de respaldos",description:"Consulta las operaciones de respaldo y recuperación."},
  materias:{title:"Materias",description:"Consulta tus materias inscritas o impartidas."},calificaciones:{title:"Calificaciones",description:"Revisa el avance académico registrado.",table:"grades",column:"score"},horario:{title:"Horario",description:"Consulta los horarios de tus materias y grupos."},grupos:{title:"Mis grupos",description:"Grupos académicos asignados a tu cuenta docente."},alumnos:{title:"Alumnos",description:"Alumnos inscritos en tus grupos asignados."},avisos:{title:"Avisos",description:"Publicaciones académicas recientes.",table:"posts",column:"title"},publicaciones:{title:"Publicaciones",description:"Avisos de la comunidad académica.",table:"posts",column:"title"},perfil:{title:"Perfil",description:"Tu información de cuenta y perfil."},usuarios:{title:"Usuarios",description:"Crea cuentas de alumnos y docentes, y administra su acceso."},administradores:{title:"Gestión de administradores",description:"Administra las cuentas administrativas con confirmación de contraseña."},docentes:{title:"Docentes",description:"Registra y administra las cuentas docentes."},solicitudes:{title:"Solicitudes docentes",description:"Revisa el vínculo institucional antes de aprobar el acceso."},carreras:{title:"Carreras",description:"Programas académicos registrados.",table:"careers",column:"name"},bitacora:{title:"Bitácora",description:"Registro de acciones y cambios administrativos.",table:"activity_logs",column:"action"},accesos:{title:"Accesos",description:"Consulta quién inició sesión, con qué rol y a qué hora."},estadisticas:{title:"Actividad de recursos",description:"Publicaciones y consultas de los materiales de tus grupos asignados."},reportes:{title:"Reportes estadísticos",description:"Actividad real de usuarios, publicaciones y recursos de Banco Académico."},respaldos:{title:"Respaldo y Recuperación de Información",description:"Genera copias institucionales seguras y recupera el sistema con validación criptográfica SHA-256."},periodos:{title:"Ciclos escolares",description:"Administra fechas, vigencia e historial de ciclos escolares.",table:"academic_periods",column:"name"},explorar:{title:"Explorar material",description:"Encuentra recursos académicos aprobados."},materiales:{title:"Materiales",description:"Recursos académicos disponibles y en revisión."},subir:{title:"Compartir material",description:"Envía un recurso académico para revisión."},favoritos:{title:"Favoritos",description:"Material que guardaste para consultar después."},"mis-materiales":{title:"Mis materiales",description:"Consulta tus publicaciones y su estado."},asesorias:{title:"Asesorías",description:"Acompañamiento y apoyo académico."},
};

export async function Portal({role,section,query,userId,authSuccess=false,directoryPage,directoryStatus,directoryRole,conversationId}:{role:AppRole;section?:string;query?:string;userId?:string;authSuccess?:boolean;directoryPage?:string;directoryStatus?:string;directoryRole?:string;conversationId?:string}) {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  if(user.app_metadata?.must_change_password===true||user.user_metadata?.must_change_password===true){
    redirect("/recuperar/nueva?required=1");
  }
  const {data:profile}=await supabase.from("profiles").select("first_name,last_name,email,role,is_active,preferred_theme,avatar_path").eq("id",user.id).maybeSingle();
  if(!isAppRole(profile?.role))redirect("/acceso-pendiente");
  if(profile.is_active!==true)redirect("/login?error=inactive");
  if(profile.role!==role)redirect(roleHomes[profile.role]);
  const name=[profile?.first_name,profile?.last_name].filter(Boolean).join(" ")||profile?.email||user?.email||roleLabel[role];
  const home=roleHome[role];
  const active=section;
  const admin=role==="administrador";
  const title=active? pageInfo[active]?.title ?? active[0].toUpperCase()+active.slice(1) : "Inicio";
  const safeQuery=query?.replace(/[^\p{L}\p{N}@.-]/gu," ").trim().slice(0,80)??"";
  const results=active&&pageInfo[active]?.table&&!["usuarios","administradores","materias","carreras","grupos","periodos","alumnos","calificaciones","bitacora"].includes(active) ? await (safeQuery&&admin?supabase.from(pageInfo[active].table!).select(pageInfo[active].column!).ilike(pageInfo[active].column!,`%${safeQuery}%`).limit(20):supabase.from(pageInfo[active].table!).select(pageInfo[active].column!).limit(20)) : null;
  const directoryPageSize=25;
  const pageNumber=Math.max(1,Math.min(10000,Number.parseInt(directoryPage??"1",10)||1));
  const directoryOffset=(pageNumber-1)*directoryPageSize;
  const statusFilter:"active"|"inactive"|null=["active","inactive"].includes(directoryStatus??"")?directoryStatus as "active"|"inactive":null;
  const roleFilter:AppRole|"all"=active==="alumnos"?"alumno":active==="docentes"?"docente":["alumno","docente","administrador"].includes(directoryRole??"")?directoryRole as AppRole:"all";
  const makeDirectoryQuery=()=>{
    let query=supabase.from("profiles").select("id,first_name,last_name,email,role,is_active,created_at",{count:"exact"}).order("created_at",{ascending:false});
    if(roleFilter!=="all")query=query.eq("role",roleFilter);
    if(statusFilter)query=query.eq("is_active",statusFilter==="active");
    return query;
  };
  const makeDirectoryNameQuery=()=>{
    let query=supabase.from("profiles").select("id",{count:"exact"}).order("created_at",{ascending:false});
    if(roleFilter!=="all")query=query.eq("role",roleFilter);
    if(statusFilter)query=query.eq("is_active",statusFilter==="active");
    return query;
  };
  const safeUserId=userId&&/^[0-9a-f-]{36}$/i.test(userId)?userId:null;
  const searchingDirectory=admin&&["usuarios","alumnos","docentes"].includes(active??"")&&Boolean(safeQuery);
  const [directoryNameRows,studentMatches,teacherMatches]=await Promise.all([
    searchingDirectory?makeDirectoryNameQuery().or(`first_name.ilike.%${safeQuery}%,last_name.ilike.%${safeQuery}%,email.ilike.%${safeQuery}%`).limit(500):Promise.resolve(null),
    searchingDirectory&&active!=="docentes"?supabase.from("students").select("id").ilike("control_number",`%${safeQuery}%`).limit(100):Promise.resolve(null),
    searchingDirectory&&active!=="alumnos"?supabase.from("teachers").select("id").ilike("employee_number",`%${safeQuery}%`).limit(100):Promise.resolve(null),
  ]);
  const matchedProfileIds=[...new Set([...(directoryNameRows?.data??[]).map(item=>item.id),...(studentMatches?.data??[]).map(item=>item.id),...(teacherMatches?.data??[]).map(item=>item.id)])];
  const directoryUsers=admin&&["usuarios","alumnos","docentes"].includes(active??"")?await (safeUserId?makeDirectoryQuery().eq("id",safeUserId).range(0,0):safeQuery&&matchedProfileIds.length?makeDirectoryQuery().in("id",matchedProfileIds).range(directoryOffset,directoryOffset+directoryPageSize-1):safeQuery?Promise.resolve({data:[],error:null,count:0}):makeDirectoryQuery().range(directoryOffset,directoryOffset+directoryPageSize-1)):null;
  const administratorDirectory=admin&&active==="administradores"
    ? await supabase.from("profiles").select("id,first_name,last_name,email,is_active,created_at").eq("role","administrador").order("created_at",{ascending:false}).limit(200)
    : null;
  const accountIds=(directoryUsers?.data??[]).map(item=>item.id);
  const [studentNumbers,teacherNumbers]=await Promise.all([
    admin&&active!=="docentes"&&accountIds.length?supabase.from("students").select("id,control_number").in("id",accountIds):Promise.resolve(null),
    admin&&active!=="alumnos"&&accountIds.length?supabase.from("teachers").select("id,employee_number,department").in("id",accountIds):Promise.resolve(null),
  ]);
  const studentNumberById=new Map((studentNumbers?.data??[]).map(item=>[item.id,item.control_number??""]));
  const teacherNumberById=new Map((teacherNumbers?.data??[]).map(item=>[item.id,item]));
  const directoryAccounts=(directoryUsers?.data??[]).map(item=>({...item,control_number:studentNumberById.get(item.id)??"",employee_number:teacherNumberById.get(item.id)?.employee_number??"",department:teacherNumberById.get(item.id)?.department??""}));
  const directoryPageCount=Math.max(1,Math.ceil((directoryUsers?.count??0)/directoryPageSize));
  const rowCount=results?.data?.length ?? 0;
  const students=admin?await supabase.from("students").select("id",{count:"exact",head:true}):null;
  const teachers=admin?await supabase.from("teachers").select("id",{count:"exact",head:true}):null;
  const subjects=admin?await supabase.from("subjects").select("id",{count:"exact",head:true}):null;
  const groups=admin?await supabase.from("groups").select("id",{count:"exact",head:true}):null;
  const enrolled=role==="alumno"?await supabase.from("enrollments").select("id",{count:"exact",head:true}).eq("student_id",user!.id):null;
  const teacherGroups=role==="docente"?await supabase.from("teacher_groups").select("group_id",{count:"exact",head:true}).eq("teacher_id",user!.id):null;
  const uploadsQuery=supabase.from("materials").select("id,title,status,created_at,download_count").is("archived_at",null).order("created_at",{ascending:false}).limit(100);
  const uploadRows=admin?await uploadsQuery:await uploadsQuery.eq("created_by",user!.id);
  const ownApproved=(uploadRows.data??[]).filter(item=>item.status==="Aprobado"||item.status==="Verificado").length;
  const ownPending=(uploadRows.data??[]).filter(item=>item.status==="Pendiente").length;
  const globalApproved=admin?await supabase.from("materials").select("id",{count:"exact",head:true}).is("archived_at",null).in("status",["Aprobado","Verificado"]):null;
  const globalPending=admin?await supabase.from("materials").select("id",{count:"exact",head:true}).is("archived_at",null).eq("status","Pendiente"):null;
  const available=role==="alumno"?await supabase.from("materials").select("id",{count:"exact",head:true}).in("status",["Aprobado","Verificado"]):null;
  const favorites=role==="alumno"?await supabase.from("material_favorites").select("material_id",{count:"exact",head:true}).eq("student_id",user!.id):null;
  const studentInfo=role==="alumno"?await supabase.from("students").select("semester,specialty,career_id").eq("id",user.id).maybeSingle():null;
  const studentCareer=studentInfo?.data?.career_id
    ?await supabase.from("careers").select("name").eq("id",studentInfo.data.career_id).maybeSingle()
    :null;
  const profileEnrollments=role==="alumno"&&active==="perfil"?await supabase.from("enrollments").select("group_id").eq("student_id",user.id).eq("status","active"):null;
  const profileGroupIds=[...new Set((profileEnrollments?.data??[]).map(row=>row.group_id))];
  const profileGroups=profileGroupIds.length?await supabase.from("groups").select("subject_id").in("id",profileGroupIds):null;
  const profileSubjectIds=[...new Set((profileGroups?.data??[]).map(row=>row.subject_id))];
  const profileSubjects=profileSubjectIds.length?await supabase.from("subjects").select("id,code,name").in("id",profileSubjectIds).order("name"):null;
  const profileSpecialties=profileSubjectIds.length?await supabase.from("subject_specialties").select("subject_id,specialty_code").in("subject_id",profileSubjectIds):null;
  const subjectSpecialtyLabel:Record<string,string>={ciberseguridad:"Ciberseguridad",gestion_servicios_ti:"Gestión de Servicios de TI"};
  const profileSubjectSpecialtyById=new Map((profileSpecialties?.data??[]).map(row=>[row.subject_id,subjectSpecialtyLabel[row.specialty_code]??row.specialty_code]));
  const enrolledSubjects=(profileSubjects?.data??[]).map(subject=>({...subject,specialty:profileSubjectSpecialtyById.get(subject.id)??null}));
  const profileSubjectsError=profileEnrollments?.error||profileGroups?.error||profileSubjects?.error||profileSpecialties?.error
    ? "No se pudieron cargar tus materias inscritas. Intenta recargar la página."
    : null;
  const ownApplication=active==="perfil"&&role==="alumno"?await supabase.from("teacher_applications").select("id,status,employee_number,department,justification,rejection_reason,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle():null;
  const applicationRows=active==="solicitudes"&&admin?await supabase.from("teacher_applications").select("id,user_id,employee_number,department,justification,status,rejection_reason,created_at").eq("status","Pendiente").order("created_at",{ascending:true}):null;
  const applicantIds=[...new Set((applicationRows?.data??[]).map(item=>item.user_id))];
  const applicantProfiles=applicantIds.length?await supabase.from("profiles").select("id,first_name,last_name,email").in("id",applicantIds):{data:[]};
  const applicantById=new Map((applicantProfiles.data??[]).map(item=>[item.id,item]));
  const pendingApplications=(applicationRows?.data??[]).map(item=>({...item,applicant:applicantById.get(item.user_id)??null}));
  const avatar=profile?.avatar_path?await supabase.storage.from("profile-photos").createSignedUrl(profile.avatar_path,3600):null;
  const posts=await supabase.from("posts").select("id,title,body,created_at").order("created_at",{ascending:false}).limit(3);
  const sectionPostsWithAttachment=active==="avisos"?await supabase.from("posts").select("id,title,body,post_type,created_at,group_id,attachment_path").order("created_at",{ascending:false}).limit(50):null;
  const legacySectionPosts=active==="avisos"&&sectionPostsWithAttachment?.error?await supabase.from("posts").select("id,title,body,post_type,created_at,group_id").order("created_at",{ascending:false}).limit(50):null;
  const sectionPostItems=legacySectionPosts?.data?.map(item=>({...item,attachment_path:null}))??sectionPostsWithAttachment?.data??[];
  const assignedGroups=active==="avisos"&&role==="docente"?await supabase.from("teacher_groups").select("group_id").eq("teacher_id",user.id):null;
  const enrolledGroups=active==="avisos"&&role==="alumno"?await supabase.from("enrollments").select("group_id").eq("student_id",user.id).eq("status","active"):null;
  const assignedGroupIds=(assignedGroups?.data??[]).map(item=>item.group_id);
  const enrolledGroupIds=(enrolledGroups?.data??[]).map(item=>item.group_id);
  const postGroupIds=role==="docente"?assignedGroupIds:enrolledGroupIds;
  const postGroups=active==="avisos"?(admin?await supabase.from("groups").select("id,code").eq("active",true).order("code").limit(200):postGroupIds.length?await supabase.from("groups").select("id,code").in("id",postGroupIds).order("code"):null):null;
  const chatContacts=active==="mensajes"?await supabase.rpc("list_chat_contacts"):null;
  const chatConversations=active==="mensajes"?await supabase.rpc("list_my_chats"):null;
  const academicSection=role==="docente"&&["grupos","materias","alumnos","horario"].includes(active??"")||role==="alumno"&&["materias","horario"].includes(active??"");
  const membershipRows=academicSection&&role==="docente"
    ? await supabase.from("teacher_groups").select("group_id").eq("teacher_id",user.id)
    : academicSection&&role==="alumno"
      ? await supabase.from("enrollments").select("group_id").eq("student_id",user.id).eq("status","active")
      : null;
  const academicGroupIds=[...new Set((membershipRows?.data??[]).map((item)=>item.group_id))];
  const academicGroupRows=academicGroupIds.length?await supabase.from("groups").select("id,code,subject_id,period_id").in("id",academicGroupIds).order("code"):null;
  const academicSubjectIds=[...new Set((academicGroupRows?.data??[]).map((item)=>item.subject_id))];
  const academicPeriodIds=[...new Set((academicGroupRows?.data??[]).map((item)=>item.period_id))];
  const [academicSubjectRows,academicPeriodRows,academicScheduleRows,rosterRows]=await Promise.all([
    academicSubjectIds.length?supabase.from("subjects").select("id,name").in("id",academicSubjectIds):Promise.resolve(null),
    academicPeriodIds.length?supabase.from("academic_periods").select("id,name").in("id",academicPeriodIds):Promise.resolve(null),
    academicGroupIds.length&&active==="horario"?supabase.from("schedules").select("id,group_id,weekday,starts_at,ends_at,classroom_id").in("group_id",academicGroupIds):Promise.resolve(null),
    academicGroupIds.length&&role==="docente"&&active==="alumnos"?supabase.from("enrollments").select("student_id,group_id").in("group_id",academicGroupIds).eq("status","active"):Promise.resolve(null),
  ]);
  const personalScheduleRows=academicSection&&active==="horario"?await supabase.from("personal_schedule_items").select("id,title,weekday,starts_at,ends_at,location,notes").eq("user_id",user.id).order("weekday").order("starts_at"):null;
  const personalScheduleItems=personalScheduleRows?.data??[];
  const academicSubjectById=new Map((academicSubjectRows?.data??[]).map((item)=>[item.id,item.name]));
  const academicPeriodById=new Map((academicPeriodRows?.data??[]).map((item)=>[item.id,item.name]));
  const academicGroupById=new Map((academicGroupRows?.data??[]).map((item)=>[item.id,{id:item.id,code:item.code,subject:academicSubjectById.get(item.subject_id)??"Materia",period:academicPeriodById.get(item.period_id)??"Periodo"}]));
  const academicGroups=[...academicGroupById.values()];
  const rosterIds=[...new Set((rosterRows?.data??[]).map((item)=>item.student_id))];
  const [rosterStudents,classroomRows]=await Promise.all([
    rosterIds.length?supabase.from("students").select("id,control_number").in("id",rosterIds):Promise.resolve(null),
    (academicScheduleRows?.data??[]).some((item)=>item.classroom_id)?supabase.from("classrooms").select("id,building,room_number").in("id",(academicScheduleRows?.data??[]).map((item)=>item.classroom_id).filter((id):id is string=>Boolean(id))):Promise.resolve(null),
  ]);
  const rosterStudentById=new Map((rosterStudents?.data??[]).map((item)=>[item.id,item]));
  const groupCodeById=new Map(academicGroups.map((item)=>[item.id,item.code]));
  const academicStudents=(rosterRows?.data??[]).flatMap((item)=>{const student=rosterStudentById.get(item.student_id);return student?[{id:student.id,name:student.control_number||"Alumno",email:"",group:groupCodeById.get(item.group_id)??"—"}]:[];});
  const classroomById=new Map((classroomRows?.data??[]).map((item)=>[item.id,[item.building,item.room_number].filter(Boolean).join(" ")]));
  const academicSchedule=(academicScheduleRows?.data??[]).flatMap((item)=>{const group=academicGroupById.get(item.group_id);return group?[{id:item.id,group:group.code,subject:group.subject,weekday:item.weekday,starts_at:item.starts_at,ends_at:item.ends_at,classroom:item.classroom_id?classroomById.get(item.classroom_id)??"":""}]:[];}).sort((a,b)=>a.weekday-b.weekday||a.starts_at.localeCompare(b.starts_at));
  const accessRows=active==="accesos"&&admin?await supabase.from("access_logs").select("id,occurred_at,event_type,succeeded,person:profiles(first_name,last_name,email,role)").order("occurred_at",{ascending:false}).limit(100):null;
  const accessEvents=(accessRows?.data??[]).map((row)=>{const person=Array.isArray(row.person)?row.person[0]:row.person;return {id:row.id,occurred_at:row.occurred_at,event_type:row.event_type,succeeded:row.succeeded,person:person?{name:[person.first_name,person.last_name].filter(Boolean).join(" ")||person.email,role:person.role}:null};});
  const hasUser=Boolean(user);
  const chatUnreadResult=hasUser?await supabase.rpc("count_unread_chat_messages"):null;
  const chatReady=Boolean(chatUnreadResult&&!chatUnreadResult.error);
  const focusSummary = role === "alumno" ? "Revisa materiales nuevos, horarios y tareas de tu semana." : role === "docente" ? "Consulta tus grupos, materiales pendientes y seguimiento del alumnado." : "Revisa solicitudes, directorio y recursos institucionales.";
  return <PageTransition className="app-shell-page"><div className="app-shell" data-theme={profile?.preferred_theme??"light"} data-role={role}><aside className="sidebar"><Link className="brand" href={`/${home}`} aria-label={`${appInfo.name}, inicio`}><BrandLockup size="compact"/></Link><InstitutionalLogos/><div className="nav-label">ESPACIO {roleLabel[role].toUpperCase()}</div><nav>{groupNavigation(nav[role]).map(group=><details className="nav-group" key={group.label} open={group.items.some(item=>item.href===`/${home}`?!active:item.href.endsWith(`/${active}`))}><summary>{group.label}<ChevronDown size={14}/></summary>{group.items.map(item=>{const Icon=item.icon;const isActive=item.href===`/${home}`?!active:item.href.endsWith(`/${active}`);return <Link key={item.href} href={item.href} title={item.label} aria-label={item.label==="Mensajes"?undefined:item.label} aria-current={isActive?"page":undefined} className={`nav-item${isActive?" active":""}`}><Icon size={17}/><span>{item.label}</span>{item.label==="Mensajes"&&<ChatUnreadCount initialCount={Number(chatUnreadResult?.data??0)}/>}</Link>})}</details>)}</nav><div className="sidebar-bottom"><div className="profile-mini">{avatar?.data?.signedUrl?<Image className="avatar" src={avatar.data.signedUrl} width={35} height={35} unoptimized alt=""/>:<span className="avatar">{name.split(/\s+/).filter(Boolean).slice(0,2).map((part: string) => part.charAt(0)).join("").toUpperCase()}</span>}<div><strong>{name}</strong><small>{roleLabel[role]}</small></div></div><form action={signOut}><button className="signout" type="submit"><LogOut size={15} style={{verticalAlign:"middle",marginRight:8}}/>Cerrar sesión</button></form></div></aside>
    <main className="main"><header className={active?"header-row":"portal-topbar"}>{active?<div><span className="eyebrow">{admin?"Administración":role==="docente"?"Espacio docente":"Espacio académico"}</span><h1>{title}</h1><p>{pageInfo[active]?.description}</p></div>:<div className="topbar-context"><BrandLockup size="compact"/><span className="topbar-institution">{appInfo.institution}</span></div>}<div className="header-actions"><SidebarToggle/><PortalBreadcrumb role={role} section={active}/><NotificationBell href={`/${home}/avisos`} userId={user.id}/><ChatInboxBell home={home} userId={user.id}/><CommandMenu role={role}/><ProfileMenu name={name} role={roleLabel[role]} href={`/${home}/perfil`}/>{role==="alumno"&&studentInfo?.data?.semester&&<span className="pill">{studentInfo.data.semester}° semestre</span>}</div></header>
      {authSuccess && <p className="form-success portal-login-success" role="status">Sesión iniciada correctamente.</p>}
      {active==="perfil"&&hasUser?<><ProfileEditor userId={user.id} firstName={profile?.first_name??""} lastName={profile?.last_name??""} email={profile?.email??user.email??""} theme={profile?.preferred_theme==="dark"?"dark":"light"} avatarUrl={avatar?.data?.signedUrl??null} avatarPath={profile?.avatar_path??null} student={role==="alumno"&&studentInfo?.data?{semester:studentInfo.data.semester,specialty:studentInfo.data.specialty??null,careerName:studentCareer?.data?.name??null}:null} enrolledSubjects={enrolledSubjects} subjectsError={profileSubjectsError} academicError={role==="alumno"&&(studentInfo?.error||studentCareer?.error||!studentInfo?.data)?"No se pudieron recuperar tus datos académicos. Intenta recargar la página.":null}/>{role==="alumno"&&<TeacherRequestForm application={ownApplication?.data??null}/>}</>:active==="administradores"&&admin&&hasUser?<AdminAdministratorsWorkspace administrators={administratorDirectory?.data??[]} currentUserId={user.id} loadError={administratorDirectory?.error?"No se pudieron cargar las cuentas administradoras. Intenta actualizar la página.":null}/>:active==="alumnos"&&admin?<><AdminUsersWorkspace users={directoryAccounts} query={safeQuery} loadError={directoryUsers?.error?"No se pudo cargar el directorio de cuentas.":null} roleFilter="alumno" currentUserId={user.id} selectedRoleFilter={roleFilter==="administrador"?"all":roleFilter} directoryPage={pageNumber} directoryPageCount={directoryPageCount} directoryStatus={statusFilter??"all"} totalCount={directoryUsers?.count??0}/><AdminAcademicSection section="alumnos" query={safeQuery}/></>:active&&admin&&["usuarios","docentes"].includes(active)?<AdminUsersWorkspace users={directoryAccounts} query={safeQuery} loadError={directoryUsers?.error?"No se pudo cargar el directorio de cuentas.":null} roleFilter={active==="docentes"?"docente":"all"} currentUserId={user.id} selectedRoleFilter={roleFilter==="administrador"?"all":roleFilter} directoryPage={pageNumber} directoryPageCount={directoryPageCount} directoryStatus={statusFilter??"all"} totalCount={directoryUsers?.count??0}/>:active&&admin&&(active==="materias"||active==="carreras"||active==="grupos"||active==="periodos")?<AdminAcademicSection section={active} query={safeQuery}/>:active==="solicitudes"&&admin?<TeacherApplicationsWorkspace applications={pendingApplications}/>:active==="avisos"&&hasUser?<PostWorkspace role={role} posts={sectionPostItems} attachmentsReady={!sectionPostsWithAttachment?.error} groups={postGroups?.data??[]} userId={user.id}/> :active==="banky"&&hasUser?<AssistantWidget role={role} mode="page"/>:active==="accesos"&&admin?<AccessLogWorkspace events={accessEvents} loadError={Boolean(accessRows?.error)}/>:active==="enlaces"&&hasUser?<LinksWorkspace role={role} userId={user.id}/>: active==="mensajes"&&hasUser?<ChatWorkspace userId={user.id} initialConversationId={conversationId} ready={chatReady&&!chatContacts?.error&&!chatConversations?.error} contacts={chatContacts?.data??[]} conversations={chatConversations?.data??[]}/> :active&&["materiales","explorar","subir","favoritos","mis-materiales"].includes(active)&&hasUser?<MaterialSection role={role} userId={user.id} favoritesOnly={active==="favoritos"} mineOnly={active==="mis-materiales"}/>:active==="calificaciones"&&hasUser&&role!=="administrador"?<GradebookSection role={role} userId={user.id}/>:academicSection&&hasUser?<AcademicWorkspace section={active as "grupos"|"materias"|"alumnos"|"horario"} role={role as "alumno"|"docente"} groups={academicGroups} students={academicStudents} schedule={academicSchedule} personalSchedule={personalScheduleItems} personalScheduleReady={!personalScheduleRows?.error} loadError={Boolean(membershipRows?.error||academicGroupRows?.error||academicSubjectRows?.error||academicPeriodRows?.error||academicScheduleRows?.error||rosterRows?.error||rosterStudents?.error||classroomRows?.error)}/>:active==="bitacora"&&admin?<AuditLogWorkspace/>:active==="asesorias"&&hasUser?<AdvisorySection role={role} userId={user.id}/>:active==="reportes"&&admin?<ReportSection scope="administrador"/>:active==="estadisticas"&&role==="docente"?<ReportSection scope="docente"/>:active==="herramientas"&&admin?<AdminToolsWorkspace/>:active&&["respaldos","recuperacion","historial-respaldos"].includes(active)&&admin?<BackupRecoveryWorkspace view={active==="recuperacion"?"recuperacion":active==="historial-respaldos"?"historial":"respaldo"}/>:active?<section className="panel"><div className="table-head"><h2>{title}</h2><span className="muted" style={{fontSize:12}}>Información actual</span></div>{results?.error?<div className="empty" role="alert"><p>No pudimos cargar esta información académica.</p><Link className="retry-link" href={`/${home}${active?`/${active}`:""}`}>Intentar de nuevo</Link></div>:rowCount===0?<div className="empty">{safeQuery?"No encontramos resultados para esa búsqueda.":"Aún no hay información registrada aquí."}</div>:<div style={{display:"grid",gridTemplateColumns:"1fr",gap:0}}>{results?.data?.map((row,index)=><div className="notice" key={index}><strong>{String((row as unknown as Record<string,unknown>)[pageInfo[active]?.column??""]??"—")}</strong></div>)}</div>}</section>:<>
        {!active&&<CampusHero role={role} name={name} semester={studentInfo?.data?.semester}/>}
      {admin?<div className="stats"><Stat label="Alumnos" value={students?.count}/><Stat label="Docentes" value={teachers?.count}/><Stat label="Materias" value={subjects?.count}/><Stat label="Grupos" value={groups?.count}/></div>:role==="alumno"?<div className="stats"><Stat label="Material disponible" value={available?.count}/><Stat label="Materias inscritas" value={enrolled?.count}/><Stat label="Favoritos" value={favorites?.count}/><Stat label="Material compartido" value={uploadRows.data?.length??0}/></div>:<div className="stats"><Stat label="Grupos asignados" value={teacherGroups?.count}/><Stat label="Materiales aprobados" value={ownApproved}/><Stat label="En revisión" value={ownPending}/><Stat label="Descargas de tus aportes" value={(uploadRows.data??[]).reduce((total,item)=>total+Number(item.download_count??0),0)}/></div>}
        {!active && <section className="portal-focus-wrap" aria-label={`${roleLabel[role]} resumen rápido`}>
          <div className="portal-focus-header">
            <span className="eyebrow">Atención del día</span>
            <p>{focusSummary}</p>
          </div>
          <div className="portal-focus-panel">
            <div className="portal-focus-card">
              <span>Ritmo</span>
              <strong>{role === "alumno" ? `${enrolled?.count ?? 0} materias` : role === "docente" ? `${teacherGroups?.count ?? 0} grupos` : `${students?.count ?? 0} alumnos`}</strong>
              <small>{role === "alumno" ? "inscritas este periodo" : role === "docente" ? "asignados actualmente" : "registrados en la institución"}</small>
            </div>
            <div className="portal-focus-card">
              <span>Recursos</span>
              <strong>{role === "alumno" ? `${available?.count ?? 0}` : `${admin ? globalApproved?.count ?? 0 : ownApproved}`}</strong>
              <small>{role === "alumno" ? "materiales disponibles" : admin ? "aprobados y visibles" : "aprobados por tu comunidad"}</small>
            </div>
            <div className="portal-focus-card">
              <span>Acciones</span>
              <strong>{role === "alumno" ? `${favorites?.count ?? 0}` : role === "docente" ? `${ownPending}` : `${globalPending?.count ?? 0}`}</strong>
              <small>{role === "alumno" ? "guardados" : role === "docente" ? "pendientes de revisar" : "solicitudes por atender"}</small>
            </div>
          </div>
        </section>}
        {role!=="administrador"&&<RoleQuickActions role={role}/>}
        {role!=="administrador"&&<ScrollReveal className="scroll-reveal"><CampusPhotoStory role={role}/></ScrollReveal>}
        {admin&&<div className="stats stats-secondary"><Stat label="Materiales aprobados" value={globalApproved?.count}/><Stat label="Pendientes de revisión" value={globalPending?.count}/></div>}
        <ScrollReveal className="scroll-reveal"><ActivityDashboard role={role} entries={uploadRows.data??[]} approvedCount={admin?globalApproved?.count??0:ownApproved} pendingCount={admin?globalPending?.count??0:ownPending} availableCount={available?.count??0} favoriteCount={favorites?.count??0}/></ScrollReveal>
        <ScrollReveal className="scroll-reveal"><section className="panel announcements"><div className="table-head"><div><span className="eyebrow">Comunidad</span><h2>Avisos recientes</h2></div><Megaphone size={18}/></div>{posts.error||!posts.data?.length?<div className="empty">No hay avisos publicados.</div>:posts.data.map(post=><article className="notice" key={post.id}><strong>{post.title}</strong><p>{post.body}</p></article>)}</section></ScrollReveal>
      </>}
      <InstitutionalFooter/>
    </main>{active!=="banky"&&<AssistantWidget role={role}/>}</div></PageTransition>;
}
function Stat({label,value}:{label:string;value:number|string|undefined|null}){return <div className="stat"><span>{label}</span><strong>{value??"—"}</strong><small>Datos actuales</small></div>}
