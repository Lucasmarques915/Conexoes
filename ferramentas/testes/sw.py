"""O service worker não pode guardar respostas da nuvem (dados de uma conta e de um momento)."""
import asyncio, json
from playwright.async_api import async_playwright
URL = 'https://nkaiviyhsbrtmibxecsa.supabase.co'
res = []
def ok(n, c, x=''): res.append(bool(c)); print(('PASSOU ' if c else 'FALHOU ') + n + ('' if c else ' — ' + str(x)))
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); ctx = await b.new_context()   # service worker LIGADO
        n = {'v': 0}
        async def rota(route):
            n['v'] += 1
            await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps([{'tipo': 'resposta-%d' % n['v']}]))
        await ctx.route(URL + '/**', rota)
        pg = await ctx.new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(2500)
        await pg.reload(); await pg.wait_for_timeout(2000)
        ok('service worker ativo controlando a página', await pg.evaluate("!!navigator.serviceWorker.controller"))
        f = "fetch('%s/rest/v1/consentimentos?select=tipo', {headers:{apikey:'x'}}).then(r=>r.json()).then(j=>j[0].tipo)" % URL
        a = await pg.evaluate(f); c = await pg.evaluate(f)
        ok('segunda consulta à nuvem traz a resposta nova (sem cache)', a != c, (a, c))
        k = await pg.evaluate("(async()=>{const out=[]; for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) out.push(r.url); return out.filter(u=>!u.startsWith(location.origin))})()")
        ok('nenhuma resposta de outro site guardada no cache', not k, k)
        ok('arquivos do jogo continuam no cache (funciona sem internet)', await pg.evaluate("(async()=>!!(await caches.match('./js/bundle.js?v=' + document.querySelector('script[src*=bundle]').src.split('v=')[1])))()"))
        await b.close()
    print(f"\n{sum(res)} de {len(res)} verificações passaram")
asyncio.run(main())
