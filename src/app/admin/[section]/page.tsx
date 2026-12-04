import { Portal } from "@/components/portal";
import { redirect } from "next/navigation";
export default async function AdminSection({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<{q?:string;userId?:string;page?:string;status?:string;role?:string}>}){const [{section},filters]=await Promise.all([params,searchParams]);if(section==="calificaciones")redirect("/admin");return <Portal role="administrador" section={section} query={filters.q} userId={filters.userId} directoryPage={filters.page} directoryStatus={filters.status} directoryRole={filters.role}/>}
