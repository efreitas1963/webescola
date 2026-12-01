import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Recebe links de e-mail (convite, recuperação de senha) no formato token_hash ou code. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const destino = next && next.startsWith("/") && !next.startsWith("//") ? next : "/painel";

  const supabase = await createClient();
  let erro = true;
  if (tokenHash && type) {
    erro = !!(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    erro = !!(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  if (erro) return NextResponse.redirect(`${origin}/login?erro=link`);
  return NextResponse.redirect(`${origin}${destino}`);
}
