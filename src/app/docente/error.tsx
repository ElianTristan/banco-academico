"use client";

import { RouteError } from "@/components/route-error";

export default function TeacherError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError {...props} title="No se pudo cargar la vista docente."/>;
}
