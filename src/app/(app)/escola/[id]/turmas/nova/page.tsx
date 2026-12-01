import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { exigirGestao } from "@/lib/sessao";
import { FormTurma } from "../../../FormsAcademico";

export default async function NovaTurma({ params }: PageProps<"/escola/[id]/turmas/nova">) {
  const { id } = await params;
  await exigirGestao(id);
  const supabase = await createClient();
  const [{ data: cursos }, { data: unidades }, { data: professores }] = await Promise.all([
    supabase.from("cursos").select("id, nome, nivel").eq("escola_id", id).eq("ativo", true).order("nome"),
    supabase.from("unidades").select("id, nome").eq("escola_id", id).order("principal", { ascending: false }).order("nome"),
    supabase.from("pessoas").select("id, nome").eq("escola_id", id).eq("tipo", "professor").eq("ativo", true).order("nome"),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href={`/escola/${id}/turmas`} className="text-sm text-indigo-600 hover:underline">← Turmas</Link>
      <h1 className="text-2xl font-bold">Nova turma</h1>
      {!cursos?.length ? (
        <p className="cartao text-slate-600">
          Cadastre pelo menos um curso antes de criar turmas.{" "}
          <Link href={`/escola/${id}/cursos`} className="text-indigo-600 underline">Ir para Cursos</Link>
        </p>
      ) : (
        <div className="cartao">
          <FormTurma escolaId={id} cursos={cursos} unidades={unidades ?? []} professores={professores ?? []} />
        </div>
      )}
    </div>
  );
}
