import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { exigirGestao } from "@/lib/sessao";
import { TIPOS_PESSOA, formatarCpf, type Pessoa, type TipoPessoa } from "@/lib/dominio";

type Props = { escolaId: string; tipo: TipoPessoa; q?: string; status?: string };

export async function ListaPessoas({ escolaId, tipo, q, status }: Props) {
  await exigirGestao(escolaId);
  const supabase = await createClient();
  const rotulos = TIPOS_PESSOA[tipo];

  let consulta = supabase
    .from("pessoas")
    .select("id, nome, cpf, email, telefone, usuario_id, ativo")
    .eq("escola_id", escolaId)
    .eq("tipo", tipo)
    .order("nome");
  if (status !== "todos") consulta = consulta.eq("ativo", status !== "inativos");
  if (q?.trim()) {
    const termo = q.trim().replace(/[%,()]/g, " ");
    const digitos = termo.replace(/\D/g, "");
    consulta = consulta.or(
      digitos.length >= 3
        ? `nome.ilike.%${termo}%,email.ilike.%${termo}%,cpf.ilike.%${digitos}%`
        : `nome.ilike.%${termo}%,email.ilike.%${termo}%`,
    );
  }
  const { data: pessoas } = await consulta.returns<Pessoa[]>();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{rotulos.plural}</h1>
        <Link href={`/escola/${escolaId}/pessoas/nova?tipo=${tipo}`} className="botao">
          + {tipo === "professor" ? "Novo professor" : tipo === "aluno" ? "Novo aluno" : "Novo responsável"}
        </Link>
      </div>

      <form className="cartao grid gap-3 sm:grid-cols-[1fr_200px_auto]">
        <input name="q" defaultValue={q} placeholder="Nome, e-mail ou CPF" aria-label="Buscar" className="campo" />
        <select name="status" defaultValue={status ?? "ativos"} aria-label="Situação" className="campo">
          <option value="ativos">Ativos</option>
          <option value="inativos">Inativos</option>
          <option value="todos">Todos</option>
        </select>
        <button className="botao-secundario">Filtrar</button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">CPF</th>
              <th className="px-4 py-3 font-medium">Contato</th>
              <th className="px-4 py-3 font-medium">Acesso ao sistema</th>
            </tr>
          </thead>
          <tbody>
            {(pessoas ?? []).map((p) => (
              <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/escola/${escolaId}/pessoas/${p.id}`} className="font-medium text-indigo-700 hover:underline">{p.nome}</Link>
                  {!p.ativo && <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Inativo</span>}
                </td>
                <td className="px-4 py-3">{formatarCpf(p.cpf)}</td>
                <td className="px-4 py-3">{[p.email, p.telefone].filter(Boolean).join(" · ")}</td>
                <td className="px-4 py-3">{p.usuario_id ? "Sim" : "Não"}</td>
              </tr>
            ))}
            {pessoas?.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Nenhum cadastro encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
