-- WebEscola Etapa 3: pessoas, responsáveis, cursos, turmas, horários e matrículas.

create type public.tipo_pessoa as enum ('aluno', 'professor', 'responsavel');
create type public.situacao_matricula as enum ('ativa', 'trancada', 'cancelada', 'concluida');

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table public.pessoas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas (id) on delete cascade,
  tipo public.tipo_pessoa not null,
  nome text not null check (length(trim(nome)) > 0),
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  nascimento date,
  email text check (email is null or email = lower(email)),
  telefone text,
  endereco text,
  observacoes text,
  usuario_id uuid references public.perfis (id) on delete set null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (escola_id, tipo, cpf)
);
create index pessoas_escola_tipo_idx on public.pessoas (escola_id, tipo);
create index pessoas_usuario_idx on public.pessoas (usuario_id);

create table public.responsaveis_alunos (
  aluno_id uuid not null references public.pessoas (id) on delete cascade,
  responsavel_id uuid not null references public.pessoas (id) on delete cascade,
  parentesco text,
  responsavel_financeiro boolean not null default false,
  primary key (aluno_id, responsavel_id)
);
create index responsaveis_alunos_resp_idx on public.responsaveis_alunos (responsavel_id);

create table public.cursos (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  nivel text,
  carga_horaria integer check (carga_horaria is null or carga_horaria > 0),
  descricao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index cursos_escola_idx on public.cursos (escola_id);

create table public.turmas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas (id) on delete cascade,
  unidade_id uuid not null references public.unidades (id) on delete restrict,
  curso_id uuid not null references public.cursos (id) on delete restrict,
  professor_id uuid references public.pessoas (id) on delete set null,
  nome text not null check (length(trim(nome)) > 0),
  periodo_letivo text,
  data_inicio date,
  data_fim date,
  vagas integer check (vagas is null or vagas > 0),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  check (data_fim is null or data_inicio is null or data_fim >= data_inicio)
);
create index turmas_escola_idx on public.turmas (escola_id);
create index turmas_professor_idx on public.turmas (professor_id);

create table public.turma_horarios (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas (id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 0 and 6), -- 0 = domingo
  inicio time not null,
  fim time not null,
  check (fim > inicio)
);
create index turma_horarios_turma_idx on public.turma_horarios (turma_id);

create table public.matriculas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas (id) on delete cascade,
  aluno_id uuid not null references public.pessoas (id) on delete cascade,
  turma_id uuid not null references public.turmas (id) on delete cascade,
  data_matricula date not null default current_date,
  situacao public.situacao_matricula not null default 'ativa',
  criado_em timestamptz not null default now(),
  unique (aluno_id, turma_id)
);
create index matriculas_turma_idx on public.matriculas (turma_id);
create index matriculas_aluno_idx on public.matriculas (aluno_id);

-- ---------------------------------------------------------------------------
-- Consistência: tudo dentro da mesma escola e com o tipo certo de pessoa
-- ---------------------------------------------------------------------------
create or replace function public.validar_turma()
returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from unidades where id = new.unidade_id and escola_id = new.escola_id) then
    raise exception 'A unidade não pertence a esta escola';
  end if;
  if not exists (select 1 from cursos where id = new.curso_id and escola_id = new.escola_id) then
    raise exception 'O curso não pertence a esta escola';
  end if;
  if new.professor_id is not null and not exists (
    select 1 from pessoas where id = new.professor_id and escola_id = new.escola_id and tipo = 'professor'
  ) then
    raise exception 'O professor não pertence a esta escola';
  end if;
  return new;
end $$;
create trigger validar_turma before insert or update on public.turmas
  for each row execute function public.validar_turma();

create or replace function public.validar_matricula()
returns trigger language plpgsql set search_path = public as $$
declare
  v_vagas integer;
  v_ocupadas integer;
begin
  if not exists (select 1 from pessoas where id = new.aluno_id and escola_id = new.escola_id and tipo = 'aluno') then
    raise exception 'O aluno não pertence a esta escola';
  end if;
  select vagas into v_vagas from turmas where id = new.turma_id and escola_id = new.escola_id;
  if not found then
    raise exception 'A turma não pertence a esta escola';
  end if;
  if new.situacao = 'ativa' and v_vagas is not null
     and (tg_op = 'INSERT' or old.situacao <> 'ativa') then
    select count(*) into v_ocupadas from matriculas
    where turma_id = new.turma_id and situacao = 'ativa' and id <> new.id;
    if v_ocupadas >= v_vagas then
      raise exception 'Turma lotada: % de % vagas ocupadas', v_ocupadas, v_vagas;
    end if;
  end if;
  return new;
end $$;
create trigger validar_matricula before insert or update on public.matriculas
  for each row execute function public.validar_matricula();

create or replace function public.validar_responsavel_aluno()
returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (
    select 1 from pessoas a join pessoas r on r.escola_id = a.escola_id
    where a.id = new.aluno_id and a.tipo = 'aluno' and r.id = new.responsavel_id and r.tipo = 'responsavel'
  ) then
    raise exception 'Aluno e responsável precisam ser da mesma escola';
  end if;
  return new;
end $$;
create trigger validar_responsavel_aluno before insert or update on public.responsaveis_alunos
  for each row execute function public.validar_responsavel_aluno();

-- Só a gestão altera o vínculo de login de uma pessoa.
create or replace function public.proteger_pessoa()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.usuario_id is distinct from old.usuario_id
     and not public.eh_gestao(old.escola_id)
     -- exceção: a própria pessoa assumindo a ficha com o seu e-mail (aceite de convite)
     and not (old.usuario_id is null and new.usuario_id = auth.uid()
              and old.email = (select email from public.perfis where id = auth.uid()))
  then
    raise exception 'Sem permissão para alterar este campo';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Funções de acesso
-- ---------------------------------------------------------------------------
create or replace function public.eh_gestao(p_escola uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_admin_plataforma()
      or public.tem_perfil(p_escola, array['diretor', 'secretaria']::public.perfil_escola[]);
$$;

create trigger proteger_pessoa before update on public.pessoas
  for each row execute function public.proteger_pessoa();

-- Pessoas (fichas) ligadas ao usuário logado.
create or replace function public.minhas_pessoas()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from public.pessoas where usuario_id = auth.uid() and ativo;
$$;

-- Alunos que o usuário logado acompanha: ele mesmo (aluno) ou seus dependentes (responsável).
create or replace function public.meus_alunos()
returns setof uuid language sql stable security definer set search_path = public as $$
  select p.id from public.pessoas p where p.usuario_id = auth.uid() and p.tipo = 'aluno' and p.ativo
  union
  select ra.aluno_id from public.responsaveis_alunos ra
  join public.pessoas r on r.id = ra.responsavel_id
  where r.usuario_id = auth.uid() and r.ativo;
$$;

create or replace function public.eh_professor_da_turma(p_turma uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.turmas t join public.pessoas p on p.id = t.professor_id
    where t.id = p_turma and p.usuario_id = auth.uid() and p.ativo
  );
$$;

create or replace function public.turma_visivel(p_turma uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.turmas t where t.id = p_turma and public.eh_gestao(t.escola_id))
      or public.eh_professor_da_turma(p_turma)
      or exists (
        select 1 from public.matriculas m
        where m.turma_id = p_turma and m.aluno_id in (select public.meus_alunos())
      );
$$;

create or replace function public.pessoa_visivel(p_pessoa uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pessoas p where p.id = p_pessoa and public.eh_gestao(p.escola_id))
      or p_pessoa in (select public.minhas_pessoas())
      or p_pessoa in (select public.meus_alunos())
      -- professor vê os alunos das suas turmas e o próprio cadastro
      or exists (
        select 1 from public.matriculas m
        where m.aluno_id = p_pessoa and public.eh_professor_da_turma(m.turma_id)
      )
      -- aluno e responsável veem o professor das suas turmas
      or exists (
        select 1 from public.turmas t join public.matriculas m on m.turma_id = t.id
        where t.professor_id = p_pessoa and m.aluno_id in (select public.meus_alunos())
      )
      -- aluno vê seus responsáveis; responsável vê os outros responsáveis do mesmo aluno
      or exists (
        select 1 from public.responsaveis_alunos ra
        where ra.responsavel_id = p_pessoa and ra.aluno_id in (select public.meus_alunos())
      );
$$;

revoke execute on function public.eh_gestao, public.minhas_pessoas, public.meus_alunos,
  public.eh_professor_da_turma, public.turma_visivel, public.pessoa_visivel from public, anon;
grant execute on function public.eh_gestao, public.minhas_pessoas, public.meus_alunos,
  public.eh_professor_da_turma, public.turma_visivel, public.pessoa_visivel to authenticated;
revoke execute on function public.validar_turma, public.validar_matricula,
  public.validar_responsavel_aluno, public.proteger_pessoa from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Convites: secretaria também convida; ao aceitar, a ficha da pessoa é ligada ao login.
-- ---------------------------------------------------------------------------
alter policy convites_inserir on public.convites
  with check (
    public.eh_admin_plataforma()
    or (public.tem_perfil(escola_id, array['diretor']::public.perfil_escola[]) and perfil <> 'diretor')
    or (public.tem_perfil(escola_id, array['secretaria']::public.perfil_escola[])
        and perfil in ('professor', 'aluno', 'responsavel'))
  );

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

    if c.perfil in ('professor', 'aluno', 'responsavel') then
      update public.pessoas set usuario_id = auth.uid()
      where escola_id = c.escola_id and tipo = c.perfil::text::public.tipo_pessoa
        and email = v_email and usuario_id is null;
    end if;

    update public.convites set aceito_em = now() where id = c.id;
    v_qtd := v_qtd + 1;
  end loop;

  -- Fichas cadastradas depois do aceite também são ligadas no próximo login.
  update public.pessoas p set usuario_id = auth.uid()
  where p.email = v_email and p.usuario_id is null
    and exists (select 1 from public.vinculos v
                where v.usuario_id = auth.uid() and v.escola_id = p.escola_id and v.ativo
                  and v.perfil::text = p.tipo::text);

  return v_qtd;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.pessoas enable row level security;
alter table public.responsaveis_alunos enable row level security;
alter table public.cursos enable row level security;
alter table public.turmas enable row level security;
alter table public.turma_horarios enable row level security;
alter table public.matriculas enable row level security;

-- pessoas
create policy pessoas_ler on public.pessoas for select to authenticated
  using (public.pessoa_visivel(id));
create policy pessoas_inserir on public.pessoas for insert to authenticated
  with check (public.eh_gestao(escola_id));
create policy pessoas_atualizar on public.pessoas for update to authenticated
  using (public.eh_gestao(escola_id)) with check (public.eh_gestao(escola_id));
create policy pessoas_excluir on public.pessoas for delete to authenticated
  using (public.eh_gestao(escola_id));

-- responsaveis_alunos
create policy resp_ler on public.responsaveis_alunos for select to authenticated
  using (public.pessoa_visivel(aluno_id));
create policy resp_gerir on public.responsaveis_alunos for all to authenticated
  using (exists (select 1 from public.pessoas a where a.id = aluno_id and public.eh_gestao(a.escola_id)))
  with check (exists (select 1 from public.pessoas a where a.id = aluno_id and public.eh_gestao(a.escola_id)));

-- cursos: todos da escola leem; gestão altera
create policy cursos_ler on public.cursos for select to authenticated
  using (public.eh_admin_plataforma() or public.tem_perfil(escola_id));
create policy cursos_gerir on public.cursos for all to authenticated
  using (public.eh_gestao(escola_id)) with check (public.eh_gestao(escola_id));

-- turmas
create policy turmas_ler on public.turmas for select to authenticated
  using (public.turma_visivel(id));
create policy turmas_gerir on public.turmas for all to authenticated
  using (public.eh_gestao(escola_id)) with check (public.eh_gestao(escola_id));

-- horários
create policy horarios_ler on public.turma_horarios for select to authenticated
  using (public.turma_visivel(turma_id));
create policy horarios_gerir on public.turma_horarios for all to authenticated
  using (exists (select 1 from public.turmas t where t.id = turma_id and public.eh_gestao(t.escola_id)))
  with check (exists (select 1 from public.turmas t where t.id = turma_id and public.eh_gestao(t.escola_id)));

-- matrículas
create policy matriculas_ler on public.matriculas for select to authenticated
  using (public.eh_gestao(escola_id)
         or public.eh_professor_da_turma(turma_id)
         or aluno_id in (select public.meus_alunos()));
create policy matriculas_gerir on public.matriculas for all to authenticated
  using (public.eh_gestao(escola_id)) with check (public.eh_gestao(escola_id));

-- A gestão é checada direto na linha: um INSERT ... RETURNING ainda não enxerga a linha nova
-- dentro das funções de visibilidade (que consultam a tabela).
alter policy pessoas_ler on public.pessoas using (public.eh_gestao(escola_id) or public.pessoa_visivel(id));
alter policy turmas_ler on public.turmas using (public.eh_gestao(escola_id) or public.turma_visivel(id));
