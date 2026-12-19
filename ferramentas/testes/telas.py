"""Percorre as telas do jogo em celular, tablet e computador e procura sobreposições."""
import asyncio, sys, json
from playwright.async_api import async_playwright
DET = '[...(' + open('/home/claude/testes/overlap.js').read().strip().rstrip(';') + '), ...(' + open('/home/claude/testes/split.js').read().strip().rstrip(';') + ')]'
SIZES = [(360, 740), (412, 900), (768, 1024), (1280, 800)]
SCREENS = ['splash','profiles','newProfile','editProfile','avatar','menu','activities','challenges','progress','profile','stories','situations','journey','calm','diary','agenda','realm','wardrobe','assess','mystories','vmodel','achievements','aac','characters','settings']
PARENT_TABS = None
async def pin(pg):
    await pg.wait_for_selector('.pin-pad'); await pg.wait_for_timeout(150)
    for k in '1234': await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
    await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(350)
async def run(W, H, only=None):
    found = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': H}); pg = await ctx.new_page()
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:(window.__NOME||'Maria Eduarda Fernandes'),age:9,level:2,gender:'m',stars:6,startDate:Date.now(),avatar:{kid:'caio'}}; p.prefs=App.defaultPrefs(2); p.prefs.narration=false; p.prefs.music=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id}));}""")
        routes = await pg.evaluate("Object.keys(App.routes||{})")
        for s in SCREENS:
            if only and s not in only: continue
            if routes and s not in routes: continue
            try:
                await pg.evaluate(f"(()=>{{const p=App.profile; App.go('{s}', '{s}'==='editProfile'?{{profile:p}}:{{}}, {{reset:true}});}})()"); await pg.wait_for_timeout(900)
                r = await pg.evaluate(DET)
                if r: found[s] = r
            except Exception as ex: found[s] = ['ERRO ' + str(ex)[:120]]
        # atividades de vários módulos (perguntas, alternativas e feedback)
        for mod in [1, 2, 3, 7, 10]:
            if only and 'activity' not in only: continue
            try:
                await pg.evaluate(f"App.go('activity',{{module:{mod}}},{{reset:true}})"); await pg.wait_for_timeout(1200)
                r = await pg.evaluate(DET)
                if r: found[f'activity-{mod}'] = r
                i = await pg.evaluate("(()=>{const q=Engine.current(); return q&&q.options?q.options.findIndex(o=>o.expected):-1})()")
                if i >= 0:
                    await pg.locator('.option').nth(i).click(); await pg.wait_for_timeout(700)
                    r = await pg.evaluate(DET)
                    if r: found[f'activity-{mod}-feedback'] = r
            except Exception as ex: found[f'activity-{mod}'] = ['ERRO ' + str(ex)[:120]]
        # área dos responsáveis: todas as abas
        await pg.evaluate("App.go('splash',{},{reset:true})"); await pg.wait_for_timeout(400)
        await pg.click('#go-parent'); await pin(pg); await pin(pg); await pg.wait_for_timeout(900)
        tabs = await pg.evaluate("[...document.querySelectorAll('.tabs .tab[data-t]')].map(b=>b.dataset.t)")
        for t in tabs:
            await pg.locator(f'.tabs .tab[data-t="{t}"]').click(); await pg.wait_for_timeout(900)
            r = await pg.evaluate(DET)
            if r: found['parent:' + t] = r
        await pg.evaluate("App.go('pro')"); await pg.wait_for_timeout(1000)
        r = await pg.evaluate(DET)
        if r: found['pro'] = r
        await b.close()
    return found
async def main():
    tot = 0
    for W, H in SIZES:
        f = await run(W, H)
        print(f'=== {W}x{H}: {sum(len(v) for v in f.values())} problemas')
        for k, v in f.items():
            for x in v[:6]: print(f'  [{k}] {x}')
        tot += sum(len(v) for v in f.values())
    print('TOTAL', tot)
if __name__=="__main__": asyncio.run(main())
