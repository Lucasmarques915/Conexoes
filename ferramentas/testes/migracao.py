"""Testes do assistente de migração (Etapa 8). Gera os arquivos na versão do claude.ai (cópia em 8798)
e traz para a versão nova (dev em 8766). Só dados de exemplo."""
import asyncio, json, os, tempfile
from playwright.async_api import async_playwright

res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra and not cond else ''))

PASTA = tempfile.mkdtemp(prefix='mig-')
FOTO = 'data:image/jpeg;base64,' + 'A' * 400

CRIAR = """async()=>{
  await DB.settings.set('pinHash', await U.hash('4321'));
  const ids = [];
  for (const [nome, idade, n] of [['Davi Exemplo', 6, 5], ['Lara Exemplo', 9, 3], ['Nina Exemplo', 13, 0]]) {
    const id = await DB.profiles.save({name:nome, age:idade, gender: nome==='Davi Exemplo'?'m':'f', stars:7, xp:40, starsSpent:2, medals:[{id:'m1'}], avatar:{kid:'caio'}, startDate: Date.now()-864e5*30, lastActive: Date.now()});
    for (let i=0;i<n;i++) await DB.attempts.add({profileId:id, ts:Date.now()-i*1000, skill:'emocoes', correct: i < 3});
    for (let i=0;i<Math.ceil(n/2);i++) await DB.sessions.add({profileId:id, start:Date.now()-i*6e4, end:Date.now(), stars:2});
    await DB.settings.set('diary:'+id, [{id:1, e:'feliz', ts:Date.now()}]);
    await DB.settings.set('aac:'+id, {custom:[{id:'c1', nome:'Bola'}]});
    await DB.settings.set('pro-sessoes:'+id, [{id:'s1', nota:'Boa evolução'}]);
    await DB.settings.set('nuvemBase:'+id, {velho:true});
    localStorage.setItem('calm-'+id, JSON.stringify({ambiente:'praia'}));
    ids.push(id);
  }
  await DB.settings.set('photoConsent:'+ids[0], {by:'Mãe', ts:Date.now()});
  await MyStories.put({id:'sdavi1', type:'antecipacao', title:'Ida ao dentista', profileId:ids[0], createdBy:'adulto', pages:[{id:'p1', kind:'passo', text:'Entrar', photo:'FOTOAQUI'}, {id:'p2', kind:'passo', text:'Sentar', photo:null}]});
  await MyStories.put({id:'sdavi2', type:'antecipacao', title:'Escola', profileId:ids[0], createdBy:'adulto', pages:[{id:'p1', kind:'passo', text:'Mochila', photo:null}]});
  await MyStories.put({id:'slara1', type:'antecipacao', title:'Parque', profileId:ids[1], createdBy:'crianca', pages:[{id:'p1', kind:'passo', text:'Brincar', photo:null}]});
  return ids;
}""".replace('FOTOAQUI', FOTO)

async def pin(pg, codigo='1234'):
    await pg.wait_for_selector('.pin-pad'); await pg.wait_for_timeout(150)
    for k in codigo: await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
    await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(400)

async def abrir_backup(pg, codigo='1234'):
    await pg.evaluate("App.go('parent')"); await pg.wait_for_timeout(600)
    n = 0
    while await pg.locator('.pin-pad').count() and await pg.locator('.tab[data-t="backup"]').count() == 0 and n < 3: await pin(pg, codigo); n += 1
    await pg.click('.tab[data-t="backup"]'); await pg.wait_for_timeout(600)

async def main():
    erros = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        # ---------- jogo antigo: gera os arquivos ----------
        ctx0 = await b.new_context(service_workers='block'); V = await ctx0.new_page(); V.on('pageerror', lambda e: erros.append('antigo: ' + str(e)))
        await V.goto('http://localhost:8798/index.html'); await V.wait_for_timeout(1500)
        ids = await V.evaluate(CRIAR)
        backup = await V.evaluate("DB.exportAll()")
        tudo = await V.evaluate("MyStories.everything()")
        json.dump(backup, open(f'{PASTA}/backup.json', 'w'))
        json.dump({'app': 'conexoes-migracao', 'versao': 1, 'exportadoEm': '2026-12-20T10:00:00Z', 'backup': backup, 'historias': tudo}, open(f'{PASTA}/migracao.json', 'w'))
        davi = [s for s in tudo if s['profileId'] == ids[0]]
        json.dump({'app': 'desenvolvendo-habilidades', 'kind': 'historias', 'version': 1, 'profileName': 'Davi Exemplo', 'stories': davi}, open(f'{PASTA}/historias-davi.json', 'w'))
        open(f'{PASTA}/lixo.json', 'w').write('{"qualquer": 1}')
        ok('jogo antigo gerou backup com 3 crianças e 3 histórias', len(backup['profiles']) == 3 and len(tudo) == 3)
        await ctx0.close()

        # ---------- versão nova: aparelho que já tem uma criança ----------
        ctx = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}); N = await ctx.new_page(); N.on('pageerror', lambda e: erros.append(str(e)))
        await N.goto('http://localhost:8766/index.html'); await N.wait_for_timeout(1500)
        ana = await N.evaluate("""(async()=>{await DB.settings.set('pinHash', await U.hash('1234'));
          const id = await DB.profiles.save({name:'Davi Exemplo', age:6, stars:1, xp:0, starsSpent:0, medals:[], avatar:{}, lastActive:Date.now()});
          await DB.attempts.add({profileId:id, ts:Date.now(), skill:'x', correct:true}); await DB.settings.set('diary:'+id, [{id:9}]); return id})()""")
        await abrir_backup(N)
        ok('aba Backup tem "Trazer do jogo antigo"', await N.locator('#mig-card').count() == 1)

        # arquivo errado
        await N.set_input_files('#mig-file', f'{PASTA}/lixo.json'); await N.wait_for_timeout(600)
        ok('arquivo que não é do jogo: avisa e não traz nada', 'Escolha o arquivo de migração' in await N.inner_text('#mig-area') and len(await N.evaluate("DB.profiles.all()")) == 1)

        # arquivo de migração único
        await N.set_input_files('#mig-file', f'{PASTA}/migracao.json'); await N.wait_for_timeout(800)
        t = await N.inner_text('#mig-area')
        ok('lista as 3 crianças com respostas, rodadas e histórias', all(n in t for n in ('Davi Exemplo', 'Lara Exemplo', 'Nina Exemplo')) and '5 resposta(s)' in t and '2 história(s) com 1 foto(s)' in t, t[:400])
        ok('avisa que já existe um perfil com o mesmo nome', 'Já existe um perfil com este nome' in t)
        await N.uncheck('input[data-mig="%d"]' % ids[2])
        await N.click('#mig-ok'); await N.wait_for_timeout(2500)
        t = await N.inner_text('#mig-area')
        ok('relatório: 2 crianças trazidas e conferidas', '2 criança(s) trazida(s)' in t and 'Nada foi apagado' in t, t[:300])
        ps = await N.evaluate("DB.profiles.all()")
        novos = [p for p in ps if p.get('migradoDe')]
        ok('a criança que já estava no aparelho continua igual', any(p['id'] == ana and not p.get('migradoDe') for p in ps) and await N.evaluate(f"DB.attempts.byProfile({ana}).then(x=>x.length)") == 1 and await N.evaluate(f"DB.settings.get('diary:{ana}')") == [{'id': 9}])
        ok('só as marcadas entraram (Nina ficou de fora)', sorted(p['name'] for p in novos) == ['Davi Exemplo', 'Lara Exemplo'])
        d = next(p for p in novos if p['name'] == 'Davi Exemplo'); l = next(p for p in novos if p['name'] == 'Lara Exemplo')
        ok('perfil mantém estrelas, medalhas, avatar e gênero', d['stars'] == 7 and d['medals'] == [{'id': 'm1'}] and d['avatar'] == {'kid': 'caio'} and d['gender'] == 'm')
        ok('respostas e rodadas no perfil novo', await N.evaluate(f"DB.attempts.byProfile({d['id']}).then(x=>x.length)") == 5 and await N.evaluate(f"DB.sessions.byProfile({d['id']}).then(x=>x.length)") == 3)
        ok('respostas ganham identificador para a nuvem', await N.evaluate(f"DB.attempts.byProfile({d['id']}).then(x=>x.every(a=>a.uid))"))
        ok('diário, prancha e anotações do atendimento vêm junto', await N.evaluate(f"DB.settings.get('diary:{d['id']}')") and await N.evaluate(f"DB.settings.get('aac:{d['id']}')") and await N.evaluate(f"DB.settings.get('pro-sessoes:{d['id']}')"))
        ok('estado da nuvem do aparelho antigo não vem', await N.evaluate(f"DB.settings.get('nuvemBase:{d['id']}')") is None)
        ok('espaço de tranquilidade vem junto', json.loads(await N.evaluate(f"localStorage.getItem('calm-{d['id']}')") or '{}') == {'ambiente': 'praia'})
        hs = await N.evaluate(f"MyStories.all({d['id']})")
        ok('histórias com fotos vêm para a criança certa', len(hs) == 2 and any(pg['photo'] for s in hs for pg in s['pages']) and len(await N.evaluate(f"MyStories.all({l['id']})")) == 1)
        ok('autorização das fotos vem junto', (await N.evaluate(f"DB.settings.get('photoConsent:{d['id']}')") or {}).get('by') == 'Mãe')
        ok('o PIN deste aparelho não foi trocado', await N.evaluate("(async()=>(await DB.settings.get('pinHash'))===(await U.hash('1234')))()"))
        ok('nada foi enviado para a nuvem (perfis sem vínculo)', not any(p.get('nuvem') for p in novos))

        # repetir: não duplica
        await N.set_input_files('#mig-file', f'{PASTA}/migracao.json'); await N.wait_for_timeout(800)
        ok('repetindo o mesmo arquivo: as já trazidas aparecem marcadas e bloqueadas', await N.locator('#mig-area input[disabled]').count() == 2 and 'já trazida' in await N.inner_text('#mig-area'))
        await N.click('#mig-ok'); await N.wait_for_timeout(1800)
        ps = await N.evaluate("DB.profiles.all()")
        ok('… e só a Nina entra agora', sorted(p['name'] for p in ps if p.get('migradoDe')) == ['Davi Exemplo', 'Lara Exemplo', 'Nina Exemplo'])
        await ctx.close()

        # ---------- aparelho novo e vazio: backup + arquivo de histórias separado ----------
        ctx2 = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}); M = await ctx2.new_page(); M.on('pageerror', lambda e: erros.append(str(e)))
        await M.goto('http://localhost:8766/index.html'); await M.wait_for_timeout(1500)
        r = await M.evaluate("""(async()=>{const fs=[%s, %s]; const p=Migracao.ler(fs); const ids=p.backup.profiles.map(x=>x.id); const r=await Migracao.trazer(p, ids); return {r, n:(await DB.profiles.all()).length}})()""" % (
            json.dumps({'nome': 'backup.json', 'texto': open(f'{PASTA}/backup.json').read()}), json.dumps({'nome': 'historias-davi.json', 'texto': open(f'{PASTA}/historias-davi.json').read()})))
        ok('backup + histórias separadas: 3 crianças trazidas', r['n'] == 3 and len(r['r']['feitos']) == 3, r)
        ok('as histórias do arquivo separado vão para o Davi', next(f for f in r['r']['feitos'] if f['nome'] == 'Davi Exemplo')['historias'] == 2)
        ok('aparelho sem PIN recebe o PIN do jogo antigo', await M.evaluate("(async()=>(await DB.settings.get('pinHash'))===(await U.hash('4321')))()"))

        # ---------- falha no meio: desfaz só aquela criança ----------
        await M.evaluate("(async()=>{for (const p of await DB.profiles.all()) await Esquema.excluirPerfilCompleto(p.id)})()")
        r = await M.evaluate("""(async()=>{const p=Migracao.ler([%s]); const orig=DB.silencioso.add; let n=0;
            DB.silencioso.add=(s,o)=>{ if (s==='attempts' && o.skill && ++n===7) return Promise.reject(new Error('disco cheio')); return orig(s,o); };
            const r=await Migracao.trazer(p, p.backup.profiles.map(x=>x.id)); DB.silencioso.add=orig;
            const ps=await DB.profiles.all(); return {r, nomes: ps.map(x=>x.name).sort(), orfas: (await DB.attempts.byProfile(999999)).length}})()""" % json.dumps({'nome': 'migracao.json', 'texto': open(f'{PASTA}/migracao.json').read()}))
        ok('erro no meio de uma criança: ela é desfeita e aparece o motivo', 'Lara Exemplo' not in r['nomes'] and any('Lara Exemplo' in x and 'disco cheio' in x for x in r['r']['problemas']), r)
        ok('… as outras entram normalmente', r['nomes'] == ['Davi Exemplo', 'Nina Exemplo'], r['nomes'])
        sobras = await M.evaluate("(async()=>{const ids=(await DB.profiles.all()).map(p=>p.id); const s=await DB.exportAll(); return s.attempts.filter(a=>!ids.includes(a.profileId)).length + s.settings.filter(x=>/:\\d+$/.test(x.key) && !ids.includes(+x.key.split(':').pop())).length})()")
        ok('… sem sobras da criança desfeita', sobras == 0, sobras)

        # ---------- arquivo de migração gerado pela própria versão nova ----------
        arq = await M.evaluate("Migracao.gerarArquivo()")
        ok('gerarArquivo junta backup e histórias', arq['app'] == 'conexoes-migracao' and len(arq['backup']['profiles']) == 2 and len(arq['historias']) == 2)
        ok('o arquivo não leva a sessão da conta', not any(x['key'] in ('nuvemSessao', 'assinaturaCache') for x in arq['backup']['settings']))
        await ctx2.close()

        ok('nenhum erro de página', not erros, erros[:3])
        await b.close()
    n = sum(1 for _, c in res if c); print(f'{n} de {len(res)} verificações passaram')

asyncio.run(main())
