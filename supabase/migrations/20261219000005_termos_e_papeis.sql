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
