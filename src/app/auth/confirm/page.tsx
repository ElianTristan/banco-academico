import { redirect } from "next/navigation";
import { verifyPasswordRecovery } from "@/app/auth/actions";
import { InstitutionalLogos } from "@/components/institutional-logos";
import { InstitutionalFooter } from "@/components/institutional-footer";

export const dynamic = "force-dynamic";
export const metadata = { referrer: "no-referrer" };

export default async function ConfirmRecovery({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : "";
  const code = typeof params.code === "string" ? params.code : "";
  if ((!code && (!tokenHash || params.type !== "recovery")) || params.error || params.error_code) redirect("/recuperar?error=enlace");

  return <main className="auth-confirm-page"><section className="auth-confirm-card"><InstitutionalLogos variant="auth"/><span className="eyebrow">Banco Académico</span><h1>Confirma la recuperación</h1><p className="muted">Continúa para validar el enlace y elegir una contraseña nueva.</p><form action={verifyPasswordRecovery}>{code ? <input type="hidden" name="code" value={code}/> : <input type="hidden" name="tokenHash" value={tokenHash}/>}<button className="button full" type="submit">Continuar</button></form><p className="muted">Si no solicitaste este cambio, puedes cerrar esta página.</p></section><InstitutionalFooter variant="auth"/></main>;
}
