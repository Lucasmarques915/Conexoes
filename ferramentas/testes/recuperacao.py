import asyncio
from playwright.async_api import async_playwright

async def pin(pg):
    await pg.wait_for_selector('.pin-pad'); await pg.wait_for_timeout(200)
    for k in '1234': await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
    await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(400)

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        ctx = await b.new_context(service_workers='block', viewport={'width': 420, 'height': 900}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1500)
        print('ícones instalados:', await pg.evaluate("GameIcons.installed()"), '| lições de vídeo:', await pg.evaluate("Object.keys(VIDEO_LIB).length"))
        await pg.evaluate("""async()=>{
          for (const [n,a] of [['Ana',7],['Beto',12]]) { const p={name:n,age:a,level:2,gender:n==='Ana'?'f':'m',stars:0,startDate:Date.now(),avatar:{kid:'teo'}}; p.prefs=App.defaultPrefs(2); p.prefs.narration=false; await DB.profiles.save(p); }
          const ps=await DB.profiles.all(); const ana=ps.find(p=>p.name==='Ana');
          for (let i=0;i<10;i++) await DB.attempts.add({profileId:ana.id,module:2,activityId:'x',questionId:'q'+i,skill:i<6?'Cumprimentar':'Esperar a vez',expected:i%3!==0,attempt:1,firstTry:true,ts:Date.now()-i*60000,type:'question',level:2});
        }""")
        # --- Veja e faça
        await pg.evaluate("(async()=>{const p=(await DB.profiles.all()).find(x=>x.name==='Ana'); await App.setProfile(p); App.go('menu',{}, {reset:true});})()")
        await pg.wait_for_timeout(1000)
        print('card Veja e faça na home:', await pg.locator('.act-card', has_text='Veja e faça').count())
        await pg.evaluate("App.go('vmodel')"); await pg.wait_for_timeout(600)
        print('lições na lista:', await pg.locator('.vm-card').count())
        await pg.evaluate("App.go('vmodel',{id:'VM02'})"); await pg.wait_for_timeout(2500)
        print('vídeo VM02:', await pg.evaluate("(()=>{const v=document.querySelector('#vv');return [v.error&&v.error.code, v.readyState]})()"), '| botão no meio:', await pg.locator('#vnext').is_visible())
        await pg.evaluate("document.querySelector('#vv').dispatchEvent(new Event('ended'))"); await pg.click('#vnext'); await pg.wait_for_timeout(400)
        for s in await pg.evaluate("VideoModel.LESSONS[1].steps"):
            await pg.locator(f'.vm-ord[aria-label^="{s}"]').click(); await pg.wait_for_timeout(150)
        await pg.click('#vgo'); await pg.wait_for_timeout(300)
        await pg.locator('.vm-opt', has_text='Esperou').click(); await pg.wait_for_timeout(1200)
        await pg.click('#vfin'); await pg.wait_for_timeout(1200)
        print('após vídeo:', await pg.evaluate("App.stack.at(-1).name"))
        # --- Ícones num minijogo de ordenar
        # --- Área do profissional
        await pg.evaluate("App.go('splash',{}, {reset:true})"); await pg.wait_for_timeout(500)
        await pg.click('#go-pro'); await pin(pg); await pin(pg); await pg.wait_for_timeout(1200)
        print('tela:', await pg.evaluate("App.stack.at(-1).name"), '| cards:', await pg.locator('.pro-card').count())
        await pg.locator('.pro-card', has_text='Ana').locator('[data-a=sess]').click(); await pg.wait_for_timeout(1000)
        await pg.click('#snew'); await pg.wait_for_timeout(500)
        print('sugestões:', await pg.evaluate("[...document.querySelectorAll('#sgo input')].map(i=>i.value)"))
        await pg.locator('#sgo input').first.check(); await pg.fill('#sob', 'Teste de recuperação.')
        await pg.locator('.modal button', has_text='Salvar').click(); await pg.wait_for_timeout(800)
        print('sessões:', await pg.locator('.pro-sess').count())
        async with pg.expect_download() as d: await pg.click('#sxlsx')
        await (await d.value).save_as('/tmp/sessoes.xlsx'); print('planilha ok')
        await pg.click('#spdf'); await pg.wait_for_timeout(300); await pg.locator('.modal button', has_text='Todas').click()
        await pg.wait_for_selector('text=está pronto', timeout=20000); print('pdf ok')
        print('erros:', errs)
        await b.close()

asyncio.run(main())
