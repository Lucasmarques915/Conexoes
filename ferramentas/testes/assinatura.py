"""Testes da etapa de assinatura (Supabase e Asaas simulados). Dev em 8766; cópia oficial em 8797."""
import asyncio, json, time, uuid
from playwright.async_api import async_playwright
from telas import pin
from simulador_supabase import Falso, URL

res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra else ''))

def novo(sb, email, nome, papel='responsavel'):
    uid = str(uuid.uuid4())
    sb.usuarios[uid] = {'email': email, 'senha': 'senhaForte123', 'confirmado': True, 'redirect': ''}
    sb.contas[uid] = {'id': uid, 'nome': nome, 'papel': papel, 'registro_profissional': None}
    return uid
async def tela(pg): return await pg.evaluate("document.body.dataset.screen")
async def texto(pg): return (await pg.evaluate("document.querySelector('#app').textContent")).replace('\xa0', ' ')
async def toasts(pg): return await pg.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' | ')")
async def ir(pg, nome, espera=1200):
    await pg.evaluate(f"App.go('{nome}')"); await pg.wait_for_timeout(espera)

async def main():
    sb = Falso()
    lia = novo(sb, 'lia@teste.local', 'Lia')
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        ctx = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})
        await ctx.route(URL + '/**', sb.rota)
        foi_para = []
        async def asaas(route):
            foi_para.append(route.request.url); await route.fulfill(status=200, content_type='text/html', body='<h1>Pagamento Asaas (simulado)</h1>')
        await ctx.route('https://sandbox.asaas.com/**', asaas)
        pg = await ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1500)
        pid = await pg.evaluate("(async()=>{await DB.open(); const a = await DB.profiles.save({name:'Tom Teste', age:8, xp:0, stars:0, avatar:{}}); await DB.attempts.add({profileId:a, ts:Date.now(), area:'emocoes', correct:true}); return a})()")

        # 1) sem conta
        await ir(pg, 'profiles')
        ok('sem conta: jogar leva para a tela de acesso', await tela(pg) == 'acesso', await tela(pg))
        t = await texto(pg)
        ok('tela de acesso oferece entrar/criar conta e fala dos 5 dias grátis', 'Entrar' in t and 'Criar conta' in t and '5 dias grátis' in t)
        await pg.click('#ac-pais'); await pg.wait_for_timeout(800)
        ok('Área dos responsáveis continua aberta sem assinatura (backup e relatórios)', await tela(pg) == 'parent')
        await pin(pg); await pin(pg); await pg.wait_for_timeout(500)
        ok('… e funciona (aba Backup disponível)', await pg.locator('.tab[data-t="backup"]').count() == 1)

        # 2) com conta, sem aceites e sem plano
        await ir(pg, 'acesso', 1500)
        await pg.fill('#c-email', 'lia@teste.local'); await pg.fill('#c-senha', 'senhaForte123'); await pg.click('#f-entrar button[type=submit]'); await pg.wait_for_timeout(1800)
        ok('logado sem aceites: pede os aceites antes dos planos', 'Antes de continuar' in await texto(pg) and await pg.locator('[data-plano]').count() == 0)
        await pg.check('input[data-c="termos_de_uso"]'); await pg.check('input[data-c="politica_de_privacidade"]'); await pg.check('input[data-c="maioridade"]'); await pg.click('#c-aceitar'); await pg.wait_for_timeout(1800)
        t = await texto(pg)
        ok('depois dos aceites: mostra os planos Família e Profissional', 'Família' in t and 'Profissional' in t and await pg.locator('[data-plano]').count() == 2, t[:300])
        ok('preços mensais: R$ 24,90 e R$ 69,90', 'R$ 24,90' in t and 'R$ 69,90' in t)
        ok('Clínica aparece como "Em breve", sem botão', 'Em breve' in t and await pg.locator('[data-plano="clinica"]').count() == 0)
        ok('botão diz "Começar 5 dias grátis"', await pg.locator('[data-plano="familia"]').text_content() == 'Começar 5 dias grátis')
        await pg.click('[data-ciclo="anual"]'); await pg.wait_for_timeout(1500); t = await texto(pg)
        ok('anual: R$ 249,00 (equivale a R$ 20,75/mês)', 'R$ 249,00' in t and 'R$ 20,75' in t, t[:400])
        await pg.click('[data-ciclo="mensal"]'); await pg.wait_for_timeout(1500)
        await ir(pg, 'profiles')
        ok('sem plano: continua sem poder jogar', await tela(pg) == 'acesso')

        # 3) assinar → página do Asaas
        await pg.click('[data-plano="familia"]'); await pg.wait_for_timeout(400)
        m = (await pg.evaluate("document.querySelector('.modal').textContent")).replace('\xa0', ' ')
        dia = time.strftime('%d/%m/%Y', time.localtime(time.time() + 5 * 86400))
        ok('confirmação mostra valor, data da 1ª cobrança e como cancelar', 'R$ 24,90' in m and dia in m and 'cancelar' in m, m)
        await pg.locator('.modal .actions button', has_text='Ir para o pagamento').click(); await pg.wait_for_timeout(1500)
        ok('vai para a página de pagamento do Asaas', foi_para and foi_para[0].startswith('https://sandbox.asaas.com/checkoutSession/show'), foi_para)
        ok('função chamada com plano Família mensal e com o login', sb.funcoes and sb.funcoes[-1][:2] == ('assinatura-checkout', {'plano': 'familia', 'ciclo': 'mensal'}) and sb.funcoes[-1][2] == lia)
        ok('o app nunca vê dados de cartão', all('card' not in json.dumps(f[1]).lower() for f in sb.funcoes))

        # 4) volta do pagamento (o aviso do Asaas já chegou)
        sb.assinaturas[lia].update(status='teste', teste_usado=True, teste_ate='2026-12-24T12:00:00Z')
        await pg.goto('http://localhost:8766/index.html?assinatura=ok'); await pg.wait_for_timeout(2000)
        ok('volta do pagamento: aviso e endereço limpo', 'Cartão informado' in await toasts(pg) and 'assinatura=' not in pg.url, pg.url)
        await ir(pg, 'profiles')
        ok('com teste grátis ativo: pode jogar', await tela(pg) == 'profiles', await tela(pg))
        await pg.evaluate(f"(async()=>{{await App.setProfile(await DB.profiles.get({pid}))}})()")
        await ir(pg, 'menu')
        ok('… e entrar no menu do jogo com um perfil', await tela(pg) == 'menu')

        # 5) aba Conta: assinatura e cancelamento
        await ir(pg, 'parent', 700)
        if await pg.locator('.pin-pad').count(): await pin(pg)
        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(1800)
        q = await pg.evaluate("(document.querySelector('#c-assinatura')||{}).textContent||''")
        ok('quadro Assinatura: plano, teste grátis e data da 1ª cobrança', 'Família' in q and 'Teste grátis' in q and '24/12/2026' in q, q)
        ok('… mostra o uso do limite de crianças', 'de 2' in q, q)

        # limite de crianças (Família = 2)
        ids = [str(uuid.uuid4()), str(uuid.uuid4())]
        for i in ids:
            sb.criancas[i] = {'id': i, 'dados': {'name': 'X'}, 'versao': 1, 'atualizado_em': 'x'}
            sb.vinculos.append({'crianca_id': i, 'usuario_id': lia, 'papel': 'responsavel', 'principal': True, 'pode_ver_progresso': True, 'pode_registrar': True, 'pode_editar': True, 'criado_em': 'x'})
        await pg.evaluate("Nuvem.aceitar(['dados_de_criancas_na_nuvem','autorizacao_familia'])")
        r = await pg.evaluate(f"PerfisNuvem.enviar({pid}).then(()=>'enviou', e=>e.message)")
        ok('limite do plano: 3ª criança recusada com mensagem clara', 'permite até 2 crianças' in r, r)

        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(1800)
        await pg.click('#as-cancelar'); await pg.wait_for_timeout(300)
        m = (await pg.evaluate("document.querySelector('.modal').textContent")).replace('\xa0', ' ')
        ok('cancelar no teste: avisa que nada será cobrado', 'nada será cobrado' in m and 'não são apagados' in m, m)
        await pg.locator('.modal .actions button', has_text='Cancelar assinatura').last.click(); await pg.wait_for_timeout(1500)
        ok('cancelar no teste: avisa que continua usando até o fim do teste', 'continua usando até' in m, m)
        ok('cancelamento chama a função do servidor', sb.funcoes[-1][0] == 'assinatura-cancelar' and sb.assinaturas[lia]['status'] == 'cancelada')
        t = await texto(pg)
        ok('cartão mostra "Cancelada" e até quando vale o acesso', 'Cancelada' in t and 'Acesso até' in t, t[-600:])
        await ir(pg, 'menu')
        ok('cancelou no teste: continua jogando até o fim do teste', await tela(pg) == 'menu', await tela(pg))
        sb.assinaturas[lia]['status'] = 'encerrada'   # o teste acabou
        await pg.evaluate("Assinatura.atualizar()"); await pg.wait_for_timeout(500)
        await ir(pg, 'menu')
        ok('quando o teste acaba: volta para a tela de planos', await tela(pg) == 'acesso')
        ok('… com "Assinar" (o teste grátis já foi usado)', await pg.locator('[data-plano="familia"]').text_content() == 'Assinar')
        dados = await pg.evaluate(f"(async()=>({{p:(await DB.profiles.all()).length, a:(await DB.attempts.byProfile({pid})).length}}))()")
        ok('nada do aparelho foi apagado', dados == {'p': 1, 'a': 1}, dados)

        # 6) sem internet: 7 dias
        sb.assinaturas[lia]['status'] = 'ativa'
        await pg.evaluate("Assinatura.atualizar()"); await pg.wait_for_timeout(500)
        await ctx.unroute(URL + '/**'); await ctx.route(URL + '/**', lambda r: r.abort())
        await pg.evaluate("(async()=>{const c=await DB.settings.get('assinaturaCache'); c.verificadoEm=Date.now()-6*864e5; await DB.settings.set('assinaturaCache', c)})()")
        await pg.reload(); await pg.wait_for_timeout(1800)
        await ir(pg, 'profiles')
        ok('sem internet há 6 dias: continua jogando', await tela(pg) == 'profiles', await tela(pg))
        await pg.evaluate("(async()=>{const c=await DB.settings.get('assinaturaCache'); c.verificadoEm=Date.now()-8*864e5; await DB.settings.set('assinaturaCache', c)})()")
        await pg.reload(); await pg.wait_for_timeout(1800)
        await ir(pg, 'profiles', 2000)
        ok('sem internet há 8 dias: pede para conectar', await tela(pg) == 'acesso' and 'Conecte-se à internet' in await texto(pg), (await texto(pg))[:200])
        await ctx.unroute(URL + '/**'); await ctx.route(URL + '/**', sb.rota)
        await pg.click('#ac-de-novo'); await pg.wait_for_timeout(2000)
        ok('com internet de novo: "Tentar de novo" libera o jogo', await tela(pg) == 'profiles', await tela(pg))

        # 7) backup não leva nem importa a confirmação da assinatura
        bk = await pg.evaluate("(async()=>{const d=await DB.exportAll(); return d.settings.map(x=>x.key)})()")
        ok('backup não leva a confirmação da assinatura', 'assinaturaCache' not in bk)
        await pg.evaluate("(async()=>{const d=await DB.exportAll(); d.settings.push({key:'assinaturaCache', value:{conta:'x', dados:{acesso:true}, compartilhadas:[], verificadoEm:Date.now()}}); await DB.importAll(d)})()")
        c = await pg.evaluate("(async()=>(await DB.settings.get('assinaturaCache')).conta)()")
        ok('importar um backup não consegue liberar o jogo', c == lia, c)

        # 8) convidado sem plano: só joga com a criança compartilhada
        rui = novo(sb, 'rui@teste.local', 'Rui', 'profissional')
        cid = str(uuid.uuid4())
        sb.criancas[cid] = {'id': cid, 'dados': {'name': 'Bel'}, 'versao': 1, 'atualizado_em': 'x'}
        sb.vinculos.append({'crianca_id': cid, 'usuario_id': rui, 'papel': 'profissional', 'principal': False, 'pode_ver_progresso': True, 'pode_registrar': True, 'pode_editar': False, 'criado_em': 'x'})
        sb.consent.extend([{'id': str(uuid.uuid4()), 'tipo': t, 'usuario_id': rui, 'aceito_em': 'x', 'revogado_em': None, 'versao_documento': 'rascunho-2026-12b'} for t in ('termos_de_uso', 'politica_de_privacidade', 'maioridade')])
        bel = await pg.evaluate(f"(async()=>await DB.profiles.save({{name:'Bel', age:6, xp:0, stars:0, avatar:{{}}, nuvem:{{id:'{cid}', conta:'outra'}}}}))()")
        await pg.evaluate("(async()=>{await Nuvem.sair(); await Nuvem.entrar('rui@teste.local','senhaForte123'); await Assinatura.atualizar()})()")
        await pg.evaluate(f"(async()=>{{await App.setProfile(await DB.profiles.get({bel}))}})()"); await ir(pg, 'menu')
        ok('convidado sem plano joga com a criança compartilhada', await tela(pg) == 'menu', await tela(pg))
        await pg.evaluate(f"(async()=>{{await App.setProfile(await DB.profiles.get({pid}))}})()"); await ir(pg, 'menu')
        ok('… mas não com outras crianças', await tela(pg) == 'acesso', await tela(pg))
        await ir(pg, 'newProfile')
        ok('… e não cria perfis novos', await tela(pg) == 'acesso')
        ok('convidado vê o aviso de conta de convidado e os planos', 'conta é de convidado' in await texto(pg) and await pg.locator('[data-plano]').count() == 2)

        # 9) renovação do token: uma só, mesmo com chamadas ao mesmo tempo
        await pg.evaluate("(async()=>{const s=await DB.settings.get('nuvemSessao'); s.expires_at=1; await DB.settings.set('nuvemSessao', s)})()")
        await pg.reload(); await pg.wait_for_timeout(300)
        n0 = sum(1 for c in sb.chamadas if c[1] == '/auth/v1/token')
        await pg.evaluate("Promise.all([Nuvem.token(), Nuvem.token(), Nuvem.token()])"); await pg.wait_for_timeout(1500)
        n1 = sum(1 for c in sb.chamadas if c[1] == '/auth/v1/token')
        ok('token vencido: uma única renovação mesmo com várias chamadas juntas', n1 - n0 <= 1, n1 - n0)
        ok('sem erros de JavaScript', not erros, erros)
        await ctx.close()

        # 10) versão oficial (sem backend): sem bloqueio
        ctx = await b.new_context(service_workers='block'); pg = await ctx.new_page()
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1500)
        await ir(pg, 'profiles')
        ok('versão oficial atual: continua sem conta e sem bloqueio', await tela(pg) == 'profiles')
        await b.close()
    print(f"\n{sum(1 for _, c in res if c)} de {len(res)} verificações passaram")

asyncio.run(main())
