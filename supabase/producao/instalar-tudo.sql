-- Conexões: instalação completa do banco (gerado por ferramentas/juntar-migracoes.py; não editar à mão)
-- Só para um projeto VAZIO. Se der erro, nada é gravado.
begin;
do $$ begin
  if to_regclass('public.contas') is not null then
    raise exception 'PROJETO ERRADO: este projeto já tem o banco do Conexões. Nada foi alterado. Abra o projeto Conexões Produção.';
  end if;
end $$;

-- ===== 20261218000001_esquema_inicial.sql =====
-- ============================================================
-- Conexões – Desenvolvendo Habilidades
-- Migração 1: esquema inicial, regras de segurança (RLS),
-- convites, auditoria e consentimento.
--
-- Rodar primeiro SOMENTE no projeto "Conexões Desenvolvimento".
-- Pode ser rodada mais de uma vez? NÃO: é a criação inicial.
--
-- Princípios:
--  • Nenhuma tabela é legível sem login (o papel anon não tem acesso).
--  • Ninguém pesquisa crianças: só vê quem tem vínculo ativo.
--  • Fotos e gravações NÃO sobem (recusadas pelo banco).
--  • Anotações do profissional são do profissional; os responsáveis
--    só veem as que ele marcar como compartilhadas.
--  • Administradores veem contas e auditoria, não os dados das crianças.
--  • IDs gerados no aparelho (UUID) tornam o envio repetido seguro.
-- ============================================================

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public;

-- ------------------------------------------------------------
-- Funções de apoio gerais
-- ------------------------------------------------------------

-- Recusa fotos, áudios e outros arquivos embutidos em JSON.
create or replace function private.sem_midia(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select v is null or (position('data:image' in v::text) = 0
                   and position('data:audio' in v::text) = 0
                   and position('data:video' in v::text) = 0
                   and position(';base64,' in v::text) = 0)
$$;

-- Atualiza atualizado_em e versao a cada alteração.
create or replace function private.marcar_alteracao() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  new.versao := coalesce(old.versao, 0) + 1;
  return new;
end $$;

-- ------------------------------------------------------------
-- Contas (uma por usuário do Supabase Auth)
-- ------------------------------------------------------------
create table public.contas (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '' check (char_length(nome) <= 80),
  papel text not null default 'responsavel' check (papel in ('responsavel', 'profissional')),
  registro_profissional text check (registro_profissional is null or char_length(registro_profissional) <= 40),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  versao integer not null default 1
);
comment on table public.contas is 'Uma linha por pessoa adulta com login. Papel escolhido no cadastro; administrador não é um papel escolhível.';

-- Administradores ficam fora da API (esquema private). Só entram por SQL.
create table private.administradores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

create or replace function private.e_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.administradores a where a.usuario_id = (select auth.uid()))
$$;

-- Cria a conta quando alguém se cadastra.
create or replace function private.nova_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p text := coalesce(new.raw_user_meta_data ->> 'papel', 'responsavel');
begin
  if p not in ('responsavel', 'profissional') then p := 'responsavel'; end if;
  insert into public.contas (id, nome, papel)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'nome', ''), 80), p)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger ao_cadastrar after insert on auth.users
  for each row execute function private.nova_conta();

create trigger contas_alteracao before update on public.contas
  for each row execute function private.marcar_alteracao();

-- ------------------------------------------------------------
-- Consentimentos (LGPD)
-- ------------------------------------------------------------
create table public.consentimentos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('termos_de_uso', 'politica_de_privacidade', 'dados_de_criancas_na_nuvem')),
  versao_documento text not null check (char_length(versao_documento) between 1 and 20),
  aceito_em timestamptz not null default now(),
  revogado_em timestamptz
);
create index on public.consentimentos (usuario_id, tipo);

create or replace function private.consentiu_dados_criancas() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.consentimentos c
                 where c.usuario_id = (select auth.uid())
                   and c.tipo = 'dados_de_criancas_na_nuvem' and c.revogado_em is null)
$$;

-- ------------------------------------------------------------
-- Crianças e vínculos
-- ------------------------------------------------------------
create table public.criancas (
  id uuid primary key,                              -- gerado no aparelho
  dados jsonb not null default '{}'::jsonb          -- perfil do jogo (nome, avatar, nível, metas...)
    check (private.sem_midia(dados) and pg_column_size(dados) <= 262144),
  criado_por uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  alterado_no_aparelho_em timestamptz,
  versao integer not null default 1,
  excluido_em timestamptz
);
comment on table public.criancas is 'Perfis de jogador. Sem login próprio: a criança joga no aparelho de um adulto.';

create table public.vinculos (
  crianca_id uuid not null references public.criancas (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  papel text not null check (papel in ('responsavel', 'profissional')),
  principal boolean not null default false,          -- quem criou ou recebeu a guarda do cadastro
  pode_ver_progresso boolean not null default true,
  pode_registrar boolean not null default false,     -- jogar com a criança e enviar respostas
  pode_editar boolean not null default false,        -- mudar configurações do perfil
  concedido_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  versao integer not null default 1,
  primary key (crianca_id, usuario_id)
);
create unique index vinculos_um_principal on public.vinculos (crianca_id) where principal;
create index on public.vinculos (usuario_id);
create trigger vinculos_alteracao before update on public.vinculos
  for each row execute function private.marcar_alteracao();

-- Funções de permissão (security definer: leem vínculos sem recursão de RLS).
create or replace function private.tem_vinculo(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vinculos v where v.crianca_id = c and v.usuario_id = (select auth.uid()))
$$;
-- Administra o cadastro: o principal e os responsáveis.
create or replace function private.administra(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vinculos v where v.crianca_id = c and v.usuario_id = (select auth.uid())
                 and (v.principal or v.papel = 'responsavel'))
$$;
create or replace function private.e_principal(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vinculos v where v.crianca_id = c and v.usuario_id = (select auth.uid()) and v.principal)
$$;
create or replace function private.pode_ver_progresso(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vinculos v where v.crianca_id = c and v.usuario_id = (select auth.uid())
                 and (v.principal or v.papel = 'responsavel' or v.pode_ver_progresso))
$$;
create or replace function private.pode_registrar(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vinculos v where v.crianca_id = c and v.usuario_id = (select auth.uid())
                 and (v.principal or v.papel = 'responsavel' or v.pode_registrar))
$$;
create or replace function private.pode_editar(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vinculos v where v.crianca_id = c and v.usuario_id = (select auth.uid())
                 and (v.principal or v.papel = 'responsavel' or v.pode_editar))
$$;

-- Quem cria o cadastro vira o vínculo principal, com o papel da sua conta.
create or replace function private.vinculo_do_criador() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p text;
begin
  select papel into p from public.contas where id = new.criado_por;
  insert into public.vinculos (crianca_id, usuario_id, papel, principal, pode_ver_progresso, pode_registrar, pode_editar, concedido_por)
  values (new.id, new.criado_por, coalesce(p, 'responsavel'), true, true, true, true, new.criado_por);
  insert into private.auditoria (usuario_id, acao, crianca_id) values (new.criado_por, 'crianca_cadastrada', new.id);
  return new;
end $$;

-- Campos que não podem mudar depois de criados.
create or replace function private.proteger_criancas() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- criado_por só pode virar nulo (quando a conta de quem criou é apagada).
  if new.id <> old.id or new.criado_em <> old.criado_em
     or (new.criado_por is distinct from old.criado_por and new.criado_por is not null) then
    raise exception 'Campos de identificação não podem ser alterados.';
  end if;
  return new;
end $$;

-- ------------------------------------------------------------
-- Auditoria (fora da API; leitura por função)
-- ------------------------------------------------------------
create table private.auditoria (
  id bigint generated always as identity primary key,
  ocorreu_em timestamptz not null default now(),
  usuario_id uuid,                 -- quem fez
  acao text not null,
  crianca_id uuid,                 -- sobre qual criança (sem FK: o registro sobrevive à exclusão)
  alvo_usuario_id uuid,            -- a quem afetou
  detalhes jsonb not null default '{}'::jsonb
);
create index on private.auditoria (crianca_id, ocorreu_em);

create trigger criancas_criador after insert on public.criancas
  for each row execute function private.vinculo_do_criador();
create trigger criancas_protecao before update on public.criancas
  for each row execute function private.proteger_criancas();
create trigger criancas_alteracao before update on public.criancas
  for each row execute function private.marcar_alteracao();

create or replace function private.registrar_exclusao_crianca() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.auditoria (usuario_id, acao, crianca_id) values ((select auth.uid()), 'crianca_excluida', old.id);
  return old;
end $$;
create trigger criancas_exclusao after delete on public.criancas
  for each row execute function private.registrar_exclusao_crianca();

-- ------------------------------------------------------------
-- Dados de jogo
-- ------------------------------------------------------------
create table public.sessoes (
  id uuid primary key,
  crianca_id uuid not null references public.criancas (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb check (private.sem_midia(dados) and pg_column_size(dados) <= 65536),
  iniciada_em timestamptz not null,
  registrado_por uuid default auth.uid() references auth.users (id) on delete set null,
  dispositivo_id text check (dispositivo_id is null or char_length(dispositivo_id) <= 64),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  alterado_no_aparelho_em timestamptz,
  versao integer not null default 1,
  excluido_em timestamptz
);
create index on public.sessoes (crianca_id, iniciada_em);
create trigger sessoes_alteracao before update on public.sessoes
  for each row execute function private.marcar_alteracao();

create table public.tentativas (
  id uuid primary key,                               -- gerado no aparelho: reenvio não duplica
  crianca_id uuid not null references public.criancas (id) on delete cascade,
  sessao_id uuid,
  ocorreu_em timestamptz not null,
  dados jsonb not null check (private.sem_midia(dados) and pg_column_size(dados) <= 16384),
  registrado_por uuid default auth.uid() references auth.users (id) on delete set null,
  dispositivo_id text check (dispositivo_id is null or char_length(dispositivo_id) <= 64),
  recebido_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index on public.tentativas (crianca_id, ocorreu_em);
create index on public.tentativas (crianca_id, recebido_em);

-- Chaves extras do perfil marcadas "nuvem" no Esquema do app.
create table public.dados_crianca (
  crianca_id uuid not null references public.criancas (id) on delete cascade,
  chave text not null check (chave in ('aac', 'agenda', 'agendaDone', 'diary', 'hints', 'realm', 'vm', 'calm')),
  valor jsonb check (private.sem_midia(valor) and pg_column_size(valor) <= 524288),
  atualizado_por uuid default auth.uid() references auth.users (id) on delete set null,
  dispositivo_id text check (dispositivo_id is null or char_length(dispositivo_id) <= 64),
  atualizado_em timestamptz not null default now(),
  alterado_no_aparelho_em timestamptz,
  versao integer not null default 1,
  primary key (crianca_id, chave)
);
create trigger dados_crianca_alteracao before update on public.dados_crianca
  for each row execute function private.marcar_alteracao();

-- Quem altera passa a constar como autor da última alteração.
create or replace function private.autor_da_alteracao() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_por := (select auth.uid());
  return new;
end $$;
create trigger dados_crianca_autor before update on public.dados_crianca
  for each row execute function private.autor_da_alteracao();

-- Anotações do profissional (chaves 'pro' e 'pro-sessoes' do app).
create table public.anotacoes_profissionais (
  id uuid primary key,
  crianca_id uuid not null references public.criancas (id) on delete cascade,
  autor_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('atendimento', 'sessao', 'nota')),
  dados jsonb not null check (private.sem_midia(dados) and pg_column_size(dados) <= 262144),
  compartilhada boolean not null default false,      -- o autor autoriza os responsáveis a ver
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  alterado_no_aparelho_em timestamptz,
  versao integer not null default 1,
  excluido_em timestamptz
);
create index on public.anotacoes_profissionais (crianca_id, autor_id);
create trigger anotacoes_alteracao before update on public.anotacoes_profissionais
  for each row execute function private.marcar_alteracao();

create or replace function private.proteger_dono() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- registrado_por só pode virar nulo (quando a conta de quem registrou é apagada).
  if to_jsonb(new) ->> 'crianca_id' is distinct from to_jsonb(old) ->> 'crianca_id'
     or to_jsonb(new) ->> 'autor_id' is distinct from to_jsonb(old) ->> 'autor_id'
     or (to_jsonb(new) ->> 'registrado_por' is distinct from to_jsonb(old) ->> 'registrado_por'
         and to_jsonb(new) ->> 'registrado_por' is not null) then
    raise exception 'Dono do registro não pode ser alterado.';
  end if;
  return new;
end $$;
create trigger sessoes_dono before update on public.sessoes for each row execute function private.proteger_dono();
create trigger tentativas_dono before update on public.tentativas for each row execute function private.proteger_dono();
create trigger dados_crianca_dono before update on public.dados_crianca for each row execute function private.proteger_dono();
create trigger anotacoes_dono before update on public.anotacoes_profissionais for each row execute function private.proteger_dono();

-- ------------------------------------------------------------
-- Convites (o código só aparece uma vez; o banco guarda o hash)
-- ------------------------------------------------------------
create table public.convites (
  id uuid primary key default gen_random_uuid(),
  crianca_id uuid not null references public.criancas (id) on delete cascade,
  codigo_hash text not null unique,
  papel text not null check (papel in ('responsavel', 'profissional')),
  pode_ver_progresso boolean not null default true,
  pode_registrar boolean not null default false,
  pode_editar boolean not null default false,
  criado_por uuid not null references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '7 days',
  usado_por uuid references auth.users (id) on delete set null,
  usado_em timestamptz,
  revogado_em timestamptz
);
create index on public.convites (crianca_id);

create table private.tentativas_convite (
  usuario_id uuid not null,
  ocorreu_em timestamptz not null default now()
);
create index on private.tentativas_convite (usuario_id, ocorreu_em);

-- ------------------------------------------------------------
-- RLS: liga em todas as tabelas da API
-- ------------------------------------------------------------
alter table public.contas enable row level security;
alter table public.consentimentos enable row level security;
alter table public.criancas enable row level security;
alter table public.vinculos enable row level security;
alter table public.sessoes enable row level security;
alter table public.tentativas enable row level security;
alter table public.dados_crianca enable row level security;
alter table public.anotacoes_profissionais enable row level security;
alter table public.convites enable row level security;

-- Contas: cada um vê e edita a sua; vê o nome de quem tem vínculo com as mesmas crianças.
create policy contas_ver on public.contas for select to authenticated using (
  id = (select auth.uid())
  or (select private.e_admin())
  or exists (select 1 from public.vinculos v where v.usuario_id = contas.id and (select private.tem_vinculo(v.crianca_id)))
);
create policy contas_editar on public.contas for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Consentimentos: só os próprios; inserir e revogar.
create policy consent_ver on public.consentimentos for select to authenticated using (usuario_id = (select auth.uid()));
create policy consent_criar on public.consentimentos for insert to authenticated with check (usuario_id = (select auth.uid()) and revogado_em is null);
create policy consent_revogar on public.consentimentos for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Crianças
create policy criancas_ver on public.criancas for select to authenticated
  -- A segunda condição só vale no instante do cadastro (antes de o vínculo principal existir),
  -- para que "inserir e devolver a linha" funcione.
  using ((select private.tem_vinculo(id))
         or (criado_por = (select auth.uid()) and not exists (select 1 from public.vinculos v where v.crianca_id = criancas.id)));
create policy criancas_criar on public.criancas for insert to authenticated
  with check (criado_por = (select auth.uid()) and (select private.consentiu_dados_criancas()));
create policy criancas_editar on public.criancas for update to authenticated
  using ((select private.pode_editar(id))) with check ((select private.pode_editar(id)));
create policy criancas_excluir on public.criancas for delete to authenticated
  using ((select private.e_principal(id)));

-- Vínculos: só leitura direta; mudanças pelas funções abaixo.
create policy vinculos_ver on public.vinculos for select to authenticated
  using (usuario_id = (select auth.uid()) or (select private.tem_vinculo(crianca_id)));

-- Sessões e tentativas
create policy sessoes_ver on public.sessoes for select to authenticated using ((select private.pode_ver_progresso(crianca_id)));
create policy sessoes_criar on public.sessoes for insert to authenticated
  with check (registrado_por = (select auth.uid()) and (select private.pode_registrar(crianca_id)));
create policy sessoes_editar on public.sessoes for update to authenticated
  using ((select private.pode_registrar(crianca_id))) with check ((select private.pode_registrar(crianca_id)));
create policy sessoes_excluir on public.sessoes for delete to authenticated using ((select private.administra(crianca_id)));

create policy tentativas_ver on public.tentativas for select to authenticated using ((select private.pode_ver_progresso(crianca_id)));
create policy tentativas_criar on public.tentativas for insert to authenticated
  with check (registrado_por = (select auth.uid()) and (select private.pode_registrar(crianca_id)));
create policy tentativas_marcar_excluida on public.tentativas for update to authenticated
  using ((select private.administra(crianca_id))) with check ((select private.administra(crianca_id)));
create policy tentativas_excluir on public.tentativas for delete to authenticated using ((select private.administra(crianca_id)));

-- Dados extras do perfil: ver junto com o perfil; mudar com permissão de editar ou registrar
-- (o jogo grava agenda feita, diário e dicas durante a partida).
create policy dados_ver on public.dados_crianca for select to authenticated using ((select private.tem_vinculo(crianca_id)));
create policy dados_criar on public.dados_crianca for insert to authenticated
  with check (atualizado_por = (select auth.uid()) and ((select private.pode_editar(crianca_id)) or (select private.pode_registrar(crianca_id))));
create policy dados_editar on public.dados_crianca for update to authenticated
  using ((select private.pode_editar(crianca_id)) or (select private.pode_registrar(crianca_id)))
  with check ((select private.pode_editar(crianca_id)) or (select private.pode_registrar(crianca_id)));
create policy dados_excluir on public.dados_crianca for delete to authenticated using ((select private.administra(crianca_id)));

-- Anotações: o autor sempre vê as suas (são registros dele); os outros vinculados
-- só veem as compartilhadas. Criar exige vínculo ativo.
create policy anot_ver on public.anotacoes_profissionais for select to authenticated using (
  autor_id = (select auth.uid())
  or (compartilhada and (select private.tem_vinculo(crianca_id)))
);
create policy anot_criar on public.anotacoes_profissionais for insert to authenticated
  with check (autor_id = (select auth.uid()) and (select private.tem_vinculo(crianca_id)));
create policy anot_editar on public.anotacoes_profissionais for update to authenticated
  using (autor_id = (select auth.uid())) with check (autor_id = (select auth.uid()));
create policy anot_excluir on public.anotacoes_profissionais for delete to authenticated
  using (autor_id = (select auth.uid()));

-- Convites: quem administra a criança vê os convites (sem o hash). Criar/revogar/aceitar por função.
create policy convites_ver on public.convites for select to authenticated using ((select private.administra(crianca_id)));

-- ------------------------------------------------------------
-- Permissões de acesso (defesa em profundidade, além do RLS)
-- ------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;

grant select, update (nome, papel, registro_profissional) on public.contas to authenticated;
grant select, insert on public.consentimentos to authenticated;
grant update (revogado_em) on public.consentimentos to authenticated;
grant select, insert, delete on public.criancas to authenticated;
grant update (dados, alterado_no_aparelho_em, excluido_em) on public.criancas to authenticated;
grant select on public.vinculos to authenticated;
grant select, insert, delete on public.sessoes to authenticated;
grant update (dados, alterado_no_aparelho_em, excluido_em, dispositivo_id) on public.sessoes to authenticated;
grant select, insert, delete on public.tentativas to authenticated;
grant update (excluido_em) on public.tentativas to authenticated;
grant select, insert, delete on public.dados_crianca to authenticated;
grant update (valor, alterado_no_aparelho_em, dispositivo_id) on public.dados_crianca to authenticated;
grant select, insert, delete on public.anotacoes_profissionais to authenticated;
grant update (dados, tipo, compartilhada, alterado_no_aparelho_em, excluido_em) on public.anotacoes_profissionais to authenticated;
grant select (id, crianca_id, papel, pode_ver_progresso, pode_registrar, pode_editar, criado_por, criado_em, expira_em, usado_por, usado_em, revogado_em)
  on public.convites to authenticated;

grant usage on schema private to authenticated;
revoke all on all tables in schema private from anon, authenticated, public;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.sem_midia(jsonb), private.e_admin(), private.consentiu_dados_criancas(),
  private.tem_vinculo(uuid), private.administra(uuid), private.e_principal(uuid),
  private.pode_ver_progresso(uuid), private.pode_registrar(uuid), private.pode_editar(uuid)
  to authenticated;

-- ------------------------------------------------------------
-- Funções da API (chamadas pelo app com supabase.rpc)
-- ------------------------------------------------------------
create or replace function public.criar_convite(
  p_crianca uuid, p_papel text,
  p_ver boolean default true, p_registrar boolean default false, p_editar boolean default false,
  p_dias integer default 7
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea; cod text := ''; i int;
begin
  if (select auth.uid()) is null then raise exception 'Faça login.'; end if;
  if not private.administra(p_crianca) then raise exception 'Sem permissão para convidar.'; end if;
  if p_papel not in ('responsavel', 'profissional') then raise exception 'Papel inválido.'; end if;
  if p_dias < 1 or p_dias > 30 then raise exception 'Validade entre 1 e 30 dias.'; end if;
  if (select count(*) from public.convites c where c.crianca_id = p_crianca and c.usado_em is null
        and c.revogado_em is null and c.expira_em > now()) >= 10 then
    raise exception 'Limite de 10 convites abertos para esta criança.';
  end if;
  b := extensions.gen_random_bytes(10);
  for i in 0..9 loop cod := cod || substr(alfabeto, (get_byte(b, i) % 31) + 1, 1); end loop;
  insert into public.convites (crianca_id, codigo_hash, papel, pode_ver_progresso, pode_registrar, pode_editar, criado_por, expira_em)
  values (p_crianca, encode(extensions.digest(cod, 'sha256'), 'hex'), p_papel,
          case when p_papel = 'responsavel' then true else p_ver end,
          case when p_papel = 'responsavel' then true else p_registrar end,
          case when p_papel = 'responsavel' then true else p_editar end,
          (select auth.uid()), now() + make_interval(days => p_dias));
  insert into private.auditoria (usuario_id, acao, crianca_id, detalhes)
  values ((select auth.uid()), 'convite_criado', p_crianca, jsonb_build_object('papel', p_papel));
  return substr(cod, 1, 5) || '-' || substr(cod, 6, 5);
end $$;

-- Devolve o id da criança, ou null se o código for inválido ou estiver vencido.
-- (Não usa erro para código inválido: o erro desfaria o registro da tentativa,
--  e o limite de 10 tentativas por hora deixaria de funcionar.)
create or replace function public.aceitar_convite(p_codigo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := (select auth.uid());
  cod text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  c public.convites;
begin
  if eu is null then raise exception 'Faça login.'; end if;
  if (select count(*) from private.tentativas_convite t where t.usuario_id = eu and t.ocorreu_em > now() - interval '1 hour') >= 10 then
    raise exception 'Muitas tentativas. Tente de novo em uma hora.';
  end if;
  select * into c from public.convites
   where codigo_hash = encode(extensions.digest(cod, 'sha256'), 'hex')
     and usado_em is null and revogado_em is null and expira_em > now()
   for update;
  if not found then
    insert into private.tentativas_convite (usuario_id) values (eu);
    return null;
  end if;
  if exists (select 1 from public.vinculos v where v.crianca_id = c.crianca_id and v.usuario_id = eu) then
    raise exception 'Você já tem acesso a esta criança.';
  end if;
  insert into public.vinculos (crianca_id, usuario_id, papel, principal, pode_ver_progresso, pode_registrar, pode_editar, concedido_por)
  values (c.crianca_id, eu, c.papel, false, c.pode_ver_progresso, c.pode_registrar, c.pode_editar, c.criado_por);
  update public.convites set usado_por = eu, usado_em = now() where id = c.id;
  insert into private.auditoria (usuario_id, acao, crianca_id, alvo_usuario_id, detalhes)
  values (eu, 'convite_aceito', c.crianca_id, eu, jsonb_build_object('papel', c.papel, 'convidado_por', c.criado_por));
  return c.crianca_id;
end $$;

create or replace function public.revogar_convite(p_convite uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select crianca_id into c from public.convites where id = p_convite;
  if c is null or not private.administra(c) then raise exception 'Sem permissão.'; end if;
  update public.convites set revogado_em = now() where id = p_convite and usado_em is null and revogado_em is null;
  insert into private.auditoria (usuario_id, acao, crianca_id) values ((select auth.uid()), 'convite_revogado', c);
end $$;

-- Encerra um vínculo: quem administra encerra o de outra pessoa; qualquer um encerra o seu.
-- O vínculo principal não é encerrado aqui (transfira antes ou exclua o cadastro).
create or replace function public.encerrar_vinculo(p_crianca uuid, p_usuario uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); alvo public.vinculos;
begin
  select * into alvo from public.vinculos where crianca_id = p_crianca and usuario_id = p_usuario;
  if not found then raise exception 'Vínculo não encontrado.'; end if;
  if alvo.principal then raise exception 'Transfira o cadastro antes de sair.'; end if;
  if p_usuario <> eu and not private.administra(p_crianca) then raise exception 'Sem permissão.'; end if;
  delete from public.vinculos where crianca_id = p_crianca and usuario_id = p_usuario;
  insert into private.auditoria (usuario_id, acao, crianca_id, alvo_usuario_id)
  values (eu, 'vinculo_encerrado', p_crianca, p_usuario);
end $$;

create or replace function public.alterar_permissoes(p_crianca uuid, p_usuario uuid,
  p_ver boolean, p_registrar boolean, p_editar boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.administra(p_crianca) then raise exception 'Sem permissão.'; end if;
  update public.vinculos set pode_ver_progresso = p_ver, pode_registrar = p_registrar, pode_editar = p_editar
   where crianca_id = p_crianca and usuario_id = p_usuario and papel = 'profissional' and not principal;
  if not found then raise exception 'Só é possível ajustar permissões de profissionais convidados.'; end if;
  insert into private.auditoria (usuario_id, acao, crianca_id, alvo_usuario_id, detalhes)
  values ((select auth.uid()), 'permissoes_alteradas', p_crianca, p_usuario,
          jsonb_build_object('ver', p_ver, 'registrar', p_registrar, 'editar', p_editar));
end $$;

-- Passa o cadastro para outro responsável já vinculado.
create or replace function public.transferir_cadastro(p_crianca uuid, p_novo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if not private.e_principal(p_crianca) then raise exception 'Só quem tem o cadastro pode transferir.'; end if;
  if not exists (select 1 from public.vinculos where crianca_id = p_crianca and usuario_id = p_novo and papel = 'responsavel') then
    raise exception 'Convide a pessoa como responsável antes de transferir.';
  end if;
  update public.vinculos set principal = false where crianca_id = p_crianca and usuario_id = eu;
  update public.vinculos set principal = true, pode_ver_progresso = true, pode_registrar = true, pode_editar = true
   where crianca_id = p_crianca and usuario_id = p_novo;
  insert into private.auditoria (usuario_id, acao, crianca_id, alvo_usuario_id)
  values (eu, 'cadastro_transferido', p_crianca, p_novo);
end $$;

-- Histórico de acesso de uma criança (transparência para quem administra; tudo para admin).
create or replace function public.historico_de_acesso(p_crianca uuid)
returns table (ocorreu_em timestamptz, acao text, usuario_id uuid, alvo_usuario_id uuid, detalhes jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.administra(p_crianca) or private.e_admin()) then raise exception 'Sem permissão.'; end if;
  return query select a.ocorreu_em, a.acao, a.usuario_id, a.alvo_usuario_id, a.detalhes
    from private.auditoria a where a.crianca_id = p_crianca order by a.ocorreu_em desc limit 500;
end $$;

-- Ao apagar uma conta: o cadastro passa para outro responsável; sem ninguém, a criança é excluída.
create or replace function private.ao_apagar_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; novo uuid;
begin
  for r in select crianca_id from public.vinculos where usuario_id = old.id and principal loop
    select usuario_id into novo from public.vinculos
     where crianca_id = r.crianca_id and usuario_id <> old.id and papel = 'responsavel'
     order by criado_em limit 1;
    if novo is null then
      delete from public.criancas where id = r.crianca_id;
    else
      delete from public.vinculos where crianca_id = r.crianca_id and usuario_id = old.id;
      update public.vinculos set principal = true, pode_ver_progresso = true, pode_registrar = true, pode_editar = true
       where crianca_id = r.crianca_id and usuario_id = novo;
      insert into private.auditoria (usuario_id, acao, crianca_id, alvo_usuario_id)
      values (old.id, 'cadastro_transferido_por_exclusao_de_conta', r.crianca_id, novo);
    end if;
  end loop;
  return old;
end $$;
create trigger antes_de_apagar_usuario before delete on auth.users
  for each row execute function private.ao_apagar_usuario();

revoke execute on function public.criar_convite(uuid, text, boolean, boolean, boolean, integer),
  public.aceitar_convite(text), public.revogar_convite(uuid), public.encerrar_vinculo(uuid, uuid),
  public.alterar_permissoes(uuid, uuid, boolean, boolean, boolean), public.transferir_cadastro(uuid, uuid),
  public.historico_de_acesso(uuid) from public, anon;
grant execute on function public.criar_convite(uuid, text, boolean, boolean, boolean, integer),
  public.aceitar_convite(text), public.revogar_convite(uuid), public.encerrar_vinculo(uuid, uuid),
  public.alterar_permissoes(uuid, uuid, boolean, boolean, boolean), public.transferir_cadastro(uuid, uuid),
  public.historico_de_acesso(uuid) to authenticated;

-- Funções internas: ninguém além do próprio banco executa, exceto as de permissão acima.
revoke execute on function private.nova_conta(), private.vinculo_do_criador(), private.registrar_exclusao_crianca(),
  private.ao_apagar_usuario(), private.marcar_alteracao(), private.autor_da_alteracao(),
  private.proteger_criancas(), private.proteger_dono() from public, anon, authenticated;

-- ===== 20261219000001_assinaturas.sql =====
-- ============================================================
-- Conexões – Migração 2: planos, assinaturas e limites
--
-- Decisões (18/12/2026):
--  • Paga quem é dono do cadastro da criança. Convidado não paga.
--  • Família: até 2 crianças. Profissional: até 20. Clínica: até 150
--    (a equipe do plano Clínica entra numa migração futura).
--  • Teste grátis de 5 dias, com cartão (no checkout do Asaas).
--  • Atraso no pagamento: 7 dias de tolerância.
--  • Nada é apagado quando a assinatura vence.
--
-- Só o servidor (funções do Supabase com a chave secreta) grava em
-- "assinaturas". O app apenas lê a própria linha.
-- ============================================================

-- ------------------------------------------------------------
-- Planos
-- ------------------------------------------------------------
create table public.planos (
  codigo text primary key check (codigo in ('familia', 'profissional', 'clinica')),
  nome text not null,
  preco_mensal numeric(10, 2) not null check (preco_mensal >= 0),
  preco_anual numeric(10, 2) not null check (preco_anual >= 0),
  limite_criancas integer not null check (limite_criancas > 0),
  limite_responsaveis_convidados integer not null,   -- por criança
  limite_profissionais_convidados integer not null,  -- por criança
  disponivel boolean not null default true,          -- aparece para contratar
  ordem integer not null default 0
);
insert into public.planos (codigo, nome, preco_mensal, preco_anual, limite_criancas, limite_responsaveis_convidados, limite_profissionais_convidados, disponivel, ordem) values
  ('familia', 'Família', 24.90, 249.00, 2, 3, 3, true, 1),
  ('profissional', 'Profissional', 69.90, 699.00, 20, 3, 2, true, 2),
  ('clinica', 'Clínica', 199.90, 1999.00, 150, 3, 2, false, 3);

alter table public.planos enable row level security;
create policy planos_ver on public.planos for select to anon, authenticated using (true);

-- ------------------------------------------------------------
-- Assinaturas (uma por conta)
-- ------------------------------------------------------------
create table public.assinaturas (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  plano text references public.planos (codigo),
  ciclo text check (ciclo in ('mensal', 'anual')),
  -- aguardando: checkout criado, cartão ainda não informado
  -- teste: cartão informado, dentro dos 5 dias grátis
  -- ativa: pagamento confirmado
  -- atrasada: cobrança não paga (7 dias de tolerância)
  -- cancelada: cancelada pela pessoa (vale até o fim do período pago)
  -- encerrada: sem acesso (cancelada e vencida, ou atraso além da tolerância)
  -- cortesia: liberada sem cobrança (decisão do administrador)
  status text not null default 'aguardando'
    check (status in ('aguardando', 'teste', 'ativa', 'atrasada', 'cancelada', 'encerrada', 'cortesia')),
  teste_usado boolean not null default false,       -- o teste grátis vale uma vez por conta
  teste_ate timestamptz,
  periodo_fim timestamptz,                           -- até quando o acesso está pago (ou o teste)
  atrasada_desde timestamptz,
  cancelada_em timestamptz,
  primeira_cobranca_em timestamptz,                  -- para o direito de arrependimento (7 dias)
  asaas_cliente text,
  asaas_assinatura text,
  asaas_checkout text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on public.assinaturas (asaas_assinatura);
create index on public.assinaturas (asaas_checkout);
alter table public.assinaturas enable row level security;
create policy assinaturas_ver on public.assinaturas for select to authenticated using (usuario_id = (select auth.uid()));

-- Eventos recebidos do Asaas (idempotência e auditoria). Fora da API.
create table private.eventos_asaas (
  id text primary key,
  tipo text not null,
  recebido_em timestamptz not null default now(),
  usuario_id uuid,
  payload jsonb not null
);

-- ------------------------------------------------------------
-- Regras
-- ------------------------------------------------------------

-- Plano que dá acesso agora (null = sem acesso pago).
create or replace function private.plano_vigente(u uuid default null) returns text
language sql stable security definer set search_path = '' as $$
  select a.plano from public.assinaturas a
   where a.usuario_id = coalesce(u, (select auth.uid()))
     and a.plano is not null
     and (
       a.status = 'cortesia'
       or (a.status in ('teste', 'ativa') and (a.periodo_fim is null or a.periodo_fim > now() - interval '7 days'))
       or (a.status = 'atrasada' and coalesce(a.atrasada_desde, a.periodo_fim, now()) > now() - interval '7 days')
       or (a.status = 'cancelada' and a.periodo_fim > now())
     )
$$;

-- Crianças em que a conta é dona do cadastro.
create or replace function private.criancas_no_cadastro(u uuid default null) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.vinculos v
   where v.usuario_id = coalesce(u, (select auth.uid())) and v.principal
$$;

create or replace function private.pode_cadastrar_crianca() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.criancas_no_cadastro() < p.limite_criancas
                     from public.planos p where p.codigo = private.plano_vigente()), false)
$$;

-- Cadastrar criança na nuvem passa a exigir plano vigente e vaga no limite.
drop policy criancas_criar on public.criancas;
create policy criancas_criar on public.criancas for insert to authenticated
  with check (criado_por = (select auth.uid())
              and (select private.consentiu_dados_criancas())
              and (select private.pode_cadastrar_crianca()));

-- Resumo para o app: plano, situação e uso.
create or replace function public.minha_assinatura()
returns table (plano text, nome_plano text, ciclo text, status text, acesso boolean, teste_usado boolean,
               teste_ate timestamptz, periodo_fim timestamptz, cancelada_em timestamptz,
               criancas_no_cadastro integer, limite_criancas integer, convidado_em integer)
language sql stable security definer set search_path = '' as $$
  select a.plano, p.nome, a.ciclo, coalesce(a.status, 'sem_assinatura'),
         private.plano_vigente() is not null, coalesce(a.teste_usado, false),
         a.teste_ate, a.periodo_fim, a.cancelada_em,
         private.criancas_no_cadastro(), p.limite_criancas,
         (select count(*)::int from public.vinculos v where v.usuario_id = (select auth.uid()) and not v.principal)
    from (select (select auth.uid()) as u) eu
    left join public.assinaturas a on a.usuario_id = eu.u
    left join public.planos p on p.codigo = a.plano
$$;

-- Convites: exige plano vigente de quem convida e respeita os limites por criança.
create or replace function public.criar_convite(
  p_crianca uuid, p_papel text,
  p_ver boolean default true, p_registrar boolean default false, p_editar boolean default false,
  p_dias integer default 7
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea; cod text := ''; i int; pl public.planos; ocupados int; dono uuid; lim int;
begin
  if (select auth.uid()) is null then raise exception 'Faça login.'; end if;
  if not private.administra(p_crianca) then raise exception 'Sem permissão para convidar.'; end if;
  if p_papel not in ('responsavel', 'profissional') then raise exception 'Papel inválido.'; end if;
  if p_dias < 1 or p_dias > 30 then raise exception 'Validade entre 1 e 30 dias.'; end if;
  -- os limites são os do plano do dono do cadastro
  select usuario_id into dono from public.vinculos where crianca_id = p_crianca and principal;
  select * into pl from public.planos where codigo = private.plano_vigente(dono);
  if pl.codigo is null then raise exception 'Convites precisam de uma assinatura ativa do dono do cadastro.'; end if;
  select count(*) into ocupados from (
    select 1 from public.vinculos v where v.crianca_id = p_crianca and v.papel = p_papel and not v.principal
    union all
    select 1 from public.convites c where c.crianca_id = p_crianca and c.papel = p_papel
       and c.usado_em is null and c.revogado_em is null and c.expira_em > now()) x;
  lim := case when p_papel = 'profissional' then pl.limite_profissionais_convidados else pl.limite_responsaveis_convidados end;
  if ocupados >= lim then
    raise exception 'O plano % permite até % % por criança (contando convites em aberto).', pl.nome, lim,
      (case when p_papel = 'profissional' then 'profissionais convidados' else 'responsáveis convidados' end);
  end if;
  if (select count(*) from public.convites c where c.crianca_id = p_crianca and c.usado_em is null
        and c.revogado_em is null and c.expira_em > now()) >= 10 then
    raise exception 'Limite de 10 convites abertos para esta criança.';
  end if;
  b := extensions.gen_random_bytes(10);
  for i in 0..9 loop cod := cod || substr(alfabeto, (get_byte(b, i) % 31) + 1, 1); end loop;
  insert into public.convites (crianca_id, codigo_hash, papel, pode_ver_progresso, pode_registrar, pode_editar, criado_por, expira_em)
  values (p_crianca, encode(extensions.digest(cod, 'sha256'), 'hex'), p_papel,
          case when p_papel = 'responsavel' then true else p_ver end,
          case when p_papel = 'responsavel' then true else p_registrar end,
          case when p_papel = 'responsavel' then true else p_editar end,
          (select auth.uid()), now() + make_interval(days => p_dias));
  insert into private.auditoria (usuario_id, acao, crianca_id, detalhes)
  values ((select auth.uid()), 'convite_criado', p_crianca, jsonb_build_object('papel', p_papel));
  return substr(cod, 1, 5) || '-' || substr(cod, 6, 5);
end $$;

-- Quem já fez o teste não ganha outro: ao apagar e recriar a conta com o mesmo e-mail,
-- o servidor confere pelo e-mail (guardado só como hash).
create table private.testes_usados (
  email_hash text primary key,
  usado_em timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Permissões
-- ------------------------------------------------------------
revoke all on public.planos, public.assinaturas from anon, authenticated;
grant select on public.planos to anon, authenticated;
grant select on public.assinaturas to authenticated;
revoke all on private.eventos_asaas, private.testes_usados from anon, authenticated, public;
revoke execute on function public.minha_assinatura() from public, anon;
grant execute on function public.minha_assinatura() to authenticated;
revoke execute on function private.plano_vigente(uuid), private.criancas_no_cadastro(uuid), private.pode_cadastrar_crianca() from public, anon;
grant execute on function private.plano_vigente(uuid), private.criancas_no_cadastro(uuid), private.pode_cadastrar_crianca() to authenticated;
revoke execute on function public.criar_convite(uuid, text, boolean, boolean, boolean, integer) from public, anon;
grant execute on function public.criar_convite(uuid, text, boolean, boolean, boolean, integer) to authenticated;

-- ------------------------------------------------------------
-- Funções do servidor (só a chave secreta, nas funções do Supabase, chama)
-- ------------------------------------------------------------

-- O teste grátis está disponível para esta conta e este e-mail?
create or replace function public.asaas_pode_testar(p_usuario uuid, p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not coalesce((select teste_usado from public.assinaturas where usuario_id = p_usuario), false)
     and not exists (select 1 from private.testes_usados
                      where email_hash = encode(extensions.digest(lower(trim(p_email)), 'sha256'), 'hex'))
$$;

-- Registra o checkout criado no Asaas (antes de a pessoa pagar).
create or replace function public.asaas_checkout_criado(p_usuario uuid, p_plano text, p_ciclo text,
  p_checkout text, p_teste_ate timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.planos where codigo = p_plano and disponivel) then raise exception 'Plano indisponível.'; end if;
  insert into public.assinaturas as a (usuario_id, plano, ciclo, status, asaas_checkout, teste_ate)
  values (p_usuario, p_plano, p_ciclo, 'aguardando', p_checkout, p_teste_ate)
  on conflict (usuario_id) do update
    set plano = case when a.status in ('teste', 'ativa', 'atrasada', 'cortesia') then a.plano else excluded.plano end,
        ciclo = case when a.status in ('teste', 'ativa', 'atrasada', 'cortesia') then a.ciclo else excluded.ciclo end,
        status = case when a.status in ('teste', 'ativa', 'atrasada', 'cortesia') then a.status else 'aguardando' end,
        asaas_checkout = excluded.asaas_checkout,
        teste_ate = excluded.teste_ate,
        atualizado_em = now();
end $$;

-- Processa um aviso (webhook) do Asaas. Devolve o que foi feito, para o registro.
create or replace function public.asaas_processar_evento(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ev text := p ->> 'event';
  eid text := coalesce(p ->> 'id', md5(p::text));
  pay jsonb := p -> 'payment';
  sub_id text := coalesce(p -> 'payment' ->> 'subscription', p -> 'subscription' ->> 'id');
  cli text := coalesce(p -> 'payment' ->> 'customer', p -> 'subscription' ->> 'customer', p -> 'checkout' ->> 'customer');
  a public.assinaturas;
  ciclo_int interval;
  venc timestamptz;
begin
  -- idempotência: o mesmo aviso só conta uma vez
  insert into private.eventos_asaas (id, tipo, payload) values (eid, coalesce(ev, '?'), p) on conflict (id) do nothing;
  if not found then return 'repetido'; end if;

  -- de quem é? pela assinatura do Asaas, pelo checkout ou pela referência (= id da conta)
  select * into a from public.assinaturas where sub_id is not null and asaas_assinatura = sub_id;
  if a.usuario_id is null then
    select * into a from public.assinaturas x where x.asaas_checkout is not null and position(x.asaas_checkout in p::text) > 0 limit 1;
  end if;
  if a.usuario_id is null then
    select * into a from public.assinaturas x
     where x.usuario_id::text in (p -> 'payment' ->> 'externalReference', p -> 'subscription' ->> 'externalReference', p -> 'checkout' ->> 'externalReference');
  end if;
  -- último recurso: o e-mail do cliente no Asaas (a função do servidor acrescenta "customer_email")
  if a.usuario_id is null and p ? 'customer_email' then
    select x.* into a from public.assinaturas x join auth.users u on u.id = x.usuario_id
     where lower(u.email) = lower(trim(p ->> 'customer_email')) limit 1;
  end if;
  if a.usuario_id is null then return 'sem_conta'; end if;  -- o aviso fica guardado para conferência
  update private.eventos_asaas set usuario_id = a.usuario_id where id = eid;
  if sub_id is not null and a.asaas_assinatura is null then
    update public.assinaturas set asaas_assinatura = sub_id where usuario_id = a.usuario_id;
  end if;
  if cli is not null and a.asaas_cliente is null then
    update public.assinaturas set asaas_cliente = cli where usuario_id = a.usuario_id;
  end if;
  ciclo_int := case when a.ciclo = 'anual' then interval '1 year' else interval '1 month' end;

  if ev = 'CHECKOUT_PAID' then
    -- cartão informado no checkout: começa o teste (se houver) e o teste fica marcado como usado
    update public.assinaturas set
      status = case when a.teste_ate is not null and a.teste_ate > now() then 'teste' else a.status end,
      periodo_fim = case when a.teste_ate is not null and a.teste_ate > now() then a.teste_ate else a.periodo_fim end,
      teste_usado = teste_usado or (a.teste_ate is not null and a.teste_ate > now()),
      atualizado_em = now()
     where usuario_id = a.usuario_id;
    if a.teste_ate is not null and a.teste_ate > now() then
      insert into private.testes_usados (email_hash)
      select encode(extensions.digest(lower(trim(u.email)), 'sha256'), 'hex') from auth.users u where u.id = a.usuario_id
      on conflict do nothing;
    end if;
    return 'checkout_pago';
  elsif ev in ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED') then
    venc := coalesce((pay ->> 'dueDate')::date::timestamptz, now());
    update public.assinaturas set
      status = 'ativa',
      periodo_fim = greatest(coalesce(periodo_fim, now()), venc + ciclo_int),
      atrasada_desde = null,
      primeira_cobranca_em = coalesce(primeira_cobranca_em, now()),
      atualizado_em = now()
     where usuario_id = a.usuario_id;
    return 'pagamento_confirmado';
  elsif ev = 'PAYMENT_OVERDUE' then
    update public.assinaturas set status = 'atrasada', atrasada_desde = coalesce(atrasada_desde, now()), atualizado_em = now()
     where usuario_id = a.usuario_id and status <> 'cortesia';
    return 'pagamento_atrasado';
  elsif ev in ('PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED') then
    update public.assinaturas set status = 'encerrada', periodo_fim = now(), atualizado_em = now()
     where usuario_id = a.usuario_id and status <> 'cortesia';
    return 'pagamento_devolvido';
  elsif ev in ('SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED') then
    update public.assinaturas set
      status = case when status in ('encerrada', 'cortesia') then status else 'cancelada' end,
      cancelada_em = coalesce(cancelada_em, now()),
      periodo_fim = case when status = 'teste' then now() else periodo_fim end,
      atualizado_em = now()
     where usuario_id = a.usuario_id;
    return 'assinatura_cancelada';
  end if;
  return 'ignorado';
end $$;

-- Dados para cancelar: a assinatura no Asaas e se ainda cabe o arrependimento (7 dias da 1ª cobrança).
create or replace function public.asaas_dados_cancelamento(p_usuario uuid)
returns table (asaas_assinatura text, status text, reembolso boolean)
language sql stable security definer set search_path = '' as $$
  select a.asaas_assinatura, a.status,
         a.primeira_cobranca_em is not null and a.primeira_cobranca_em > now() - interval '7 days'
    from public.assinaturas a where a.usuario_id = p_usuario
$$;

create or replace function public.asaas_marcar_cancelada(p_usuario uuid, p_reembolsada boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.assinaturas set
    status = case when p_reembolsada or status in ('teste', 'aguardando') then 'encerrada' else 'cancelada' end,
    periodo_fim = case when p_reembolsada or status in ('teste', 'aguardando') then now() else periodo_fim end,
    cancelada_em = now(), atualizado_em = now()
   where usuario_id = p_usuario and status <> 'cortesia';
end $$;

revoke execute on function public.asaas_pode_testar(uuid, text), public.asaas_checkout_criado(uuid, text, text, text, timestamptz),
  public.asaas_processar_evento(jsonb), public.asaas_dados_cancelamento(uuid), public.asaas_marcar_cancelada(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.asaas_pode_testar(uuid, text), public.asaas_checkout_criado(uuid, text, text, text, timestamptz),
  public.asaas_processar_evento(jsonb), public.asaas_dados_cancelamento(uuid), public.asaas_marcar_cancelada(uuid, boolean)
  to service_role;
grant select on public.assinaturas to service_role;
grant select on public.planos to service_role;   -- o projeto não dá acesso automático às tabelas novas

-- ===== 20261219000003_cancelar_no_teste.sql =====
-- Migração 3: quem cancela durante o teste grátis continua usando até o fim do teste.
-- (Decisão de 19/12/2026. Antes, o acesso terminava na hora.)
-- Nada é cobrado: a assinatura já foi apagada no Asaas antes da 1ª cobrança.

create or replace function public.asaas_marcar_cancelada(p_usuario uuid, p_reembolsada boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.assinaturas set
    -- valor devolvido ou cartão nunca informado: acaba agora.
    -- teste grátis: vale até o fim do teste. paga: vale até o fim do período pago.
    status = case when p_reembolsada or status = 'aguardando' then 'encerrada' else 'cancelada' end,
    periodo_fim = case when p_reembolsada or status = 'aguardando' then now()
                       when status = 'teste' then coalesce(teste_ate, periodo_fim)
                       else periodo_fim end,
    cancelada_em = now(), atualizado_em = now()
   where usuario_id = p_usuario and status <> 'cortesia';
end $$;

revoke execute on function public.asaas_marcar_cancelada(uuid, boolean) from public, anon, authenticated;
grant execute on function public.asaas_marcar_cancelada(uuid, boolean) to service_role;

-- O aviso do Asaas de assinatura apagada pode chegar antes da resposta do cancelamento:
-- ele também mantém o acesso até o fim do teste.
create or replace function public.asaas_processar_evento(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ev text := p ->> 'event';
  eid text := coalesce(p ->> 'id', md5(p::text));
  pay jsonb := p -> 'payment';
  sub_id text := coalesce(p -> 'payment' ->> 'subscription', p -> 'subscription' ->> 'id');
  cli text := coalesce(p -> 'payment' ->> 'customer', p -> 'subscription' ->> 'customer', p -> 'checkout' ->> 'customer');
  a public.assinaturas;
  ciclo_int interval;
  venc timestamptz;
begin
  -- idempotência: o mesmo aviso só conta uma vez
  insert into private.eventos_asaas (id, tipo, payload) values (eid, coalesce(ev, '?'), p) on conflict (id) do nothing;
  if not found then return 'repetido'; end if;

  -- de quem é? pela assinatura do Asaas, pelo checkout ou pela referência (= id da conta)
  select * into a from public.assinaturas where sub_id is not null and asaas_assinatura = sub_id;
  if a.usuario_id is null then
    select * into a from public.assinaturas x where x.asaas_checkout is not null and position(x.asaas_checkout in p::text) > 0 limit 1;
  end if;
  if a.usuario_id is null then
    select * into a from public.assinaturas x
     where x.usuario_id::text in (p -> 'payment' ->> 'externalReference', p -> 'subscription' ->> 'externalReference', p -> 'checkout' ->> 'externalReference');
  end if;
  -- último recurso: o e-mail do cliente no Asaas (a função do servidor acrescenta "customer_email")
  if a.usuario_id is null and p ? 'customer_email' then
    select x.* into a from public.assinaturas x join auth.users u on u.id = x.usuario_id
     where lower(u.email) = lower(trim(p ->> 'customer_email')) limit 1;
  end if;
  if a.usuario_id is null then return 'sem_conta'; end if;  -- o aviso fica guardado para conferência
  update private.eventos_asaas set usuario_id = a.usuario_id where id = eid;
  if sub_id is not null and a.asaas_assinatura is null then
    update public.assinaturas set asaas_assinatura = sub_id where usuario_id = a.usuario_id;
  end if;
  if cli is not null and a.asaas_cliente is null then
    update public.assinaturas set asaas_cliente = cli where usuario_id = a.usuario_id;
  end if;
  ciclo_int := case when a.ciclo = 'anual' then interval '1 year' else interval '1 month' end;

  if ev = 'CHECKOUT_PAID' then
    -- cartão informado no checkout: começa o teste (se houver) e o teste fica marcado como usado
    update public.assinaturas set
      status = case when a.teste_ate is not null and a.teste_ate > now() then 'teste' else a.status end,
      periodo_fim = case when a.teste_ate is not null and a.teste_ate > now() then a.teste_ate else a.periodo_fim end,
      teste_usado = teste_usado or (a.teste_ate is not null and a.teste_ate > now()),
      atualizado_em = now()
     where usuario_id = a.usuario_id;
    if a.teste_ate is not null and a.teste_ate > now() then
      insert into private.testes_usados (email_hash)
      select encode(extensions.digest(lower(trim(u.email)), 'sha256'), 'hex') from auth.users u where u.id = a.usuario_id
      on conflict do nothing;
    end if;
    return 'checkout_pago';
  elsif ev in ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED') then
    venc := coalesce((pay ->> 'dueDate')::date::timestamptz, now());
    update public.assinaturas set
      status = 'ativa',
      periodo_fim = greatest(coalesce(periodo_fim, now()), venc + ciclo_int),
      atrasada_desde = null,
      primeira_cobranca_em = coalesce(primeira_cobranca_em, now()),
      atualizado_em = now()
     where usuario_id = a.usuario_id;
    return 'pagamento_confirmado';
  elsif ev = 'PAYMENT_OVERDUE' then
    update public.assinaturas set status = 'atrasada', atrasada_desde = coalesce(atrasada_desde, now()), atualizado_em = now()
     where usuario_id = a.usuario_id and status <> 'cortesia';
    return 'pagamento_atrasado';
  elsif ev in ('PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED') then
    update public.assinaturas set status = 'encerrada', periodo_fim = now(), atualizado_em = now()
     where usuario_id = a.usuario_id and status <> 'cortesia';
    return 'pagamento_devolvido';
  elsif ev in ('SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED') then
    update public.assinaturas set
      status = case when status in ('encerrada', 'cortesia') then status else 'cancelada' end,
      cancelada_em = coalesce(cancelada_em, now()),
      periodo_fim = case when status = 'teste' then coalesce(teste_ate, periodo_fim) else periodo_fim end,
      atualizado_em = now()
     where usuario_id = a.usuario_id;
    return 'assinatura_cancelada';
  end if;
  return 'ignorado';
end $$;

revoke execute on function public.asaas_processar_evento(jsonb) from public, anon, authenticated;
grant execute on function public.asaas_processar_evento(jsonb) to service_role;

-- Quem já cancelou durante o teste pela regra antiga volta a ter acesso até o fim do teste.
-- Só vale para cancelamentos sem devolução de valor e com o teste ainda em andamento.
update public.assinaturas
   set status = 'cancelada', periodo_fim = teste_ate, atualizado_em = now()
 where status = 'encerrada' and cancelada_em is not null
   and teste_ate is not null and teste_ate > now()
   and primeira_cobranca_em is null;

-- ===== 20261219000004_sincronizacao.sql =====
-- Migração 4: apoio à sincronização (Etapa 7).
-- Decisão de 19/12/2026: ao apagar um perfil, o jogo pergunta se é só neste aparelho
-- ou em todos os aparelhos e na nuvem. Só o dono do cadastro apaga de todos.
-- Os outros aparelhos precisam saber que a criança foi apagada (e não apenas que
-- perderam o acesso), então guardamos um aviso de exclusão para quem tinha vínculo.

create table if not exists private.criancas_apagadas (
  crianca_id uuid not null,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  apagado_em timestamptz not null default now(),
  primary key (crianca_id, usuario_id)
);

-- Apaga a criança da nuvem e avisa todos que tinham acesso.
create or replace function public.apagar_crianca_em_todos(p_crianca uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.e_principal(p_crianca) then
    raise exception 'Só quem tem o cadastro pode apagar a criança de todos os aparelhos.' using errcode = 'P0001';
  end if;
  insert into private.criancas_apagadas (crianca_id, usuario_id)
  select v.crianca_id, v.usuario_id from public.vinculos v where v.crianca_id = p_crianca
  on conflict do nothing;
  delete from public.criancas where id = p_crianca;
  return true;
end $$;

-- Das crianças informadas, quais foram apagadas em todos os aparelhos (só as que a conta tinha).
create or replace function public.criancas_apagadas(p_ids uuid[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select a.crianca_id from private.criancas_apagadas a
   where a.usuario_id = (select auth.uid()) and a.crianca_id = any (p_ids)
$$;

revoke execute on function public.apagar_crianca_em_todos(uuid), public.criancas_apagadas(uuid[]) from public, anon;
grant execute on function public.apagar_crianca_em_todos(uuid), public.criancas_apagadas(uuid[]) to authenticated;

-- Busca rápida do que chegou depois da última sincronização.
create index if not exists tentativas_recebidas on public.tentativas (crianca_id, recebido_em);
create index if not exists sessoes_atualizadas on public.sessoes (crianca_id, atualizado_em);

-- ===== 20261219000005_termos_e_papeis.sql =====
-- Migração 5: ajustes pedidos no documento "Alterações Técnicas para o Agente" (19/12/2026).
-- Itens 2, 3, 4B: versão dos textos, maioridade e declaração do profissional.
-- Item 6: responsável legal separado de convidado comum (avós, cuidadores).
-- Item 15: anotações do profissional visíveis só para quem escreveu.

-- ---------- Aceites ----------
alter table public.consentimentos drop constraint if exists consentimentos_tipo_check;
alter table public.consentimentos add constraint consentimentos_tipo_check
  check (tipo in ('termos_de_uso', 'politica_de_privacidade', 'dados_de_criancas_na_nuvem', 'maioridade', 'autorizacao_familia'));

-- Versão atual dos textos. Aceites de versões anteriores não valem para enviar dados à nuvem.
-- Ao publicar a versão revisada pelo advogado: update private.versao_textos set atual = 'v1.0-2026-12';
create table if not exists private.versao_textos (id boolean primary key default true check (id), atual text not null);
insert into private.versao_textos (atual) values ('rascunho-2026-12b')
  on conflict (id) do update set atual = excluded.atual;

create or replace function private.aceitou(p_tipo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.consentimentos c
                  where c.usuario_id = (select auth.uid()) and c.tipo = p_tipo and c.revogado_em is null
                    and c.versao_documento = (select atual from private.versao_textos))
$$;

-- Cadastrar criança na nuvem: termos, privacidade, maioridade e autorização na versão atual.
-- Conta profissional: também a declaração de autorização documentada da família.
create or replace function private.consentiu_dados_criancas() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.aceitou('termos_de_uso') and private.aceitou('politica_de_privacidade')
     and private.aceitou('maioridade') and private.aceitou('dados_de_criancas_na_nuvem')
     and (coalesce((select papel from public.contas where id = (select auth.uid())), 'responsavel') <> 'profissional'
          or private.aceitou('autorizacao_familia'))
$$;

-- Versão atual, para o app saber quando pedir novo aceite.
create or replace function public.versao_dos_textos() returns text
language sql stable security definer set search_path = '' as $$ select atual from private.versao_textos $$;

revoke execute on function private.aceitou(text), public.versao_dos_textos() from public, anon;
grant execute on function private.aceitou(text), public.versao_dos_textos() to authenticated;

-- ---------- Papéis ----------
alter table public.vinculos drop constraint if exists vinculos_papel_check;
alter table public.vinculos add constraint vinculos_papel_check check (papel in ('responsavel', 'convidado', 'profissional'));
alter table public.convites drop constraint if exists convites_papel_check;
alter table public.convites add constraint convites_papel_check check (papel in ('responsavel', 'convidado', 'profissional'));
comment on column public.vinculos.papel is 'responsavel = responsável legal (administra e pode receber o cadastro); convidado = familiar ou cuidador sem administração; profissional.';

create or replace function public.criar_convite(
  p_crianca uuid, p_papel text,
  p_ver boolean default true, p_registrar boolean default false, p_editar boolean default false,
  p_dias integer default 7
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea; cod text := ''; i int; pl public.planos; ocupados int; dono uuid; lim int;
begin
  if (select auth.uid()) is null then raise exception 'Faça login.'; end if;
  if not private.administra(p_crianca) then raise exception 'Sem permissão para convidar.'; end if;
  if p_papel not in ('responsavel', 'convidado', 'profissional') then raise exception 'Papel inválido.'; end if;
  if p_dias < 1 or p_dias > 30 then raise exception 'Validade entre 1 e 30 dias.'; end if;
  -- os limites são os do plano do dono do cadastro
  select usuario_id into dono from public.vinculos where crianca_id = p_crianca and principal;
  select * into pl from public.planos where codigo = private.plano_vigente(dono);
  if pl.codigo is null then raise exception 'Convites precisam de uma assinatura ativa do dono do cadastro.'; end if;
  select count(*) into ocupados from (
    -- família (responsáveis legais e convidados comuns) divide o mesmo limite; profissionais têm o seu
    select 1 from public.vinculos v where v.crianca_id = p_crianca and not v.principal
       and (v.papel = p_papel or (p_papel <> 'profissional' and v.papel <> 'profissional'))
    union all
    select 1 from public.convites c where c.crianca_id = p_crianca
       and (c.papel = p_papel or (p_papel <> 'profissional' and c.papel <> 'profissional'))
       and c.usado_em is null and c.revogado_em is null and c.expira_em > now()) x;
  lim := case when p_papel = 'profissional' then pl.limite_profissionais_convidados else pl.limite_responsaveis_convidados end;
  if ocupados >= lim then
    raise exception 'O plano % permite até % % por criança (contando convites em aberto).', pl.nome, lim,
      (case when p_papel = 'profissional' then 'profissionais convidados' else 'familiares convidados' end);
  end if;
  if (select count(*) from public.convites c where c.crianca_id = p_crianca and c.usado_em is null
        and c.revogado_em is null and c.expira_em > now()) >= 10 then
    raise exception 'Limite de 10 convites abertos para esta criança.';
  end if;
  b := extensions.gen_random_bytes(10);
  for i in 0..9 loop cod := cod || substr(alfabeto, (get_byte(b, i) % 31) + 1, 1); end loop;
  insert into public.convites (crianca_id, codigo_hash, papel, pode_ver_progresso, pode_registrar, pode_editar, criado_por, expira_em)
  values (p_crianca, encode(extensions.digest(cod, 'sha256'), 'hex'), p_papel,
          case when p_papel = 'responsavel' then true else p_ver end,
          case when p_papel = 'responsavel' then true else p_registrar end,
          case when p_papel = 'responsavel' then true else p_editar end,
          (select auth.uid()), now() + make_interval(days => p_dias));
  insert into private.auditoria (usuario_id, acao, crianca_id, detalhes)
  values ((select auth.uid()), 'convite_criado', p_crianca, jsonb_build_object('papel', p_papel));
  return substr(cod, 1, 5) || '-' || substr(cod, 6, 5);
end $$;

create or replace function public.alterar_permissoes(p_crianca uuid, p_usuario uuid,
  p_ver boolean, p_registrar boolean, p_editar boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.administra(p_crianca) then raise exception 'Sem permissão.'; end if;
  update public.vinculos set pode_ver_progresso = p_ver, pode_registrar = p_registrar, pode_editar = p_editar
   where crianca_id = p_crianca and usuario_id = p_usuario and papel in ('profissional', 'convidado') and not principal;
  if not found then raise exception 'Só é possível ajustar permissões de profissionais e familiares convidados.'; end if;
  insert into private.auditoria (usuario_id, acao, crianca_id, alvo_usuario_id, detalhes)
  values ((select auth.uid()), 'permissoes_alteradas', p_crianca, p_usuario,
          jsonb_build_object('ver', p_ver, 'registrar', p_registrar, 'editar', p_editar));
end $$;

-- ---------- Anotações: só quem escreveu ----------
drop policy if exists anot_ver on public.anotacoes_profissionais;
create policy anot_ver on public.anotacoes_profissionais for select to authenticated
  using (autor_id = (select auth.uid()));

-- ===== Conferência: se faltar algo (cópia incompleta), desfaz tudo =====
do $$ declare t int; f int; p int; begin
  select count(*) into t from pg_tables where schemaname in ('public','private');
  select count(*) into f from pg_proc x join pg_namespace n on n.oid = x.pronamespace
    where n.nspname in ('public','private')
      and not exists (select 1 from pg_depend d where d.objid = x.oid and d.deptype = 'e')
      and x.proname <> 'rls_auto_enable';
  select count(*) into p from pg_policies where schemaname = 'public';
  if t < 18 or f < 37 or p < 29 then
    raise exception 'CÓPIA INCOMPLETA: tabelas % de 18, funções % de 37, regras % de 29. Nada foi gravado.', t, f, p;
  end if;
end $$;
commit;

select 'BANCO INSTALADO' as resultado, public.versao_dos_textos() as versao_dos_textos;
