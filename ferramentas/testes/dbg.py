import asyncio
from playwright.async_api import async_playwright
DET = open('/home/claude/testes/overlap.js').read()
async def pin(pg):
    await pg.wait_for_selector('.pin-pad'); await pg.wait_for_timeout(150)
    for k in '1234': await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
    await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(350)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); ctx = await b.new_context(service_workers='block', viewport={'width': 392, 'height': 860}); pg = await ctx.new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'Teste',age:17,level:4,gender:'m',stars:6,startDate:Date.now(),avatar:{kid:'caio'}}; p.prefs=App.defaultPrefs(4); p.prefs.narration=false; p.prefs.music=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id})); App.go('menu',{}, {reset:true});}""")
        await pg.wait_for_timeout(1500)
        print(await pg.evaluate(DET))
        print(await pg.evaluate("""(()=>{const a=[...document.querySelectorAll('#app *')].filter(e=>/descoberta|Rumo ao/.test(e.textContent)&&e.children.length<6).slice(0,8).map(e=>{const r=e.getBoundingClientRect(); const s=getComputedStyle(e); return e.tagName+'.'+e.className+' top='+Math.round(r.top)+' bot='+Math.round(r.bottom)+' mt='+s.marginTop+' mb='+s.marginBottom+' tf='+s.transform}); return a})()"""))
        await pg.evaluate("App.go('splash',{},{reset:true})"); await pg.wait_for_timeout(400)
        await pg.click('#go-parent'); await pin(pg); await pin(pg); await pg.wait_for_timeout(900)
        print(await pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth, document.body.scrollWidth]"))
        print(await pg.evaluate(DET))
        print(await pg.evaluate("""[...document.querySelectorAll('#app *')].filter(e=>e.getBoundingClientRect().right>393).slice(0,8).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right))"""))
        await b.close()
asyncio.run(main())
