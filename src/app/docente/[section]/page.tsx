import { Portal } from "@/components/portal";
export default async function TeacherSection({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<{conversation?:string}>}){const [{section},filters]=await Promise.all([params,searchParams]);return <Portal role="docente" section={section} conversationId={filters.conversation}/>}
