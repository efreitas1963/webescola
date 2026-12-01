import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Envia o e-mail de convite do Supabase. Chame somente depois que o convite foi gravado
 * com o cliente do usuário (o banco já verificou a permissão).
 * Se a pessoa já tem conta, o convite é aceito no próximo login.
 */
export async function enviarEmailConvite(email: string): Promise<"enviado" | "ja_cadastrado" | "falhou"> {
  if (!process.env.SUPABASE_SECRET_KEY) return "falhou";
  const origem = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origem}/auth/definir-senha`,
  });
  if (!error) return "enviado";
  if (error.code === "email_exists" || error.status === 422) return "ja_cadastrado";
  console.error("Falha ao enviar convite", error);
  return "falhou";
}

export function mensagemConvite(email: string, r: Awaited<ReturnType<typeof enviarEmailConvite>>) {
  if (r === "ja_cadastrado") return { ok: `${email} já tem conta. O acesso será liberado no próximo login.` };
  if (r === "falhou")
    return { erro: "Convite registrado, mas o e-mail não pôde ser enviado. Verifique a chave secreta do Supabase." };
  return { ok: `Convite enviado para ${email}.` };
}
