"use client";

import { useActionState } from "react";
import { Mensagem, type EstadoForm } from "@/components/Mensagem";
import { TIPOS_ESCOLA, UFS, formatarCnpj, type Escola } from "@/lib/dominio";

type Props = {
  acao: (estado: EstadoForm, form: FormData) => Promise<EstadoForm>;
  escola?: Escola;
  comEndereco?: boolean;
  comDiretor?: boolean;
  textoBotao: string;
};

export function FormEscola({ acao, escola, comEndereco, comDiretor, textoBotao }: Props) {
  const [estado, enviar, enviando] = useActionState(acao, undefined);

  return (
    <form action={enviar} className="space-y-5">
      {escola && <input type="hidden" name="id" value={escola.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="nome" className="rotulo">Nome da escola *</label>
          <input id="nome" name="nome" required defaultValue={escola?.nome} className="campo" />
        </div>
        <div>
          <label htmlFor="tipo" className="rotulo">Tipo *</label>
          <select id="tipo" name="tipo" required defaultValue={escola?.tipo ?? ""} className="campo">
            <option value="" disabled>Escolha...</option>
            {Object.entries(TIPOS_ESCOLA).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="razao_social" className="rotulo">Razão social</label>
          <input id="razao_social" name="razao_social" defaultValue={escola?.razao_social ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="cnpj" className="rotulo">CNPJ</label>
          <input id="cnpj" name="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" defaultValue={formatarCnpj(escola?.cnpj ?? null)} className="campo" />
        </div>
        <div>
          <label htmlFor="codigo_inep" className="rotulo">Código INEP (escolas públicas)</label>
          <input id="codigo_inep" name="codigo_inep" defaultValue={escola?.codigo_inep ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="email" className="rotulo">E-mail da escola</label>
          <input id="email" name="email" type="email" defaultValue={escola?.email ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="telefone" className="rotulo">Telefone</label>
          <input id="telefone" name="telefone" type="tel" defaultValue={escola?.telefone ?? ""} className="campo" />
        </div>
      </div>

      {comEndereco && <CamposEndereco titulo="Endereço da sede" />}

      {comDiretor && (
        <fieldset className="space-y-2">
          <legend className="font-semibold text-slate-800">Diretor(a)</legend>
          <label htmlFor="email_diretor" className="rotulo">E-mail para enviar o convite de acesso</label>
          <input id="email_diretor" name="email_diretor" type="email" className="campo" />
          <p className="text-xs text-slate-500">Pode deixar em branco e convidar depois.</p>
        </fieldset>
      )}

      <Mensagem estado={estado} />
      <button className="botao" disabled={enviando}>{enviando ? "Salvando..." : textoBotao}</button>
    </form>
  );
}

export function CamposEndereco({ titulo }: { titulo: string }) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-6">
      <legend className="mb-2 font-semibold text-slate-800">{titulo}</legend>
      <div className="sm:col-span-2">
        <label htmlFor="cep" className="rotulo">CEP</label>
        <input id="cep" name="cep" inputMode="numeric" className="campo" />
      </div>
      <div className="sm:col-span-4">
        <label htmlFor="logradouro" className="rotulo">Logradouro</label>
        <input id="logradouro" name="logradouro" className="campo" />
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="numero" className="rotulo">Número</label>
        <input id="numero" name="numero" className="campo" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="complemento" className="rotulo">Complemento</label>
        <input id="complemento" name="complemento" className="campo" />
      </div>
      <div className="sm:col-span-3">
        <label htmlFor="bairro" className="rotulo">Bairro</label>
        <input id="bairro" name="bairro" className="campo" />
      </div>
      <div className="sm:col-span-4">
        <label htmlFor="cidade" className="rotulo">Cidade</label>
        <input id="cidade" name="cidade" className="campo" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="uf" className="rotulo">UF</label>
        <select id="uf" name="uf" defaultValue="" className="campo">
          <option value="">--</option>
          {UFS.map((u) => <option key={u}>{u}</option>)}
        </select>
      </div>
    </fieldset>
  );
}
