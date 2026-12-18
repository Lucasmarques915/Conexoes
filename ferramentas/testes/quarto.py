import asyncio, hashlib
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); pg=await (await b.new_context(service_workers='block',viewport={'width':412,'height':900})).new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async()=>{const p={name:'Lucas',age:9,level:3,avatar:{kid:'caio'}}; p.prefs=App.defaultPrefs(3); p.prefs.narration=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id}));}""")
        # pergunta da tela do usuário: "O celular não carrega" usa o cenário digital
        sc = await pg.evaluate("(()=>{const q=Content.questionsFor(7,{level:3,age:9}).concat(Content.questionsFor(4,{level:3,age:9})).find(q=>/celular não carrega/i.test(q.prompt||'')); return q ? Scenes.pick(q) : null})()")
        print('cenário escolhido:', sc)
        urls = await pg.evaluate("[Scenes.file ? 'x' : 'sem file', typeof Scenes.url]")
        found = None
        for mod in [7, 10, 4]:
            for t in range(10):
                await pg.evaluate(f"App.go('activity',{{module:{mod}}},{{reset:true}})"); await pg.wait_for_timeout(700)
                src = await pg.evaluate("[...document.querySelectorAll('img, [style*=background]')].map(e=>e.currentSrc||e.src||getComputedStyle(e).backgroundImage).find(s=>/digital-world/.test(s))")
                if src: found = src; break
            if found: break
        print('imagem carregada na tela:', found)
        data = await pg.evaluate("async(u)=>{const r=await fetch(u.replace(/^url\\(\"?|\"?\\)$/g,'')); const b=new Uint8Array(await r.arrayBuffer()); return Array.from(b)}", found)
        h = hashlib.sha256(bytes(data)).hexdigest()
        loc = [hashlib.sha256(open(f'assets/scenarios/digital-world/digital-world{s}.webp','rb').read()).hexdigest() for s in ['', '-960']]
        print('é o arquivo novo:', h in loc, '· versão na URL:', 'v=9' in found)
        await pg.screenshot(path='/tmp/q.png')
        await b.close()
asyncio.run(main())
