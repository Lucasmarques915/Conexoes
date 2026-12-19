import asyncio, sys
from playwright.async_api import async_playwright
from telas import pin
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); pg=await (await b.new_context(service_workers='block',viewport={'width':412,'height':900})).new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'Maria Eduarda Fernandes',age:9,level:2,avatar:{kid:'caio'}}; p.prefs=App.defaultPrefs(2); p.prefs.narration=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id}));}""")
        await pg.evaluate("App.go('menu',{},{reset:true})"); await pg.wait_for_timeout(900)
        print(await pg.evaluate("""(()=>{const h=[...document.querySelectorAll('#app h2')].find(x=>/Olá/.test(x.textContent)); const s=getComputedStyle(h); return [h.outerHTML.slice(0,200), s.whiteSpace, s.fontSize, s.overflow, h.clientWidth, h.scrollWidth, h.parentElement.className, getComputedStyle(h.parentElement).display]})()"""))
        await pg.evaluate("App.go('splash',{},{reset:true})"); await pg.wait_for_timeout(400)
        await pg.click('#go-parent'); await pin(pg); await pin(pg); await pg.wait_for_timeout(800)
        await pg.locator('.tabs .tab[data-t="personalizar"]').click(); await pg.wait_for_timeout(800)
        print(await pg.evaluate("""[...document.querySelectorAll('#app *')].filter(e=>e.getBoundingClientRect().right>window.innerWidth+1).slice(0,6).map(e=>e.tagName+'.'+e.className+' w='+Math.round(e.getBoundingClientRect().width)+' ws='+getComputedStyle(e).whiteSpace+' "'+e.textContent.trim().slice(0,40)+'"')"""))
        await b.close()
asyncio.run(main())
