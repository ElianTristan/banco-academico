import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentCard } from "@/lib/agent/types";

const lifetimeMs = 10 * 60 * 1000;

export async function createPendingAgentAction(
  supabase: SupabaseClient,
  userId: string,
  toolName: string,
  args: Record<string, unknown>,
  summary: string,
): Promise<AgentCard | null> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + lifetimeMs).toISOString();
  const { data, error } = await supabase.from("assistant_pending_actions").insert({
    user_id: userId,
    tool_name: toolName,
    arguments: args,
    summary: summary.trim().slice(0, 500),
    token_hash: tokenHash,
    expires_at: expiresAt,
  }).select("id").single();
  if (error || !data) {
    console.error("Could not create a pending assistant action.", { code: error?.code });
    return null;
  }
  return { type: "action", id: data.id, token, summary: summary.trim().slice(0, 500), expiresAt };
}

export function hashPendingActionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
