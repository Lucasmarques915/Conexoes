"""Versão oficial (8802): ligada só ao Supabase de produção (respostas simuladas, nada sai daqui)."""
import asyncio
from playwright.async_api import async_playwright
res=[]
def ok(n,c,x=''):
    res.append(bool(c)); print(('PASSOU ' if c else 'FALHOU ')+n+('' if c else f' — {x}'))
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); ctx=await b.new_context(service_workers='block',viewport={'width':360,'height':740}); pg=await ctx.new_page(); er=[]; urls=[]
        pg.on('pageerror',lambda e:er.append(str(e)))
        async def rota(r):
            urls.append(r.request.url); await r.fulfill(status=200,content_type='application/json',body='[]',headers={'access-control-allow-origin':'*'})
        await ctx.route('**/*.supabase.co/**',rota)
        await pg.goto('http://localhost:8802/index.html'); await pg.wait_for_timeout(2500)
        c=await pg.evaluate("Plataforma.config()")
        ok('aponta para o projeto de produção',c and c['url']=='https://uocfokofalyqaspdonzh.supabase.co' and c['ambiente']=='producao',c)
        ok('nomes das funções de produção',c['funcoes']=={'checkout':'smooth-action','webhook':'hyper-task','cancelar':'super-processor'},c)
        ok('sem selo de testes',await pg.locator('#env-badge').count()==0)
        ok('chave usada é a publicável',c['chavePublica'].startswith('sb_publishable_'))
        await pg.evaluate("(async()=>{await DB.settings.set('pinHash',await U.hash('1234'))})()")
        await pg.evaluate("App.go('parent')"); await pg.wait_for_timeout(600)
        for _ in range(3):
            if await pg.locator('.pin-pad').count() and not await pg.locator('.tab[data-t="conta"]').count():
                for k in '1234': await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
                await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(500)
        ok('aba Conta aparece',await pg.locator('.tab[data-t="conta"]').count()==1)
        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(800)
        ok('aba Conta sem "em teste"','em teste' not in await pg.inner_text('main'))
        await pg.screenshot(path='/tmp/oficial-conta.png')
        await pg.evaluate("App.go('home')"); await pg.wait_for_timeout(1500); await pg.screenshot(path='/tmp/oficial-sem-conta.png')
        print('sem conta:',(await pg.evaluate("document.querySelector('main').innerText"))[:200].replace('\n',' | '))
        ok('nenhuma chamada ao banco de testes',not any('nkaiviyhs' in u for u in urls),urls)
        ok('nenhum erro de página',not er,er)
        await b.close()
    print(f'{sum(res)} de {len(res)} verificações passaram')
asyncio.run(main())
