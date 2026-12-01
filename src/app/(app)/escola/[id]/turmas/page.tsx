import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { papelNaEscola } from "@/lib/sessao";
import { formatarHorarios, type Horario } from "@/lib/dominio";

type Linha = {
  id: string;
  nome: string;
  periodo_letivo: string | null;
  vagas: number | null;
  ativa: boolean;
  cursos: { nome: string } | null;
  unidades: { nome: string } | null;
  professor: { nome: string } | null;
  turma_horarios: Horario[];
  matriculas: { situacao: string }[];
};

export default async function Turmas({ params, searchParams }: PageProps<"/escola/[id]/turmas">) {
  const { id } = await params;
  const { status } = (await searchParams) as Record<string, string | undefined>;
  const papel = await papelNaEscola(id);
  const supabase = await createClient();

  let consulta = supabase
    .from("turmas")
    .select("id, nome, periodo_letivo, vagas, ativa, cursos(nome), unidades(nome), professor:pessoas!professor_id(nome), turma_horarios(*), matriculas(situacao)")
    .eq("escola_id", id)
    .order("nome");
  if (status !== "todas") consulta = consulta.eq("ativa", status !== "encerradas");
  const { data: turmas } = await consulta.returns<Linha[]>();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{papel.gestao ? "Turmas" : "Minhas turmas"}</h1>
        {papel.gestao && <Link href={`/escola/${id}/turmas/nova`} className="botao">+ Nova turma</Link>}
      </div>

      {papel.gestao && (
        <form className="flex gap-2">
          <select name="status" defaultValue={status ?? "ativas"} aria-label="Situação" className="campo w-auto">
            <option value="ativas">Em andamento</option>
            <option value="encerradas">Encerradas</option>
            <option value="todas">Todas</option>
          </select>
          <button className="botao-secundario">Filtrar</button>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {(turmas ?? []).map((t) => {
          const ativos = t.matriculas.filter((m) => m.situacao === "ativa").length;
          return (
            <Link key={t.id} href={`/escola/${id}/turmas/${t.id}`} className="cartao block space-y-1 hover:border-indigo-300">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{t.nome}</p>
                {papel.gestao && (
                  <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                    {ativos}{t.vagas ? `/${t.vagas}` : ""} alunos
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600">
                {[t.cursos?.nome, t.periodo_letivo, t.unidades?.nome].filter(Boolean).join(" · ")}
              </p>
              <p className="text-sm text-slate-600">Professor: {t.professor?.nome ?? "a definir"}</p>
              {t.turma_horarios.length > 0 && <p className="text-sm text-slate-500">{formatarHorarios(t.turma_horarios)}</p>}
            </Link>
          );
        })}
      </div>
      {turmas?.length === 0 && <p className="text-slate-500">Nenhuma turma encontrada.</p>}
    </div>
  );
}
