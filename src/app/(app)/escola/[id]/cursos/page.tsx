import { createClient } from "@/lib/supabase/server";
import { exigirGestao } from "@/lib/sessao";
import type { Curso } from "@/lib/dominio";
import { alternarCursoAtivo } from "../../academico";
import { FormCurso } from "../../FormsAcademico";

export default async function Cursos({ params }: PageProps<"/escola/[id]/cursos">) {
  const { id } = await params;
  await exigirGestao(id);
  const supabase = await createClient();
  const { data: cursos } = await supabase
    .from("cursos").select("*").eq("escola_id", id).order("ativo", { ascending: false }).order("nome").returns<Curso[]>();

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Cursos</h1>
      <section className="cartao space-y-3">
        <h2 className="font-semibold">Novo curso</h2>
        <FormCurso escolaId={id} />
      </section>

      <div className="space-y-3">
        {(cursos ?? []).map((c) => (
          <details key={c.id} className={`cartao ${c.ativo ? "" : "opacity-70"}`}>
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
              <span>
                <span className="font-medium">{c.nome}</span>
                <span className="ml-2 text-sm text-slate-500">
                  {[c.nivel, c.carga_horaria && `${c.carga_horaria} h`, !c.ativo && "inativo"].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="text-sm text-indigo-600">Editar</span>
            </summary>
            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              <FormCurso escolaId={id} curso={c} />
              <form action={alternarCursoAtivo}>
                <input type="hidden" name="escola_id" value={id} />
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="ativo" value={String(!c.ativo)} />
                <button className="text-sm text-slate-600 hover:underline">{c.ativo ? "Inativar curso" : "Reativar curso"}</button>
              </form>
            </div>
          </details>
        ))}
        {cursos?.length === 0 && <p className="text-slate-500">Nenhum curso cadastrado ainda.</p>}
      </div>
    </div>
  );
}
