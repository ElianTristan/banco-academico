import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
function loadSource(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const loaded = { exports: {} };
  new Function("require", "module", "exports", outputText)(name => dependencies[name] ?? require(name), loaded, loaded.exports);
  return loaded.exports;
}
const definitions = loadSource("../src/lib/agent/types.ts");
const { academicTools } = loadSource("../src/lib/agent/academic-tools.ts", { "./types": definitions });
let proposals = 0;
const context = { role: "alumno", userId: "own-id", supabase: { from() { throw Error("Unexpected database access"); } }, recipientRefs: new Map(), proposeAction: async () => { proposals++; return { type: "action" }; } };
const create = academicTools.find(tool => tool.name === "crear_usuario");
await create.execute(context, { role: "administrador" });
assert.equal(proposals, 0, "Students must never propose administrative writes");
await create.execute({ ...context, role: "administrador" }, { role: "administrador", password: "not-allowed" });
assert.equal(proposals, 0, "Unexpected sensitive arguments must be rejected");
const enroll = academicTools.find(tool => tool.name === "inscribir_materia");
await enroll.execute(context, { groupId: "invalid" });
assert.equal(proposals, 0, "Invalid group IDs must be rejected before proposing writes");
await enroll.execute(context, { groupId: "22222222-2222-4222-8222-222222222222" });
assert.equal(proposals, 1, "Valid writes only propose; never access the database to enroll");
const { hashPendingActionToken } = loadSource("../src/lib/agent/pending-actions.ts", { "server-only": {} });
assert.equal(hashPendingActionToken("token-a").length, 64);
assert.notEqual(hashPendingActionToken("token-a"), hashPendingActionToken("token-b"));
const { readTools } = loadSource("../src/lib/agent/tools/read.ts", { "@/lib/agent/types": definitions });
const navigate = readTools.find(tool => tool.name === "ir_a");
const inherited = await navigate.execute(context, { ruta: "constructor" });
assert.equal(inherited.cards, undefined, "Inherited object keys must not become navigation links");
console.log("PASS: role authorization, strict arguments, invalid IDs, proposal-only writes token hashing and navigation allowlist.");

// Exercise the real confirmation handler against an isolated in-memory backend.
const ownerId = "11111111-1111-4111-8111-111111111111";
const proposalId = "22222222-2222-4222-8222-222222222222";
const groupId = "33333333-3333-4333-8333-333333333333";
const token = "t".repeat(43);
let actorId, actorRole, consumed, expired, auditAvailable, enrollments;
function resetConfirmation() {
  actorId = ownerId; actorRole = "alumno"; consumed = false; expired = false; auditAvailable = true; enrollments = [];
}
const confirmationClient = {
  auth: { getUser: async () => ({ data: { user: { id: actorId, app_metadata: {} } } }) },
  from: table => {
    const filters = {};
    const query = {
      select: () => query, update: () => query,
      eq: (key,value) => { filters[key] = value; return query; }, is: () => query, gt: () => query,
      maybeSingle: async () => {
        if (table === "profiles") return { data: { role: actorRole, is_active: true } };
        if (consumed || expired || filters.id !== proposalId || filters.user_id !== ownerId || filters.token_hash !== hashPendingActionToken(token)) return { data: null };
        consumed = true;
        return { data: { tool_name: "inscribir_materia", arguments: { groupId } } };
      },
    };
    return query;
  },
  rpc: async (name,args) => { assert.equal(name, "banky_set_own_enrollment"); enrollments.push(args); return { data: true, error: null }; },
};
const confirmation = loadSource("../src/app/api/chat/confirm/route.ts", {
  "next/server": { NextResponse: { json: (body,init) => Response.json(body,init) } },
  "@/lib/supabase/server": { createClient: async () => confirmationClient },
  "@/lib/agent/pending-actions": { hashPendingActionToken },
  "@/lib/audit": { recordAuditEvent: async () => auditAvailable },
  "@/app/admin/actions": {},
});
const confirmationRequest = (cancel = false) => new Request("https://app.example/api/chat/confirm", { method: "POST", headers: { Origin: "https://app.example", "Content-Type": "application/json" }, body: JSON.stringify({id: proposalId, token, cancel}) });
resetConfirmation();
assert.equal(enrollments.length, 0, "A proposal alone must not enroll anyone");
assert.equal((await confirmation.POST(confirmationRequest(true))).status, 200);
assert.equal(enrollments.length, 0, "Cancellation must not call enrollment RPC");
resetConfirmation();
const concurrent = await Promise.all([confirmation.POST(confirmationRequest()), confirmation.POST(confirmationRequest())]);
assert.deepEqual(concurrent.map(result => result.status).sort(), [200,409]);
assert.deepEqual(enrollments, [{ target_group_id: groupId, enroll: true }], "Only one confirmed request may enroll");
resetConfirmation(); actorId = "44444444-4444-4444-8444-444444444444";
assert.equal((await confirmation.POST(confirmationRequest())).status, 409); assert.equal(enrollments.length, 0);
resetConfirmation(); actorRole = "docente";
assert.equal((await confirmation.POST(confirmationRequest())).status, 400); assert.equal(enrollments.length, 0);
resetConfirmation(); expired = true;
assert.equal((await confirmation.POST(confirmationRequest())).status, 409); assert.equal(enrollments.length, 0);
resetConfirmation(); auditAvailable = false;
assert.equal((await confirmation.POST(confirmationRequest())).status, 503); assert.equal(enrollments.length, 0);
console.log("PASS: confirmation/cancellation, one-use concurrency, owner/role/expiry enforcement and fail-closed auditing. Enrollment operations used a local mock.");

const previousGroqKey = process.env.GROQ_API_KEY;
const previousGeminiKey = process.env.GEMINI_API_KEY;
process.env.GROQ_API_KEY = "local-test-groq-key";
process.env.GEMINI_API_KEY = "local-test-unused-gemini-key";
let providerRequests = 0;
let providerUnavailable = false;
const provider = loadSource("../src/lib/agent/provider.ts", {
  "server-only": {},
  "@/lib/constants": { TEMPORARY_PASSWORD: "Tec12345!" },
  "@ai-sdk/groq": { createGroq: options => { assert.equal(options.apiKey, "local-test-groq-key"); return id => ({ id }); } },
  "ai": {
    jsonSchema: value => value, tool: value => value,
    generateText: async () => { providerRequests++; if (providerUnavailable) throw new Error("Local simulated outage"); return { toolCalls: [] }; },
    streamText: () => ({ textStream: (async function* () { for (const part of ["Hola ", "Tec", "12345", "! ", "local-test-", "groq-key"]) yield part; })() }),
  },
});
try {
  const signal = new AbortController().signal;
  assert.equal((await provider.planWithProvider("hola", "alumno", [], signal)).provider, "groq");
  assert.equal(providerRequests, 1);
  providerUnavailable = true;
  await assert.rejects(provider.planWithProvider("hola", "alumno", [], signal));
  assert.equal(providerRequests, 2, "A provider outage must not cause fallback to another provider");
  const events = [];
  await provider.streamAnswer("hola", "alumno", signal, event => events.push(event));
  const answer = events.map(event => event.delta).join("");
  assert.ok(answer.includes("Hola")); assert.ok(answer.includes("[dato protegido]"));
  assert.ok(!answer.includes("Tec12345!")); assert.ok(!answer.includes("local-test-groq-key"));
  delete process.env.GROQ_API_KEY;
  await assert.rejects(provider.planWithProvider("hola", "alumno", [], signal), /Groq is not configured/);
  assert.equal(providerRequests, 2, "A Gemini key alone must not activate an alternate provider");
} finally {
  if (previousGroqKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previousGroqKey;
  if (previousGeminiKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousGeminiKey;
}
console.log("PASS: Groq-only planning, no provider fallback and secret redaction across streaming chunks. Model calls used local mocks.");
