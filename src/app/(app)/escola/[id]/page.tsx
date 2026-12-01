import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { exigirUsuario } from "@/lib/sessao";
import {
  PERFIS, STATUS_ESCOLA, TIPOS_ESCOLA, type Escola, type Perfil, type Unidade,
} from "@/lib/dominio";
import { FormEscola } from "../FormEscola";
import { alterarStatus, atualizarEscola, cancelarConvite, excluirUnidade } from "../actions";
import { FormConvite, FormLogo, FormUnidade } from "./Formularios";

type Membro = { id: string; perfil: Perfil; ativo: boolean; perfis: { nome: string; email: string } | null };
type Convite = { id: string; email: string; perfil: Perfil; expira_em: string };

function endereco(u: Unidade) {
  const linha1 = [u.logradouro, u.numero, u.complemento].filter(Boolean).join(", ");
  const linha2 = [u.bairro, u.cidade && u.uf ? `${u.cidade}/${u.uf}` : u.cidade].filter(Boolean).join(" - ");
  return [linha1, linha2].filter(Boolean).join(" · ") || "Endereço não informado";
}

export default async function PaginaEscola({ params, searchParams }: PageProps<"/escola/[id]">) {
  const { id } = await params;
  const { criada } = (await searchParams) as Record<string, string | undefined>;
  const usuario = await exigirUsuario();
  const supabase = await createClient();

  const { data: escola } = await supabase.from("escolas").select("*").eq("id", id).maybeSingle<Escola>();
  if (!escola) notFound();

  const { data: meus } = await supabase
    .from("vinculos").select("perfil").eq("escola_id", id).eq("usuario_id", usuario.id).eq("ativo", true);
  const meusPerfis = (meus ?? []).map((v) => v.perfil as Perfil);
  const admin = usuario.administrador_plataforma;
  const diretor = admin || meusPerfis.includes("diretor");
  const gestao = diretor || meusPerfis.includes("secretaria");

  const [{ data: unidades }, { data: membros }, { data: convites }] = await Promise.all([
    supabase.from("unidades").select("*").eq("escola_id", id).order("principal", { ascending: false }).order("nome").returns<Unidade[]>(),
    gestao
      ? supabase.from("vinculos").select("id, perfil, ativo, perfis(nome, email)").eq("escola_id", id).order("perfil").returns<Membro[]>()
      : Promise.resolve({ data: [] as Membro[] }),
    gestao
      ? supabase.from("convites").select("id, email, perfil, expira_em").eq("escola_id", id).is("aceito_em", null).order("criado_em", { ascending: false }).returns<Convite[]>()
      : Promise.resolve({ data: [] as Convite[] }),
  ]);

  const { data: minhasFichas } = gestao
    ? { data: [] as { id: string; tipo: string }[] }
    : await supabase.from("pessoas").select("id, tipo").eq("escola_id", id).eq("usuario_id", usuario.id);

  // Quem cada um pode convidar: o administrador convida diretores; o diretor convida a equipe.
  const perfisConvite: Perfil[] = admin
    ? ["diretor", "secretaria", "professor"]
    : diretor ? ["secretaria", "professor"] : gestao ? ["professor"] : [];

  return (
    <div className="space-y-6">
      {admin && <Link href="/admin/escolas" className="text-sm text-indigo-600 hover:underline">← Escolas</Link>}

      {criada && (
        <p className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
          Escola cadastrada com sucesso. Se você informou o e-mail do diretor, o convite já foi enviado.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        {escola.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={escola.logo_url} alt={`Logo ${escola.nome}`} className="h-16 w-16 rounded object-contain" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded bg-indigo-100 text-2xl font-bold text-indigo-700">
            {escola.nome.charAt(0)}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold">{escola.nome}</h1>
          <p className="text-sm text-slate-500">{TIPOS_ESCOLA[escola.tipo]} · {STATUS_ESCOLA[escola.status]}</p>
        </div>
      </div>

      {!gestao && (
        <section className="cartao space-y-3">
          <h2 className="text-lg font-semibold">Minha área</h2>
          <p className="text-sm text-slate-600">
            Você acessa como {meusPerfis.map((p) => PERFIS[p].toLowerCase()).join(", ")}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/escola/${id}/turmas`} className="botao">Ver minhas turmas</Link>
            {(minhasFichas ?? []).map((f) => (
              <Link key={f.id} href={`/escola/${id}/pessoas/${f.id}`} className="botao-secundario">
                {f.tipo === "responsavel" ? "Meus dependentes" : "Meus dados"}
              </Link>
            ))}
          </div>
        </section>
      )}

      {admin && (
        <section className="cartao flex flex-wrap items-center gap-3">
          <h2 className="font-semibold">Situação na plataforma</h2>
          <form action={alterarStatus} className="flex gap-2">
            <input type="hidden" name="id" value={escola.id} />
            <select name="status" defaultValue={escola.status} aria-label="Situação" className="campo w-auto">
              {Object.entries(STATUS_ESCOLA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
            <button className="botao-secundario">Alterar</button>
          </form>
        </section>
      )}

      {diretor && (
        <section className="cartao space-y-4">
          <h2 className="text-lg font-semibold">Dados da escola</h2>
          <FormEscola acao={atualizarEscola} escola={escola} textoBotao="Salvar alterações" />
          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-semibold">Logo</h3>
            <FormLogo escolaId={escola.id} />
          </div>
        </section>
      )}

      <section className="cartao space-y-4">
        <h2 className="text-lg font-semibold">Unidades</h2>
        <ul className="divide-y divide-slate-100">
          {(unidades ?? []).map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-medium">
                  {u.nome}
                  {u.principal && <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Principal</span>}
                </p>
                <p className="text-sm text-slate-500">{endereco(u)}</p>
              </div>
              {diretor && !u.principal && (
                <form action={excluirUnidade}>
                  <input type="hidden" name="id" value={u.id} />
                  <input type="hidden" name="escola_id" value={escola.id} />
                  <button className="text-sm text-red-600 hover:underline">Excluir</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {diretor && (
          <details className="rounded-md border border-slate-200 p-4">
            <summary className="cursor-pointer text-sm font-medium text-indigo-700">+ Adicionar unidade</summary>
            <div className="mt-4"><FormUnidade escolaId={escola.id} /></div>
          </details>
        )}
      </section>

      {gestao && (
        <section className="cartao space-y-4">
          <h2 className="text-lg font-semibold">Equipe e acessos</h2>
          {perfisConvite.length > 0 && <FormConvite escolaId={escola.id} perfis={perfisConvite} />}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr><th className="py-2 font-medium">Pessoa</th><th className="py-2 font-medium">Perfil</th><th className="py-2 font-medium">Situação</th><th /></tr>
              </thead>
              <tbody>
                {(membros ?? []).map((m) => (
                  <tr key={m.id} className="border-t border-slate-100">
                    <td className="py-2">{m.perfis?.nome || m.perfis?.email}<br /><span className="text-xs text-slate-500">{m.perfis?.nome ? m.perfis.email : ""}</span></td>
                    <td className="py-2">{PERFIS[m.perfil]}</td>
                    <td className="py-2">{m.ativo ? "Ativo" : "Inativo"}</td>
                    <td />
                  </tr>
                ))}
                {(convites ?? []).map((c) => (
                  <tr key={c.id} className="border-t border-slate-100 text-slate-500">
                    <td className="py-2">{c.email}</td>
                    <td className="py-2">{PERFIS[c.perfil]}</td>
                    <td className="py-2">
                      {new Date(c.expira_em) < new Date() ? "Convite expirado" : "Convite pendente"}
                    </td>
                    <td className="py-2 text-right">
                      {diretor && (
                        <form action={cancelarConvite}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="escola_id" value={escola.id} />
                          <button className="text-sm text-red-600 hover:underline">Cancelar</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
                {!membros?.length && !convites?.length && (
                  <tr><td colSpan={4} className="py-4 text-center text-slate-500">Ninguém vinculado ainda.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
