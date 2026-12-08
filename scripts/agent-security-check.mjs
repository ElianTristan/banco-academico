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
