import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { papelNaEscola } from "@/lib/sessao";
import {
  DIAS_SEMANA, SITUACOES_MATRICULA, formatarData, formatarHorarios,
  type Horario, type SituacaoMatricula, type Turma,
} from "@/lib/dominio";
import { alternarTurmaAtiva, removerHorario } from "../../../academico";
import { FormHorario, FormMatricula, FormTurma, SeletorSituacao } from "../../../FormsAcademico";

type TurmaCompleta = Turma & {
  cursos: { nome: string; nivel: string | null } | null;
  unidades: { nome: string } | null;
  professor: { id: string; nome: string; email: string | null } | null;
  turma_horarios: Horario[];
};
type Matricula = {
  id: string;
  situacao: SituacaoMatricula;
  data_matricula: string;
  aluno: { id: string; nome: string; telefone: string | null } | null;
};

export default async function PaginaTurma({ params, searchParams }: PageProps<"/escola/[id]/turmas/[turmaId]">) {
  const { id, turmaId } = await params;
  const { nova } = (await searchParams) as Record<string, string | undefined>;
  const papel = await papelNaEscola(id);
  const supabase = await createClient();

  const { data: turma } = await supabase
    .from("turmas")
    .select("*, cursos(nome, nivel), unidades(nome), professor:pessoas!professor_id(id, nome, email), turma_horarios(*)")
    .eq("id", turmaId)
    .eq("escola_id", id)
    .maybeSingle<TurmaCompleta>();
  if (!turma) notFound();

  const { data: matriculas } = await supabase
    .from("matriculas")
    .select("id, situacao, data_matricula, aluno:pessoas!aluno_id(id, nome, telefone)")
    .eq("turma_id", turmaId)
    .returns<Matricula[]>();
  const lista = (matriculas ?? []).sort(
    (a, b) => Number(b.situacao === "ativa") - Number(a.situacao === "ativa") || (a.aluno?.nome ?? "").localeCompare(b.aluno?.nome ?? ""),
  );
  const ativos = lista.filter((m) => m.situacao === "ativa").length;
  const horarios = [...turma.turma_horarios].sort((a, b) => a.dia_semana - b.dia_semana || a.inicio.localeCompare(b.inicio));

  // Opções só para a gestão
  let cursos: { id: string; nome: string; nivel: string | null }[] = [];
  let unidades: { id: string; nome: string }[] = [];
  let professores: { id: string; nome: string }[] = [];
  let alunosDisponiveis: { id: string; nome: string }[] = [];
  if (papel.gestao) {
    const jaNaTurma = new Set(lista.map((m) => m.aluno?.id));
    const [c, u, p, a] = await Promise.all([
      supabase.from("cursos").select("id, nome, nivel").eq("escola_id", id).order("nome"),
      supabase.from("unidades").select("id, nome").eq("escola_id", id).order("nome"),
      supabase.from("pessoas").select("id, nome").eq("escola_id", id).eq("tipo", "professor").eq("ativo", true).order("nome"),
      supabase.from("pessoas").select("id, nome").eq("escola_id", id).eq("tipo", "aluno").eq("ativo", true).order("nome"),
    ]);
    cursos = c.data ?? [];
    unidades = u.data ?? [];
    professores = p.data ?? [];
    alunosDisponiveis = (a.data ?? []).filter((x) => !jaNaTurma.has(x.id));
  }
  // Quem não é da gestão (professor, aluno, responsável) não vê dados de contato dos colegas.
  const verContatos = papel.gestao || papel.perfis.includes("professor");

  return (
    <div className="space-y-6">
      <Link href={`/escola/${id}/turmas`} className="text-sm text-indigo-600 hover:underline">
        ← {papel.gestao ? "Turmas" : "Minhas turmas"}
      </Link>
      {nova && (
        <p className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
          Turma criada. Agora cadastre os horários e matricule os alunos.
        </p>
      )}

      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{turma.nome}</h1>
          {!turma.ativa && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Encerrada</span>}
        </div>
        <p className="text-sm text-slate-600">
          {[turma.cursos?.nome, turma.cursos?.nivel, turma.periodo_letivo, turma.unidades?.nome].filter(Boolean).join(" · ")}
        </p>
        <p className="text-sm text-slate-600">
          Professor: {turma.professor?.nome ?? "a definir"}
          {(turma.data_inicio || turma.data_fim) &&
            ` · ${formatarData(turma.data_inicio) || "?"} a ${formatarData(turma.data_fim) || "?"}`}
        </p>
        {horarios.length > 0 && <p className="text-sm text-slate-500">{formatarHorarios(horarios)}</p>}
      </div>

      <section className="cartao space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{verContatos ? "Alunos" : "Matrícula"}</h2>
          {verContatos && (
            <span className="text-sm text-slate-500">
              {ativos} ativo{ativos === 1 ? "" : "s"}{turma.vagas ? ` de ${turma.vagas} vagas` : ""}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 font-medium">Aluno</th>
                {verContatos && <th className="py-2 font-medium">Telefone</th>}
                <th className="py-2 font-medium">Matrícula</th>
                <th className="py-2 font-medium">Situação</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="py-2">
                    {m.aluno && (papel.gestao || papel.perfis.includes("professor")) ? (
                      <Link href={`/escola/${id}/pessoas/${m.aluno.id}`} className="text-indigo-700 hover:underline">{m.aluno.nome}</Link>
                    ) : (
                      m.aluno?.nome
                    )}
                  </td>
                  {verContatos && <td className="py-2">{m.aluno?.telefone}</td>}
                  <td className="py-2">{formatarData(m.data_matricula)}</td>
                  <td className="py-2">
                    {papel.gestao ? (
                      <SeletorSituacao escolaId={id} matriculaId={m.id} situacao={m.situacao} />
                    ) : (
                      SITUACOES_MATRICULA[m.situacao]
                    )}
                  </td>
                </tr>
              ))}
              {lista.length === 0 && (
                <tr><td colSpan={4} className="py-4 text-center text-slate-500">Nenhum aluno matriculado.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {papel.gestao && turma.ativa && (
          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-semibold">Matricular aluno</h3>
            <FormMatricula escolaId={id} turmaId={turma.id} opcoes={alunosDisponiveis} rotulo="Escolha o aluno" />
          </div>
        )}
      </section>

      {papel.gestao && (
        <>
          <section className="cartao space-y-4">
            <h2 className="text-lg font-semibold">Horários</h2>
            <ul className="divide-y divide-slate-100">
              {horarios.map((h) => (
                <li key={h.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{DIAS_SEMANA[h.dia_semana]}, {h.inicio.slice(0, 5)} às {h.fim.slice(0, 5)}</span>
                  <form action={removerHorario}>
                    <input type="hidden" name="escola_id" value={id} />
                    <input type="hidden" name="id" value={h.id} />
                    <button className="text-red-600 hover:underline">Remover</button>
                  </form>
                </li>
              ))}
              {horarios.length === 0 && <li className="py-2 text-sm text-slate-500">Nenhum horário cadastrado.</li>}
            </ul>
            <FormHorario escolaId={id} turmaId={turma.id} />
          </section>

          <details className="cartao">
            <summary className="cursor-pointer text-lg font-semibold">Editar turma</summary>
            <div className="mt-4 space-y-4">
              <FormTurma escolaId={id} turma={turma} cursos={cursos} unidades={unidades} professores={professores} />
              <form action={alternarTurmaAtiva} className="border-t border-slate-100 pt-4">
                <input type="hidden" name="escola_id" value={id} />
                <input type="hidden" name="id" value={turma.id} />
                <input type="hidden" name="ativa" value={String(!turma.ativa)} />
                <button className="botao-secundario">{turma.ativa ? "Encerrar turma" : "Reabrir turma"}</button>
              </form>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
