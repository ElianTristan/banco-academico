import { redirect } from "next/navigation";
import { verifyPasswordRecovery } from "@/app/auth/actions";

export const dynamic = "force-dynamic";
export const metadata = { referrer: "no-referrer" };

export default async function ConfirmRecovery({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : "";
  if (!tokenHash || params.type !== "recovery") redirect("/recuperar?error=enlace");

  return <main className="auth-shell"><section className="auth-main"><div className="auth-card"><span className="eyebrow">Banco Académico</span><h1>Confirma la recuperación</h1><p className="muted">Continúa para validar el enlace y elegir una contraseña nueva.</p><form action={verifyPasswordRecovery}><input type="hidden" name="tokenHash" value={tokenHash}/><button className="button full" type="submit">Continuar</button></form><p className="muted">Si no solicitaste este cambio, puedes cerrar esta página.</p></div></section></main>;
}
