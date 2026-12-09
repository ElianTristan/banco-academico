"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { resolveSiteUrl } from "@/lib/site-url";
import { z } from "zod";
import {
  createClient,
  createServiceRoleClient,
  createPasswordVerificationClient,
  hasSupabaseConfig,
  hasSupabaseServiceRoleConfig,
} from "@/lib/supabase/server";
import { TEMPORARY_PASSWORD } from "@/lib/constants";
import { recordAuditEvent } from "@/lib/audit";

const emailSchema = z.string().trim().email("Escribe un correo válido.");
const appRoleSchema = z.enum(["alumno", "docente", "administrador"]);
const passwordSchema = z.string()
  .min(8, "Usa al menos 8 caracteres.")
  .regex(/[A-Z]/, "Incluye una mayúscula.")
  .regex(/[a-z]/, "Incluye una minúscula.")
  .regex(/[0-9]/, "Incluye un número.")
  .regex(/[^\p{L}\p{N}]/u, "Incluye un carácter especial.");

type LoginAttemptResult = {
  allowed?: boolean;
  reservation_id?: string;
  failed_attempts?: number;
  locked_until?: string | null;
  audit_logged?: boolean;
  audit_error?: string | null;
};

function getLoginAttemptResult(value: unknown): LoginAttemptResult | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as LoginAttemptResult;
}

async function reserveLoginAttempt(identifier: string) {
  if (!hasSupabaseServiceRoleConfig()) {
    console.error("Login attempt protection is unavailable: service-role configuration is missing.");
    return null;
  }

  const { data, error } = await createServiceRoleClient().rpc("reserve_account_login_attempt", {
    target_identifier: identifier.trim().toLowerCase(),
  });
  if (error) {
    console.error("Could not reserve a login attempt.", error);
    return null;
  }

  const result = getLoginAttemptResult(data);
  if (!result) console.error("Login attempt reservation returned an invalid response.");
  return result;
}

async function completeLoginAttempt(reservationId: string, outcome: "failure" | "success" | "release", userId: string | null = null) {
  const { data, error } = await createServiceRoleClient().rpc("complete_login_attempt", {
    target_reservation: reservationId,
    target_outcome: outcome,
    target_user_id: userId,
  });
  if (error) {
    console.error(`Could not complete a login attempt (${outcome}).`, error);
    return null;
  }

  const result = getLoginAttemptResult(data);
  if (!result) {
    console.error(`Login attempt completion returned an invalid response (${outcome}).`);
    return null;
  }
  if (result.audit_logged === false) {
    console.error("Authentication was processed, but its audit event could not be recorded.", result.audit_error);
  }
  return result;
}

async function recordAuthEvent(userId: string, event: "LOGOUT" | "PASSWORD_RESET") {
  const { data, error } = await createServiceRoleClient().rpc("record_auth_event", {
    target_user_id: userId,
    target_event: event,
  });
  if (error) {
    console.error(`Could not record the ${event} audit event.`, error);
    return;
  }
  const result = getLoginAttemptResult(data);
  if (result?.audit_logged === false) console.error(`Could not record the ${event} audit event.`, result.audit_error);
}

async function resetLoginAttempts(userId: string) {
  if (!hasSupabaseServiceRoleConfig()) {
    console.error("Could not clear login-attempt lockout after password reset: service-role configuration is missing.");
    return false;
  }

  const { data, error } = await createServiceRoleClient().rpc("reset_account_login_attempts", {
    target_user_id: userId,
  });
  if (error) {
    console.error("Could not clear login-attempt lockout after password reset.", error);
    return false;
  }
  if (data !== true) {
    console.error("Login-attempt lockout reset returned an invalid response.");
    return false;
  }
  return true;
}

async function configuredSiteUrl() {
  const incoming = await headers();
  return resolveSiteUrl({
    configuredUrl: process.env.NEXT_PUBLIC_SITE_URL,
    origin: incoming.get("origin"),
    host: incoming.get("host"),
    forwardedProto: incoming.get("x-forwarded-proto"),
    production: process.env.NODE_ENV === "production",
  });
}

async function resolveEmailForRole(role: z.infer<typeof appRoleSchema>, identifier: string) {
  const value = identifier.trim();
  if (!value) return { ok: true as const, email: null };
  if (value.includes("@")) return { ok: true as const, email: value.toLowerCase() };
  if (role === "administrador") return { ok: true as const, email: null };
  if (!hasSupabaseServiceRoleConfig()) {
    console.error("Login by institutional identifier is unavailable: service-role configuration is missing.");
    return { ok: false as const };
  }

  const { data, error } = await createServiceRoleClient().rpc("resolve_login_email", {
    target_role: role,
    target_identifier: value,
  });
  if (error) {
    console.error("Login identifier lookup failed.", error);
    return { ok: false as const };
  }
  return { ok: true as const, email: data };
}

export async function signIn(formData: FormData) {
  const parsed = z.object({
    role: z.string().transform((value) => value.trim().toLowerCase()).pipe(appRoleSchema).optional(),
    email: emailSchema.optional(),
    identifier: z.string().trim().min(2, "Escribe un identificador válido.").max(254).optional(),
    password: z.string().min(1)
  }).strict().safeParse(Object.fromEntries(formData));

  if (!parsed.success) redirect("/login?error=datos");

  const supabase = await createClient();
  const role = parsed.data.role ?? "alumno";
  const rawIdentifier = parsed.data.identifier ?? parsed.data.email ?? "";
  const resolved = await resolveEmailForRole(role, rawIdentifier);
  if (!resolved.ok) redirect("/login?error=lookup");

  const reservation = await reserveLoginAttempt(resolved.email ?? rawIdentifier);
  if (!reservation) redirect("/login?error=auth");
  if (reservation.allowed !== true || !reservation.reservation_id) {
    redirect(reservation.locked_until ? "/recuperar?blocked=1" : "/login?error=ocupado");
  }

  if (!resolved.email) {
    const failure = await completeLoginAttempt(reservation.reservation_id, "failure");
    if (!failure) redirect("/login?error=auth");
    const attempts = failure.failed_attempts ?? 1;
    if (attempts >= 3) redirect(`/recuperar?blocked=1&attempt=${attempts}`);
    redirect(`/login?error=credenciales&attempt=${attempts}`);
  }

  const { error } = await supabase.auth.signInWithPassword({ email: resolved.email, password: parsed.data.password });
  if (error) {
    const failedCredentials = error.status === 400
      && (error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message));
    if (!failedCredentials) {
      await completeLoginAttempt(reservation.reservation_id, "release");
      console.error("Supabase Auth could not complete the login request.", { status: error.status, code: error.code });
      redirect("/login?error=auth");
    }

    let userId: string | null = null;
    const { data: profile, error: profileError } = await createServiceRoleClient()
      .from("profiles").select("id").eq("email", resolved.email).maybeSingle();
    if (profileError) console.error("Could not identify the profile for a failed login audit event.", profileError);
    else userId = profile?.id ?? null;

    const failure = await completeLoginAttempt(reservation.reservation_id, "failure", userId);
    if (!failure) redirect("/login?error=auth");
    const attempts = failure.failed_attempts ?? 1;
    if (attempts >= 3) redirect(`/recuperar?blocked=1&attempt=${attempts}`);
    redirect(`/login?error=credenciales&attempt=${attempts}`);
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    await completeLoginAttempt(reservation.reservation_id, "release");
    if (userError) console.error("Supabase Auth could not verify the newly created session.", { status: userError.status, code: userError.code });
    redirect("/login?error=auth");
  }

  const { data: profile, error: profileError } = await supabase.from("profiles").select("role,is_active").eq("id", user.id).maybeSingle();
  if (profileError || !profile) {
    await completeLoginAttempt(reservation.reservation_id, "release");
    if (profileError) console.error("Login profile role verification failed.", profileError);
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not clear a session after a profile verification failure.", signOutError);
      throw new Error("Could not clear session after profile verification.");
    }
    redirect("/login?error=auth");
  }

  if (profile.is_active !== true) {
    await completeLoginAttempt(reservation.reservation_id, "release");
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not clear a session for a deactivated account.", signOutError);
      throw new Error("Could not clear session for a deactivated account.");
    }
    redirect("/login?error=inactive");
  }

  const completion = await completeLoginAttempt(reservation.reservation_id, "success", user.id);
  if (!completion) console.error("Successful authentication could not reset its login-attempt counter.");
  if (profile.role !== role) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not clear a session after a role mismatch.", signOutError);
      throw new Error("Could not clear session after role verification.");
    }
    redirect("/login?error=rol");
  }

  const requiresPasswordChange = Boolean(
    user.app_metadata?.must_change_password === true || user.user_metadata?.must_change_password === true || parsed.data.password === TEMPORARY_PASSWORD || parsed.data.password === "Tec12345!"
  );
  if (requiresPasswordChange) {
    if ((parsed.data.password === TEMPORARY_PASSWORD || parsed.data.password === "Tec12345!") && user.app_metadata?.must_change_password !== true) {
      const { error } = await createServiceRoleClient().auth.admin.updateUserById(user.id, { app_metadata: { must_change_password: true } });
      if (error) { await supabase.auth.signOut(); redirect("/login?error=auth"); }
    }
    redirect("/recuperar/nueva?required=1");
  }

  if (profile.role === "alumno") redirect("/alumno?auth=success");
  if (profile.role === "docente") redirect("/docente?auth=success");
  if (profile.role === "administrador") redirect("/admin?auth=success");
  redirect("/acceso-pendiente");
}

export async function signUp(formData: FormData) {
  const parsed = z.object({ firstName: z.string().trim().min(2), lastName: z.string().trim().min(2), email: emailSchema, controlNumber: z.string().trim().max(30).optional(), password: passwordSchema, confirmPassword: z.string() }).strict().safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.password !== parsed.data.confirmPassword) redirect("/registro?tipo=alumno&error=datos");
  const { firstName, lastName, email, controlNumber, password } = parsed.data;
  const siteUrl = await configuredSiteUrl();
  if (!hasSupabaseConfig() || !siteUrl) {
    console.error("Account confirmation URL is unavailable: NEXT_PUBLIC_SITE_URL is missing or invalid for this environment.");
    redirect("/registro?tipo=alumno&error=configuracion");
  }

  const supabase = await createClient();
  const emailRedirectTo = new URL("/auth/callback", siteUrl);
  emailRedirectTo.searchParams.set("next", "/alumno?auth=success");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { first_name: firstName, last_name: lastName, control_number: controlNumber || null },
      emailRedirectTo: emailRedirectTo.toString(),
    },
  });
  if (error) {
    const isDuplicate = /already registered|user already exists|already been registered/i.test(error.message);
    redirect(isDuplicate ? "/registro?tipo=alumno&error=existente" : "/registro?tipo=alumno&error=registro");
  }
  if (data.session) redirect("/alumno?auth=success");
  redirect("/login?registered=1");
}

export async function requestPasswordReset(formData: FormData) {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) redirect("/recuperar?error=correo");
  const siteUrl = await configuredSiteUrl();
  if (!hasSupabaseConfig()) redirect("/recuperar?error=configuracion");
  if (!siteUrl) {
    console.error("Password recovery URL is unavailable: NEXT_PUBLIC_SITE_URL is missing or invalid for this environment.");
    redirect("/recuperar?error=sitio");
  }

  const supabase = await createClient();
  const redirectTo = new URL("/auth/confirm", siteUrl);
  redirectTo.searchParams.set("next", "/recuperar/nueva");
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: redirectTo.toString() });
  if (error) {
    console.error("Supabase Auth could not start password recovery.", { status: error.status, code: error.code });
    if (error.status === 429 || ["over_email_send_rate_limit", "over_request_rate_limit"].includes(error.code ?? "")) redirect("/recuperar?error=limite");
    if (error.code === "email_address_not_authorized") redirect("/recuperar?error=correo_no_habilitado");
    if (error.code === "email_address_invalid") redirect("/recuperar?error=correo");
    // Never disclose whether an address has an account.
    if (error.code === "user_not_found") redirect("/recuperar?sent=1");
    redirect("/recuperar?error=recuperacion");
  }
  redirect("/recuperar?sent=1");
}

export async function verifyPasswordRecovery(formData: FormData) {
  const parsed = z.object({ tokenHash: z.string().trim().min(20).max(500).optional(), code: z.string().trim().min(10).max(500).optional() }).strict().refine(value => Boolean(value.tokenHash) !== Boolean(value.code)).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/recuperar?error=enlace");
  const supabase = await createClient();
  const { error } = parsed.data.code
    ? await supabase.auth.exchangeCodeForSession(parsed.data.code)
    : await supabase.auth.verifyOtp({ token_hash: parsed.data.tokenHash!, type: "recovery" });
  if (error) {
    console.error("Supabase could not verify a password recovery token.", { status: error.status, code: error.code });
    redirect("/recuperar?error=enlace");
  }
  redirect("/recuperar/nueva");
}

export async function updatePassword(formData: FormData) {
  const parsed = z.object({ password: passwordSchema, confirmPassword: z.string() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.password !== parsed.data.confirmPassword) redirect("/recuperar/nueva?error=datos");
  if (parsed.data.password === TEMPORARY_PASSWORD || parsed.data.password === "Tec12345!") {
    redirect("/recuperar/nueva?error=temporal&required=1");
  }
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) redirect("/recuperar?error=enlace");
  if (user.app_metadata?.must_change_password === true && !hasSupabaseServiceRoleConfig()) redirect("/recuperar/nueva?error=configuracion&required=1");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password, data: { must_change_password: false } });
  if (error) {
    console.error("Supabase Auth could not update the account password.", { status: error.status, code: error.code });
    redirect("/recuperar/nueva?error=actualizar");
  }
  await recordAuditEvent({ actorId: user.id, action: "restablecio_contrasena", module: "Autenticación", resourceType: "usuario", resourceId: user.id });
  if (hasSupabaseServiceRoleConfig()) {
    const { error: adminUpdateError } = await createServiceRoleClient().auth.admin.updateUserById(user.id, {
      app_metadata: { must_change_password: false },
      user_metadata: { must_change_password: false },
    });
    if (adminUpdateError) {
      console.error("Could not clear administrative password-change flag.", { code: adminUpdateError.code });
      await supabase.auth.signOut();
      redirect("/recuperar?error=activacion");
    }
  }
  const attemptsReset = await resetLoginAttempts(user.id);
  if (hasSupabaseServiceRoleConfig()) await recordAuthEvent(user.id, "PASSWORD_RESET");
  const { error: signOutError } = await supabase.auth.signOut();
  if (signOutError) console.error("Password was updated, but the recovery session could not be closed.", signOutError);
  redirect(attemptsReset ? "/recuperar/actualizada" : "/recuperar/actualizada?unlock=error");
}

export async function signOut() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user && hasSupabaseServiceRoleConfig()) await recordAuthEvent(user.id, "LOGOUT");
  await supabase.auth.signOut();
  redirect("/login");
}

export async function changeProfilePassword(formData: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = z.object({ currentPassword: z.string().min(1).max(256), password: z.string().min(8).max(256), confirmPassword: z.string().max(256) }).strict().safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Completa los campos y usa al menos 8 caracteres." };
  const { currentPassword, password, confirmPassword } = parsed.data;
  if (password !== confirmPassword) return { ok: false, error: "Las contraseñas nuevas no coinciden." };
  if (password === TEMPORARY_PASSWORD || password === "Tec12345!") return { ok: false, error: "Elige una contraseña personal distinta de la genérica." };
  if (password === currentPassword) return { ok: false, error: "La contraseña nueva debe ser diferente de la actual." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "Inicia sesión de nuevo para cambiar tu contraseña." };
  const verifier = createPasswordVerificationClient();
  const { data, error: verificationError } = await verifier.auth.signInWithPassword({ email: user.email, password: currentPassword });
  if (verificationError || data.user?.id !== user.id) return { ok: false, error: verificationError?.code === "invalid_credentials" ? "La contraseña actual no es correcta." : "No se pudo verificar tu contraseña. Intenta de nuevo." };
  await verifier.auth.signOut({ scope: "local" });
  const required = user.app_metadata?.must_change_password === true;
  if (required && !hasSupabaseServiceRoleConfig()) return { ok: false, error: "Falta la configuración administrativa para completar el cambio obligatorio." };
  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) return { ok: false, error: error.code === "same_password" ? "Elige una contraseña diferente de la anterior." : "No se pudo actualizar la contraseña. Intenta de nuevo." };
  if (required) {
    const { error: flagError } = await createServiceRoleClient().auth.admin.updateUserById(user.id, { app_metadata: { must_change_password: false } });
    if (flagError) return { ok: false, error: "Tu contraseña cambió, pero falta completar la activación. Usa la recuperación de cuenta." };
    await supabase.auth.refreshSession();
  }
  await recordAuditEvent({ actorId: user.id, action: "cambio_contrasena", module: "Perfil", resourceType: "usuario", resourceId: user.id });
  return { ok: true };
}
