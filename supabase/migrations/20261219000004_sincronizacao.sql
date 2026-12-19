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
