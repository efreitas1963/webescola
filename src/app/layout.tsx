import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WebEscola",
  description: "Gestão de escolas: turmas, alunos, professores, frequência e financeiro.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
