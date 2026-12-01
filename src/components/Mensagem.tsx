export type EstadoForm = { erro?: string; ok?: string } | undefined;

export function Mensagem({ estado }: { estado: EstadoForm }) {
  if (!estado?.erro && !estado?.ok) return null;
  return estado.erro ? (
    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {estado.erro}
    </p>
  ) : (
    <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
      {estado.ok}
    </p>
  );
}
