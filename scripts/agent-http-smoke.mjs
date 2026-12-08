import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const base = "http://127.0.0.1:3107";
// Isolate the smoke test: no real accounts, database or model credentials.
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "", GEMINI_API_KEY: "", GROQ_API_KEY: "" };
const server = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "3107"], { env, stdio: ["ignore", "pipe", "pipe"] });
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Local server did not start")), 15000);
    server.stdout.on("data", chunk => { if (chunk.toString().includes("Ready")) { clearTimeout(timeout); resolve(); } });
    server.once("error", error => { clearTimeout(timeout); reject(error); });
    server.once("exit", code => { clearTimeout(timeout); reject(new Error(`Local server exited: ${code}`)); });
  });
  let response = await fetch(`${base}/api/chat/confirm`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "invalid", token: "x" }) });
  assert.equal(response.status, 403, "Confirmation requires same-site Origin");
  response = await fetch(`${base}/api/chat/confirm`, { method: "POST", headers: { Origin: "https://otro-sitio.invalid", "Content-Type": "application/json" }, body: "{}" });
  assert.equal(response.status, 403, "Foreign Origins must be rejected");
  response = await fetch(`${base}/api/chat/confirm`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ id: "invalid", token: "x" }) });
  assert.equal(response.status, 400, "Malformed confirmations fail before database access");
  response = await fetch(`${base}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "hola" }) });
  assert.equal(response.status, 401, "Anonymous assistant requests are rejected");
  response = await fetch(`${base}/auth/confirm`, { redirect: "manual" });
  assert.equal(response.status, 307, "Missing recovery tokens redirect safely");
  console.log("PASS: HTTP Origin, validation, anonymous access and invalid recovery link checks.");
} finally {
  server.kill("SIGTERM");
}
