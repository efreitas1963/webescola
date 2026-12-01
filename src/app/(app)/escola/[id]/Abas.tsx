"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Abas({ abas }: { abas: { href: string; rotulo: string }[] }) {
  const caminho = usePathname();
  return (
    <nav className="mb-6 overflow-x-auto border-b border-slate-200">
      <ul className="flex gap-1 text-sm">
        {abas.map((a, i) => {
          const ativa = i === 0 ? caminho === a.href : caminho === a.href || caminho.startsWith(a.href + "/");
          return (
            <li key={a.href}>
              <Link
                href={a.href}
                aria-current={ativa ? "page" : undefined}
                className={`block whitespace-nowrap border-b-2 px-3 py-2 ${
                  ativa
                    ? "border-indigo-600 font-medium text-indigo-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {a.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
