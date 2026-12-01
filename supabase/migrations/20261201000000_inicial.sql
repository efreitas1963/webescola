-- WebEscola: estrutura inicial (Etapa 2)
-- Escolas, unidades, perfis de usuário, vínculos e convites, com isolamento por escola (RLS).


-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.tipo_escola as enum ('idiomas', 'particular', 'publica', 'curso_livre', 'outro');
create type public.status_escola as enum ('teste', 'ativa', 'bloqueada');
create type public.perfil_escola as enum ('diretor', 'secretaria', 'professor', 'aluno', 'responsavel');

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  email text not null unique check (email = lower(email)),
  telefone text,
  administrador_plataforma boolean not null default false,
  criado_em timestamptz not null default now()
);

create table public.escolas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  razao_social text,
  cnpj text unique check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  codigo_inep text,
  tipo public.tipo_escola not null,
  email text,
  telefone text,
  logo_url text,
  status public.status_escola not null default 'teste',
  plano text not null default 'gratuito',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.unidades (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  principal boolean not null default false,
  cep text,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf char(2),
  telefone text,
  criado_em timestamptz not null default now()
);
create index unidades_escola_idx on public.unidades (escola_id);
create unique index unidades_uma_principal on public.unidades (escola_id) where principal;

create table public.vinculos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  escola_id uuid not null references public.escolas (id) on delete cascade,
  perfil public.perfil_escola not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (usuario_id, escola_id, perfil)
);
create index vinculos_escola_idx on public.vinculos (escola_id);

create table public.convites (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas (id) on delete cascade,
  email text not null check (email = lower(email)),
  perfil public.perfil_escola not null,
  criado_por uuid references public.perfis (id) on delete set null,
  expira_em timestamptz not null default now() + interval '14 days',
  aceito_em timestamptz,
  criado_em timestamptz not null default now()
);
create index convites_email_idx on public.convites (email) where aceito_em is null;
create index convites_escola_idx on public.convites (escola_id);

-- ---------------------------------------------------------------------------
-- Funções auxiliares (security definer evita recursão nas políticas)
-- ---------------------------------------------------------------------------
create or replace function public.eh_admin_plataforma()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select administrador_plataforma from public.perfis where id = auth.uid()), false);
$$;

create or replace function public.tem_perfil(p_escola uuid, p_perfis public.perfil_escola[] default null)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.vinculos v
    where v.usuario_id = auth.uid()
      and v.escola_id = p_escola
      and v.ativo
      and (p_perfis is null or v.perfil = any (p_perfis))
  );
$$;

create or replace function public.compartilha_escola(p_usuario uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.vinculos meu
    join public.vinculos outro on outro.escola_id = meu.escola_id
    where meu.usuario_id = auth.uid() and meu.ativo
      and meu.perfil in ('diretor', 'secretaria')
      and outro.usuario_id = p_usuario
  );
$$;

-- ---------------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------------
-- Cria o perfil quando um usuário é criado no Supabase Auth.
create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.perfis (id, email, nome)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'nome', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- Só um administrador da plataforma pode mudar a marca de administrador ou o e-mail do perfil.
create or replace function public.proteger_perfil()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.eh_admin_plataforma() then
    if new.administrador_plataforma is distinct from old.administrador_plataforma
       or new.email is distinct from old.email then
      raise exception 'Sem permissão para alterar este campo';
    end if;
  end if;
  return new;
end;
$$;

create trigger proteger_perfil
  before update on public.perfis
  for each row execute function public.proteger_perfil();

-- Diretor pode editar dados da escola, mas não status nem plano.
create or replace function public.proteger_escola()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.eh_admin_plataforma() then
    if new.status is distinct from old.status or new.plano is distinct from old.plano then
      raise exception 'Somente o administrador da plataforma altera status e plano';
    end if;
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger proteger_escola
  before update on public.escolas
  for each row execute function public.proteger_escola();

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
-- Cadastra escola + unidade principal + convite do diretor em uma única transação.
create or replace function public.criar_escola(
  p_nome text,
  p_tipo public.tipo_escola,
  p_razao_social text default null,
  p_cnpj text default null,
  p_codigo_inep text default null,
  p_email text default null,
  p_telefone text default null,
  p_cep text default null,
  p_logradouro text default null,
  p_numero text default null,
  p_complemento text default null,
  p_bairro text default null,
  p_cidade text default null,
  p_uf text default null,
  p_email_diretor text default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_escola uuid;
begin
  if not public.eh_admin_plataforma() then
    raise exception 'Somente o administrador da plataforma pode cadastrar escolas';
  end if;

  insert into public.escolas (nome, tipo, razao_social, cnpj, codigo_inep, email, telefone)
  values (p_nome, p_tipo, nullif(p_razao_social, ''), nullif(regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g'), ''),
          nullif(p_codigo_inep, ''), nullif(p_email, ''), nullif(p_telefone, ''))
  returning id into v_escola;

  insert into public.unidades (escola_id, nome, principal, cep, logradouro, numero, complemento, bairro, cidade, uf, telefone)
  values (v_escola, 'Sede', true, nullif(p_cep, ''), nullif(p_logradouro, ''), nullif(p_numero, ''),
          nullif(p_complemento, ''), nullif(p_bairro, ''), nullif(p_cidade, ''), nullif(upper(p_uf), ''), nullif(p_telefone, ''));

  if coalesce(trim(p_email_diretor), '') <> '' then
    insert into public.convites (escola_id, email, perfil, criado_por)
    values (v_escola, lower(trim(p_email_diretor)), 'diretor', auth.uid());
  end if;

  return v_escola;
end;
$$;

-- Aceita todos os convites válidos para o e-mail do usuário logado.
create or replace function public.aceitar_convites_pendentes()
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_email text;
  v_qtd integer := 0;
  c record;
begin
  if auth.uid() is null then
    return 0;
  end if;
  select email into v_email from public.perfis where id = auth.uid();

  for c in
    select * from public.convites
    where email = v_email and aceito_em is null and expira_em > now()
    for update
  loop
    insert into public.vinculos (usuario_id, escola_id, perfil)
    values (auth.uid(), c.escola_id, c.perfil)
    on conflict (usuario_id, escola_id, perfil) do update set ativo = true;
    update public.convites set aceito_em = now() where id = c.id;
    v_qtd := v_qtd + 1;
  end loop;

  return v_qtd;
end;
$$;

revoke execute on function public.criar_escola from public, anon;
revoke execute on function public.aceitar_convites_pendentes from public, anon;
grant execute on function public.criar_escola to authenticated;
grant execute on function public.aceitar_convites_pendentes to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.perfis enable row level security;
alter table public.escolas enable row level security;
alter table public.unidades enable row level security;
alter table public.vinculos enable row level security;
alter table public.convites enable row level security;

-- perfis
create policy perfis_ler on public.perfis for select to authenticated
  using (id = auth.uid() or public.eh_admin_plataforma() or public.compartilha_escola(id));
create policy perfis_atualizar on public.perfis for update to authenticated
  using (id = auth.uid() or public.eh_admin_plataforma())
  with check (id = auth.uid() or public.eh_admin_plataforma());

-- escolas
create policy escolas_ler on public.escolas for select to authenticated
  using (public.eh_admin_plataforma() or public.tem_perfil(id));
create policy escolas_atualizar on public.escolas for update to authenticated
  using (public.eh_admin_plataforma() or public.tem_perfil(id, array['diretor']::public.perfil_escola[]))
  with check (public.eh_admin_plataforma() or public.tem_perfil(id, array['diretor']::public.perfil_escola[]));
create policy escolas_excluir on public.escolas for delete to authenticated
  using (public.eh_admin_plataforma());
-- inserção apenas pela função criar_escola

-- unidades
create policy unidades_ler on public.unidades for select to authenticated
  using (public.eh_admin_plataforma() or public.tem_perfil(escola_id));
create policy unidades_inserir on public.unidades for insert to authenticated
  with check (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[]));
create policy unidades_atualizar on public.unidades for update to authenticated
  using (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[]))
  with check (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[]));
create policy unidades_excluir on public.unidades for delete to authenticated
  using (not principal and (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[])));

-- vinculos
create policy vinculos_ler on public.vinculos for select to authenticated
  using (usuario_id = auth.uid() or public.eh_admin_plataforma()
         or public.tem_perfil(escola_id, array['diretor', 'secretaria']::public.perfil_escola[]));
create policy vinculos_atualizar on public.vinculos for update to authenticated
  using (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[]))
  with check (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[]));
-- criação de vínculos apenas por aceitar_convites_pendentes

-- convites
create policy convites_ler on public.convites for select to authenticated
  using (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor', 'secretaria']::public.perfil_escola[]));
create policy convites_inserir on public.convites for insert to authenticated
  with check (
    public.eh_admin_plataforma()
    or (public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[]) and perfil <> 'diretor')
  );
create policy convites_excluir on public.convites for delete to authenticated
  using (aceito_em is null and (public.eh_admin_plataforma() or public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[])));

-- Storage: bucket público para logos das escolas
insert into storage.buckets (id, name, public) values ('logos', 'logos', true)
on conflict (id) do nothing;

create policy logos_enviar on storage.objects for insert to authenticated
  with check (
    bucket_id = 'logos'
    and (public.eh_admin_plataforma()
         or public.tem_perfil(((storage.foldername(name))[1])::uuid, array['diretor']::public.perfil_escola[]))
  );
create policy logos_atualizar on storage.objects for update to authenticated
  using (
    bucket_id = 'logos'
    and (public.eh_admin_plataforma()
         or public.tem_perfil(((storage.foldername(name))[1])::uuid, array['diretor']::public.perfil_escola[]))
  );

revoke execute on function public.eh_admin_plataforma from public, anon;
revoke execute on function public.tem_perfil from public, anon;
revoke execute on function public.compartilha_escola from public, anon;
revoke execute on function public.criar_perfil_novo_usuario from public, anon, authenticated;
grant execute on function public.eh_admin_plataforma to authenticated;
grant execute on function public.tem_perfil to authenticated;
grant execute on function public.compartilha_escola to authenticated;
-- Funções de gatilho não precisam ser chamadas pela API.
revoke execute on function public.proteger_perfil from public, anon, authenticated;
revoke execute on function public.proteger_escola from public, anon, authenticated;
