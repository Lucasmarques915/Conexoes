import asyncio
from playwright.async_api import async_playwright
from telas import pin
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); ctx=await b.new_context(service_workers='block',viewport={'width':360,'height':740}); pg=await ctx.new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'Teste',age:9,level:2,gender:'m',avatar:{kid:'caio'}}; p.prefs=App.defaultPrefs(2); const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id}));}""")
        await pg.click('#go-parent'); await pin(pg); await pin(pg); await pg.wait_for_timeout(800)
        await pg.locator('.tabs .tab[data-t="personalizar"]').click(); await pg.wait_for_timeout(800)
        print(await pg.evaluate("""[...document.querySelectorAll('#app *')].filter(e=>e.getBoundingClientRect().right>361 && getComputedStyle(e).display!=='none').slice(0,8).map(e=>e.tagName+'.'+e.className+' r='+Math.round(e.getBoundingClientRect().right)+' w='+Math.round(e.getBoundingClientRect().width)+' "'+e.textContent.trim().slice(0,30)+'"')"""))
        await b.close()
asyncio.run(main())
