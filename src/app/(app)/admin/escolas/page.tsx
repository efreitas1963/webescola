import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { exigirAdmin } from "@/lib/sessao";
import { STATUS_ESCOLA, TIPOS_ESCOLA, formatarCnpj, type Escola } from "@/lib/dominio";

const CORES_STATUS = {
  teste: "bg-amber-100 text-amber-800",
  ativa: "bg-green-100 text-green-800",
  bloqueada: "bg-red-100 text-red-800",
} as const;

export default async function ListaEscolas({ searchParams }: PageProps<"/admin/escolas">) {
  await exigirAdmin();
  const { q, tipo, status } = (await searchParams) as Record<string, string | undefined>;
  const supabase = await createClient();

  let consulta = supabase
    .from("escolas")
    .select("id, nome, cnpj, tipo, status, criado_em")
    .order("nome");
  if (tipo && tipo in TIPOS_ESCOLA) consulta = consulta.eq("tipo", tipo);
  if (status && status in STATUS_ESCOLA) consulta = consulta.eq("status", status);
  if (q?.trim()) {
    const termo = q.trim().replace(/[%,()]/g, " ");
    const digitos = termo.replace(/\D/g, "");
    consulta = consulta.or(
      digitos.length >= 3 ? `nome.ilike.%${termo}%,cnpj.ilike.%${digitos}%` : `nome.ilike.%${termo}%`,
    );
  }
  const { data: escolas, error } = await consulta.returns<Escola[]>();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Escolas</h1>
        <Link href="/admin/escolas/nova" className="botao">+ Nova escola</Link>
      </div>

      <form className="cartao grid gap-3 sm:grid-cols-4">
        <input name="q" defaultValue={q} placeholder="Nome ou CNPJ" className="campo sm:col-span-2" />
        <select name="tipo" defaultValue={tipo ?? ""} className="campo">
          <option value="">Todos os tipos</option>
          {Object.entries(TIPOS_ESCOLA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
        <div className="flex gap-2">
          <select name="status" defaultValue={status ?? ""} className="campo">
            <option value="">Todas as situações</option>
            {Object.entries(STATUS_ESCOLA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
          <button className="botao-secundario">Filtrar</button>
        </div>
      </form>

      {error && <p className="text-red-700">Erro ao carregar escolas: {error.message}</p>}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Tipo</th>
              <th className="px-4 py-3 font-medium">CNPJ</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th className="px-4 py-3 font-medium">Cadastro</th>
            </tr>
          </thead>
          <tbody>
            {(escolas ?? []).map((e) => (
              <tr key={e.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/escola/${e.id}`} className="font-medium text-indigo-700 hover:underline">{e.nome}</Link>
                </td>
                <td className="px-4 py-3">{TIPOS_ESCOLA[e.tipo]}</td>
                <td className="px-4 py-3">{formatarCnpj(e.cnpj)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CORES_STATUS[e.status]}`}>
                    {STATUS_ESCOLA[e.status]}
                  </span>
                </td>
                <td className="px-4 py-3">{new Date(e.criado_em).toLocaleDateString("pt-BR")}</td>
              </tr>
            ))}
            {escolas?.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Nenhuma escola encontrada.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
