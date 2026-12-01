# WebEscola

Sistema web (SaaS) para administração de escolas de todos os tipos: idiomas, particulares, públicas e cursos livres.
Cada escola tem sua própria área, com dados isolados das demais.

**Tecnologia:** Next.js 16 (App Router) · Supabase (PostgreSQL, Auth, Storage, RLS) · Tailwind CSS · hospedagem na Vercel.

## O que já existe (Etapa 2)

- Login com e-mail e senha, "esqueci minha senha" e criação de senha por convite.
- **Administrador da plataforma:** lista de escolas com busca e filtros, cadastro de escola (com sede e convite do diretor) e mudança de situação (em teste, ativa, bloqueada).
- **Diretor:** edita os dados e o logo da escola, cadastra unidades e convida secretaria e professores.
- **Isolamento entre escolas:** regras de Row Level Security no banco (`supabase/migrations`).

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # preencha com os dados do Supabase
npm run dev                  # http://localhost:3000
```

## Configuração do Supabase (uma vez)

1. **Banco:** aplique `supabase/migrations/*.sql` (já aplicado no projeto `webescola`).
2. **Authentication > URL Configuration:**
   - Site URL: o endereço do site (ex.: `https://webescola.vercel.app`)
   - Redirect URLs: `http://localhost:3000/**` e `https://SEU-DOMINIO/**`
3. **Primeiro administrador:**
   - Em Authentication > Users > *Add user*, crie seu usuário com e-mail e senha (marque *Auto Confirm User*).
   - No SQL Editor, rode:
     ```sql
     update public.perfis set administrador_plataforma = true where email = 'seu-email@exemplo.com';
     ```
4. **Convites por e-mail:** copie a *Secret key* (Settings > API Keys) para `SUPABASE_SECRET_KEY` no `.env.local` e na Vercel.
   Nunca coloque essa chave no código nem no navegador.
   O envio de e-mails padrão do Supabase tem limite baixo por hora; para produção, configure um SMTP próprio (Authentication > Emails > SMTP).

## Estrutura

```
src/
  app/
    login/              login e "esqueci minha senha"
    auth/               confirmação de links e criação de senha
    (app)/painel/       escolas do usuário logado
    (app)/admin/escolas lista e cadastro (administrador da plataforma)
    (app)/escola/[id]   área da escola: dados, logo, unidades, equipe e convites
  lib/                  clientes Supabase, sessão e regras de domínio
  proxy.ts              renova a sessão e protege as rotas
supabase/migrations/    estrutura do banco e regras de acesso
```
