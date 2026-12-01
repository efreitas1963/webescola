"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { enviarEmailConvite, mensagemConvite } from "@/lib/convites";
import type { EstadoForm } from "@/components/Mensagem";
import {
  SITUACOES_MATRICULA, cpfValido, emailValido, soDigitos, tipoPessoaValido, type TipoPessoa,
} from "@/lib/dominio";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const ROTA_TIPO: Record<TipoPessoa, string> = { aluno: "alunos", professor: "professores", responsavel: "responsaveis" };

/** Converte erros do banco em mensagens para o usuário. Mensagens dos gatilhos já vêm em português. */
function traduzir(msg: string | undefined): string {
  const m = msg ?? "";
  if (m.includes("pessoas_escola_id_tipo_cpf_key")) return "Já existe um cadastro com este CPF.";
  if (m.includes("matriculas_aluno_id_turma_id_key")) return "Este aluno já está nesta turma.";
  if (m.includes("responsaveis_alunos_pkey")) return "Este responsável já está vinculado ao aluno.";
  if (m.includes("violates foreign key") && m.includes("turmas"))
    return "Não é possível excluir: há turmas usando este registro.";
  if (m.includes("row-level security") || m.toLowerCase().includes("permiss"))
    return "Você não tem permissão para esta ação.";
  if (/^(A |O |Turma lotada|Aluno e)/.test(m)) return m;
  return "Não foi possível salvar. Tente novamente.";
}

// ---------------------------------------------------------------------------
// Pessoas
// ---------------------------------------------------------------------------
export async function salvarPessoa(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const id = txt(f, "id");
  const tipo = txt(f, "tipo");
  if (!tipoPessoaValido(tipo)) return { erro: "Tipo de cadastro inválido." };
  const nome = txt(f, "nome");
  if (!nome) return { erro: "Informe o nome." };
  const cpf = soDigitos(txt(f, "cpf"));
  if (cpf && !cpfValido(cpf)) return { erro: "CPF inválido." };
  const email = txt(f, "email").toLowerCase();
  if (email && !emailValido(email)) return { erro: "E-mail inválido." };

  const dados = {
    nome,
    cpf: cpf || null,
    nascimento: txt(f, "nascimento") || null,
    email: email || null,
    telefone: txt(f, "telefone") || null,
    endereco: txt(f, "endereco") || null,
    observacoes: txt(f, "observacoes") || null,
  };

  const supabase = await createClient();
  if (id) {
    const { data, error } = await supabase.from("pessoas").update(dados).eq("id", id).select("id");
    if (error) return { erro: traduzir(error.message) };
    if (!data?.length) return { erro: "Você não tem permissão para editar este cadastro." };
    revalidatePath(`/escola/${escolaId}`, "layout");
    return { ok: "Cadastro salvo." };
  }

  const { data, error } = await supabase
    .from("pessoas")
    .insert({ ...dados, escola_id: escolaId, tipo })
    .select("id")
    .single();
  if (error || !data) return { erro: traduzir(error?.message) };
  revalidatePath(`/escola/${escolaId}/${ROTA_TIPO[tipo]}`);
  redirect(`/escola/${escolaId}/pessoas/${data.id}?novo=1`);
}

export async function alternarPessoaAtiva(f: FormData) {
  const escolaId = txt(f, "escola_id");
  const supabase = await createClient();
  await supabase.from("pessoas").update({ ativo: txt(f, "ativo") === "true" }).eq("id", txt(f, "id"));
  revalidatePath(`/escola/${escolaId}`, "layout");
}

/** Convida a pessoa (pelo e-mail do cadastro) para acessar a sua área no sistema. */
export async function convidarPessoa(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const supabase = await createClient();
  const { data: pessoa } = await supabase
    .from("pessoas").select("email, tipo, usuario_id").eq("id", txt(f, "id")).single();
  if (!pessoa?.email) return { erro: "Cadastre um e-mail para poder convidar." };
  if (pessoa.usuario_id) return { ok: "Esta pessoa já tem acesso." };

  const { data: usuario } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("convites")
    .insert({ escola_id: escolaId, email: pessoa.email, perfil: pessoa.tipo, criado_por: usuario.user?.id });
  if (error) return { erro: traduzir(error.message) };

  const resultado = await enviarEmailConvite(pessoa.email);
  revalidatePath(`/escola/${escolaId}`, "layout");
  return mensagemConvite(pessoa.email, resultado);
}

export async function vincularResponsavel(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const responsavelId = txt(f, "responsavel_id");
  if (!responsavelId) return { erro: "Escolha o responsável." };
  const supabase = await createClient();
  const { error } = await supabase.from("responsaveis_alunos").insert({
    aluno_id: txt(f, "aluno_id"),
    responsavel_id: responsavelId,
    parentesco: txt(f, "parentesco") || null,
    responsavel_financeiro: f.get("responsavel_financeiro") === "on",
  });
  if (error) return { erro: traduzir(error.message) };
  revalidatePath(`/escola/${escolaId}`, "layout");
  return { ok: "Responsável vinculado." };
}

export async function desvincularResponsavel(f: FormData) {
  const supabase = await createClient();
  await supabase
    .from("responsaveis_alunos")
    .delete()
    .eq("aluno_id", txt(f, "aluno_id"))
    .eq("responsavel_id", txt(f, "responsavel_id"));
  revalidatePath(`/escola/${txt(f, "escola_id")}`, "layout");
}

// ---------------------------------------------------------------------------
// Cursos
// ---------------------------------------------------------------------------
export async function salvarCurso(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const id = txt(f, "id");
  const nome = txt(f, "nome");
  if (!nome) return { erro: "Informe o nome do curso." };
  const carga = txt(f, "carga_horaria");
  if (carga && !(Number(carga) > 0)) return { erro: "Carga horária deve ser um número positivo." };

  const dados = {
    nome,
    nivel: txt(f, "nivel") || null,
    carga_horaria: carga ? Math.round(Number(carga)) : null,
    descricao: txt(f, "descricao") || null,
  };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("cursos").update(dados).eq("id", id)
    : await supabase.from("cursos").insert({ ...dados, escola_id: escolaId });
  if (error) return { erro: traduzir(error.message) };
  revalidatePath(`/escola/${escolaId}/cursos`);
  return { ok: id ? "Curso salvo." : "Curso adicionado." };
}

export async function alternarCursoAtivo(f: FormData) {
  const escolaId = txt(f, "escola_id");
  const supabase = await createClient();
  await supabase.from("cursos").update({ ativo: txt(f, "ativo") === "true" }).eq("id", txt(f, "id"));
  revalidatePath(`/escola/${escolaId}/cursos`);
}

// ---------------------------------------------------------------------------
// Turmas
// ---------------------------------------------------------------------------
export async function salvarTurma(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const id = txt(f, "id");
  const nome = txt(f, "nome");
  if (!nome) return { erro: "Informe o nome da turma." };
  if (!txt(f, "curso_id")) return { erro: "Escolha o curso." };
  if (!txt(f, "unidade_id")) return { erro: "Escolha a unidade." };
  const vagas = txt(f, "vagas");
  if (vagas && !(Number(vagas) > 0)) return { erro: "Vagas deve ser um número positivo." };
  const inicio = txt(f, "data_inicio");
  const fim = txt(f, "data_fim");
  if (inicio && fim && fim < inicio) return { erro: "A data de término é anterior ao início." };

  const dados = {
    nome,
    curso_id: txt(f, "curso_id"),
    unidade_id: txt(f, "unidade_id"),
    professor_id: txt(f, "professor_id") || null,
    periodo_letivo: txt(f, "periodo_letivo") || null,
    data_inicio: inicio || null,
    data_fim: fim || null,
    vagas: vagas ? Math.round(Number(vagas)) : null,
  };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("turmas").update(dados).eq("id", id);
    if (error) return { erro: traduzir(error.message) };
    revalidatePath(`/escola/${escolaId}/turmas`, "layout");
    return { ok: "Turma salva." };
  }
  const { data, error } = await supabase
    .from("turmas").insert({ ...dados, escola_id: escolaId }).select("id").single();
  if (error || !data) return { erro: traduzir(error?.message) };
  revalidatePath(`/escola/${escolaId}/turmas`);
  redirect(`/escola/${escolaId}/turmas/${data.id}?nova=1`);
}

export async function alternarTurmaAtiva(f: FormData) {
  const escolaId = txt(f, "escola_id");
  const supabase = await createClient();
  await supabase.from("turmas").update({ ativa: txt(f, "ativa") === "true" }).eq("id", txt(f, "id"));
  revalidatePath(`/escola/${escolaId}/turmas`, "layout");
}

export async function adicionarHorario(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const turmaId = txt(f, "turma_id");
  const dia = Number(txt(f, "dia_semana"));
  const inicio = txt(f, "inicio");
  const fim = txt(f, "fim");
  if (!(dia >= 0 && dia <= 6) || !inicio || !fim) return { erro: "Informe dia, início e fim." };
  if (fim <= inicio) return { erro: "O horário de fim deve ser depois do início." };
  const supabase = await createClient();
  const { error } = await supabase.from("turma_horarios").insert({ turma_id: turmaId, dia_semana: dia, inicio, fim });
  if (error) return { erro: traduzir(error.message) };
  revalidatePath(`/escola/${escolaId}/turmas`, "layout");
  return { ok: "Horário adicionado." };
}

export async function removerHorario(f: FormData) {
  const supabase = await createClient();
  await supabase.from("turma_horarios").delete().eq("id", txt(f, "id"));
  revalidatePath(`/escola/${txt(f, "escola_id")}/turmas`, "layout");
}

// ---------------------------------------------------------------------------
// Matrículas
// ---------------------------------------------------------------------------
export async function matricular(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const alunoId = txt(f, "aluno_id");
  const turmaId = txt(f, "turma_id");
  if (!alunoId || !turmaId) return { erro: "Escolha o aluno e a turma." };
  const supabase = await createClient();
  const { error } = await supabase.from("matriculas").insert({
    escola_id: escolaId,
    aluno_id: alunoId,
    turma_id: turmaId,
    data_matricula: txt(f, "data_matricula") || undefined,
  });
  if (error) return { erro: traduzir(error.message) };
  revalidatePath(`/escola/${escolaId}`, "layout");
  return { ok: "Matrícula realizada." };
}

export async function alterarSituacaoMatricula(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const escolaId = txt(f, "escola_id");
  const situacao = txt(f, "situacao");
  if (!(situacao in SITUACOES_MATRICULA)) return { erro: "Situação inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("matriculas").update({ situacao }).eq("id", txt(f, "id"));
  if (error) return { erro: traduzir(error.message) };
  revalidatePath(`/escola/${escolaId}`, "layout");
  return { ok: "Situação atualizada." };
}
