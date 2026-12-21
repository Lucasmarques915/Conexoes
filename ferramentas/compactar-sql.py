#!/usr/bin/env python3
"""Gera supabase/producao/instalar-celular.sql: o instalar-tudo.sql numa linha só, sem comentários,
porque o editor do Supabase no celular embaralha colagens com muitas linhas."""
import os, re
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'supabase', 'producao')
s = open(os.path.join(D, 'instalar-tudo.sql'), encoding='utf-8').read()
out, i = [], 0
def espaco():
    if out and out[-1] != ' ': out.append(' ')
while i < len(s):
    c = s[i]
    if s.startswith('--', i):
        j = s.find('\n', i); i = len(s) if j < 0 else j; espaco()
    elif s.startswith('/*', i):
        i = s.index('*/', i) + 2; espaco()
    elif c in "'\"":                      # texto entre aspas: intocado
        j = i + 1
        while True:
            j = s.index(c, j)
            if s[j:j+2] == c * 2: j += 2; continue
            break
        t = s[i:j+1]; assert '\n' not in t, 'texto com quebra de linha: ' + t[:60]
        out.append(t); i = j + 1
    elif c.isspace(): espaco(); i += 1
    else: out.append(c); i += 1
r = ''.join(out).strip()
assert '\n' not in r
open(os.path.join(D, 'instalar-celular.sql'), 'w', encoding='utf-8').write(r)
print(len(s), '->', len(r), 'caracteres, 1 linha')
