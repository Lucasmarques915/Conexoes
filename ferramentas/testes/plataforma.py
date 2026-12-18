"""Testes da Etapa 3: configuração do backend no app e coerência com o banco.
Servidores: dev (com env.js) em 8766; cópia sem env.js (como a oficial) em 8797."""
import re, glob, json
from playwright.sync_api import sync_playwright

DEV = '/home/claude/conexoes/dev'
res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra else ''))

# 1) Nenhuma chave secreta no código do app
fontes = {f: open(f, encoding='utf-8', errors='ignore').read() for f in glob.glob(DEV + '/**/*', recursive=True)
          if re.search(r'\.(js|html|json)$', f) and '/supabase/' not in f and '/ferramentas/' not in f and '/vendor/' not in f}
segredo = [f for f, s in fontes.items() if re.search(r'sb_secret_[A-Za-z0-9]', s)]
ok('nenhuma chave sb_secret_ no app', not segredo, segredo)
jwts = []
for f, s in fontes.items():
    for m in re.findall(r'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+', s):
        jwts.append(f)
ok('nenhum token JWT embutido no app', not jwts, jwts)

# 2) A lista de chaves aceitas pelo banco é igual às chaves "nuvem" do Esquema (sem as do profissional)
esq = open(DEV + '/js/dados/esquema.js', encoding='utf-8').read()
bloco = esq.split('const POR_PERFIL')[1].split('};')[0]
nuvem = {k for k, resto in re.findall(r"'([\w-]+)': \{(.*)", bloco) if "sincronizar: 'nuvem'" in resto and 'dono:' not in resto}
local = esq.split('const LOCAL_POR_PERFIL')[1].split('};')[0]
nuvem |= {k for k, resto in re.findall(r"'([\w-]+)': \{(.*)", local) if "sincronizar: 'nuvem'" in resto}
sql = ''.join(open(f, encoding='utf-8').read() for f in sorted(glob.glob(DEV + '/supabase/migrations/*.sql')))
lista = set(re.findall(r"'(\w+)'", re.search(r"chave text not null check \(chave in \(([^)]*)\)\)", sql).group(1)))
ok('chaves aceitas no banco = chaves "nuvem" do Esquema', lista == nuvem, f'banco {sorted(lista)} · esquema {sorted(nuvem)}')
ok('chaves "aparelho" e "nunca" não são aceitas no banco', not (lista & {'aacvoice', 'usetest', 'photoConsent', 'pinHash', 'voiceConfig'}))

with sync_playwright() as p:
    b = p.chromium.launch()
    for porta, amb in [(8766, 'testes'), (8797, 'producao')]:
        ctx = b.new_context(service_workers='block'); pg = ctx.new_page()
        erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
        rede = []; pg.on('request', lambda r: rede.append(r.url))
        pg.goto(f'http://localhost:{porta}/index.html'); pg.wait_for_timeout(2500)
        r = pg.evaluate("""() => {
          const jwt = o => 'x.' + btoa(JSON.stringify(o)).replace(/=+$/, '') + '.y';
          return {
            ambiente: Plataforma.ambiente, configurada: Plataforma.configurada(), config: Plataforma.config(),
            secreta: Plataforma.chaveSecreta('sb_secret_abc123'),
            publicavel: Plataforma.chaveSecreta('sb_publishable_abc123'),
            anon: Plataforma.chaveSecreta(jwt({ role: 'anon', iss: 'supabase' })),
            service: Plataforma.chaveSecreta(jwt({ role: 'service_role', iss: 'supabase' })),
            urlBoa: Plataforma.urlValida('https://abcdefgh.supabase.co'),
            urlRuim: Plataforma.urlValida('http://exemplo.com'),
            splash: !!document.querySelector('#splash, .splash, h1')
          };
        }""")
        ok(f'[{amb}] ambiente identificado', r['ambiente'] == amb, r['ambiente'])
        if amb == 'testes':
            ok('[testes] aponta para o projeto Conexões Desenvolvimento', r['configurada'] and r['config']['url'] == 'https://nkaiviyhsbrtmibxecsa.supabase.co' and r['config']['chavePublica'].startswith('sb_publishable_'), r['config'])
        else:
            ok('[producao] versão oficial continua sem backend configurado', r['configurada'] is False and r['config'] is None)
        ok(f'[{amb}] chave secreta é recusada', r['secreta'] and r['service'], r)
        ok(f'[{amb}] chave publicável e anon são aceitas', not r['publicavel'] and not r['anon'], r)
        ok(f'[{amb}] só aceita URL https do Supabase', r['urlBoa'] and not r['urlRuim'])
        ok(f'[{amb}] nenhuma chamada a supabase.co', not [u for u in rede if 'supabase' in u], [u for u in rede if 'supabase' in u])
        ok(f'[{amb}] jogo abre sem erros', not erros and r['splash'], erros)
        ctx.close()
    b.close()

print(f"\n{sum(1 for _, c in res if c)} de {len(res)} verificações passaram")
