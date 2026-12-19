"""Testes da Etapa 5: perfis na nuvem e permissões (Supabase simulado).
Servidores: dev em 8766 (com env.js)."""
import asyncio, json, re, uuid
from playwright.async_api import async_playwright
from telas import pin
from simulador_supabase import Falso, URL

res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra else ''))

def novo_usuario(sb, email, nome, papel):
    uid = str(uuid.uuid4())
    sb.usuarios[uid] = {'email': email, 'senha': 'senhaForte123', 'confirmado': True, 'redirect': ''}
    sb.contas[uid] = {'id': uid, 'nome': nome, 'papel': papel, 'registro_profissional': None}
    return uid

async def toasts(pg): return await pg.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' | ')")
async def texto(pg, sel='#c-criancas'): return await pg.evaluate(f"(document.querySelector('{sel}')||{{}}).textContent||''")
async def aba_conta(pg):
    await pg.evaluate("App.go('parent')"); await pg.wait_for_timeout(500)
    if await pg.locator('.pin-pad').count(): await pin(pg)
    await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(1200)
def linha(pg, nome): return pg.locator('#c-criancas li', has_text=nome)

async def main():
    sb = Falso()
    bia = novo_usuario(sb, 'bia@teste.local', 'Bia', 'profissional')
    caio = novo_usuario(sb, 'caio@teste.local', 'Caio', 'profissional')
    for _u in list(sb.contas):
        sb.assinaturas[_u] = {'status': 'cortesia', 'plano': 'profissional', 'ciclo': None}
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        ctx = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})
        await ctx.route(URL + '/**', sb.rota)
        pg = await ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1500)

        # Permissões: mesma regra do banco
        perm = await pg.evaluate("""() => {
          const t = v => { const p = Permissoes.de(v); return [p.verProgresso, p.registrar, p.editar, p.administrar, p.excluir].map(Number).join(''); };
          return {
            dono: t({ papel: 'responsavel', principal: true }),
            donoProf: t({ papel: 'profissional', principal: true }),
            resp: t({ papel: 'responsavel', principal: false }),
            profVer: t({ papel: 'profissional', pode_ver_progresso: true }),
            profReg: t({ papel: 'profissional', pode_ver_progresso: true, pode_registrar: true }),
            profNada: t({ papel: 'profissional' }),
            semVinculo: t(null)
          }; }""")
        esperado = {'dono': '11111', 'donoProf': '11111', 'resp': '11110', 'profVer': '10000', 'profReg': '11000', 'profNada': '00000', 'semVinculo': '00000'}
        ok('permissões no app = regras do banco (7 casos)', perm == esperado, perm)

        # perfis fictícios locais (um com foto embutida)
        pids = await pg.evaluate("""(async()=>{await DB.open();
          const a = await DB.profiles.save({name:'Léo Teste', age:7, xp:0, stars:3, avatar:{}, foto:'data:image/png;base64,AAAA', medalhas:['x']});
          await DB.attempts.add({profileId:a, ts:Date.now(), area:'emocoes', correct:true});
          const m = await DB.profiles.save({name:'Mia Teste', age:9, xp:0, stars:0, avatar:{}});
          return [a, m]})()""")
        leo, mia = pids
        await pg.evaluate("(async()=>{await Nuvem.entrar('bia@teste.local','senhaForte123'); await Nuvem.aceitar(['termos_de_uso','politica_de_privacidade','maioridade'])})()")
        await pg.evaluate("App.go('parent')"); await pin(pg); await pin(pg); await pg.wait_for_timeout(600)
        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(1200)
        t = await texto(pg)
        ok('lista os perfis do aparelho como "Só neste aparelho"', 'Léo Teste' in t and 'Mia Teste' in t and t.count('Só neste aparelho') == 2, t[:200])
        ok('avisa que precisa autorizar dados das crianças', 'autorize antes' in t)
        await linha(pg, 'Léo Teste').locator('[data-env]').click(); await pg.wait_for_timeout(800)
        ok('sem autorização, nada é enviado e aparece o motivo', not sb.criancas and 'autorize' in await toasts(pg), await toasts(pg))

        await pg.evaluate("Nuvem.aceitar(['dados_de_criancas_na_nuvem','autorizacao_familia'])")
        await aba_conta(pg)
        await linha(pg, 'Léo Teste').locator('[data-env]').click(); await pg.wait_for_timeout(1200)
        ok('perfil enviado para a nuvem', len(sb.criancas) == 1)
        cid, c = next(iter(sb.criancas.items()))
        ok('id na nuvem é um UUID gerado no aparelho', re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', cid), cid)
        ok('foto embutida não vai para a nuvem', 'data:' not in json.dumps(c['dados']) and c['dados'].get('foto') is None, c['dados'].get('foto'))
        ok('id local e marca de nuvem não vão nos dados', 'id' not in c['dados'] and 'nuvem' not in c['dados'])
        ok('demais dados do perfil vão inteiros', c['dados']['name'] == 'Léo Teste' and c['dados']['medalhas'] == ['x'])
        loc = await pg.evaluate(f"(async()=>await DB.profiles.get({leo}))()")
        ok('perfil do aparelho guarda o id da nuvem e a conta', loc['nuvem']['id'] == cid and loc['nuvem']['conta'] == bia and loc.get('foto', '').startswith('data:'), loc.get('nuvem'))
        ok('vínculo de dono criado com o papel da conta', sb.vinc(cid, bia) and sb.vinc(cid, bia)['principal'] and sb.vinc(cid, bia)['papel'] == 'profissional')
        t = await texto(pg)
        ok('tela mostra "Na nuvem" para o Léo', 'Na nuvem' in await linha(pg, 'Léo Teste').text_content())

        # atualizar cópia não duplica
        await pg.evaluate(f"(async()=>{{const p=await DB.profiles.get({leo}); p.stars=10; await DB.profiles.save(p)}})()")
        await pg.wait_for_timeout(5500)
        ok('mudança no perfil vai sozinha para a mesma criança, sem duplicar', len(sb.criancas) == 1 and sb.criancas[cid]['dados']['stars'] == 10 and sb.criancas[cid]['versao'] >= 2, sb.criancas[cid].get('versao'))

        # quem tem acesso
        sb.vinculos.append({'crianca_id': cid, 'usuario_id': caio, 'papel': 'profissional', 'principal': False, 'pode_ver_progresso': True, 'pode_registrar': False, 'pode_editar': False, 'criado_em': '2026-12-18T21:05:00Z'})
        await linha(pg, 'Léo Teste').locator('[data-ac]').click(); await pg.wait_for_timeout(800)
        m = await pg.evaluate("document.querySelector('.modal').textContent")
        ok('"Quem tem acesso" mostra você como dono do cadastro', 'Bia' in m and 'você' in m and 'dono do cadastro' in m, m[:300])
        ok('"Quem tem acesso" mostra o outro profissional e o que ele pode', 'Caio' in m and 'vê o progresso' in m and 'joga e registra' not in m.split('Caio')[1], m[:400])
        await pg.locator('.modal .actions button', has_text='Fechar').click()

        # criança só na nuvem (compartilhada com a Bia)
        nina = str(uuid.uuid4())
        sb.criancas[nina] = {'id': nina, 'dados': {'name': 'Nina Teste'}, 'versao': 1, 'atualizado_em': '2026-12-18T21:06:00Z'}
        sb.vinculos.append({'crianca_id': nina, 'usuario_id': caio, 'papel': 'profissional', 'principal': True, 'pode_ver_progresso': True, 'pode_registrar': True, 'pode_editar': True, 'criado_em': 'x'})
        sb.vinculos.append({'crianca_id': nina, 'usuario_id': bia, 'papel': 'profissional', 'principal': False, 'pode_ver_progresso': True, 'pode_registrar': True, 'pode_editar': False, 'criado_em': 'y'})
        await aba_conta(pg)
        ln = await linha(pg, 'Nina Teste').text_content()
        ok('criança compartilhada aparece em "Só na nuvem" com as permissões da conta', 'Na nuvem, não neste aparelho' in ln and 'vê o progresso' in ln and 'joga e registra respostas' in ln and 'muda configurações' not in ln, ln)
        ok('em criança de outro dono não há botão de apagar', await linha(pg, 'Nina Teste').locator('[data-apg]').count() == 0)

        # outra conta no mesmo aparelho
        await pg.evaluate("(async()=>{await Nuvem.sair(); await Nuvem.entrar('caio@teste.local','senhaForte123'); await Nuvem.aceitar(['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia'])})()")
        await aba_conta(pg)
        ln = await linha(pg, 'Léo Teste').text_content()
        ok('com outra conta, o perfil aparece como "Enviado por outra conta"', 'Enviado por outra conta' in ln, ln)
        ok('… sem aparecer repetido em "Só na nuvem"', (await texto(pg)).count('Léo Teste') == 1)
        ok('… e sem botão de enviar ou apagar', await linha(pg, 'Léo Teste').locator('[data-env],[data-apg]').count() == 0)
        r = await pg.evaluate(f"PerfisNuvem.enviar({leo}).then(()=>'enviou', e=>e.message)")
        ok('outra conta não consegue sobrescrever pelo app', 'outra conta' in r and sb.criancas[cid]['versao'] == 2, r)
        r = await pg.evaluate(f"PerfisNuvem.apagarDaNuvem({leo}).then(()=>'apagou', e=>e.message)")
        ok('profissional sem ser dono não apaga a cópia da nuvem', cid in sb.criancas, r)

        # dono apaga da nuvem; aparelho mantém tudo
        await pg.evaluate("(async()=>{await Nuvem.sair(); await Nuvem.entrar('bia@teste.local','senhaForte123')})()")
        await aba_conta(pg)
        await linha(pg, 'Léo Teste').locator('[data-apg]').click(); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Apagar da nuvem').click(); await pg.wait_for_timeout(1000)
        loc = await pg.evaluate(f"(async()=>({{p:await DB.profiles.get({leo}), a:(await DB.attempts.byProfile({leo})).length}}))()")
        ok('dono apaga a cópia da nuvem (e os acessos)', cid not in sb.criancas and not any(v['crianca_id'] == cid for v in sb.vinculos))
        ok('perfil e respostas continuam no aparelho', loc['p'] and loc['p']['name'] == 'Léo Teste' and 'nuvem' not in loc['p'] and loc['a'] == 1, loc)
        ok('Léo volta a "Só neste aparelho"', 'Só neste aparelho' in await linha(pg, 'Léo Teste').text_content())

        # excluir perfil local avisa sobre a cópia na nuvem
        await linha(pg, 'Mia Teste').locator('[data-env]').click(); await pg.wait_for_timeout(1000)
        await pg.evaluate(f"(()=>{{App.go('parent')}})()"); await pg.wait_for_timeout(500)
        if await pg.locator('.pin-pad').count(): await pin(pg)
        await pg.select_option('#psel', str(mia)); await pg.wait_for_timeout(600)
        await pg.click('.tab[data-t="perfil"]'); await pg.wait_for_timeout(700)
        await pg.click('#del'); await pg.wait_for_timeout(300)
        m = await pg.evaluate("document.querySelector('.modal').textContent")
        ok('excluir perfil ligado à nuvem avisa que vai perguntar onde apagar', 'ligado à nuvem' in m and 'em todos' in m, m[:200])
        await pg.locator('.modal .actions button', has_text='Cancelar').click()
        ok('nenhuma chamada usou outra chave além da publicável', all(c[2].get('apikey', '').startswith('sb_publishable_') for c in sb.chamadas))
        ok('sem erros de JavaScript', not erros, erros)
        await b.close()
    print(f"\n{sum(1 for _, c in res if c)} de {len(res)} verificações passaram")

asyncio.run(main())
