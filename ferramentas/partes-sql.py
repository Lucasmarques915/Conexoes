#!/usr/bin/env python3
"""Divide o instalar-celular.sql em partes pequenas (o editor do Supabase no celular corta em ~20.000 caracteres).
Cada parte só GUARDA um pedaço do texto (com conferência md5) no esquema instalador_tmp; o passo final
confere se há todas, instala de uma vez (tudo ou nada) e apaga o esquema temporário."""
import os, re, hashlib, math
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'supabase', 'producao')
s = open(os.path.join(D, 'instalar-celular.sql'), encoding='utf-8').read()
m = re.fullmatch(r"begin; (.*) commit; (select 'BANCO INSTALADO'.*;)", s); assert m
corpo, fim = m.group(1), m.group(2)
N = math.ceil(len(corpo) / 12000); tam = math.ceil(len(corpo) / N)
ped = [corpo[i*tam:(i+1)*tam] for i in range(N)]; assert ''.join(ped) == corpo
P = os.path.join(D, 'partes'); os.makedirs(P, exist_ok=True)
for f in os.listdir(P): os.remove(os.path.join(P, f))
trava = "if to_regclass('public.contas') is not null then raise exception 'PROJETO ERRADO ou banco já instalado. Nada foi alterado.'; end if;"
for i, t in enumerate(ped, 1):
    assert '$zz$' not in t and '$pp$' not in t
    h = hashlib.md5(t.encode()).hexdigest()
    q = (f"do $pp$ declare t text := $zz${t}$zz$; begin {trava} if md5(t) <> '{h}' then raise exception 'CÓPIA INCOMPLETA da parte {i}. Copie e cole de novo.'; end if; "
         f"create schema if not exists instalador_tmp; create table if not exists instalador_tmp.partes (n int primary key, txt text not null); "
         f"insert into instalador_tmp.partes values ({i}, t) on conflict (n) do update set txt = excluded.txt; end $pp$; "
         f"select 'PARTE {i} OK' as resultado, (select string_agg(g::text, ', ') from generate_series(1, {N}) g where g not in (select n from instalador_tmp.partes)) as faltam;")
    assert '\n' not in q and len(q) < 14000
    open(os.path.join(P, f'parte-{i}.sql'), 'w', encoding='utf-8').write(q); print(i, len(q))
H = hashlib.md5(corpo.encode()).hexdigest()
q = (f"do $pp$ declare t text; begin {trava} if to_regclass('instalador_tmp.partes') is null then raise exception 'Nenhuma parte foi colada ainda.'; end if; "
     f"execute 'select string_agg(txt, '''' order by n) from instalador_tmp.partes' into t; if md5(t) is distinct from '{H}' then raise exception 'FALTAM PARTES. Cole as partes de 1 a {N} antes.'; end if; "
     f"execute t; drop schema instalador_tmp cascade; end $pp$; {fim}")
open(os.path.join(P, 'final.sql'), 'w', encoding='utf-8').write(q); print('final', len(q))
