"use client";

import { useActionState, useRef } from "react";
import { Mensagem } from "@/components/Mensagem";
import { PERFIS, type Perfil } from "@/lib/dominio";
import { CamposEndereco } from "../FormEscola";
import { adicionarUnidade, convidar, enviarLogo } from "../actions";

export function FormLogo({ escolaId }: { escolaId: string }) {
  const [estado, enviar, enviando] = useActionState(enviarLogo, undefined);
  return (
    <form action={enviar} className="space-y-2">
      <input type="hidden" name="id" value={escolaId} />
      <input name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="block text-sm" />
      <button className="botao-secundario" disabled={enviando}>{enviando ? "Enviando..." : "Enviar logo"}</button>
      <Mensagem estado={estado} />
    </form>
  );
}

export function FormUnidade({ escolaId }: { escolaId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, enviar, enviando] = useActionState(async (s: Parameters<typeof adicionarUnidade>[0], f: FormData) => {
    const r = await adicionarUnidade(s, f);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={enviar} className="space-y-4">
      <input type="hidden" name="escola_id" value={escolaId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="un-nome" className="rotulo">Nome da unidade *</label>
          <input id="un-nome" name="nome" required className="campo" placeholder="Ex.: Unidade Centro" />
        </div>
        <div>
          <label htmlFor="un-tel" className="rotulo">Telefone</label>
          <input id="un-tel" name="telefone" type="tel" className="campo" />
        </div>
      </div>
      <CamposEndereco titulo="Endereço" />
      <Mensagem estado={estado} />
      <button className="botao" disabled={enviando}>{enviando ? "Salvando..." : "Adicionar unidade"}</button>
    </form>
  );
}

export function FormConvite({ escolaId, perfis }: { escolaId: string; perfis: Perfil[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, enviar, enviando] = useActionState(async (s: Parameters<typeof convidar>[0], f: FormData) => {
    const r = await convidar(s, f);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={enviar} className="space-y-3">
      <input type="hidden" name="escola_id" value={escolaId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_200px_auto]">
        <input name="email" type="email" required placeholder="email@exemplo.com" aria-label="E-mail" className="campo" />
        <select name="perfil" required defaultValue={perfis[0]} aria-label="Perfil" className="campo">
          {perfis.map((p) => <option key={p} value={p}>{PERFIS[p]}</option>)}
        </select>
        <button className="botao" disabled={enviando}>{enviando ? "Enviando..." : "Convidar"}</button>
      </div>
      <Mensagem estado={estado} />
    </form>
  );
}
