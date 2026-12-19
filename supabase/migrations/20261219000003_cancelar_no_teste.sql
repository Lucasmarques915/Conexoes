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
