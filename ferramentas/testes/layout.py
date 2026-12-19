import asyncio, sys
from playwright.async_api import async_playwright
W=int(sys.argv[1]) if len(sys.argv)>1 else 392
async def pin(pg):
    await pg.wait_for_selector('.pin-pad'); await pg.wait_for_timeout(200)
    for k in '1234': await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
    await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(400)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); ctx = await b.new_context(service_workers='block', viewport={'width':W,'height':860}, device_scale_factor=1); pg = await ctx.new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'Teste',age:17,level:4,gender:'m',stars:6,startDate:Date.now(),avatar:{kid:'caio'}}; p.prefs=App.defaultPrefs(4); p.prefs.narration=false; p.prefs.music=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id})); App.go('menu',{}, {reset:true});}""")
        await pg.wait_for_timeout(1500); await pg.screenshot(path=f'/tmp/l-home-{W}.png', full_page=True)
        print("home ok", flush=True)
        await pg.evaluate("App.go('splash',{},{reset:true})"); await pg.wait_for_timeout(500); await pg.click("#go-parent"); await pin(pg); await pin(pg); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=f'/tmp/l-parent-{W}.png', full_page=True)
        await b.close()
asyncio.run(main())
