"""Testes da Etapa 2: mapa de dados (esquema), avisos de mudança do banco e exclusão completa de perfil.
Uso: servidor da versão de desenvolvimento em http://localhost:8766"""
import re, glob, json
from playwright.sync_api import sync_playwright

DEV = '/home/claude/conexoes/dev'
res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra else ''))

# 1) Toda chave usada no código está registrada no esquema
src = {f: open(f, encoding='utf-8').read() for f in glob.glob(DEV + '/js/**/*.js', recursive=True) if 'bundle' not in f and 'vendor' not in f}
esq = src[DEV + '/js/dados/esquema.js']
por_perfil = set(re.findall(r"^\s*'([\w-]+)': \{ categoria", esq, re.M))
globais = set(re.findall(r"^\s*(\w+): \{ categoria", esq.split('const GLOBAIS')[1].split('};')[0], re.M))
usadas_prefixo, usadas_global = set(), set()
for f, s in src.items():
    if f.endswith('esquema.js'): continue
    usadas_prefixo |= set(re.findall(r"DB\.settings\.(?:get|set|del)\('([\w-]+):' \+", s))
    usadas_prefixo |= set(re.findall(r"const \w+ = '([\w-]+):' \+ p\.id", s))
    for m in re.findall(r"DB\.settings\.(?:get|set|del)\('([\w-]+)'", s): usadas_global.add(m)
    for m in re.findall(r"=> '([\w-]+):' \+ pid", s): usadas_prefixo.add(m)
ok('prefixos por perfil usados no código estão no esquema', usadas_prefixo <= por_perfil, sorted(usadas_prefixo - por_perfil) or sorted(usadas_prefixo))
ok('chaves gerais usadas no código estão no esquema', usadas_global <= globais, sorted(usadas_global - globais) or sorted(usadas_global))
loc = set(re.findall(r"localStorage\.(?:getItem|setItem)\('([\w]+)-'", ''.join(src.values())))
ok('prefixos de localStorage estão no esquema', all(p + "': { categoria" in esq for p in loc), sorted(loc))

# 2) A exclusão no parent.js limpa as chaves por último
par = src[DEV + '/js/areas/parent.js']; esqf = src[DEV + '/js/dados/esquema.js']
c = esqf[esqf.find('async function excluirPerfilCompleto'):]
i_rm, i_pro, i_lim = c.find('DB.profiles.remove(pid)'), c.find('Pro.removeProfile(pid)'), c.find('await limparChaves(pid)')
ok('exclusão do perfil chama limparChaves depois dos outros módulos', 0 <= i_rm < i_pro < i_lim, (i_rm, i_pro, i_lim))
ok('Área dos responsáveis usa a exclusão completa (direto ou pela sincronização)', 'Sinc.apagarPerfil(p, emTodos)' in par and 'Esquema.excluirPerfilCompleto(p.id)' in par)

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.goto('http://localhost:8766/index.html'); pg.wait_for_timeout(2500)
    r = pg.evaluate("""async () => {
      await DB.open();
      const ev = []; const off = DB.onChange(e => ev.push(e.store + ':' + e.op));
      const a = await DB.profiles.save({ name: 'Teste A', age: 7, xp: 0, stars: 0, avatar: {} });
      const bId = await DB.profiles.save({ name: 'Teste B', age: 8, xp: 0, stars: 0, avatar: {} });
      await DB.attempts.add({ profileId: a, ts: Date.now(), correct: true });
      await DB.sessions.add({ profileId: a, start: Date.now() });
      for (const pre of Object.keys(Esquema.POR_PERFIL)) { await DB.settings.set(pre + ':' + a, { x: 1 }); await DB.settings.set(pre + ':' + bId, { x: 2 }); }
      localStorage.setItem('calm-' + a, '{}'); localStorage.setItem('calm-' + bId, '{}');
      const evAntes = ev.slice(); off();
      // mesma sequência da Área dos responsáveis
      await DB.profiles.remove(a);
      if (typeof MyStories !== 'undefined') await MyStories.removeProfile(a);
      if (typeof UseTest !== 'undefined') await UseTest.clear(a);
      if (typeof Pro !== 'undefined') await Pro.removeProfile(a);
      await Esquema.limparChaves(a);
      const sobraA = [], sobraB = [];
      for (const pre of Object.keys(Esquema.POR_PERFIL)) {
        const ka = await DB.settings.get(pre + ':' + a, '__nada__'); if (ka !== '__nada__') sobraA.push(pre);
        const kb = await DB.settings.get(pre + ':' + bId, '__nada__'); if (kb === '__nada__') sobraB.push(pre);
      }
      return { ev: evAntes, sobraA, faltaB: sobraB, perfilA: !!(await DB.profiles.get(a)), perfilB: !!(await DB.profiles.get(bId)),
        attA: (await DB.attempts.byProfile(a)).length, calmA: localStorage.getItem('calm-' + a), calmB: localStorage.getItem('calm-' + bId),
        dbName: (await indexedDB.databases()).map(d => d.name) };
    }""")
    ok('banco do ambiente de testes isolado', r['dbName'] == ['amigos-do-mundo-testes'] or 'amigos-do-mundo' not in r['dbName'], r['dbName'])
    ok('avisos de mudança emitidos (perfil, resposta, rodada, settings)', {'profiles:put', 'attempts:add', 'sessions:add', 'settings:put'} <= set(r['ev']), sorted(set(r['ev'])))
    ok('perfil excluído some do banco, com respostas', not r['perfilA'] and r['attA'] == 0)
    ok('nenhuma chave extra do perfil excluído sobra', r['sobraA'] == [], r['sobraA'])
    ok('localStorage do perfil excluído apagado', r['calmA'] is None)
    ok('outro perfil fica intacto (perfil, chaves e localStorage)', r['perfilB'] and r['faltaB'] == [] and r['calmB'] == '{}', r['faltaB'])
    r2 = pg.evaluate("""async () => {
      const antes = await DB.exportAll();
      const n = s => antes[s].length;
      await DB.importAll(JSON.parse(JSON.stringify(antes)));
      const depois = await DB.exportAll();
      return { ok: ['profiles','attempts','sessions','settings'].every(s => depois[s].length === n(s)), n: ['profiles','attempts','sessions','settings'].map(n), err: DB.validateBackup(depois) };
    }""")
    ok('backup: exportar e importar mantém tudo', r2['ok'] and r2['err'] is None, r2['n'])
    ok('sem erros de JavaScript', not erros, erros)
    b.close()

print(f"\nRESUMO: {sum(1 for _, c in res if c)} de {len(res)} passaram")
