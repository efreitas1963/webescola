import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { exigirUsuario } from "@/lib/sessao";
import { PERFIS, TIPOS_ESCOLA, type Perfil, type TipoEscola } from "@/lib/dominio";

type LinhaVinculo = {
  perfil: Perfil;
  escolas: { id: string; nome: string; tipo: TipoEscola; logo_url: string | null } | null;
};

export default async function Painel() {
  const usuario = await exigirUsuario();
  const supabase = await createClient();

  // Convites enviados para o e-mail desta pessoa viram vínculos ao entrar.
  await supabase.rpc("aceitar_convites_pendentes");

  const { data } = await supabase
    .from("vinculos")
    .select("perfil, escolas(id, nome, tipo, logo_url)")
    .eq("usuario_id", usuario.id)
    .eq("ativo", true)
    .returns<LinhaVinculo[]>();

  // Agrupa os perfis por escola (uma pessoa pode ter mais de um perfil na mesma escola).
  const porEscola = new Map<string, { escola: NonNullable<LinhaVinculo["escolas"]>; perfis: Perfil[] }>();
  for (const v of data ?? []) {
    if (!v.escolas) continue;
    const item = porEscola.get(v.escolas.id) ?? { escola: v.escolas, perfis: [] };
    item.perfis.push(v.perfil);
    porEscola.set(v.escolas.id, item);
  }
  const escolas = [...porEscola.values()].sort((a, b) => a.escola.nome.localeCompare(b.escola.nome));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Olá{usuario.nome ? `, ${usuario.nome}` : ""}!</h1>

      {usuario.administrador_plataforma && (
        <div className="cartao flex flex-wrap items-center justify-between gap-3 border-indigo-200 bg-indigo-50">
          <p className="text-sm">Você é administrador da plataforma.</p>
          <Link href="/admin/escolas" className="botao">Gerenciar escolas</Link>
        </div>
      )}

      {escolas.length === 0 ? (
        !usuario.administrador_plataforma && (
          <p className="text-slate-600">
            Você ainda não está vinculado a nenhuma escola. Peça um convite à secretaria ou direção.
          </p>
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {escolas.map(({ escola, perfis }) => (
            <Link key={escola.id} href={`/escola/${escola.id}`} className="cartao block hover:border-indigo-300">
              <div className="flex items-center gap-3">
                {escola.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={escola.logo_url} alt="" className="h-10 w-10 rounded object-contain" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded bg-indigo-100 font-bold text-indigo-700">
                    {escola.nome.charAt(0)}
                  </div>
                )}
                <div>
                  <p className="font-semibold">{escola.nome}</p>
                  <p className="text-xs text-slate-500">{TIPOS_ESCOLA[escola.tipo]}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-600">{perfis.map((p) => PERFIS[p]).join(", ")}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
