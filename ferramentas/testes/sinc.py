"""Testes da Etapa 7: sincronização automática entre aparelhos (Supabase simulado).
Cada "aparelho" é um contexto separado do navegador (banco local próprio).
Servidores: dev em 8766 (com env.js) e versão oficial em 8797."""
import asyncio, json, uuid
from playwright.async_api import async_playwright
from simulador_supabase import Falso, URL

res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra and not cond else ''))

def novo_usuario(sb, email, nome, papel):
    uid = str(uuid.uuid4())
    sb.usuarios[uid] = {'email': email, 'senha': 'senhaForte123', 'confirmado': True, 'redirect': ''}
    sb.contas[uid] = {'id': uid, 'nome': nome, 'papel': papel, 'registro_profissional': None}
    return uid

async def aparelho(b, sb, email, erros, porta=8766):
    ctx = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})
    await ctx.route(URL + '/**', sb.rota)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: erros.append(str(e)))
    await pg.goto(f'http://localhost:{porta}/index.html'); await pg.wait_for_timeout(1500)
    if email:
        await pg.evaluate(f"Nuvem.entrar('{email}', 'senhaForte123')")
    return ctx, pg

async def sinc(pg):
    await pg.evaluate("Sinc.agora()"); await pg.wait_for_timeout(200)
    await pg.evaluate("Sinc.agora()"); await pg.wait_for_timeout(200)

PERFIL = "(async()=>{const ps=(await DB.profiles.all()).filter(p=>p.nuvem); return ps.map(p=>({id:p.id,name:p.name,stars:p.stars,xp:p.xp,medals:p.medals,foto:p.foto||null,nuvem:p.nuvem}))})()"
async def perfis(pg): return await pg.evaluate(PERFIL)
async def contar(pg, pid, store='attempts'): return await pg.evaluate(f"DB.{store}.byProfile({pid}).then(x=>x.length)")
async def chave(pg, nome, pid): return await pg.evaluate(f"DB.settings.get('{nome}:{pid}')")

async def main():
    sb = Falso()
    lia = novo_usuario(sb, 'lia@teste.local', 'Lia', 'responsavel')
    gil = novo_usuario(sb, 'gil@teste.local', 'Gil', 'profissional')
    sb.consent.extend([{'id': str(uuid.uuid4()), 'tipo': t, 'usuario_id': gil, 'aceito_em': '2026-12-19T10:00:00Z', 'revogado_em': None, 'versao_documento': 'rascunho-2026-12b'}
                       for t in ('termos_de_uso', 'politica_de_privacidade', 'maioridade')])
    sb.assinaturas[lia] = {'status': 'cortesia', 'plano': 'familia', 'ciclo': None}
    erros = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        # ---------- aparelho A: cria e envia ----------
        ctxA, A = await aparelho(b, sb, 'lia@teste.local', erros)
        await A.evaluate("Nuvem.aceitar(['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia'])")
        pa = await A.evaluate("""(async()=>{
          const id = await DB.profiles.save({name:'Teo Teste', age:7, xp:10, stars:5, starsSpent:0, medals:[{id:'m1'}], avatar:{}, foto:'data:image/png;base64,AAAA', lastActive: Date.now()});
          await DB.settings.set('diary:'+id, [{id:1, e:'feliz'}]);
          await DB.settings.set('aac:'+id, {custom:[{id:'c1', nome:'Bola', img:'data:image/png;base64,BBBB'}]});
          for (let i=0;i<3;i++) await DB.attempts.add({profileId:id, ts:Date.now()+i, skill:'emocoes', correct:true});
          await DB.sessions.add({profileId:id, start:Date.now(), stars:3});
          return id})()""")
        await A.evaluate(f"PerfisNuvem.enviar({pa})")
        await sinc(A)
        cid = next(iter(sb.criancas))
        ok('primeiro envio continua sendo um toque em "Enviar"', len(sb.criancas) == 1)
        ok('respostas e rodadas vão sozinhas depois do primeiro envio', len(sb.tentativas) == 3 and len(sb.sessoes) == 1, (len(sb.tentativas), len(sb.sessoes)))
        ok('diário e prancha vão para a nuvem', (cid, 'diary') in sb.dados and (cid, 'aac') in sb.dados)
        ok('foto da prancha não sai do aparelho', sb.dados[(cid, 'aac')]['valor']['custom'][0]['img'] is None and sb.dados[(cid, 'aac')]['valor']['custom'][0]['nome'] == 'Bola')
        ok('foto do perfil não sai do aparelho', 'data:image' not in json.dumps(sb.criancas))
        ok('cada resposta tem identificador próprio (reenvio não duplica)', all(len(k) == 36 for k in sb.tentativas))
        await sinc(A)
        ok('sincronizar de novo não duplica nada', len(sb.tentativas) == 3 and len(sb.sessoes) == 1)

        # ---------- aparelho B: mesma conta, recebe tudo ----------
        ctxB, B = await aparelho(b, sb, 'lia@teste.local', erros)
        await sinc(B)
        pb = await perfis(B)
        ok('outro aparelho da mesma conta recebe a criança sozinho', len(pb) == 1 and pb[0]['name'] == 'Teo Teste' and pb[0]['stars'] == 5, pb)
        pbid = pb[0]['id'] if pb else 0
        ok('… com as respostas e as rodadas', await contar(B, pbid) == 3 and await contar(B, pbid, 'sessions') == 1)
        ok('… com o diário', (await chave(B, 'diary', pbid)) == [{'id': 1, 'e': 'feliz'}])
        ok('… e a prancha sem a foto (que ficou no aparelho A)', (await chave(B, 'aac', pbid))['custom'][0]['img'] is None)

        # ---------- os dois jogam sem internet ----------
        await ctxA.set_offline(True); await ctxB.set_offline(True)
        await A.evaluate(f"""(async()=>{{const p=await DB.profiles.get({pa}); p.stars+=3; p.xp+=20; p.medals.push({{id:'m2'}}); await DB.profiles.save(p);
          const d=await DB.settings.get('diary:{pa}'); d.push({{id:2,e:'calmo'}}); await DB.settings.set('diary:{pa}', d);
          await DB.attempts.add({{profileId:{pa}, ts:Date.now(), skill:'rotina', correct:false}});}})()""")
        await B.evaluate(f"""(async()=>{{const p=await DB.profiles.get({pbid}); p.stars+=5; p.medals.push({{id:'m3'}}); p.name='Teodoro'; p.lastActive=Date.now()+5000; await DB.profiles.save(p);
          const d=await DB.settings.get('diary:{pbid}'); d.push({{id:3,e:'triste'}}); await DB.settings.set('diary:{pbid}', d);
          await DB.attempts.add({{profileId:{pbid}, ts:Date.now(), skill:'amizade', correct:true}}); await DB.attempts.add({{profileId:{pbid}, ts:Date.now()+1, skill:'amizade', correct:true}});}})()""")
        r = await A.evaluate("Sinc.agora()")
        ok('sem internet: nada é enviado e nada se perde', r is None and len(sb.tentativas) == 3)
        await ctxA.set_offline(False); await A.evaluate("window.dispatchEvent(new Event('online'))"); await A.wait_for_timeout(2500)
        ok('internet voltou: envia sozinho', len(sb.tentativas) == 4, len(sb.tentativas))
        await ctxB.set_offline(False); await sinc(B); await sinc(A)
        pa_, pb_ = (await perfis(A))[0], (await perfis(B))[0]
        ok('estrelas: somam o que cada aparelho ganhou (5 + 3 + 5)', pa_['stars'] == 13 and pb_['stars'] == 13, (pa_['stars'], pb_['stars']))
        ok('XP também soma', pa_['xp'] == 30 and pb_['xp'] == 30, (pa_['xp'], pb_['xp']))
        ok('medalhas dos dois aparelhos', sorted(m['id'] for m in pa_['medals']) == ['m1', 'm2', 'm3'] and sorted(m['id'] for m in pb_['medals']) == ['m1', 'm2', 'm3'], pa_['medals'])
        ok('nome mudado num aparelho chega no outro', pa_['name'] == 'Teodoro' and pb_['name'] == 'Teodoro')
        ok('diário: registros dos dois aparelhos', sorted(x['id'] for x in await chave(A, 'diary', pa)) == [1, 2, 3] and sorted(x['id'] for x in await chave(B, 'diary', pbid)) == [1, 2, 3])
        ok('respostas dos dois aparelhos nos dois', await contar(A, pa) == 6 and await contar(B, pbid) == 6 and len(sb.tentativas) == 6, (await contar(A, pa), await contar(B, pbid), len(sb.tentativas)))
        ok('a foto do perfil continua no aparelho A', pa_['foto'] == 'data:image/png;base64,AAAA')
        ok('a foto da prancha continua no aparelho A', (await chave(A, 'aac', pa))['custom'][0]['img'] == 'data:image/png;base64,BBBB')
        ok('nenhuma foto foi para a nuvem', 'data:image' not in json.dumps([sb.criancas, {str(k): v for k, v in sb.dados.items()}, sb.tentativas]))

        # ---------- sincronização automática depois de uma rodada ----------
        await A.evaluate(f"DB.attempts.add({{profileId:{pa}, ts:Date.now(), skill:'emocoes', correct:true}})")
        await A.wait_for_timeout(5500)
        ok('resposta nova vai sozinha alguns segundos depois', len(sb.tentativas) == 7, len(sb.tentativas))

        # ---------- convidada só com "ver o progresso" ----------
        sb.vinculos.append({'crianca_id': cid, 'usuario_id': gil, 'papel': 'profissional', 'principal': False, 'pode_ver_progresso': True,
                            'pode_registrar': False, 'pode_editar': False, 'criado_em': 'x'})
        ctxC, C = await aparelho(b, sb, 'gil@teste.local', erros)
        await sinc(C)
        pc = await perfis(C); pcid = pc[0]['id'] if pc else 0
        ok('convidada recebe a criança compartilhada', len(pc) == 1 and pc[0]['name'] == 'Teodoro')
        ok('… e o progresso (pode ver)', await contar(C, pcid) == 7)
        await C.evaluate(f"(async()=>{{await DB.attempts.add({{profileId:{pcid}, ts:Date.now(), skill:'x', correct:true}}); const p=await DB.profiles.get({pcid}); p.name='Outro nome'; await DB.profiles.save(p);}})()")
        await sinc(C)
        ok('só "ver": as rodadas dela não sobem', len(sb.tentativas) == 7)
        ok('só "ver": não muda o perfil na nuvem', sb.criancas[cid]['dados']['name'] == 'Teodoro')
        r = await C.evaluate(f"(async()=>{{const p=await DB.profiles.get({pcid}); try {{ await Sinc.apagarPerfil(p, true); return 'apagou'; }} catch(e) {{ return e.message; }}}})()")
        ok('convidada não apaga a criança de todos os aparelhos', 'Só quem tem o cadastro' in r and cid in sb.criancas, r)
        ctxC2, C = await aparelho(b, sb, 'gil@teste.local', erros); await ctxC.close()   # aparelho novo da Gil
        sb.vinculos[-1]['pode_registrar'] = True
        await sinc(C); pcid = (await perfis(C))[0]['id']
        await C.evaluate(f"DB.attempts.add({{profileId:{pcid}, ts:Date.now(), skill:'x', correct:true}})")
        await sinc(C)
        ok('com "registrar": as rodadas dela sobem', len(sb.tentativas) == 8, len(sb.tentativas))

        # ---------- anotações do profissional ----------
        await C.evaluate(f"""(async()=>{{await DB.settings.set('pro:{{0}}'.replace('{{0}}',{pcid}), {{resp:'Mãe', notes:'Evolução boa', start:null}});
          await DB.settings.set('pro-sessoes:'+{pcid}, [{{id:'s1', date:Date.now(), dur:50, notes:'Primeira sessão'}}]);}})()""")
        await sinc(C)
        meus = [a for a in sb.anotacoes.values() if a['autor_id'] == gil]
        ok('anotações da profissional vão para a nuvem, no nome dela', len(meus) == 2 and {a['tipo'] for a in meus} == {'atendimento', 'sessao'}, meus)
        ctxC3, C3 = await aparelho(b, sb, 'gil@teste.local', erros)
        await sinc(C3); p3 = (await perfis(C3))[0]['id']
        ok('outro aparelho da profissional recebe as anotações dela', (await chave(C3, 'pro', p3) or {}).get('notes') == 'Evolução boa' and len(await chave(C3, 'pro-sessoes', p3) or []) == 1)
        await C3.evaluate(f"(async()=>{{const l=await DB.settings.get('pro-sessoes:{p3}'); l.push({{id:'s2', date:Date.now(), dur:40, notes:'Segunda'}}); await DB.settings.set('pro-sessoes:{p3}', l);}})()")
        await C.evaluate(f"(async()=>{{const l=await DB.settings.get('pro-sessoes:{pcid}'); l.push({{id:'s3', date:Date.now(), dur:30, notes:'Terceira'}}); await DB.settings.set('pro-sessoes:{pcid}', l);}})()")
        await sinc(C3); await sinc(C); await sinc(C3)
        ids = lambda l: sorted(x['id'] for x in (l or []))
        ok('sessões registradas em dois aparelhos se juntam', ids(await chave(C, 'pro-sessoes', pcid)) == ['s1', 's2', 's3'] and ids(await chave(C3, 'pro-sessoes', p3)) == ['s1', 's2', 's3'])
        await ctxC3.close()
        await sinc(A)
        ok('a responsável não recebe as anotações da profissional', await chave(A, 'pro', pa) is None and await chave(A, 'pro-sessoes', pa) is None)

        # ---------- apagar só neste aparelho ----------
        await B.evaluate(f"(async()=>{{const p=await DB.profiles.get({pbid}); await Sinc.apagarPerfil(p, false);}})()")
        await sinc(B)
        ok('apagado só neste aparelho: não volta sozinho', len(await perfis(B)) == 0 and cid in sb.criancas)
        ok('… e a nuvem continua com tudo', len(sb.tentativas) == 8)
        await B.evaluate("App.go('parent')"); await B.wait_for_timeout(500)
        from telas import pin
        await pin(B); await B.wait_for_timeout(400)
        if await B.locator('.pin-pad').count(): await pin(B); await B.wait_for_timeout(600)
        await B.click('.tab[data-t="conta"]'); await B.wait_for_timeout(1500)
        ok('a aba Conta mostra a sincronização automática', 'Sincronização automática' in await B.evaluate("document.body.textContent"))
        await B.click(f'[data-baixar="{cid}"]'); await B.wait_for_timeout(1500)
        pb = await perfis(B)
        ok('"Baixar neste aparelho" traz de volta, com as respostas', len(pb) == 1 and await contar(B, pb[0]['id']) == 8, pb)

        # ---------- perdeu o acesso ----------
        sb.vinculos = [v for v in sb.vinculos if v['usuario_id'] != gil]
        await sinc(C)
        pc = await C.evaluate("DB.profiles.all()")
        ok('perdeu o acesso: a cópia do aparelho é mantida, desligada da nuvem', len(pc) == 1 and not pc[0].get('nuvem'), pc)
        ok('perdeu o acesso: a profissional continua com as próprias anotações no aparelho', len(await chave(C, 'pro-sessoes', pc[0]['id']) or []) == 3)
        ok('… e o aviso é mostrado', 'não tem mais acesso' in await C.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' ')"))

        # profissional volta a ter acesso, num aparelho novo, e escreve anotações
        sb.vinculos.append({'crianca_id': cid, 'usuario_id': gil, 'papel': 'profissional', 'principal': False, 'pode_ver_progresso': True,
                            'pode_registrar': True, 'pode_editar': False, 'criado_em': 'x'})
        ctxC4, C4 = await aparelho(b, sb, 'gil@teste.local', erros)
        await sinc(C4); p4 = (await perfis(C4))[0]['id']
        ok('anotações antigas da profissional voltam com o novo acesso', len(await chave(C4, 'pro-sessoes', p4) or []) == 3)

        # ---------- dono apaga em todos ----------
        await A.evaluate(f"(async()=>{{const p=await DB.profiles.get({pa}); await Sinc.apagarPerfil(p, true);}})()")
        ok('apagar em todos: some da nuvem', cid not in sb.criancas)
        ok('… e do aparelho A, com diário e prancha', len(await A.evaluate("DB.profiles.all()")) == 0 and await chave(A, 'diary', pa) is None and await chave(A, 'aac', pa) is None)
        bid = (await perfis(B))[0]['id']
        await sinc(B)
        ok('… e do aparelho B na sincronização seguinte', len(await B.evaluate("DB.profiles.all()")) == 0 and await contar(B, bid) == 0 and await chave(B, 'diary', bid) is None)
        ok('… com aviso de que foi o responsável', 'Apagado em todos os aparelhos' in await B.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' ')"))

        await sinc(C4)
        todos = await C4.evaluate("DB.profiles.all()")
        ok('profissional: o perfil vira "arquivado" só com as anotações dela', len(todos) == 1 and todos[0].get('arquivado') and not todos[0].get('nuvem'), todos)
        na = todos[0]['id'] if todos else 0
        ok('… as sessões registradas continuam', len(await chave(C4, 'pro-sessoes', na) or []) == 3 and (await chave(C4, 'pro', na) or {}).get('notes') == 'Evolução boa')
        ok('… o progresso e os dados da criança saem', await contar(C4, na) == 0 and await contar(C4, p4) == 0 and await chave(C4, 'diary', na) is None and await chave(C4, 'diary', p4) is None)
        await C4.evaluate("App.go('profiles')"); await C4.wait_for_timeout(800)
        ok('… e não aparece em "Quem vai jogar?"', 'Teodoro' not in await C4.evaluate("document.querySelector('#app')?.textContent || document.body.textContent"))
        ok('… com aviso para a profissional', 'Suas anotações foram guardadas' in await C4.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' ')"))

        # ---------- perfil só local nunca sobe sozinho ----------
        await A.evaluate("DB.profiles.save({name:'Só Local', age:5, stars:0, xp:0, medals:[], avatar:{}})")
        await sinc(A)
        ok('perfil que nunca foi enviado continua só no aparelho', len(sb.criancas) == 0)

        # ---------- backup não leva o identificador do aparelho ----------
        bk = await A.evaluate("DB.exportAll().then(d=>d.settings.map(x=>x.key))")
        ok('backup não leva o identificador do aparelho nem o cursor', 'dispositivoId' not in bk and 'nuvemCursor' not in bk, bk)

        ok('sem erros de JavaScript', not erros, erros[:3])

        # ---------- versão oficial ----------
        sb.chamadas.clear()
        ctxO, O = await aparelho(b, sb, None, erros, 8797)
        tem = await O.evaluate("typeof Sinc !== 'undefined' && Nuvem.ativa()")
        await O.evaluate("DB.attempts.add({profileId:1, ts:Date.now()})"); await O.wait_for_timeout(5000)
        daqui = [c for c in sb.chamadas if c[2].get('origin', '').endswith(':8797')]
        ok('versão oficial: sincronização desligada e nenhuma chamada à nuvem', not tem and not daqui, daqui[:2])
        await b.close()
    print(f'\n{sum(1 for _, c in res if c)} de {len(res)} verificações passaram')

asyncio.run(main())
