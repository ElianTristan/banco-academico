import { createClient } from "@/lib/supabase/server";
import { MaterialWorkspace } from "@/components/material-workspace";
import type { AppRole } from "@/lib/roles";

export async function MaterialSection({role,userId,favoritesOnly=false,mineOnly=false}:{role:AppRole;userId:string;favoritesOnly?:boolean;mineOnly?:boolean}){
  const supabase=await createClient();
  const [materialsResult,subjectsResult,favoritesResult]=await Promise.all([
    favoritesOnly?Promise.resolve({data:[],error:null}):readAllMaterials(supabase,mineOnly?userId:null),
    supabase.from("subjects").select("id,name,code").eq("active",true).order("name"),
    role==="alumno"?readAllFavorites(supabase,userId):Promise.resolve({data:[],error:null}),
  ]);
  const favoriteIds=(favoritesResult.data??[]).map(favorite=>favorite.material_id);
  let items=materialsResult.data??[];
  let loadError=materialsResult.error||subjectsResult.error||favoritesResult.error?"No pudimos cargar todos los materiales. Intenta actualizar la página.":null;
  if(favoritesOnly&&favoriteIds.length){
    const favoriteMaterials=[];
    for(let index=0;index<favoriteIds.length;index+=500){
      const {data,error}=await supabase.from("materials").select("id,title,description,material_type,status,semester,unit,storage_path,file_size,download_count,created_at,created_by,review_note,subject_id,archived_at").in("id",favoriteIds.slice(index,index+500)).order("created_at",{ascending:false});
      if(error){loadError="No se pudieron cargar todos tus materiales favoritos. Intenta actualizar la página.";break;}
      favoriteMaterials.push(...(data??[]));
    }
    items=favoriteMaterials;
  }
  const materialIds=items.map(item=>item.id);const authorRows=[];
  for(let index=0;index<materialIds.length;index+=500){const authors=await supabase.rpc("list_visible_material_authors",{target_material_ids:materialIds.slice(index,index+500)});if(authors.error){loadError="No se pudieron cargar los autores de los materiales. Verifica que esté aplicada la migración 0021.";break;}authorRows.push(...(authors.data??[]));}
  const authorById=new Map(authorRows.map(author=>[author.material_id,author]));
  const enrichedItems=items.map(item=>({...item,author_name:authorById.get(item.id)?.author_name??"Comunidad académica",author_role:authorById.get(item.id)?.author_role??null}));
  return <MaterialWorkspace items={enrichedItems} subjects={subjectsResult.data??[]} favoriteIds={favoriteIds} role={role} favoritesOnly={favoritesOnly} mineOnly={mineOnly} loadError={loadError}/>;
}

async function readAllMaterials(supabase:Awaited<ReturnType<typeof createClient>>,authorId:string|null){
  const rows=[];
  for(let from=0;from<10000;from+=500){
    let query=supabase.from("materials").select("id,title,description,material_type,status,semester,unit,storage_path,file_size,download_count,created_at,created_by,review_note,subject_id,archived_at").is("archived_at",null).order("created_at",{ascending:false}).range(from,from+499);
    if(authorId)query=query.eq("created_by",authorId);
    const {data,error}=await query;
    if(error)return {data:null,error};
    rows.push(...(data??[]));
    if(!data||data.length<500)return {data:rows,error:null};
  }
  return {data:null,error:new Error("Material list exceeds the safe page limit.")};
}

async function readAllFavorites(supabase:Awaited<ReturnType<typeof createClient>>,userId:string){
  const rows=[];
  for(let from=0;from<10000;from+=500){
    const {data,error}=await supabase.from("material_favorites").select("material_id").eq("student_id",userId).order("created_at",{ascending:false}).range(from,from+499);
    if(error)return {data:null,error};
    rows.push(...(data??[]));
    if(!data||data.length<500)return {data:rows,error:null};
  }
  return {data:null,error:new Error("Favorite list exceeds the safe page limit.")};
}
