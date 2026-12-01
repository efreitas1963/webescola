import Link from "next/link";
import { exigirUsuario } from "@/lib/sessao";
import { sair } from "@/app/login/actions";

// Páginas autenticadas dependem da sessão (cookies) e são renderizadas a cada requisição.
export const instant = false;

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const usuario = await exigirUsuario();

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <nav className="flex items-center gap-5 text-sm">
            <Link href="/painel" className="text-lg font-bold text-indigo-700">WebEscola</Link>
            <Link href="/painel" className="text-slate-600 hover:text-slate-900">Minhas escolas</Link>
            {usuario.administrador_plataforma && (
              <Link href="/admin/escolas" className="text-slate-600 hover:text-slate-900">Administração</Link>
            )}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-500">{usuario.nome || usuario.email}</span>
            <form action={sair}>
              <button className="botao-secundario py-1">Sair</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
