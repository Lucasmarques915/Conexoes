import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(service_workers='block', viewport={'width':420,'height':860}); pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'T',age:5,level:1,gender:'m',stars:0,startDate:Date.now(),avatar:{kid:'teo'}}; p.prefs=App.defaultPrefs(1); const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id})); App.go('vmodel',{id:'VM01'},{reset:true});}""")
        await pg.wait_for_timeout(1500)
        print('nível 1 → velocidade:', await pg.evaluate("document.querySelector('#vv').playbackRate"), '| mudo:', await pg.evaluate("document.querySelector('#vv').muted"), '| volume:', await pg.evaluate("document.querySelector('#vv').volume"))
        ts=[]
        for k in range(12):
            await pg.wait_for_timeout(500); ts.append(round(await pg.evaluate("document.querySelector('#vv').currentTime"),1))
        print('tempo a cada 0,5 s:', ts)
        print('fim:', await pg.locator('#vnext').is_visible(), errs)
        await b.close()
asyncio.run(main())
