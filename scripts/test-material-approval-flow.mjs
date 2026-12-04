const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const authorToken = process.env.MATERIAL_APPROVAL_TEST_USER_TOKEN;
const adminToken = process.env.MATERIAL_APPROVAL_ADMIN_TOKEN;
const authorId = process.env.MATERIAL_APPROVAL_TEST_USER_ID;
const count = Number(process.argv[2] ?? 5);

if (!baseUrl || !anonKey || !authorToken || !adminToken || !authorId) {
  console.error("Configura NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, MATERIAL_APPROVAL_TEST_USER_TOKEN, MATERIAL_APPROVAL_ADMIN_TOKEN y MATERIAL_APPROVAL_TEST_USER_ID.");
  process.exit(1);
}
if (!Number.isInteger(count) || count < 1 || count > 200) {
  console.error("Indica un número entero de materiales entre 1 y 200.");
  process.exit(1);
}

const headers = (token, extra = {}) => ({
  apikey: anonKey,
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
  ...extra,
});
const marker = `PRUEBA APROBACIONES ${new Date().toISOString()}`;
const rows = Array.from({ length: count }, (_, index) => ({
  title: `${marker} ${String(index + 1).padStart(3, "0")}`,
  description: "Registro creado por scripts/test-material-approval-flow.mjs",
  material_type: "Otro",
  status: "Pendiente",
  created_by: authorId,
}));

const insertResponse = await fetch(`${baseUrl}/rest/v1/materials?select=id,title`, {
  method: "POST",
  headers: headers(authorToken, { Prefer: "return=representation" }),
  body: JSON.stringify(rows),
});
const inserted = await insertResponse.json().catch(() => null);
if (!insertResponse.ok || !Array.isArray(inserted) || inserted.length !== count) {
  console.error("No se pudieron crear todos los materiales de prueba.", { status: insertResponse.status, details: inserted });
  process.exit(1);
}

const ids = inserted.map((row) => row.id);
const visible = [];
for (let from = 0; from < ids.length; from += 100) {
  const pageIds = ids.slice(from, from + 100);
  const query = new URLSearchParams({ select: "id,status", id: `in.(${pageIds.join(",")})` });
  const response = await fetch(`${baseUrl}/rest/v1/materials?${query}`, {
    headers: headers(adminToken, { Range: `0-${pageIds.length - 1}` }),
  });
  const page = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(page)) {
    console.error("El rol administrador no pudo consultar las solicitudes.", { status: response.status, details: page });
    process.exit(1);
  }
  visible.push(...page);
}

const allPending = visible.length === count && visible.every((item) => item.status === "Pendiente");
console.log(JSON.stringify({ created: count, visibleToAdministrator: visible.length, allPending, marker }, null, 2));
if (!allPending) process.exit(1);
console.log("La prueba deja estos registros identificados en la biblioteca para que puedan revisarse o eliminarse desde administración.");
