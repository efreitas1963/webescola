"use client";

import { useActionState, useState } from "react";
import { entrar, esqueciSenha } from "./actions";
import { Mensagem } from "@/components/Mensagem";

export function FormLogin() {
  const [modo, setModo] = useState<"entrar" | "esqueci">("entrar");
  const [estadoEntrar, acaoEntrar, entrando] = useActionState(entrar, undefined);
  const [estadoEsqueci, acaoEsqueci, enviando] = useActionState(esqueciSenha, undefined);

  if (modo === "esqueci") {
    return (
      <form action={acaoEsqueci} className="space-y-4">
        <div>
          <label htmlFor="email" className="rotulo">E-mail</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="campo" />
        </div>
        <Mensagem estado={estadoEsqueci} />
        <button className="botao w-full" disabled={enviando}>
          {enviando ? "Enviando..." : "Enviar link"}
        </button>
        <button type="button" onClick={() => setModo("entrar")} className="w-full text-sm text-indigo-600 hover:underline">
          Voltar para o login
        </button>
      </form>
    );
  }

  return (
    <form action={acaoEntrar} className="space-y-4">
      <div>
        <label htmlFor="email" className="rotulo">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="campo" />
      </div>
      <div>
        <label htmlFor="senha" className="rotulo">Senha</label>
        <input id="senha" name="senha" type="password" required autoComplete="current-password" className="campo" />
      </div>
      <Mensagem estado={estadoEntrar} />
      <button className="botao w-full" disabled={entrando}>
        {entrando ? "Entrando..." : "Entrar"}
      </button>
      <button type="button" onClick={() => setModo("esqueci")} className="w-full text-sm text-indigo-600 hover:underline">
        Esqueci minha senha
      </button>
    </form>
  );
}
