import { ListaPessoas } from "../../ListaPessoas";

export default async function Pagina({ params, searchParams }: PageProps<"/escola/[id]/professores">) {
  const { id } = await params;
  const { q, status } = (await searchParams) as Record<string, string | undefined>;
  return <ListaPessoas escolaId={id} tipo="professor" q={q} status={status} />;
}
