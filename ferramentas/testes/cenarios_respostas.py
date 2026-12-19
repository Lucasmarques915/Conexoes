"""As respostas de emoção mostram a ilustração com cenário (padrão do jogo), não só o rosto recortado.
Roda na versão oficial (8797)."""
import asyncio, json
from playwright.async_api import async_playwright
res = []
def ok(nome, cond, info=''):
    res.append(bool(cond)); print(('PASSOU ' if cond else 'FALHOU ') + nome + ('' if cond else ' — ' + str(info)))
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await (await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})).new_page()
        erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1500)
        for idade, nivel in [(6, 1), (9, 3), (14, 4)]:
            await pg.evaluate(f"""async()=>{{const p={{name:'Teste',age:{idade},level:{nivel},avatar:{{kid:'jessye'}},startDate:Date.now()}}; p.prefs=App.defaultPrefs({nivel}); p.prefs.narration=false; p.prefs.music=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{{id:p.id||id}}));}}""")
            vistos, sem = 0, []
            for _ in range(14):
                await pg.evaluate("App.go('activity',{module:1},{reset:true})"); await pg.wait_for_timeout(900)
                info = await pg.evaluate("""(()=>{const q=Engine.current(); if(!q||!q.options||q.faceOptions||!q.options.some(o=>o.emotionId)) return null;
                  return [...document.querySelectorAll('#opts .option')].map(b=>({t:b.querySelector('.o-text').textContent, illu:b.classList.contains('has-illu')}))})()""")
                if not info: continue
                vistos += len(info); sem += [x['t'] for x in info if not x['illu']]
            ok(f'{idade} anos: respostas de emoção com cenário ({vistos} vistas)', vistos and not sem, sorted(set(sem)))
            # gênero da ilustração = gênero do personagem da pergunta (quando a versão existe)
            gen = await pg.evaluate("""(()=>{const out={certo:0,errado:[]}; const qs=Content.questionsFor(1,{level:%d,age:%d}).filter(q=>q.kind==='emotion-situation'||q.kind==='emotion-face');
              qs.forEach(q0=>{for(let n=0;n<3;n++){const q=Engine.prepareQ(q0,%d,1,3); if(q.charFemale==null) continue; const g=q.charFemale?'f':'m';
                q.options.forEach(o=>{const h=ActKit.option({text:o.text,imgText:o.imgText,imgGenero:g}); const want=Illu.get(o.imgText,null,g)||'';
                  if(!want.includes('emocoes/')) return; const outro=want.replace('-'+g+'-','-'+(g==='f'?'m':'f')+'-');
                  if(h.includes(want)) out.certo++; else out.errado.push(o.text);});}}); return out})()""" % (nivel, idade, nivel))
            if idade <= 11: ok(f'{idade} anos: ilustração do mesmo gênero do personagem ({gen["certo"]} respostas)', gen['certo'] > 0 and not gen['errado'], gen['errado'][:5])
            if idade == 9: await pg.screenshot(path='/tmp/respostas.png', full_page=True)
        ok('sem erros de JavaScript', not erros, erros[:2])
        await b.close()
    print(f'\n{sum(res)} de {len(res)} verificações passaram')
asyncio.run(main())
