"""Testes de concordância de gênero (personagens e jogador)."""
import asyncio, json, re
from playwright.async_api import async_playwright
R = []
def ok(nome, cond, info=''):
    R.append((nome, bool(cond))); print(('✅' if cond else '❌'), nome, (info or '')[:400])

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await (await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("""async()=>{const p={name:'Teste',age:9,level:3,avatar:{kid:'jessye'},startDate:Date.now()}; p.prefs=App.defaultPrefs(3); p.prefs.narration=false; p.prefs.music=false; const id=await DB.profiles.save(p); await App.setProfile(Object.assign(p,{id:p.id||id}));}""")
        # 1. gênero vem do cadastro dos personagens
        g = await pg.evaluate("Object.fromEntries(['teo','caio','bia','jessye','lia','adulto','xyz'].map(k=>[k,Gender.ofChar(k)]))")
        ok('Gênero dos personagens vem do cadastro (não do nome)', g == {'teo':'m','caio':'m','bia':'f','jessye':'f','lia':'f','adulto':'f','xyz':None}, json.dumps(g))
        # 2. rostos: "Como X está se sentindo?" → estados concordando
        face = await pg.evaluate("""(()=>{const out=[];const qs=Content.questionsFor(1,{level:4,age:12}).filter(q=>q.kind==='emotion-face');
          for(let n=0;n<40;n++){const q=Engine.prepareQ(U.pick(qs),4,1,3); const f=Gender.charFemale(q.visual.char);
            out.push({name:Char3D.names(q.visual.char), f, prompt:q.prompt, form:q.answerForm, opts:q.options.map(o=>[o.emotionId,o.text]), ok:q.options.every(o=>o.text===Gender.emoState(o.emotionId,f,true))});}
          return out})()""")
        bad = [x for x in face if not x['ok'] or x['form'] != 'estado']
        ok('Rostos: alternativas viram estados com o gênero do personagem', not bad, json.dumps(bad[:2] or face[:2], ensure_ascii=False))
        fem = [x for x in face if x['f']]; mas = [x for x in face if not x['f']]
        mwords = r'\b(Frustrado|Ansioso|Assustado|Irritado|Confuso|Entediado|Orgulhoso|Surpreso|Calmo)\b'; fwords = r'\b(Frustrada|Ansiosa|Assustada|Irritada|Confusa|Entediada|Orgulhosa|Calma)\b'
        ok('Personagem feminino nunca recebe forma masculina', fem and not any(re.search(mwords, ' '.join(t for _, t in x['opts'])) for x in fem), f"{len(fem)} perguntas, ex.: {fem[0]['prompt'] if fem else ''} {[t for _,t in fem[0]['opts']] if fem else ''}")
        ok('Personagem masculino nunca recebe forma feminina', mas and not any(re.search(fwords, ' '.join(t for _, t in x['opts'])) for x in mas), f"{len(mas)} perguntas, ex.: {mas[0]['prompt'] if mas else ''} {[t for _,t in mas[0]['opts']] if mas else ''}")
        inv = await pg.evaluate("['alegria','tristeza','nojo','empatia'].map(id=>[Gender.emoState(id,false,true),Gender.emoState(id,true,true)])")
        ok('Palavras invariáveis continuam iguais (Feliz, Triste, Com nojo...)', all(a == b for a, b in inv), json.dumps(inv, ensure_ascii=False))
        # 3. situações: "Como ela pode se sentir?" → estado; "O que ela está sentindo?" → nome da emoção
        sit = await pg.evaluate("""(()=>{const qs=Content.questionsFor(1,{level:4,age:12}).filter(q=>q.kind==='emotion-situation'); const out=[];
          qs.forEach(q0=>{for(let n=0;n<4;n++){const q=Engine.prepareQ(q0,4,1,3); const npc=q.visual.chars[0].npc; const f=Gender.charFemale(npc);
            const want=q.answerForm==='estado'?(id=>Gender.emoState(id,f,true)):(id=>Content.emo(id).label);
            const pron=/\\bela\\b/i.test(q.prompt)?'f':/\\bele\\b/i.test(q.prompt)?'m':null;
            out.push({id:q0.id,prompt:q.prompt,form:q.answerForm,f,pronOk:pron===null||pron===(f?'f':'m'),ok:q.options.every(o=>o.text===want(o.emotionId)),opts:q.options.map(o=>o.text)});}}); return out})()""")
        bad = [x for x in sit if not x['ok'] or not x['pronOk']]
        ok('Situações: alternativas e pronomes concordam com o personagem (mesmo trocando o personagem)', not bad, json.dumps(bad[:2], ensure_ascii=False) or f"{len(sit)} perguntas")
        emp = [x for x in sit if x['id'] == 'm1-sit-amigo-caiu']
        ok('"O que ela está sentindo?" mantém o nome da emoção (Empatia)', emp and all(x['form'] == 'emocao' and 'Empatia' in x['opts'] for x in emp), json.dumps(emp[:1], ensure_ascii=False))
        ex = [x for x in sit if x['id'] == 'm1-sit-quebra'][:1]
        ok('Exemplo: Bia (frustração) → "Frustrada"', ex and 'Frustrada' in ex[0]['opts'], json.dumps(ex, ensure_ascii=False))
        forms = await pg.evaluate("['Qual emoção Jessye está sentindo?','Como Jessye está se sentindo?','Que emoção essa voz mostra?','Como ele pode se sentir?','Quem está sentindo alegria?','O que ela está sentindo?'].map(t=>Gender.formOf(t))")
        ok('Forma depende da construção da pergunta', forms == ['emocao','estado','emocao','estado','emocao','emocao'], json.dumps(forms))
        # 4. mensagens de acerto (narração e texto) com o gênero do personagem
        msgs = await pg.evaluate("""['crianca','pre','teen','bebe'].flatMap(band=>[[band,'f',Narrator.line('correctEmotion',{band,name:'Jessye',female:Gender.charFemale('jessye'),emotion:'ansiedade'})],[band,'m',Narrator.line('correctEmotion',{band,name:'Lucas',female:Gender.charFemale('caio'),emotion:'ansiedade'})]])""")
        bad = [m for m in msgs if (m[1] == 'f' and ('ansioso' in m[2] or re.search(r'\bele\b|\bO Jessye', m[2]))) or (m[1] == 'm' and ('ansiosa' in m[2] or re.search(r'\bela\b|\bA Lucas', m[2])))]
        ok('Mensagens de acerto: "Jessye ficou ansiosa" / "Lucas ... ansioso"', not bad, ' | '.join(m[2] for m in msgs[:4]))
        ask = await pg.evaluate("['bebe','crianca','pre','teen'].map(band=>Narrator.line('askFeeling',{band,name:'Lia',female:true,opts:'feliz ou frustrada'}))")
        ok('Narração da pergunta usa "ela"/"a Lia" e não pede "emoção" quando as opções são estados', all(not re.search(r'\bele\b|\bo Lia|emoção', a) for a in ask), ' | '.join(ask))
        # 5. frases para o jogador: feminino e masculino
        res = {}
        for gnd in ['f', 'm']:
            await pg.evaluate(f"App.profile.gender='{gnd}'")
            res[gnd] = await pg.evaluate("""(()=>{const aac=Content.AAC.filter(s=>s.cat==='sentimentos').map(s=>U.esc(s.label)).join(', ');
               const t=U.esc('Você está {frustrado|frustrada}? Ficar {sozinho|sozinha}. {Obrigado|Obrigada}!');
               const diary=['frustracao','ansiedade','orgulho','alegria'].map(id=>Gender.emoAnswer(id,'estado',Gender.female())).join(', ');
               return {aac,t,diary}})()""")
        ok('Frases para o jogador: feminino', 'frustrada' in res['f']['t'] and 'sozinha' in res['f']['t'] and 'Brava' in res['f']['aac'] and 'Frustrada' in res['f']['diary'], json.dumps(res['f'], ensure_ascii=False))
        ok('Frases para o jogador: masculino', 'frustrado' in res['m']['t'] and 'sozinho' in res['m']['t'] and 'Bravo' in res['m']['aac'] and 'Frustrado' in res['m']['diary'], json.dumps(res['m'], ensure_ascii=False))
        await pg.evaluate("delete App.profile.gender")
        # 6. nenhuma marcação aparece crua em nenhum texto de atividade
        raw = await pg.evaluate("""(()=>{const out=[]; const chk=(s,src)=>{['m','f'].forEach(g=>{const r=Gender.t(Gender.charText(String(s),g==='f'),g==='f'); if(/\\{[^{}]*\\|[^{}]*\\}|\\{@/.test(r)) out.push(src+': '+r.slice(0,80));});};
          const walk=(o,src,d)=>{if(d>6||o==null)return; if(typeof o==='string'){if(o.includes('|')&&o.includes('{'))chk(o,src);return;} if(typeof o==='object')Object.values(o).forEach(v=>walk(v,src,d+1));};
          (Content.MODULES.map(m=>m.id).concat([11,12,13,14,15])).forEach(m=>{try{walk(Content.questionsFor(m,{level:4,age:12}),'mod'+m,0)}catch(e){}});
          walk(Content.AAC,'aac',0); return out})()""")
        ok('Nenhuma marcação de gênero aparece sem resolver', not raw, '; '.join(raw[:3]))
        # 7. tela real: rodada de emoções com personagem feminino na pergunta
        await pg.evaluate("App.go('module',{id:1},{reset:true})"); await pg.wait_for_timeout(500)
        found = None
        for tries in range(12):
            await pg.evaluate("App.go('activity',{module:1},{reset:true})"); await pg.wait_for_timeout(1200)
            info = await pg.evaluate("(()=>{const q=Engine.current(); if(!q) return null; return {kind:q.kind, prompt:(document.querySelector('.prompt, .q-prompt, h2, .question')||{}).textContent, f:q.charFemale, opts:[...document.querySelectorAll('.option')].map(b=>b.textContent.trim())}})()")
            if info and info['kind'] in ('emotion-face', 'emotion-situation') and info['f']: found = info; break
        ok('Na tela: pergunta com personagem feminino mostra alternativas no feminino', found and not re.search(mwords, ' '.join(found['opts'])), json.dumps(found, ensure_ascii=False))
        # 8. relatório: a resposta salva mantém a concordância
        if found:
            q = await pg.evaluate("Engine.current()")
            i = next(k for k, o in enumerate(q['options']) if o['expected'])
            await pg.evaluate(f"Engine.answer({i})"); await pg.wait_for_timeout(300)
            rec = await pg.evaluate("(async()=>{const a=await DB.attempts.byProfile(App.profile.id); return a[a.length-1].choice})()")
            want = await pg.evaluate(f"Engine.current().options[{i}].text")
            ok('Relatórios guardam a resposta com a concordância certa', rec == want, f'salvo: {rec}')
        ok('Sem erros de JavaScript', not errs, '; '.join(errs)[:300])
        await b.close()
    print('\nRESUMO:', sum(1 for r in R if r[1]), 'de', len(R), 'passaram')
asyncio.run(main())
