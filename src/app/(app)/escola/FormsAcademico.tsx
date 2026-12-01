"use client";

import { useActionState, useRef } from "react";
import { Mensagem, type EstadoForm } from "@/components/Mensagem";
import {
  DIAS_SEMANA, SITUACOES_MATRICULA, TIPOS_PESSOA, formatarCpf,
  type Curso, type Pessoa, type SituacaoMatricula, type TipoPessoa, type Turma, type Unidade,
} from "@/lib/dominio";
import {
  adicionarHorario, alterarSituacaoMatricula, convidarPessoa, matricular, salvarCurso, salvarPessoa,
  salvarTurma, vincularResponsavel,
} from "./academico";

type Acao = (s: EstadoForm, f: FormData) => Promise<EstadoForm>;

/** useActionState que limpa o formulário quando a ação dá certo. */
function useAcaoComReset(acao: Acao) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, enviar, pendente] = useActionState(async (s: EstadoForm, f: FormData) => {
    const r = await acao(s, f);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return { ref, estado, enviar, pendente };
}

// ---------------------------------------------------------------------------
export function FormPessoa({ escolaId, tipo, pessoa }: { escolaId: string; tipo: TipoPessoa; pessoa?: Pessoa }) {
  const [estado, enviar, pendente] = useActionState(salvarPessoa, undefined);
  return (
    <form action={enviar} className="space-y-4">
      <input type="hidden" name="escola_id" value={escolaId} />
      <input type="hidden" name="tipo" value={tipo} />
      {pessoa && <input type="hidden" name="id" value={pessoa.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="nome" className="rotulo">Nome completo *</label>
          <input id="nome" name="nome" required defaultValue={pessoa?.nome} className="campo" />
        </div>
        <div>
          <label htmlFor="cpf" className="rotulo">CPF</label>
          <input id="cpf" name="cpf" inputMode="numeric" placeholder="000.000.000-00" defaultValue={formatarCpf(pessoa?.cpf ?? null)} className="campo" />
        </div>
        <div>
          <label htmlFor="nascimento" className="rotulo">Data de nascimento</label>
          <input id="nascimento" name="nascimento" type="date" defaultValue={pessoa?.nascimento ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="email" className="rotulo">E-mail {tipo !== "aluno" && "(usado para o acesso)"}</label>
          <input id="email" name="email" type="email" defaultValue={pessoa?.email ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="telefone" className="rotulo">Telefone</label>
          <input id="telefone" name="telefone" type="tel" defaultValue={pessoa?.telefone ?? ""} className="campo" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="endereco" className="rotulo">Endereço</label>
          <input id="endereco" name="endereco" defaultValue={pessoa?.endereco ?? ""} className="campo" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="observacoes" className="rotulo">Observações</label>
          <textarea id="observacoes" name="observacoes" rows={3} defaultValue={pessoa?.observacoes ?? ""} className="campo" />
        </div>
      </div>
      <Mensagem estado={estado} />
      <button className="botao" disabled={pendente}>
        {pendente ? "Salvando..." : pessoa ? "Salvar alterações" : `Cadastrar ${TIPOS_PESSOA[tipo].singular.toLowerCase()}`}
      </button>
    </form>
  );
}

export function BotaoConvidar({ escolaId, pessoaId }: { escolaId: string; pessoaId: string }) {
  const [estado, enviar, pendente] = useActionState(convidarPessoa, undefined);
  return (
    <form action={enviar} className="space-y-2">
      <input type="hidden" name="escola_id" value={escolaId} />
      <input type="hidden" name="id" value={pessoaId} />
      <button className="botao-secundario" disabled={pendente}>{pendente ? "Enviando..." : "Convidar para acessar"}</button>
      <Mensagem estado={estado} />
    </form>
  );
}

export function FormVincularResponsavel({
  escolaId, alunoId, responsaveis,
}: { escolaId: string; alunoId: string; responsaveis: Pick<Pessoa, "id" | "nome">[] }) {
  const { ref, estado, enviar, pendente } = useAcaoComReset(vincularResponsavel);
  if (responsaveis.length === 0)
    return <p className="text-sm text-slate-500">Cadastre o responsável na aba Responsáveis para vinculá-lo aqui.</p>;
  return (
    <form ref={ref} action={enviar} className="space-y-3">
      <input type="hidden" name="escola_id" value={escolaId} />
      <input type="hidden" name="aluno_id" value={alunoId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <select name="responsavel_id" required defaultValue="" aria-label="Responsável" className="campo">
          <option value="" disabled>Escolha o responsável...</option>
          {responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
        </select>
        <input name="parentesco" placeholder="Parentesco (ex.: mãe)" aria-label="Parentesco" className="campo" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="responsavel_financeiro" /> Responsável financeiro
      </label>
      <button className="botao-secundario" disabled={pendente}>{pendente ? "Vinculando..." : "Vincular responsável"}</button>
      <Mensagem estado={estado} />
    </form>
  );
}

// ---------------------------------------------------------------------------
export function FormCurso({ escolaId, curso }: { escolaId: string; curso?: Curso }) {
  const { ref, estado, enviar, pendente } = useAcaoComReset(salvarCurso);
  return (
    <form ref={curso ? undefined : ref} action={enviar} className="space-y-3">
      <input type="hidden" name="escola_id" value={escolaId} />
      {curso && <input type="hidden" name="id" value={curso.id} />}
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <input name="nome" required placeholder="Nome do curso *" aria-label="Nome do curso" defaultValue={curso?.nome} className="campo" />
        <input name="nivel" placeholder="Nível (ex.: Básico 1)" aria-label="Nível" defaultValue={curso?.nivel ?? ""} className="campo" />
        <input name="carga_horaria" type="number" min={1} placeholder="Carga horária (h)" aria-label="Carga horária em horas" defaultValue={curso?.carga_horaria ?? ""} className="campo" />
      </div>
      <textarea name="descricao" rows={2} placeholder="Descrição (opcional)" aria-label="Descrição" defaultValue={curso?.descricao ?? ""} className="campo" />
      <button className="botao" disabled={pendente}>{pendente ? "Salvando..." : curso ? "Salvar" : "Adicionar curso"}</button>
      <Mensagem estado={estado} />
    </form>
  );
}

// ---------------------------------------------------------------------------
export function FormTurma({
  escolaId, turma, cursos, unidades, professores,
}: {
  escolaId: string;
  turma?: Turma;
  cursos: Pick<Curso, "id" | "nome" | "nivel">[];
  unidades: Pick<Unidade, "id" | "nome">[];
  professores: Pick<Pessoa, "id" | "nome">[];
}) {
  const [estado, enviar, pendente] = useActionState(salvarTurma, undefined);
  return (
    <form action={enviar} className="space-y-4">
      <input type="hidden" name="escola_id" value={escolaId} />
      {turma && <input type="hidden" name="id" value={turma.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="t-nome" className="rotulo">Nome da turma *</label>
          <input id="t-nome" name="nome" required placeholder="Ex.: Inglês Básico 1 - Noite" defaultValue={turma?.nome} className="campo" />
        </div>
        <div>
          <label htmlFor="t-periodo" className="rotulo">Período letivo</label>
          <input id="t-periodo" name="periodo_letivo" placeholder="Ex.: 2027/1" defaultValue={turma?.periodo_letivo ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="t-curso" className="rotulo">Curso *</label>
          <select id="t-curso" name="curso_id" required defaultValue={turma?.curso_id ?? ""} className="campo">
            <option value="" disabled>Escolha...</option>
            {cursos.map((c) => <option key={c.id} value={c.id}>{c.nome}{c.nivel ? ` (${c.nivel})` : ""}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="t-unidade" className="rotulo">Unidade *</label>
          <select id="t-unidade" name="unidade_id" required defaultValue={turma?.unidade_id ?? (unidades.length === 1 ? unidades[0].id : "")} className="campo">
            <option value="" disabled>Escolha...</option>
            {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="t-prof" className="rotulo">Professor</label>
          <select id="t-prof" name="professor_id" defaultValue={turma?.professor_id ?? ""} className="campo">
            <option value="">A definir</option>
            {professores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="t-vagas" className="rotulo">Vagas</label>
          <input id="t-vagas" name="vagas" type="number" min={1} placeholder="Sem limite" defaultValue={turma?.vagas ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="t-ini" className="rotulo">Início</label>
          <input id="t-ini" name="data_inicio" type="date" defaultValue={turma?.data_inicio ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="t-fim" className="rotulo">Término</label>
          <input id="t-fim" name="data_fim" type="date" defaultValue={turma?.data_fim ?? ""} className="campo" />
        </div>
      </div>
      <Mensagem estado={estado} />
      <button className="botao" disabled={pendente}>{pendente ? "Salvando..." : turma ? "Salvar alterações" : "Criar turma"}</button>
    </form>
  );
}

export function FormHorario({ escolaId, turmaId }: { escolaId: string; turmaId: string }) {
  const { ref, estado, enviar, pendente } = useAcaoComReset(adicionarHorario);
  return (
    <form ref={ref} action={enviar} className="space-y-2">
      <input type="hidden" name="escola_id" value={escolaId} />
      <input type="hidden" name="turma_id" value={turmaId} />
      <div className="flex flex-wrap items-end gap-2">
        <select name="dia_semana" required defaultValue="1" aria-label="Dia da semana" className="campo w-auto">
          {DIAS_SEMANA.map((d, i) => <option key={d} value={i}>{d}</option>)}
        </select>
        <input name="inicio" type="time" required aria-label="Início" className="campo w-auto" />
        <span className="pb-2 text-sm text-slate-500">até</span>
        <input name="fim" type="time" required aria-label="Fim" className="campo w-auto" />
        <button className="botao-secundario" disabled={pendente}>Adicionar</button>
      </div>
      <Mensagem estado={estado} />
    </form>
  );
}

export function FormMatricula({
  escolaId, turmaId, alunoId, opcoes, rotulo,
}: {
  escolaId: string;
  turmaId?: string;
  alunoId?: string;
  opcoes: { id: string; nome: string }[];
  rotulo: string;
}) {
  const { ref, estado, enviar, pendente } = useAcaoComReset(matricular);
  if (opcoes.length === 0) return <p className="text-sm text-slate-500">Nenhuma opção disponível para matrícula.</p>;
  return (
    <form ref={ref} action={enviar} className="space-y-2">
      <input type="hidden" name="escola_id" value={escolaId} />
      {turmaId && <input type="hidden" name="turma_id" value={turmaId} />}
      {alunoId && <input type="hidden" name="aluno_id" value={alunoId} />}
      <div className="grid gap-2 sm:grid-cols-[1fr_170px_auto]">
        <select name={turmaId ? "aluno_id" : "turma_id"} required defaultValue="" aria-label={rotulo} className="campo">
          <option value="" disabled>{rotulo}...</option>
          {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
        </select>
        <input name="data_matricula" type="date" aria-label="Data da matrícula" className="campo" />
        <button className="botao" disabled={pendente}>{pendente ? "Matriculando..." : "Matricular"}</button>
      </div>
      <Mensagem estado={estado} />
    </form>
  );
}

export function SeletorSituacao({
  escolaId, matriculaId, situacao,
}: { escolaId: string; matriculaId: string; situacao: SituacaoMatricula }) {
  const [estado, enviar, pendente] = useActionState(alterarSituacaoMatricula, undefined);
  return (
    <form action={enviar} className="flex flex-col items-start gap-1">
      <input type="hidden" name="escola_id" value={escolaId} />
      <input type="hidden" name="id" value={matriculaId} />
      <select
        name="situacao"
        defaultValue={situacao}
        disabled={pendente}
        aria-label="Situação da matrícula"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="campo w-auto py-1"
      >
        {Object.entries(SITUACOES_MATRICULA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
      </select>
      {estado?.erro && <span className="text-xs text-red-700">{estado.erro}</span>}
    </form>
  );
}
