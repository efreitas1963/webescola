import Link from "next/link";
import { exigirGestao } from "@/lib/sessao";
import { TIPOS_PESSOA, tipoPessoaValido } from "@/lib/dominio";
import { FormPessoa } from "../../../FormsAcademico";

const ROTA = { aluno: "alunos", professor: "professores", responsavel: "responsaveis" } as const;

export default async function NovaPessoa({ params, searchParams }: PageProps<"/escola/[id]/pessoas/nova">) {
  const { id } = await params;
  const { tipo: t } = (await searchParams) as Record<string, string | undefined>;
  const tipo = tipoPessoaValido(t) ? t : "aluno";
  await exigirGestao(id);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href={`/escola/${id}/${ROTA[tipo]}`} className="text-sm text-indigo-600 hover:underline">← {TIPOS_PESSOA[tipo].plural}</Link>
      <h1 className="text-2xl font-bold">Novo cadastro: {TIPOS_PESSOA[tipo].singular.toLowerCase()}</h1>
      <div className="cartao"><FormPessoa escolaId={id} tipo={tipo} /></div>
    </div>
  );
}
