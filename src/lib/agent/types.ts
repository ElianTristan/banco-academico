import type { SupabaseClient } from "@supabase/supabase-js";
import type { ZodType } from "zod";
import type { AppRole } from "@/lib/roles";

export type AgentCard =
  | { type: "material"; id: string; title: string; description: string; subject: string | null; semester: number | null; materialType: string; status: string; downloadUrl: string | null }
  | { type: "link"; id: string; title: string; url: string; category: string; subject: string | null }
  | { type: "user"; recipientRef: string; userId?: string; displayName: string; role: AppRole }
  | { type: "navigation"; label: string; href: string }
  | { type: "action"; id: string; token: string; summary: string; expiresAt: string };

export type AgentToolResult = { text: string; cards?: AgentCard[] };
export type AgentContext = {
  supabase: SupabaseClient;
  userId: string;
  role: AppRole;
  recipientRefs: Map<string, string>;
  proposeAction: (name: string, args: Record<string, unknown>, summary: string) => Promise<AgentCard>;
};

export type AgentTool = {
  name: string;
  description: string;
  roles: readonly AppRole[];
  kind: "lectura" | "escritura";
  parameters: Record<string, unknown>;
  schema: ZodType;
  execute: (context: AgentContext, input: unknown) => Promise<AgentToolResult>;
};

export function defineTool<Schema extends ZodType>(definition: {
  name: string;
  description: string;
  roles: readonly AppRole[];
  kind: "lectura" | "escritura";
  schema: Schema;
  parameters: Record<string, unknown>;
  run: (context: AgentContext, input: Schema["_output"]) => Promise<AgentToolResult>;
}): AgentTool {
  return {
    name: definition.name,
    description: definition.description,
    roles: definition.roles,
    kind: definition.kind,
    schema: definition.schema,
    parameters: definition.parameters,
    execute: async (context, input) => {
      if (!definition.roles.includes(context.role)) return { text: "Tu rol no tiene permiso para usar esta herramienta." };
      const parsed = definition.schema.safeParse(input);
      if (!parsed.success) return { text: "No pude validar los parámetros de esa acción. Revisa los datos e inténtalo de nuevo." };
      return definition.run(context, parsed.data);
    },
  };
}
