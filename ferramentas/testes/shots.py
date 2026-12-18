import asyncio
from playwright.async_api import async_playwright
from telas import pin
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); ctx=await b.new_context(service_workers='block',viewport={'width':392,'height':850},device_scale_factor=1); pg=await ctx.new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'Teste',age:9,level:2,gender:'m',stars:6,startDate:Date.now(),avatar:{kid:'caio'},skillLevel:{emocoes:4,social:2}}; p.prefs=App.defaultPrefs(2); p.prefs.narration=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id}));}""")
        await pg.evaluate("App.go('newProfile',{}, {reset:true})"); await pg.wait_for_timeout(800); await pg.screenshot(path='/tmp/s1.png')
        await pg.evaluate("App.go('menu',{}, {reset:true})"); await pg.wait_for_timeout(1200); await pg.mouse.wheel(0,250); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/s2.png')
        await pg.evaluate("App.go('splash',{},{reset:true})"); await pg.wait_for_timeout(400)
        await pg.click('#go-parent'); await pin(pg); await pin(pg); await pg.wait_for_timeout(900); await pg.screenshot(path='/tmp/s3.png')
        await pg.locator('.tabs .tab[data-t="niveis"]').click(); await pg.wait_for_timeout(900); await pg.locator('.tabs .tab[data-t="niveis"]').scroll_into_view_if_needed(); await pg.mouse.wheel(0,500); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/s4.png')
        await b.close()
asyncio.run(main())
