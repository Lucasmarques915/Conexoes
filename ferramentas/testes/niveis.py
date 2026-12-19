"""Testes obrigatórios do nivelamento automático por habilidade."""
import asyncio, json
from playwright.async_api import async_playwright
import sys; sys.path.insert(0, '/home/claude/testes')
from telas import pin
R = []
def ok(nome, cond, info=''):
    R.append((nome, bool(cond), info)); print(('✅' if cond else '❌'), nome, info)

ROUND = """async ([mod, mode]) => {  // mode: 'certo' | 'errado' | 'dica'
  const p = App.profile; const r = Engine.start(p, mod);
  do { const q = Engine.current(); if (!q) break;
    if (q.game) { await Engine.answerResult({ expected: mode !== 'errado' }); }
    else { if (mode === 'dica') Engine.markHint(2);
      const i = q.options.findIndex(o => mode === 'errado' ? !o.expected : o.expected);
      await Engine.answer(i < 0 ? 0 : i);
      if (mode === 'errado') { const j = q.options.findIndex(o => o.expected); if (j >= 0) await Engine.answer(j); } }
  } while (Engine.next());
  const f = await Engine.finish(p);
  return { lv: Object.assign({}, p.skillLevel), areas: [...new Set(r.qp.map(x => x.area))] };
}"""

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); ctx = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}); pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1500)
        # ---- 1 e 2: cadastro sem escolha de nível e avaliação automática
        await pg.evaluate("App.go('newProfile', {}, {reset:true})"); await pg.wait_for_timeout(700)
        has = await pg.evaluate("({lv: !!document.querySelector('#lv, .level-pick'), diff: !!document.querySelector('#fdiff'), txt: /Nível das atividades|Dificuldade inicial/.test(document.querySelector('#pform').textContent)})")
        ok('Cadastro sem escolha manual de nível/dificuldade', not has['lv'] and not has['diff'] and not has['txt'], json.dumps(has))
        await pg.fill('#f-name', 'Ana'); await pg.fill('#f-age', '8'); await pg.dispatch_event('#f-age', 'change')
        await pg.click('#pform button[type=submit]'); await pg.wait_for_timeout(1500)
        st = await pg.evaluate("({route: App.current && App.current.name || location.hash, opts: document.querySelectorAll('.option').length, intro: !!document.querySelector('.intro-card'), head: (document.querySelector('.screen') || {}).textContent.slice(0,60), draft: !!(App.profile.assessDraft)})")
        ok('Novo paciente → avaliação inicial começa sozinha, já na 1ª pergunta', st['opts'] >= 2 and not st['intro'] and st['draft'], json.dumps(st, ensure_ascii=False))
        # responde a avaliação inteira (alternando certo/errado por módulo)
        n = 0
        for _ in range(60):
            if await pg.locator('#next').count(): await pg.click('#next'); await pg.wait_for_timeout(120); continue
            if await pg.locator('#cont').count(): await pg.click('#cont'); await pg.wait_for_timeout(150); continue
            if await pg.locator('#home').count(): break
            opts = pg.locator('.option:not([disabled])')
            if await opts.count(): await opts.first.click(); n += 1; await pg.wait_for_timeout(200); continue
            await pg.wait_for_timeout(200)
        seeded = await pg.evaluate("({n:(App.profile.assessments||[]).length, lv: App.profile.skillLevel, log:(App.profile.skillLog||[]).length})")
        ok('Avaliação concluída define o nível de partida de cada habilidade', seeded['n'] == 1 and seeded['lv'] and len(seeded['lv']) >= 10, f"{n} respostas · níveis {json.dumps(seeded['lv'])}")
        await pg.click('#home'); await pg.wait_for_timeout(800)
        route = await pg.evaluate("document.querySelector('.screen') ? document.querySelector('.screen').className + ' ' + document.querySelector('h2,.screen-title')?.textContent : ''")
        ok('Depois da avaliação segue para a escolha do avatar', 'avatar' in route.lower() or 'personagem' in route.lower() or 'avatar' in (await pg.evaluate("document.body.innerHTML")).lower()[:20000], route[:80])
        pid = await pg.evaluate("App.profile.id")
        # fixa ponto de partida igual para comparar
        await pg.evaluate("async()=>{const p=App.profile; Adaptive.AREAS.forEach(a=>{p.skillLevel[a.id]=3}); p.skillStats={}; await DB.profiles.save(p);}")
        # ---- 3: alta taxa de acertos → sobe (emoções)
        hist = []
        for i in range(4):
            r = await pg.evaluate(ROUND, [1, 'certo']); hist.append(r['lv'].get('emocoes'))
        ok('Muitos acertos fazem a dificuldade subir (Reconhecer emoções)', hist[-1] > 3, f'3 → {hist}')
        # ---- 4: baixa taxa → desce (interação social)
        hist2 = []
        for i in range(4):
            r = await pg.evaluate(ROUND, [2, 'errado']); hist2.append(r['lv'].get('social'))
        ok('Muitos erros fazem a dificuldade descer (Interação social)', hist2[-1] < 3, f'3 → {hist2}')
        # ---- acertos só com dica não sobem
        before = await pg.evaluate("App.profile.skillLevel.comunicacao")
        for i in range(3): r = await pg.evaluate(ROUND, [3, 'dica'])
        after = await pg.evaluate("App.profile.skillLevel.comunicacao")
        ok('Acertos com dica não sobem o nível (precisa de autonomia)', after <= before, f'{before} → {after}')
        # ---- 5: habilidades diferentes, níveis diferentes
        lv = await pg.evaluate("App.profile.skillLevel")
        ok('Habilidades diferentes ficam em níveis diferentes', lv['emocoes'] != lv['social'], json.dumps(lv))
        # perguntas usam o nível da própria habilidade
        qp = await pg.evaluate("(()=>{const r=Engine.start(App.profile,1); const x=r.qp.map(q=>[q.area,q.level,q.diff]); Engine.abort(); return x})()")
        ok('Cada pergunta da rodada usa o nível da sua habilidade', all(q[1] == lv[q[0]] for q in qp), json.dumps(qp))
        # ---- anti-oscilação (simulação direta)
        osc = await pg.evaluate("""(()=>{const p={age:8,skillLevel:{atencao:3},skillStats:{}};const mk=(ok)=>({skill:'Atenção e concentração',area:'atencao',firstTryExpected:ok,reached:ok,attempts:1,hint:0,ms:4000});
          const seq=[];const pat=[1,1,1,1,1,0,0,1,1,0,1,0,1,1,0,1,0,0,1,1,1,0,1,0];
          for(let i=0;i<pat.length;i+=2){Adaptive.afterRoundSkills(p,[mk(!!pat[i]),mk(!!pat[i+1])],7);seq.push(p.skillLevel.atencao)} return {seq, changes:(p.skillLog||[]).length}})()""")
        ok('Respostas alternadas não fazem o nível oscilar', osc['changes'] <= 1, json.dumps(osc))
        # tempo sozinho não derruba
        tm = await pg.evaluate("""(()=>{const p={age:8,skillLevel:{memoria:3},skillStats:{}};const rs=[];for(let i=0;i<10;i++)rs.push({skill:'Memória visual',area:'memoria',firstTryExpected:true,reached:true,attempts:1,hint:0,ms:i<3?3000:60000});Adaptive.afterRoundSkills(p,rs,7);return p.skillLevel.memoria})()""")
        ok('Acertos lentos não fazem o nível descer (tempo nunca sozinho)', tm >= 3, f'nível {tm}')
        # ---- 6: persistência após sair e voltar
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1500)
        saved = await pg.evaluate(f"(async()=>{{const p=await DB.profiles.get({pid}); return {{lv:p.skillLevel, log:(p.skillLog||[]).length, stats:Object.keys(p.skillStats||{{}}).length}}}})()")
        ok('Histórico e níveis continuam depois de sair e voltar', saved['lv'] == lv and saved['log'] > 0, json.dumps(saved))
        # ---- área do profissional: aba Níveis e ajuste manual
        await pg.click('#go-parent'); await pin(pg); await pin(pg); await pg.wait_for_timeout(900)
        # escolhe o perfil Ana se houver seletor
        await pg.locator('.tabs .tab[data-t="niveis"]').click(); await pg.wait_for_timeout(900)
        txt = await pg.evaluate("document.querySelector('#app').textContent")
        ok('Aba 📶 Níveis mostra nível, consolidadas/reforço, evolução, atividades e adaptações', all(k in txt for k in ['Nível de cada habilidade', 'consolidadas', 'reforço', 'Evolução ao longo do tempo', 'Atividades recentes', 'Registro de adaptações']))
        await pg.select_option('.lv-sel[data-a="motor"]', '5'); await pg.wait_for_timeout(700)
        man = await pg.evaluate(f"(async()=>{{const p=await DB.profiles.get({pid}); return [p.skillManual&&p.skillManual.motor, Adaptive.skillLevel(p,'motor'), (p.skillLog||[]).slice(-1)[0].by]}})()")
        ok('Profissional pode fixar o nível manualmente (opcional) e fica registrado', man[0] == 5 and man[1] == 5 and man[2] == 'profissional', json.dumps(man))
        # relatórios
        rep = await pg.evaluate(f"(async()=>{{const p=await DB.profiles.get({pid}); const atts=await DB.attempts.byProfile(p.id); return [Levels.reportSection(p,9,atts).length, Levels.sheets(p).map(s=>s.name+':'+s.rows.length)]}})()")
        ok('Relatórios (PDF e planilha) recebem os níveis e as adaptações', rep[0] > 500 and len(rep[1]) == 2, json.dumps(rep, ensure_ascii=False))
        ok('Sem erros de JavaScript na página', not errs, '; '.join(errs)[:300])
        await b.close()
    print('\nRESUMO:', sum(1 for r in R if r[1]), 'de', len(R), 'passaram')
asyncio.run(main())
