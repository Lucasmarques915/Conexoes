"""Botão "Gerar arquivo de migração" da versão do claude.ai (8797) → assistente da versão nova (8766)."""
import asyncio, json, tempfile
from playwright.async_api import async_playwright
res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra and not cond else ''))
async def pin(pg):
    await pg.wait_for_selector('.pin-pad'); await pg.wait_for_timeout(150)
    for k in '1234': await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
    await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(400)
async def aba(pg, t):
    await pg.evaluate("App.go('parent')"); await pg.wait_for_timeout(600)
    n = 0
    while await pg.locator('.pin-pad').count() and await pg.locator(f'.tab[data-t="{t}"]').count() == 0 and n < 3: await pin(pg); n += 1
    await pg.click(f'.tab[data-t="{t}"]'); await pg.wait_for_timeout(600)
async def main():
    erros = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for vw in (360, 1280):
            ctx = await b.new_context(service_workers='block', viewport={'width': vw, 'height': 800}); V = await ctx.new_page(); V.on('pageerror', lambda e: erros.append(str(e)))
            await V.goto('http://localhost:8797/index.html'); await V.wait_for_timeout(1500)
            await V.evaluate("""(async()=>{await DB.settings.set('pinHash', await U.hash('1234'));
              const id=await DB.profiles.save({name:'Teo Exemplo', age:8, stars:3, xp:5, starsSpent:0, medals:[], avatar:{}, startDate:Date.now(), lastActive:Date.now()});
              for (let i=0;i<4;i++) await DB.attempts.add({profileId:id, ts:Date.now()+i, skill:'emocoes', correct:true});
              await DB.sessions.add({profileId:id, start:Date.now(), stars:1});
              await MyStories.put({id:'st1', type:'antecipacao', title:'Mercado', profileId:id, createdBy:'adulto', pages:[{id:'p1', kind:'passo', text:'Entrar', photo:'data:image/jpeg;base64,AAAA'}]});
              window.__dl=null; U.download=async(n,c)=>{window.__dl={n,c}; return true};})()""")
            await aba(V, 'backup')
            t = await V.inner_text('#mig-card')
            ok(f'{vw}px: aviso da nova versão aparece na aba Backup', 'Nova versão do Conexões' in t and 'continua funcionando' in t)
            larg = await V.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
            ok(f'{vw}px: sem rolagem lateral', larg)
            await V.screenshot(path=f'/tmp/prod-mig-{vw}.png')
            await V.click('#mig-gerar'); await V.wait_for_timeout(300)
            m = await V.evaluate("(document.querySelector('.modal')||{}).textContent||''")
            ok(f'{vw}px: antes de gerar, avisa que há fotos e que são dados sensíveis', '1 foto(s)' in m and 'sensíveis' in m, m[:200])
            await V.locator('.modal .actions button', has_text='Gerar arquivo').click(); await V.wait_for_timeout(800)
            dl = await V.evaluate("window.__dl")
            if not dl: print('DEBUG', await V.evaluate("[Object.isFrozen(U), Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join('|'), !!document.querySelector('.modal')]"))
            d = json.loads(dl['c']) if dl else {}
            ok(f'{vw}px: arquivo único com backup e histórias', d.get('app') == 'conexoes-migracao' and len(d['backup']['profiles']) == 1 and len(d['historias']) == 1 and dl['n'].startswith('conexoes-migracao-'))
            ok(f'{vw}px: dados do aparelho continuam iguais', await V.evaluate("DB.profiles.all().then(x=>x.length)") == 1 and await V.evaluate("MyStories.everything().then(x=>x.length)") == 1)
            await ctx.close()
        # importar na versão nova
        ctx = await b.new_context(service_workers='block'); N = await ctx.new_page(); N.on('pageerror', lambda e: erros.append(str(e)))
        await N.goto('http://localhost:8766/index.html'); await N.wait_for_timeout(1500)
        f = tempfile.mktemp(suffix='.json'); open(f, 'w').write(dl['c'])
        await N.evaluate("(async()=>{await DB.settings.set('pinHash', await U.hash('1234'))})()")
        await aba(N, 'backup')
        await N.set_input_files('#mig-file', f); await N.wait_for_timeout(800)
        await N.click('#mig-ok'); await N.wait_for_timeout(2000)
        ok('versão nova traz o arquivo gerado pelo botão', '1 criança(s) trazida(s)' in await N.inner_text('#mig-area') and 'Teo Exemplo: 4 resposta(s), 1 rodada(s), 1 história(s)' in await N.inner_text('#mig-area'))
        ok('nenhum erro de página', not erros, erros[:3])
        await b.close()
    n = sum(1 for _, c in res if c); print(f'{n} de {len(res)} verificações passaram')
asyncio.run(main())
