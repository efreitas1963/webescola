import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type UsuarioAtual = {
  id: string;
  email: string;
  nome: string;
  administrador_plataforma: boolean;
};

/** Retorna o usuário logado com seu perfil, ou manda para /login. */
export async function exigirUsuario(): Promise<UsuarioAtual> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, email, nome, administrador_plataforma")
    .eq("id", data.user.id)
    .single();

  return {
    id: data.user.id,
    email: perfil?.email ?? data.user.email ?? "",
    nome: perfil?.nome ?? "",
    administrador_plataforma: perfil?.administrador_plataforma ?? false,
  };
}

export async function exigirAdmin() {
  const usuario = await exigirUsuario();
  if (!usuario.administrador_plataforma) redirect("/painel");
  return usuario;
}
