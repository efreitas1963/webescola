"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Página de criação de senha (convite aceito ou "esqueci minha senha"). */
export default function DefinirSenha() {
  const router = useRouter();
  const [pronto, setPronto] = useState(false);
  const [semSessao, setSemSessao] = useState(false);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      // Links de convite podem trazer a sessão no fragmento (#access_token=...).
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const access_token = hash.get("access_token");
      const refresh_token = hash.get("refresh_token");
      if (access_token && refresh_token) {
        await supabase.auth.setSession({ access_token, refresh_token });
        window.history.replaceState(null, "", window.location.pathname);
      }
      const { data } = await supabase.auth.getSession();
      if (data.session) setPronto(true);
      else setSemSessao(true);
    })();
  }, []);

  async function salvar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const nome = String(form.get("nome") ?? "").trim();
    const senha = String(form.get("senha") ?? "");
    const confirmar = String(form.get("confirmar") ?? "");
    if (senha.length < 8) return setErro("A senha precisa ter pelo menos 8 caracteres.");
    if (senha !== confirmar) return setErro("As senhas não conferem.");

    setSalvando(true);
    setErro("");
    const supabase = createClient();
    const { data, error } = await supabase.auth.updateUser({ password: senha });
    if (error || !data.user) {
      setSalvando(false);
      return setErro("Não foi possível salvar a senha. Tente abrir o link do e-mail novamente.");
    }
    if (nome) await supabase.from("perfis").update({ nome }).eq("id", data.user.id);
    router.replace("/painel");
    router.refresh();
  }

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="cartao w-full max-w-sm">
        <h1 className="mb-1 text-2xl font-bold text-indigo-700">Criar senha</h1>
        {semSessao && (
          <p className="text-sm text-red-700">
            Este link expirou ou já foi usado. Peça um novo convite ou use “Esqueci minha senha” na{" "}
            <a href="/login" className="underline">tela de login</a>.
          </p>
        )}
        {!pronto && !semSessao && <p className="text-sm text-slate-500">Validando o link...</p>}
        {pronto && (
          <form onSubmit={salvar} className="mt-4 space-y-4">
            <div>
              <label htmlFor="nome" className="rotulo">Seu nome</label>
              <input id="nome" name="nome" className="campo" autoComplete="name" />
            </div>
            <div>
              <label htmlFor="senha" className="rotulo">Nova senha</label>
              <input id="senha" name="senha" type="password" required minLength={8} autoComplete="new-password" className="campo" />
            </div>
            <div>
              <label htmlFor="confirmar" className="rotulo">Confirmar senha</label>
              <input id="confirmar" name="confirmar" type="password" required minLength={8} autoComplete="new-password" className="campo" />
            </div>
            {erro && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
            <button className="botao w-full" disabled={salvando}>{salvando ? "Salvando..." : "Salvar e entrar"}</button>
          </form>
        )}
      </div>
    </main>
  );
}
