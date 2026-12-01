import Link from "next/link";
import { exigirAdmin } from "@/lib/sessao";
import { FormEscola } from "../../../escola/FormEscola";
import { criarEscola } from "../../../escola/actions";

export default async function NovaEscola() {
  await exigirAdmin();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/admin/escolas" className="text-sm text-indigo-600 hover:underline">← Escolas</Link>
      <h1 className="text-2xl font-bold">Nova escola</h1>
      <div className="cartao">
        <FormEscola acao={criarEscola} comEndereco comDiretor textoBotao="Cadastrar escola" />
      </div>
    </div>
  );
}
