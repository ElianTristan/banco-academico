import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/lib/audit";

export const dynamic="force-dynamic";
export const maxDuration=60;

const requestSchema=z.object({message:z.string().trim().min(1).max(1000)});
type AppRole="administrador"|"docente"|"alumno";
type FunctionSpec={name:string;description:string;parameters:Record<string,unknown>};
type ToolAction={type:"navigate";label:string;href:string};
const sectionPaths:Record<AppRole,Record<string,string>>={
  alumno:{inicio:"/alumno",banky:"/alumno/banky",biblioteca:"/alumno/explorar",subir_material:"/alumno/subir",mensajes:"/alumno/mensajes",avisos:"/alumno/avisos",calificaciones:"/alumno/calificaciones",horario:"/alumno/horario",enlaces:"/alumno/enlaces",asesorias:"/alumno/asesorias",perfil:"/alumno/perfil"},
  docente:{inicio:"/docente",banky:"/docente/banky",biblioteca:"/docente/materiales",subir_material:"/docente/subir",mensajes:"/docente/mensajes",avisos:"/docente/avisos",calificaciones:"/docente/calificaciones",grupos:"/docente/grupos",enlaces:"/docente/enlaces",asesorias:"/docente/asesorias",perfil:"/docente/perfil"},
  administrador:{inicio:"/admin",banky:"/admin/banky",biblioteca:"/admin/materiales",subir_material:"/admin/materiales",mensajes:"/admin/mensajes",avisos:"/admin/avisos",usuarios:"/admin/usuarios",bitacora:"/admin/bitacora",respaldos:"/admin/respaldos",periodos:"/admin/periodos",enlaces:"/admin/enlaces",perfil:"/admin/perfil"},
};
const explanations:Record<string,string>={biblioteca:"La biblioteca contiene recursos académicos aprobados y filtros por materia, tipo y semestre.",subir_material:"En Subir material puedes enviar un archivo de hasta 25 MiB; quedará pendiente de revisión.",mensajes:"Mensajes reúne conversaciones individuales y grupales de tu cuenta.",enlaces:"Enlaces sugeridos reúne referencias académicas compartidas por alumnos y docentes.",avisos:"Avisos muestra publicaciones y notificaciones de tu comunidad.",respaldos:"Respaldos y recuperación son herramientas exclusivas de administración.",bitacora:"La bitácora administrativa registra cambios y operaciones de la plataforma.",periodos:"Ciclos escolares permite a administración consultar y mantener los periodos."};

function toolsFor(role:AppRole):FunctionSpec[]{const tools:FunctionSpec[]=[
  {name:"ir_a",description:"Propone abrir una sección interna permitida al rol actual. No ejecuta cambios.",parameters:{type:"object",properties:{ruta:{type:"string",enum:Object.keys(sectionPaths[role])}},required:["ruta"]}},
  {name:"abrir_subir_material",description:"Propone abrir el formulario de carga de material.",parameters:{type:"object",properties:{},required:[]}},
  {name:"buscar_materiales",description:"Busca hasta cinco materiales visibles para el usuario actual.",parameters:{type:"object",properties:{texto:{type:"string",description:"Palabras de búsqueda"},materia:{type:"string",description:"Nombre parcial de materia, opcional"}},required:["texto"]}},
  {name:"buscar_enlaces",description:"Busca enlaces aprobados visibles para el usuario actual.",parameters:{type:"object",properties:{texto:{type:"string",description:"Palabras de búsqueda"}},required:["texto"]}},
  {name:"contar_pendientes",description:"Cuenta materiales pendientes visibles al rol actual.",parameters:{type:"object",properties:{},required:[]}},
  {name:"explicar_seccion",description:"Explica una sección disponible en la app.",parameters:{type:"object",properties:{nombre:{type:"string",enum:Object.keys(explanations)}},required:["nombre"]}},
];return tools;}

export async function POST(request:Request){
  const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
  if(!user)return NextResponse.json({error:"Inicia sesión para usar el asistente."},{status:401});
  const {data:profile,error:profileError}=await supabase.from("profiles").select("role,is_active").eq("id",user.id).maybeSingle();
  if(profileError||!profile||profile.is_active!==true||!isRole(profile.role))return NextResponse.json({error:"Tu cuenta no tiene acceso activo."},{status:403});
  let payload:unknown;try{payload=await request.json();}catch{return NextResponse.json({error:"Escribe una pregunta para continuar."},{status:400});}
  const parsed=requestSchema.safeParse(payload);if(!parsed.success)return NextResponse.json({error:"El mensaje debe tener entre 1 y 1,000 caracteres."},{status:400});
  if(!process.env.GEMINI_API_KEY&&!process.env.GROQ_API_KEY)return NextResponse.json({error:"El asistente aún no está configurado. Contacta al equipo técnico."},{status:503});
  const safeMessage=scrubPersonalData(parsed.data.message);
  const {data:allowed,error:limitError}=await supabase.rpc("reserve_assistant_request");
  if(limitError){console.error("Assistant rate limit reservation failed.",{code:limitError.code});return NextResponse.json({error:"El asistente aún no está habilitado. Confirma que esté aplicada la migración 0023."},{status:503});}
  if(!allowed)return NextResponse.json({error:"Alcanzaste el límite diario de 20 consultas. Intenta de nuevo mañana."},{status:429});
  const role=profile.role;const enabled=toolsFor(role);
  return new Response(new ReadableStream({start(controller){const encoder=new TextEncoder();const emit=(value:unknown)=>controller.enqueue(encoder.encode(`data: ${JSON.stringify(value)}\n\n`));void (async()=>{
    const usedTools:string[]=[];
    try{
      emit({type:"status",message:"Buscando una respuesta…"});
      const plan=await planWithProvider(safeMessage,role,enabled);
      const toolResults=[] as {name:string;result:unknown;action?:ToolAction}[];
      for(const call of plan.calls.slice(0,3)){const result=await executeTool(call.name,call.args,role,user.id,supabase,enabled);if(result){usedTools.push(call.name);toolResults.push({name:call.name,result:result.value,...(result.action?{action:result.action}:{})});}}
      const actions=toolResults.flatMap(item=>item.action?[item.action]:[]);
      if(actions.length)emit({type:"actions",actions});
      await auditAssistant({actorId:user.id,action:"uso_asistente",module:"Asistente",resourceType:"consulta",after:{provider:plan.provider,tools:usedTools},result:"correcto"});
      const prompt=toolResults.length?`Pregunta: ${safeMessage}\n\nResultados mínimos de herramientas internas (sin datos personales): ${JSON.stringify(toolResults.map(item=>({tool:item.name,result:item.result})))}\n\nResponde en español, de forma breve y útil. No inventes resultados. Las acciones sugeridas se muestran como botones.`:`Pregunta: ${safeMessage}\n\nResponde en español, de forma breve y útil. Si no entiendes la pregunta, pide una aclaración.`;
      const response=await streamFinal(prompt,role,plan.provider);
      if(!response.ok){const fallback=await streamFinal(prompt,role,plan.provider==="gemini"?"groq":"gemini");if(!fallback.ok){emit({type:"error",message:"El asistente no está disponible ahora. La plataforma sigue funcionando; intenta más tarde."});controller.close();return;}await streamBody(fallback,plan.provider==="gemini"?"groq":"gemini",emit);}
      else await streamBody(response,plan.provider,emit);
      emit({type:"done"});controller.close();
    }catch(cause){console.error("Academic assistant request failed.",cause);await auditAssistant({actorId:user.id,action:"uso_asistente",module:"Asistente",resourceType:"consulta",after:{tools:usedTools},result:"fallido"});emit({type:"error",message:"No pude completar esa consulta. Intenta de nuevo más tarde."});controller.close();}
  })();}}),{headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform","X-Accel-Buffering":"no"}});
}

function isRole(value:string):value is AppRole{return ["administrador","docente","alumno"].includes(value);}
async function auditAssistant(event:Parameters<typeof recordAuditEvent>[0]){try{await recordAuditEvent(event);}catch(error){console.error("Could not record assistant usage without storing the prompt.",error);}}
function scrubPersonalData(value:string){return value.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g,"[correo omitido]").replace(/\b\d{6,}\b/g,"[identificador omitido]");}

async function planWithProvider(message:string,role:AppRole,specs:FunctionSpec[]){const geminiKey=process.env.GEMINI_API_KEY;if(geminiKey){try{const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":geminiKey},body:JSON.stringify({systemInstruction:{parts:[{text:systemPrompt(role)}]},contents:[{role:"user",parts:[{text:message}]}],tools:[{functionDeclarations:specs}],toolConfig:{functionCallingConfig:{mode:"AUTO"}},generationConfig:{temperature:0.2,maxOutputTokens:500}}),signal:AbortSignal.timeout(18000)});if(!response.ok)throw new Error(`Gemini ${response.status}`);const body=await response.json() as {candidates?:{content?:{parts?:{functionCall?:{name:string;args?:Record<string,unknown>}}[]}}[]};const parts=body.candidates?.[0]?.content?.parts??[];return {provider:"gemini" as const,calls:parts.flatMap(part=>part.functionCall?[{name:part.functionCall.name,args:part.functionCall.args??{}}]:[])};}catch(error){console.warn("Gemini assistant planner unavailable; trying the backup provider.",error);}}
  const groqKey=process.env.GROQ_API_KEY;if(!groqKey)throw new Error("No AI provider is configured.");const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{Authorization:`Bearer ${groqKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"openai/gpt-oss-20b",messages:[{role:"system",content:systemPrompt(role)},{role:"user",content:message}],tools:specs.map(tool=>({type:"function",function:{name:tool.name,description:tool.description,parameters:tool.parameters}})),tool_choice:"auto",parallel_tool_calls:false,stream:false,temperature:0.2,max_completion_tokens:500}),signal:AbortSignal.timeout(18000)});if(!response.ok)throw new Error(`Groq ${response.status}`);const body=await response.json() as {choices?:{message?:{tool_calls?:{function:{name:string;arguments:string}}[]}}[]};return {provider:"groq" as const,calls:(body.choices?.[0]?.message?.tool_calls??[]).flatMap(call=>{try{return [{name:call.function.name,args:JSON.parse(call.function.arguments) as Record<string,unknown>}];}catch{return [];}})};}

function systemPrompt(role:AppRole){return `Eres el asistente de Banco Académico del ITSLP. Responde siempre en español, con claridad y brevedad. El usuario tiene rol ${role}. Usa las herramientas declaradas para navegación y consultas cuando ayuden. Nunca propongas acceder a una ruta fuera de las enumeradas. Las herramientas son de solo lectura y navegación; no apruebes, borres ni cambies datos. No solicites ni reveles correos, matrículas, calificaciones u otros datos personales. Usa únicamente los resultados mínimos que devuelve la aplicación.`;}

async function executeTool(name:string,args:Record<string,unknown>,role:AppRole,userId:string,supabase:Awaited<ReturnType<typeof createClient>>,enabled:FunctionSpec[]):Promise<{value:unknown;action?:ToolAction}|null>{if(!enabled.some(tool=>tool.name===name))return null;
  if(name==="ir_a"){const route=typeof args.ruta==="string"?args.ruta:"";const href=sectionPaths[role][route];return href?{value:{seccion:route},action:{type:"navigate",label:`Abrir ${route.replaceAll("_"," ")}`,href}}:{value:{error:"Sección no disponible para este rol."}};}
  if(name==="abrir_subir_material"){const href=sectionPaths[role].subir_material;if(!href)return {value:{error:"La carga de material no está disponible para este rol."}};return {value:{seccion:"subir_material"},action:{type:"navigate",label:"Abrir Subir material",href}};}
  if(name==="explicar_seccion"){const section=typeof args.nombre==="string"?args.nombre:"";return {value:explanations[section]??"No conozco esa sección."};}
  if(name==="contar_pendientes"){let query=supabase.from("materials").select("id",{count:"exact",head:true}).is("archived_at",null).eq("status","Pendiente");if(role!=="administrador")query=query.eq("created_by",userId);const {count,error}=await query;return {value:error?"No se pudo consultar el contador.":{pendientes:count??0,alcance:role==="administrador"?"institucional":"tus publicaciones"}};}
  if(name==="buscar_materiales"){const text=String(args.texto??"").replace(/[,%()]/g," ").trim().slice(0,80);if(!text)return {value:[]};let subjectIds:string[]=[];const subject=String(args.materia??"").trim().slice(0,80);if(subject){const {data}=await supabase.from("subjects").select("id").ilike("name",`%${subject}%`).limit(5);subjectIds=(data??[]).map(row=>row.id);}let query=supabase.from("materials").select("id,title,description,material_type,semester,subject_id").is("archived_at",null).in("status",["Aprobado","Verificado"]).or(`title.ilike.%${text}%,description.ilike.%${text}%`).limit(5);if(subject){if(!subjectIds.length)return {value:[]};query=query.in("subject_id",subjectIds);}const {data,error}=await query;return {value:error?"No se pudo consultar la biblioteca.":(data??[]).map(item=>({id:item.id,titulo:item.title,descripcion:item.description.slice(0,180),tipo:item.material_type,semestre:item.semester}))};}
  if(name==="buscar_enlaces"){const text=String(args.texto??"").replace(/[,%()]/g," ").trim().slice(0,80);if(!text)return {value:[]};const {data,error}=await supabase.from("enlaces").select("id,titulo,url,categoria,materia_nombre").eq("estado","aprobado").is("archived_at",null).or(`titulo.ilike.%${text}%,descripcion.ilike.%${text}%,materia_nombre.ilike.%${text}%`).limit(5);return {value:error?"No se pudo consultar la biblioteca de enlaces.":(data??[]).map(item=>({id:item.id,titulo:item.titulo,url:item.url,categoria:item.categoria,materia:item.materia_nombre}))};}
  return null;
}

async function streamFinal(prompt:string,role:AppRole,provider:"gemini"|"groq"){if(provider==="gemini"&&process.env.GEMINI_API_KEY)return fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:systemPrompt(role)}]},contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{temperature:0.3,maxOutputTokens:700}}),signal:AbortSignal.timeout(45000)});if(process.env.GROQ_API_KEY)return fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{Authorization:`Bearer ${process.env.GROQ_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:"openai/gpt-oss-20b",messages:[{role:"system",content:systemPrompt(role)},{role:"user",content:prompt}],stream:true,temperature:0.3,max_completion_tokens:700}),signal:AbortSignal.timeout(45000)});return new Response(null,{status:503});}

type ProviderChunk={candidates?:{content?:{parts?:{text?:string}[]}}[];choices?:{delta?:{content?:string|null}}[]};
async function streamBody(response:Response,provider:"gemini"|"groq",emit:(value:unknown)=>void){const reader=response.body?.getReader();if(!reader)return;const decoder=new TextDecoder();let buffer="";while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop()??"";for(const line of lines){if(!line.startsWith("data:"))continue;const data=line.slice(5).trim();if(!data||data==="[DONE]")continue;try{const json=JSON.parse(data) as ProviderChunk;const text=provider==="gemini"?(json.candidates?.[0]?.content?.parts??[]).map(part=>part.text??"").join(""):json.choices?.[0]?.delta?.content;if(typeof text==="string"&&text)emit({type:"text",delta:text});}catch{/* ignora fragmentos SSE no JSON */}}}}
