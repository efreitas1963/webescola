"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoForm } from "@/components/Mensagem";
import {
  PERFIS, STATUS_ESCOLA, TIPOS_ESCOLA, UFS, cnpjValido, emailValido, soDigitos, type Perfil,
} from "@/lib/dominio";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function validarEscola(f: FormData): string | null {
  if (!txt(f, "nome")) return "Informe o nome da escola.";
  if (!(txt(f, "tipo") in TIPOS_ESCOLA)) return "Escolha o tipo da escola.";
  const cnpj = txt(f, "cnpj");
  if (cnpj && !cnpjValido(cnpj)) return "CNPJ inválido.";
  const email = txt(f, "email");
  if (email && !emailValido(email)) return "E-mail da escola inválido.";
  const uf = txt(f, "uf");
  if (uf && !UFS.includes(uf.toUpperCase())) return "UF inválida.";
  return null;
}

function traduzirErro(msg: string) {
  if (msg.includes("escolas_cnpj_key")) return "Já existe uma escola com este CNPJ.";
  if (msg.toLowerCase().includes("permiss") || msg.includes("row-level security")) return "Você não tem permissão para esta ação.";
  return "Não foi possível salvar. Tente novamente.";
}

async function origem() {
  return (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
}

/** Envia o e-mail de convite do Supabase. Se a pessoa já tem conta, o convite é aceito no próximo login. */
async function enviarEmailConvite(email: string): Promise<"enviado" | "ja_cadastrado" | "falhou"> {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${await origem()}/auth/definir-senha`,
  });
  if (!error) return "enviado";
  if (error.code === "email_exists" || error.status === 422) return "ja_cadastrado";
  console.error("Falha ao enviar convite", error);
  return "falhou";
}

export async function criarEscola(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const invalido = validarEscola(f);
  if (invalido) return { erro: invalido };
  const emailDiretor = txt(f, "email_diretor").toLowerCase();
  if (emailDiretor && !emailValido(emailDiretor)) return { erro: "E-mail do diretor inválido." };

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("criar_escola", {
    p_nome: txt(f, "nome"),
    p_tipo: txt(f, "tipo"),
    p_razao_social: txt(f, "razao_social"),
    p_cnpj: soDigitos(txt(f, "cnpj")),
    p_codigo_inep: txt(f, "codigo_inep"),
    p_email: txt(f, "email"),
    p_telefone: txt(f, "telefone"),
    p_cep: soDigitos(txt(f, "cep")),
    p_logradouro: txt(f, "logradouro"),
    p_numero: txt(f, "numero"),
    p_complemento: txt(f, "complemento"),
    p_bairro: txt(f, "bairro"),
    p_cidade: txt(f, "cidade"),
    p_uf: txt(f, "uf").toUpperCase(),
    p_email_diretor: emailDiretor,
  });
  if (error || !id) return { erro: traduzirErro(error?.message ?? "") };

  // O convite já foi gravado (com a permissão verificada pelo banco); agora só o e-mail.
  if (emailDiretor) await enviarEmailConvite(emailDiretor);

  revalidatePath("/admin/escolas");
  redirect(`/escola/${id}?criada=1`);
}

export async function atualizarEscola(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const id = txt(f, "id");
  const invalido = validarEscola(f);
  if (invalido) return { erro: invalido };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("escolas")
    .update({
      nome: txt(f, "nome"),
      tipo: txt(f, "tipo"),
      razao_social: txt(f, "razao_social") || null,
      cnpj: soDigitos(txt(f, "cnpj")) || null,
      codigo_inep: txt(f, "codigo_inep") || null,
      email: txt(f, "email") || null,
      telefone: txt(f, "telefone") || null,
    })
    .eq("id", id)
    .select("id");
  if (error) return { erro: traduzirErro(error.message) };
  if (!data?.length) return { erro: "Você não tem permissão para editar esta escola." };

  revalidatePath(`/escola/${id}`);
  return { ok: "Dados salvos." };
}

export async function alterarStatus(f: FormData) {
  const id = txt(f, "id");
  const status = txt(f, "status");
  if (!(status in STATUS_ESCOLA)) return;
  const supabase = await createClient();
  await supabase.from("escolas").update({ status }).eq("id", id);
  revalidatePath(`/escola/${id}`);
  revalidatePath("/admin/escolas");
}

export async function enviarLogo(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const id = txt(f, "id");
  const arquivo = f.get("logo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha uma imagem." };
  if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(arquivo.type))
    return { erro: "Use uma imagem PNG, JPG, WEBP ou SVG." };
  if (arquivo.size > 1024 * 1024) return { erro: "A imagem deve ter no máximo 1 MB." };

  const supabase = await createClient();
  const ext = arquivo.name.split(".").pop()?.toLowerCase() || "png";
  const caminho = `${id}/logo-${Date.now()}.${ext}`;
  const { error: erroUpload } = await supabase.storage.from("logos").upload(caminho, arquivo, {
    contentType: arquivo.type,
    upsert: true,
  });
  if (erroUpload) return { erro: traduzirErro(erroUpload.message) };

  const url = supabase.storage.from("logos").getPublicUrl(caminho).data.publicUrl;
  const { error } = await supabase.from("escolas").update({ logo_url: url }).eq("id", id);
  if (error) return { erro: traduzirErro(error.message) };

  revalidatePath(`/escola/${id}`);
  return { ok: "Logo atualizado." };
}

export async function adicionarUnidade(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const nome = txt(f, "nome");
  if (!nome) return { erro: "Informe o nome da unidade." };
  const uf = txt(f, "uf").toUpperCase();
  if (uf && !UFS.includes(uf)) return { erro: "UF inválida." };

  const supabase = await createClient();
  const { error } = await supabase.from("unidades").insert({
    escola_id: escolaId,
    nome,
    cep: soDigitos(txt(f, "cep")) || null,
    logradouro: txt(f, "logradouro") || null,
    numero: txt(f, "numero") || null,
    complemento: txt(f, "complemento") || null,
    bairro: txt(f, "bairro") || null,
    cidade: txt(f, "cidade") || null,
    uf: uf || null,
    telefone: txt(f, "telefone") || null,
  });
  if (error) return { erro: traduzirErro(error.message) };

  revalidatePath(`/escola/${escolaId}`);
  return { ok: "Unidade adicionada." };
}

export async function excluirUnidade(f: FormData) {
  const supabase = await createClient();
  await supabase.from("unidades").delete().eq("id", txt(f, "id"));
  revalidatePath(`/escola/${txt(f, "escola_id")}`);
}

export async function convidar(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const email = txt(f, "email").toLowerCase();
  const perfil = txt(f, "perfil") as Perfil;
  if (!emailValido(email)) return { erro: "Informe um e-mail válido." };
  if (!(perfil in PERFIS)) return { erro: "Escolha o perfil." };

  const supabase = await createClient();
  const { data: usuario } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("convites")
    .insert({ escola_id: escolaId, email, perfil, criado_por: usuario.user?.id });
  if (error) return { erro: traduzirErro(error.message) };

  const resultado = await enviarEmailConvite(email);
  revalidatePath(`/escola/${escolaId}`);
  if (resultado === "ja_cadastrado")
    return { ok: `${email} já tem conta. O acesso será liberado no próximo login.` };
  if (resultado === "falhou")
    return { erro: "Convite registrado, mas o e-mail não pôde ser enviado. Tente reenviar mais tarde." };
  return { ok: `Convite enviado para ${email}.` };
}

export async function cancelarConvite(f: FormData) {
  const supabase = await createClient();
  await supabase.from("convites").delete().eq("id", txt(f, "id"));
  revalidatePath(`/escola/${txt(f, "escola_id")}`);
}
