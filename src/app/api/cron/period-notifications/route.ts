import { NextResponse } from "next/server";
import { createServiceRoleClient, hasSupabaseServiceRoleConfig } from "@/lib/supabase/server";
import { extractDatabaseBackup, logBackupActivity, saveCloudBackup } from "@/lib/backup-recovery/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Profile = { id:string; email:string; first_name:string|null; last_name:string|null; role:"alumno"|"docente"|"administrador"; is_active:boolean };
type Period = { id:string; name:string; starts_on:string; ends_on:string; is_current:boolean };

export async function GET(request:Request){
  const secret=process.env.CRON_SECRET;
  if(!secret||request.headers.get("authorization")!==`Bearer ${secret}`)return NextResponse.json({error:"No autorizado."},{status:401});
  if(!hasSupabaseServiceRoleConfig())return NextResponse.json({error:"Falta configurar el servicio de base de datos del servidor."},{status:503});

  const supabase=createServiceRoleClient();
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const {data:periods,error:periodError}=await supabase.from("academic_periods").select("id,name,starts_on,ends_on,is_current").order("starts_on").limit(1000);
  if(periodError){console.error("Could not read academic periods for scheduled notifications.",periodError);return NextResponse.json({error:"No se pudieron consultar los ciclos escolares."},{status:500});}
  const profiles:Profile[]=[];
  for(let from=0;from<10000;from+=500){
    const {data,error}=await supabase.from("profiles").select("id,email,first_name,last_name,role,is_active").eq("is_active",true).order("created_at").range(from,from+499);
    if(error){console.error("Could not read active notification recipients.",error);return NextResponse.json({error:"No se pudieron consultar las cuentas activas."},{status:500});}
    profiles.push(...(data??[]) as Profile[]);
    if(!data||data.length<500)break;
  }
  const administrators=profiles.filter(profile=>profile.role==="administrador");
  const sender=administrators[0];
  if(!sender)return NextResponse.json({error:"No hay una cuenta administradora activa para emitir avisos de periodo."},{status:409});

  const notices=[];
  for(const period of (periods??[]) as Period[]){
    const daysUntilEnd=daysBetween(today,period.ends_on);
    if([15,7,1].includes(daysUntilEnd)){
      for(const recipient of profiles)notices.push({
        usuario_destino_id:recipient.id,tipo:"periodo_cierre",titulo:`El ciclo ${period.name} termina pronto`,
        mensaje:`Quedan ${daysUntilEnd} ${daysUntilEnd===1?"día":"días"} para el cierre del ciclo escolar.`,
        remitente_id:sender.id,remitente_nombre:displayName(sender),remitente_rol:sender.role,
        enlace:homePath(recipient.role),event_key:`period:${period.id}:close:${daysUntilEnd}:${recipient.id}`,
      });
    }
    if(period.starts_on===today){
      for(const recipient of profiles)notices.push({
        usuario_destino_id:recipient.id,tipo:"periodo_inicio",titulo:`Inició el ciclo ${period.name}`,
        mensaje:`El ciclo escolar ${period.name} está abierto.`,
        remitente_id:sender.id,remitente_nombre:displayName(sender),remitente_rol:sender.role,
        enlace:homePath(recipient.role),event_key:`period:${period.id}:start:${recipient.id}`,
      });
    }
    if(daysUntilEnd===-1){
      const filename=`CierrePeriodo_${period.id}_${period.ends_on}.zip`;
      try{
        const {data:existing}=await supabase.storage.from("institutional-backups").list("",{search:filename,limit:5});
        if(!existing?.some(file=>file.name===filename)){
          const archive=await extractDatabaseBackup({id:sender.id,email:sender.email,role:sender.role},{destination:"CLOUD",scope:"FULL"});
          await saveCloudBackup(filename,archive.zipBuffer);
          await logBackupActivity(sender.id,"BACKUP_COMPLETED",`Respaldo automático al cierre del periodo ${period.name}`,{filename,destination:"CLOUD",sizeBytes:archive.sizeBytes,overallSha256:archive.overallSha256,periodId:period.id,automatic:true});
        }
        for(const administrator of administrators)notices.push({usuario_destino_id:administrator.id,tipo:"respaldo",titulo:"Respaldo de cierre de periodo listo",mensaje:`Se generó una copia institucional de cierre para ${period.name}.`,remitente_id:sender.id,remitente_nombre:displayName(sender),remitente_rol:sender.role,enlace:"/admin/historial-respaldos",event_key:`period:${period.id}:backup:${administrator.id}`});
      }catch(cause){
        console.error("Could not create the automatic end-of-period backup.",cause);
        await logBackupActivity(sender.id,"BACKUP_FAILED",`Falló el respaldo automático al cierre del periodo ${period.name}`,{periodId:period.id,automatic:true,error:cause instanceof Error?cause.message:"Error desconocido"});
        for(const administrator of administrators)notices.push({usuario_destino_id:administrator.id,tipo:"respaldo",titulo:"Falló el respaldo de cierre de periodo",mensaje:`No se pudo generar la copia automática de ${period.name}. Revisa la bitácora de respaldos.`,remitente_id:sender.id,remitente_nombre:displayName(sender),remitente_rol:sender.role,enlace:"/admin/historial-respaldos",event_key:`period:${period.id}:backup-failed:${administrator.id}`});
      }
    }
  }

  let generated=0;
  for(let index=0;index<notices.length;index+=500){
    const {data,error}=await supabase.from("notificaciones").upsert(notices.slice(index,index+500),{onConflict:"event_key",ignoreDuplicates:true}).select("id");
    if(error){console.error("Could not generate scheduled period notifications.",error);return NextResponse.json({error:"No se pudieron guardar los avisos programados.",generated},{status:500});}
    generated+=data?.length??0;
  }
  return NextResponse.json({date:today,generated,periods:periods?.length??0});
}

function daysBetween(start:string,end:string){const [sy,sm,sd]=start.split("-").map(Number);const [ey,em,ed]=end.split("-").map(Number);return Math.round((Date.UTC(ey,em-1,ed)-Date.UTC(sy,sm-1,sd))/86400000);}
function displayName(profile:Profile){return [profile.first_name,profile.last_name].filter(Boolean).join(" ")||"Administración";}
function homePath(role:Profile["role"]){return role==="administrador"?"/admin/periodos":role==="docente"?"/docente":"/alumno";}
