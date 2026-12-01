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

export type PapelNaEscola = {
  usuario: UsuarioAtual;
  admin: boolean;
  diretor: boolean;
  gestao: boolean;
  perfis: string[];
};

/** Perfis do usuário logado numa escola. Administrador da plataforma conta como diretor. */
export async function papelNaEscola(escolaId: string): Promise<PapelNaEscola> {
  const usuario = await exigirUsuario();
  const supabase = await createClient();
  const { data } = await supabase
    .from("vinculos")
    .select("perfil")
    .eq("escola_id", escolaId)
    .eq("usuario_id", usuario.id)
    .eq("ativo", true);
  const perfis = (data ?? []).map((v) => v.perfil as string);
  const admin = usuario.administrador_plataforma;
  const diretor = admin || perfis.includes("diretor");
  return { usuario, admin, diretor, gestao: diretor || perfis.includes("secretaria"), perfis };
}

/** Exige diretor, secretaria ou administrador; senão volta para a página da escola. */
export async function exigirGestao(escolaId: string) {
  const papel = await papelNaEscola(escolaId);
  if (!papel.gestao) redirect(`/escola/${escolaId}`);
  return papel;
}
