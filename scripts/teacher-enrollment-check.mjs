import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const id = "11111111-1111-4111-8111-111111111111";
const groupId = "22222222-2222-4222-8222-222222222222";
let state, writes, serviceCalls, audits;
function reset(overrides = {}) {
  state = { loggedIn: true, role: "docente", active: true, assigned: true, current: true, groupActive: true, student: true, profile: true, career: "career", semester: 3, existing: null, writeError: null, ...overrides };
  writes = []; serviceCalls = []; audits = [];
}
function from(table, privileged) {
  const filters = {};
  let write;
  const query = {
    select: () => query,
    eq: (column, value) => { filters[column] = value; return query; },
    insert: value => { write = { type: "insert", value }; return query; },
    update: value => { write = { type: "update", value }; return query; },
    maybeSingle: async () => {
      if (privileged) serviceCalls.push({ table, filters });
      if (write) { writes.push({ table, filters, ...write }); return { data: state.writeError ? null : { id }, error: state.writeError }; }
      const data = !privileged
        ? table === "profiles" ? { role: state.role, is_active: state.active } : state.assigned ? { id } : null
        : table === "groups" ? { id: groupId, active: state.groupActive, subjects: { career_id: "career", semester: 3 }, academic_periods: { is_current: state.current } }
        : table === "students" ? state.student ? { id, career_id: state.career, semester: state.semester } : null
        : table === "profiles" ? state.profile ? { id } : null
        : state.existing;
      return { data, error: null };
    },
  };
  return query;
}
const dependencies = {
  "@/lib/supabase/server": {
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.loggedIn ? { id, app_metadata: {} } : null } }) }, from: table => from(table, false) }),
    hasSupabaseServiceRoleConfig: () => true,
    createServiceRoleClient: () => ({ from: table => from(table, true) }),
  },
  "next/cache": { revalidatePath() {} },
  "@/lib/audit": { recordAuditEvent: async event => { audits.push(event); } },
};
const loaded = { exports: {} };
const compiled = ts.transpileModule(readFileSync(new URL("../src/app/academic/teacher-enrollment-actions.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
new Function("require", "module", "exports", compiled)(name => dependencies[name] ?? require(name), loaded, loaded.exports);
const enroll = (group = groupId, control = " 12345678 ") => loaded.exports.enrollStudentInTeacherGroup(group, control);

for (const denied of [{ loggedIn: false }, { role: "alumno" }, { active: false }, { assigned: false }]) {
  reset(denied); assert.equal((await enroll()).ok, false); assert.equal(writes.length, 0); assert.equal(serviceCalls.length, 0);
}
reset(); assert.equal((await enroll("invalid")).ok, false); assert.equal((await enroll(groupId, "a%_")).ok, false); assert.equal(serviceCalls.length, 0);
for (const denied of [{ current: false }, { groupActive: false }, { student: false }, { profile: false }, { career: "other" }, { semester: 4 }, { existing: { id, status: "active" } }, { existing: { id, status: "completed" } }]) {
  reset(denied); assert.equal((await enroll()).ok, false); assert.equal(writes.length, 0);
}
reset(); assert.equal((await enroll()).ok, true); assert.equal(writes.length, 1); assert.equal(writes[0].type, "insert"); assert.equal(writes[0].value.group_id, groupId); assert.equal(serviceCalls.find(call => call.table === "students").filters.control_number, "12345678"); assert.equal(audits[0].actorId, id);
reset({ existing: { id, status: "withdrawn" } }); assert.equal((await enroll()).ok, true); assert.equal(writes[0].type, "update"); assert.equal(writes[0].filters.status, "withdrawn");
reset({ writeError: { code: "23505" } }); assert.equal((await enroll()).ok, false); assert.equal(audits.length, 0);
console.log("PASS: teacher/group authorization, exact control number, academic eligibility, duplicate/completed protection, reactivation and audit. No live writes.");
