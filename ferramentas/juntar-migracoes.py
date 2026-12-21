#!/usr/bin/env python3
"""Junta as migrações num arquivo só (supabase/producao/instalar-tudo.sql), para instalar o banco
num projeto VAZIO com uma única colagem no SQL Editor. Trava se o projeto já tiver o banco.
Uso: python3 ferramentas/juntar-migracoes.py [tabelas funcoes politicas]  (totais conferidos no fim)"""
import os, sys, glob
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
tot = sys.argv[1:4]
out = ["""-- Conexões: instalação completa do banco (gerado por ferramentas/juntar-migracoes.py; não editar à mão)
-- Só para um projeto VAZIO. Se der erro, nada é gravado.
begin;
do $$ begin
  if to_regclass('public.contas') is not null then
    raise exception 'PROJETO ERRADO: este projeto já tem o banco do Conexões. Nada foi alterado. Abra o projeto Conexões Produção.';
  end if;
end $$;
"""]
for f in sorted(glob.glob(os.path.join(R, 'supabase/migrations/*.sql'))):
    out.append(f'\n-- ===== {os.path.basename(f)} =====\n' + open(f, encoding='utf-8').read().rstrip() + '\n')
if len(tot) == 3:
    out.append(f"""
-- ===== Conferência: se faltar algo (cópia incompleta), desfaz tudo =====
do $$ declare t int; f int; p int; begin
  select count(*) into t from pg_tables where schemaname in ('public','private');
  select count(*) into f from pg_proc x join pg_namespace n on n.oid = x.pronamespace
    where n.nspname in ('public','private')
      and not exists (select 1 from pg_depend d where d.objid = x.oid and d.deptype = 'e')
      and x.proname <> 'rls_auto_enable';
  select count(*) into p from pg_policies where schemaname = 'public';
  if t < {tot[0]} or f < {tot[1]} or p < {tot[2]} then
    raise exception 'CÓPIA INCOMPLETA: tabelas % de {tot[0]}, funções % de {tot[1]}, regras % de {tot[2]}. Nada foi gravado.', t, f, p;
  end if;
end $$;
""")
out.append("commit;\n\nselect 'BANCO INSTALADO' as resultado, public.versao_dos_textos() as versao_dos_textos;\n")
open(os.path.join(R, 'supabase/producao/instalar-tudo.sql'), 'w', encoding='utf-8').write(''.join(out))
