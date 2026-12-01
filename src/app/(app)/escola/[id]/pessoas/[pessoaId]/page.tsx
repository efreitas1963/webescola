import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { papelNaEscola } from "@/lib/sessao";
import {
  SITUACOES_MATRICULA, TIPOS_PESSOA, formatarCpf, formatarData,
  type Pessoa, type SituacaoMatricula,
} from "@/lib/dominio";
import { alternarPessoaAtiva, desvincularResponsavel } from "../../../academico";
import {
  BotaoConvidar, FormMatricula, FormPessoa, FormVincularResponsavel, SeletorSituacao,
} from "../../../FormsAcademico";

const ROTA = { aluno: "alunos", professor: "professores", responsavel: "responsaveis" } as const;

type Vinculo = {
  parentesco: string | null;
  responsavel_financeiro: boolean;
  aluno: { id: string; nome: string } | null;
  responsavel: { id: string; nome: string; telefone: string | null; email: string | null } | null;
};
type MatriculaLinha = {
  id: string;
  situacao: SituacaoMatricula;
  data_matricula: string;
  turmas: { id: string; nome: string; periodo_letivo: string | null } | null;
};

export default async function PaginaPessoa({ params, searchParams }: PageProps<"/escola/[id]/pessoas/[pessoaId]">) {
  const { id, pessoaId } = await params;
  const { novo } = (await searchParams) as Record<string, string | undefined>;
  const papel = await papelNaEscola(id);
  const supabase = await createClient();

  const { data: pessoa } = await supabase
    .from("pessoas").select("*").eq("id", pessoaId).eq("escola_id", id).maybeSingle<Pessoa>();
  if (!pessoa) notFound();
  const rotulo = TIPOS_PESSOA[pessoa.tipo];

  const [{ data: vinculos }, { data: matriculas }, { data: turmasProf }] = await Promise.all([
    pessoa.tipo === "professor"
      ? Promise.resolve({ data: [] as Vinculo[] })
      : supabase
          .from("responsaveis_alunos")
          .select("parentesco, responsavel_financeiro, aluno:pessoas!aluno_id(id, nome), responsavel:pessoas!responsavel_id(id, nome, telefone, email)")
          .eq(pessoa.tipo === "aluno" ? "aluno_id" : "responsavel_id", pessoa.id)
          .returns<Vinculo[]>(),
    pessoa.tipo === "aluno"
      ? supabase
          .from("matriculas")
          .select("id, situacao, data_matricula, turmas(id, nome, periodo_letivo)")
          .eq("aluno_id", pessoa.id)
          .order("data_matricula", { ascending: false })
          .returns<MatriculaLinha[]>()
      : Promise.resolve({ data: [] as MatriculaLinha[] }),
    pessoa.tipo === "professor"
      ? supabase.from("turmas").select("id, nome, periodo_letivo, ativa").eq("professor_id", pessoa.id).order("nome")
      : Promise.resolve({ data: [] as { id: string; nome: string; periodo_letivo: string | null; ativa: boolean }[] }),
  ]);

  // Opções para os formulários da gestão
  let responsaveisDisponiveis: { id: string; nome: string }[] = [];
  let turmasDisponiveis: { id: string; nome: string }[] = [];
  if (papel.gestao && pessoa.tipo === "aluno") {
    const jaVinculados = new Set((vinculos ?? []).map((v) => v.responsavel?.id));
    const jaMatriculado = new Set((matriculas ?? []).map((m) => m.turmas?.id));
    const [{ data: resps }, { data: turmas }] = await Promise.all([
      supabase.from("pessoas").select("id, nome").eq("escola_id", id).eq("tipo", "responsavel").eq("ativo", true).order("nome"),
      supabase.from("turmas").select("id, nome, periodo_letivo").eq("escola_id", id).eq("ativa", true).order("nome"),
    ]);
    responsaveisDisponiveis = (resps ?? []).filter((r) => !jaVinculados.has(r.id));
    turmasDisponiveis = (turmas ?? [])
      .filter((t) => !jaMatriculado.has(t.id))
      .map((t) => ({ id: t.id, nome: t.periodo_letivo ? `${t.nome} (${t.periodo_letivo})` : t.nome }));
  }

  return (
    <div className="space-y-6">
      {papel.gestao && (
        <Link href={`/escola/${id}/${ROTA[pessoa.tipo]}`} className="text-sm text-indigo-600 hover:underline">← {rotulo.plural}</Link>
      )}
      {novo && (
        <p className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">Cadastro criado. Complete as informações abaixo.</p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{pessoa.nome}</h1>
        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">{rotulo.singular}</span>
        {!pessoa.ativo && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Inativo</span>}
      </div>

      {papel.gestao ? (
        <section className="cartao space-y-4">
          <h2 className="text-lg font-semibold">Dados</h2>
          <FormPessoa escolaId={id} tipo={pessoa.tipo} pessoa={pessoa} />
          <div className="flex flex-wrap items-start gap-6 border-t border-slate-100 pt-4">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Acesso ao sistema</h3>
              {pessoa.usuario_id ? (
                <p className="text-sm text-green-700">Esta pessoa já acessa o sistema.</p>
              ) : pessoa.email ? (
                <BotaoConvidar escolaId={id} pessoaId={pessoa.id} />
              ) : (
                <p className="text-sm text-slate-500">Cadastre um e-mail para enviar o convite.</p>
              )}
            </div>
            <form action={alternarPessoaAtiva} className="ml-auto">
              <input type="hidden" name="escola_id" value={id} />
              <input type="hidden" name="id" value={pessoa.id} />
              <input type="hidden" name="ativo" value={String(!pessoa.ativo)} />
              <button className="botao-secundario">{pessoa.ativo ? "Inativar cadastro" : "Reativar cadastro"}</button>
            </form>
          </div>
        </section>
      ) : (
        <section className="cartao grid gap-2 text-sm sm:grid-cols-2">
          {pessoa.email && <p><span className="text-slate-500">E-mail:</span> {pessoa.email}</p>}
          {pessoa.telefone && <p><span className="text-slate-500">Telefone:</span> {pessoa.telefone}</p>}
          {pessoa.cpf && <p><span className="text-slate-500">CPF:</span> {formatarCpf(pessoa.cpf)}</p>}
          {pessoa.nascimento && <p><span className="text-slate-500">Nascimento:</span> {formatarData(pessoa.nascimento)}</p>}
        </section>
      )}

      {pessoa.tipo === "aluno" && (
        <>
          <section className="cartao space-y-4">
            <h2 className="text-lg font-semibold">Responsáveis</h2>
            <ul className="divide-y divide-slate-100">
              {(vinculos ?? []).map((v) => v.responsavel && (
                <li key={v.responsavel.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <Link href={`/escola/${id}/pessoas/${v.responsavel.id}`} className="font-medium text-indigo-700 hover:underline">{v.responsavel.nome}</Link>
                    <span className="ml-2 text-sm text-slate-500">
                      {[v.parentesco, v.responsavel_financeiro && "responsável financeiro", v.responsavel.telefone].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  {papel.gestao && (
                    <form action={desvincularResponsavel}>
                      <input type="hidden" name="escola_id" value={id} />
                      <input type="hidden" name="aluno_id" value={pessoa.id} />
                      <input type="hidden" name="responsavel_id" value={v.responsavel.id} />
                      <button className="text-sm text-red-600 hover:underline">Desvincular</button>
                    </form>
                  )}
                </li>
              ))}
              {!vinculos?.length && <li className="py-2 text-sm text-slate-500">Nenhum responsável vinculado.</li>}
            </ul>
            {papel.gestao && <FormVincularResponsavel escolaId={id} alunoId={pessoa.id} responsaveis={responsaveisDisponiveis} />}
          </section>

          <section className="cartao space-y-4">
            <h2 className="text-lg font-semibold">Matrículas</h2>
            <ul className="divide-y divide-slate-100">
              {(matriculas ?? []).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <Link href={`/escola/${id}/turmas/${m.turmas?.id}`} className="font-medium text-indigo-700 hover:underline">{m.turmas?.nome}</Link>
                    <span className="ml-2 text-sm text-slate-500">
                      {[m.turmas?.periodo_letivo, `desde ${formatarData(m.data_matricula)}`].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  {papel.gestao ? (
                    <SeletorSituacao escolaId={id} matriculaId={m.id} situacao={m.situacao} />
                  ) : (
                    <span className="text-sm">{SITUACOES_MATRICULA[m.situacao]}</span>
                  )}
                </li>
              ))}
              {!matriculas?.length && <li className="py-2 text-sm text-slate-500">Nenhuma matrícula.</li>}
            </ul>
            {papel.gestao && (
              <FormMatricula escolaId={id} alunoId={pessoa.id} opcoes={turmasDisponiveis} rotulo="Escolha a turma" />
            )}
          </section>
        </>
      )}

      {pessoa.tipo === "responsavel" && (
        <section className="cartao space-y-3">
          <h2 className="text-lg font-semibold">Dependentes</h2>
          <ul className="divide-y divide-slate-100">
            {(vinculos ?? []).map((v) => v.aluno && (
              <li key={v.aluno.id} className="py-2">
                <Link href={`/escola/${id}/pessoas/${v.aluno.id}`} className="font-medium text-indigo-700 hover:underline">{v.aluno.nome}</Link>
                {v.parentesco && <span className="ml-2 text-sm text-slate-500">{v.parentesco}</span>}
              </li>
            ))}
            {!vinculos?.length && (
              <li className="py-2 text-sm text-slate-500">Nenhum aluno vinculado. Vincule pela ficha do aluno.</li>
            )}
          </ul>
        </section>
      )}

      {pessoa.tipo === "professor" && (
        <section className="cartao space-y-3">
          <h2 className="text-lg font-semibold">Turmas</h2>
          <ul className="divide-y divide-slate-100">
            {(turmasProf ?? []).map((t) => (
              <li key={t.id} className="py-2">
                <Link href={`/escola/${id}/turmas/${t.id}`} className="font-medium text-indigo-700 hover:underline">{t.nome}</Link>
                <span className="ml-2 text-sm text-slate-500">{[t.periodo_letivo, !t.ativa && "encerrada"].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
            {!turmasProf?.length && <li className="py-2 text-sm text-slate-500">Nenhuma turma atribuída.</li>}
          </ul>
        </section>
      )}
    </div>
  );
}
