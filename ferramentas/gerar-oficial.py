#!/usr/bin/env python3
"""Gera a VERSÃO OFICIAL do Conexões a partir do ambiente de testes (esta pasta).

Uso:  python3 ferramentas/gerar-oficial.py <pasta de destino>

O que muda em relação aos testes:
• sai o env.js (selo "AMBIENTE DE TESTES" e bancos locais com sufixo "-testes");
  sem ele, o jogo usa o ambiente "producao" do js/plataforma/config.js;
• o service worker deixa de listar o env.js;
• não vão ferramentas de teste, vídeos de trabalho nem o PRODUCAO-IMAGENS.md.
A pasta de destino é atualizada sem apagar o .git dela.
Nunca copia chaves: o config.js só aceita a chave PUBLICÁVEL e recusa chave secreta."""
import os, re, shutil, sys, hashlib

ORIGEM = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
FORA = {'.git', 'node_modules', 'env.js', 'PRODUCAO-IMAGENS.md'}
FORA_FERRAMENTAS = {'testes', 'videos'}

def main():
    if len(sys.argv) != 2: sys.exit(__doc__)
    dest = os.path.abspath(sys.argv[1]); os.makedirs(dest, exist_ok=True)
    # limpa o destino (menos o .git), para não sobrar arquivo velho
    for n in os.listdir(dest):
        if n == '.git': continue
        p = os.path.join(dest, n)
        shutil.rmtree(p) if os.path.isdir(p) and not os.path.islink(p) else os.remove(p)
    for n in os.listdir(ORIGEM):
        if n in FORA: continue
        s, d = os.path.join(ORIGEM, n), os.path.join(dest, n)
        if n == 'ferramentas':
            shutil.copytree(s, d, ignore=lambda dirp, nomes: [x for x in nomes if dirp == s and x in FORA_FERRAMENTAS] + [x for x in nomes if x == '__pycache__'])
        elif os.path.isdir(s): shutil.copytree(s, d, ignore=shutil.ignore_patterns('__pycache__'))
        else: shutil.copy2(s, d)
    idx = os.path.join(dest, 'index.html'); t = open(idx, encoding='utf-8').read()
    t2 = re.sub(r'\s*<script src="env\.js"></script>', '', t)
    assert t2 != t, 'index.html sem a linha do env.js?'
    open(idx, 'w', encoding='utf-8').write(t2)
    sw = os.path.join(dest, 'sw.js'); t = open(sw, encoding='utf-8').read()
    t2 = t.replace(" './env.js',", '')
    assert t2 != t, 'sw.js sem o env.js?'
    open(sw, 'w', encoding='utf-8').write(t2)
    # o que NÃO vai para o site publicado (Cloudflare): só o jogo é servido
    open(os.path.join(dest, '.assetsignore'), 'w').write('\n'.join([
        '.git', '.github', '.assetsignore', 'wrangler.jsonc', 'supabase', 'docs', 'ferramentas', 'README.md', '*.py', '*.sql', '*.ts', '']))
    # conferências de segurança
    for raiz, _, arqs in os.walk(dest):
        if '/.git' in raiz: continue
        for a in arqs:
            if not a.endswith(('.js', '.html', '.json', '.md', '.ts')): continue
            c = open(os.path.join(raiz, a), encoding='utf-8', errors='ignore').read()
            assert not re.search(r'sb_secret_[A-Za-z0-9]', c), f'chave secreta em {a}'
            assert 'CONEXOES_ENV = {' not in c, f'env de testes em {a}'
    assert not os.path.exists(os.path.join(dest, 'env.js'))
    print('Versão oficial gerada em', dest)

main()
