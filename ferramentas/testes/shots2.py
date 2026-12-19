import asyncio
from playwright.async_api import async_playwright
from telas import pin
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); pg=await (await b.new_context(service_workers='block',viewport={'width':392,'height':850})).new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'Maria Eduarda Fernandes',age:9,level:2,avatar:{kid:'jessye'},stars:3}; p.prefs=App.defaultPrefs(2); p.prefs.narration=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id}));}""")
        await pg.evaluate("App.go('menu',{},{reset:true})"); await pg.wait_for_timeout(1000); await pg.screenshot(path='/tmp/t1.png')
        await pg.evaluate("App.go('splash',{},{reset:true})"); await pg.wait_for_timeout(400)
        await pg.click('#go-parent'); await pin(pg); await pin(pg); await pg.wait_for_timeout(800)
        tabs = await pg.evaluate("[...document.querySelectorAll('.tabs .tab[data-t]')].map(b=>b.dataset.t)")
        print(tabs)
        await pg.evaluate("(()=>{const t=[...document.querySelectorAll('table')].find(t=>/Cumprimentar|Dizer oi/.test(t.textContent)); if(t) t.scrollIntoView(); return !!t})()") 
        await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/t2.png')
        await b.close()
asyncio.run(main())
