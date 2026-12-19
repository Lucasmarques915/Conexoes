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
