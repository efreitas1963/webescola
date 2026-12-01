import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { papelNaEscola } from "@/lib/sessao";
import { Abas } from "./Abas";

export default async function LayoutEscola({ children, params }: LayoutProps<"/escola/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: escola } = await supabase.from("escolas").select("id, nome").eq("id", id).maybeSingle();
  if (!escola) notFound();

  const papel = await papelNaEscola(id);
  const base = `/escola/${id}`;
  const abas = papel.gestao
    ? [
        { href: base, rotulo: "Visão geral" },
        { href: `${base}/alunos`, rotulo: "Alunos" },
        { href: `${base}/professores`, rotulo: "Professores" },
        { href: `${base}/responsaveis`, rotulo: "Responsáveis" },
        { href: `${base}/cursos`, rotulo: "Cursos" },
        { href: `${base}/turmas`, rotulo: "Turmas" },
      ]
    : [
        { href: base, rotulo: "Início" },
        { href: `${base}/turmas`, rotulo: "Minhas turmas" },
      ];

  return (
    <div>
      <p className="mb-2 text-sm text-slate-500">{escola.nome}</p>
      <Abas abas={abas} />
      {children}
    </div>
  );
}
