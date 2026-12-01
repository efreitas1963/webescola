import { FormLogin } from "./FormLogin";

export default function Login() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="cartao w-full max-w-sm">
        <h1 className="mb-1 text-2xl font-bold text-indigo-700">WebEscola</h1>
        <p className="mb-6 text-sm text-slate-500">Entre com seu e-mail e senha.</p>
        <FormLogin />
      </div>
    </main>
  );
}
