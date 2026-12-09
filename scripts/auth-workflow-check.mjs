import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
function load(path, dependencies = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const loaded = { exports: {} };
  new Function("require", "module", "exports", outputText)(name => dependencies[name] ?? require(name), loaded, loaded.exports);
  return loaded.exports;
}
const { resolveSiteUrl } = load("../src/lib/site-url.ts", { "server-only": {} });
const base = { production: true, origin: "https://preview.vercel.app", host: "preview.vercel.app", forwardedProto: "https" };
assert.equal(resolveSiteUrl({ ...base, configuredUrl: "https://canonical.example" }).origin, "https://canonical.example");
assert.equal(resolveSiteUrl(base).origin, "https://preview.vercel.app");
assert.equal(resolveSiteUrl({ ...base, configuredUrl: "invalid" }).origin, "https://preview.vercel.app");
assert.equal(resolveSiteUrl({ ...base, origin: null }).origin, "https://preview.vercel.app");
assert.equal(resolveSiteUrl({ ...base, origin: "https://attacker.example" }), null);
for (const host of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000", "app.localhost", "localhost.", "user@attacker.example"]) assert.equal(resolveSiteUrl({ ...base, origin: null, host }), null);
assert.equal(resolveSiteUrl({ ...base, origin: "http://preview.vercel.app" }), null);
assert.equal(resolveSiteUrl({ production: false, origin: "http://localhost:3000", host: "localhost:3000", forwardedProto: null }).origin, "http://localhost:3000");

const actorId = "11111111-1111-4111-8111-111111111111";
const targetId = "22222222-2222-4222-8222-222222222222";
let role, validPassword, duplicate, finalizeError, required, serviceReady, creates, updates, audits, cleanup, finalized, localSignouts, authReady, mailError, sentMail;
class Redirect extends Error { constructor(location) { super(location); this.location = location; } }
function reset() {
  role = "administrador"; validPassword = true; duplicate = false; finalizeError = false; required = false; serviceReady = true;
  authReady = true; mailError = null; sentMail = [];
  creates = []; updates = []; audits = []; cleanup = []; finalized = []; localSignouts = [];
}
const session = {
  auth: {
    getUser: async () => ({ data: { user: { id: actorId, email: "actor@example.invalid", app_metadata: { must_change_password: required } } } }),
    updateUser: async args => { updates.push(args); return { error: null }; },
    refreshSession: async () => ({ error: null }),
    resetPasswordForEmail: async (email, options) => { sentMail.push({email, ...options}); return { error: mailError }; },
  },
  from: () => {
    let id;
    const query = { select: () => query, eq: (_field, value) => { id = value; return query; }, maybeSingle: async () => ({ data: id === actorId ? { id, role, is_active: true } : { id, is_active: true }, error: null }) };
    return query;
  },
};
const service = {
  auth: { admin: {
    createUser: async args => { creates.push(args); return duplicate ? { error: { code: "email_exists" } } : { data: { user: { id: targetId } }, error: null }; },
    updateUserById: async (id, args) => { updates.push({ id, ...args }); return { error: null }; },
    deleteUser: async id => { cleanup.push(id); return { error: null }; },
  } },
  rpc: async (name, args) => { finalized.push({ name, args }); return { error: finalizeError ? { code: "P0001" } : null }; },
};
const dependencies = {
  "@/lib/supabase/server": {
    createClient: async () => session, createServiceRoleClient: () => service,
    hasSupabaseConfig: () => authReady, hasSupabaseServiceRoleConfig: () => serviceReady,
    createPasswordVerificationClient: () => ({ auth: {
      signInWithPassword: async () => validPassword ? { data: { user: { id: actorId } }, error: null } : { data: {}, error: { code: "invalid_credentials" } },
      signOut: async args => { localSignouts.push(args); return { error: null }; },
    } }),
  },
  "@/lib/constants": { TEMPORARY_PASSWORD: "Tec12345!" },
  "@/lib/audit": { recordAuditEvent: async event => { audits.push(event); return true; } },
  "next/cache": { revalidatePath() {} },
  "next/navigation": { redirect(location) { throw new Redirect(location); } },
  "next/headers": { headers: async () => new Headers({host: "preview.vercel.app", origin: "https://preview.vercel.app"}) },
  "@/lib/site-url": { resolveSiteUrl },
};
const admin = load("../src/app/admin/actions.ts", dependencies);
const auth = load("../src/app/auth/actions.ts", dependencies);
const form = values => { const result = new FormData(); for (const [key,value] of Object.entries(values)) result.set(key,value); return result; };
const account = () => form({ firstName: "Prueba", lastName: "Local", email: "new@example.invalid", currentPassword: "local-only" });
reset(); role = "alumno";
assert.equal((await admin.createManagedAdministrator(account())).ok, false); assert.equal(creates.length, 0);
reset(); validPassword = false;
assert.equal((await admin.createManagedAdministrator(account())).ok, false); assert.equal(creates.length, 0);
reset(); assert.equal((await admin.createManagedAdministrator(account())).ok, true);
assert.equal(creates[0].password, "Tec12345!"); assert.equal(creates[0].app_metadata.must_change_password, true);
assert.equal(finalized[0].name, "finalize_admin_created_administrator"); assert.equal(audits[0].action, "creo_administrador");
assert.deepEqual(localSignouts, [{ scope: "local" }]); assert.ok(!JSON.stringify(audits).includes("Tec12345!"));
reset(); duplicate = true;
assert.match((await admin.createManagedAdministrator(account())).error, /Ya existe/); assert.equal(finalized.length, 0);
reset(); finalizeError = true;
assert.equal((await admin.createManagedAdministrator(account())).ok, false); assert.deepEqual(cleanup, [targetId]);
reset(); assert.equal((await admin.resetManagedUserPassword(form({ userId: targetId, currentPassword: "local-only" }))).ok, true);
assert.equal(updates[0].password, "Tec12345!"); assert.equal(updates[0].app_metadata.must_change_password, true);
reset(); assert.equal((await admin.resetManagedUserPassword(form({ userId: actorId, currentPassword: "local-only" }))).ok, false); assert.equal(updates.length, 0);
const passwords = (password = "New-password-2026!", confirmPassword = password) => form({ currentPassword: "local-only", password, confirmPassword });
for (const input of [passwords("short"), passwords("Tec12345!"), passwords("New-password-2026!", "different")]) {
  reset(); assert.equal((await auth.changeProfilePassword(input)).ok, false); assert.equal(updates.length, 0);
}
reset(); validPassword = false;
assert.equal((await auth.changeProfilePassword(passwords())).ok, false); assert.equal(updates.length, 0);
reset(); assert.equal((await auth.changeProfilePassword(passwords())).ok, true);
assert.equal(updates[0].password, "New-password-2026!"); assert.deepEqual(localSignouts, [{ scope: "local" }]);
reset(); required = true; serviceReady = false;
assert.equal((await auth.changeProfilePassword(passwords())).ok, false); assert.equal(updates.length, 0);
reset(); required = true;
assert.equal((await auth.changeProfilePassword(passwords())).ok, true);
assert.equal(updates[1].app_metadata.must_change_password, false);
const previousSite = process.env.NEXT_PUBLIC_SITE_URL;
delete process.env.NEXT_PUBLIC_SITE_URL;
try {
  reset();
  await assert.rejects(auth.requestPasswordReset(form({email: "registered@example.invalid"})), error => error instanceof Redirect && error.location === "/recuperar?sent=1");
  assert.equal(new URL(sentMail[0].redirectTo).origin, "https://preview.vercel.app");
  assert.equal(new URL(sentMail[0].redirectTo).pathname, "/auth/confirm");
  assert.equal(new URL(sentMail[0].redirectTo).searchParams.get("next"), "/recuperar/nueva");
  reset(); authReady = false;
  await assert.rejects(auth.requestPasswordReset(form({email: "registered@example.invalid"})), error => error.location === "/recuperar?error=configuracion");
  assert.equal(sentMail.length, 0);
  for (const [code, destination] of [["user_not_found", "/recuperar?sent=1"], ["over_email_send_rate_limit", "/recuperar?error=limite"], ["email_address_not_authorized", "/recuperar?error=correo_no_habilitado"], ["unexpected_failure", "/recuperar?error=recuperacion"]]) {
    reset(); mailError = {code};
    await assert.rejects(auth.requestPasswordReset(form({email: "registered@example.invalid"})), error => error.location === destination);
  }
} finally {
  if (previousSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = previousSite;
}
console.log("PASS: request-origin fallback, production loopback rejection, admin authorization/reauthentication, duplicate accounts, provisioning rollback, generic reset and profile password validation, mandatory-flag cleanup and recovery error handling. All account operations used local mocks.");
