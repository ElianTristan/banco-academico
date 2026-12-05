"use client";

import { RouteError } from "@/components/route-error";

export default function StudentError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError {...props} title="No se pudo cargar la vista académica."/>;
}
