import uuid
"""Testes da Etapa 4: cadastro, login, consentimento, troca de senha e saída.
O Supabase é SIMULADO aqui (sem internet): as respostas imitam o formato real
de /auth/v1 e /rest/v1. O teste real é feito no projeto Conexões Desenvolvimento.
Servidores: dev em 8766 (com env.js); cópia oficial em 8797."""
import asyncio, json, re, time, uuid
from playwright.async_api import async_playwright
from telas import pin
from simulador_supabase import Falso, URL
res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra else ''))

async def texto(pg): return await pg.evaluate("document.querySelector('#app').textContent")

async def main():
    sb = Falso()
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        ctx = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})
        await ctx.route(URL + '/**', sb.rota)
        pg = await ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1500)
        # dados locais que não podem sumir
        pid = await pg.evaluate("(async()=>{await DB.open(); return await DB.profiles.save({name:'Teste Local',age:7,xp:0,stars:3,avatar:{}})})()")
        await pg.evaluate("(async()=>{await DB.attempts.add({profileId:%d, ts:Date.now(), area:'emocoes', correct:true})})()" % pid)
        antes = await pg.evaluate("(async()=>({p:(await DB.profiles.all()).length, a:(await DB.attempts.byProfile(%d)).length}))()" % pid)

        await pg.evaluate("App.go('parent')"); await pin(pg); await pin(pg); await pg.wait_for_timeout(800)
        aba = pg.locator('.tab[data-t="conta"]')
        ok('aba ☁️ Conta aparece na versão de testes', await aba.count() == 1)
        await aba.click(); await pg.wait_for_timeout(500)
        ok('sem conta: mostra Entrar e Criar conta, e explica que jogar pede conta e que a nuvem é opcional', (lambda t: all(k in t for k in ['Entrar', 'Criar conta', 'preciso uma conta', 'nuvem é opcional']))(await texto(pg)))

        # criar conta (com confirmação por e-mail)
        await pg.click('.tab[data-m="criar"]')
        await pg.fill('#c-nome', 'Bia Teste'); await pg.fill('#c-email', 'bia@teste.local'); await pg.fill('#c-senha', 'curta')
        await pg.check('input[name=c-papel][value=profissional]')
        await pg.click('#f-criar button[type=submit]'); await pg.wait_for_timeout(400)
        ok('senha curta é recusada antes de enviar', not any(c[1] == '/auth/v1/signup' for c in sb.chamadas))
        await pg.fill('#c-senha', 'senhaForte123'); await pg.click('#f-criar button[type=submit]'); await pg.wait_for_timeout(500)
        ok('sem confirmar 18 anos, a conta não é criada (item 3)', not any(c[1] == '/auth/v1/signup' for c in sb.chamadas))
        ok('o cadastro tem os links dos textos completos', await pg.locator('#f-criar a[href*="termos.html"]').count() >= 1)
        await pg.check('#c-maior'); await pg.click('#f-criar button[type=submit]'); await pg.wait_for_timeout(700)
        uid = next(iter(sb.usuarios))
        ok('cadastro envia nome e papel (profissional)', sb.contas[uid]['papel'] == 'profissional' and sb.contas[uid]['nome'] == 'Bia Teste')
        ok('cadastro pede confirmação por e-mail', 'Enviamos um link de confirmação' in await texto(pg))
        ok('link do e-mail volta para o próprio jogo', sb.usuarios[uid]['redirect'] == 'http://localhost:8766/index.html', sb.usuarios[uid]['redirect'])
        await pg.fill('#c-email', 'bia@teste.local'); await pg.fill('#c-senha', 'senhaForte123'); await pg.click('#f-entrar button[type=submit]'); await pg.wait_for_timeout(600)
        toast = await pg.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' | ')")
        ok('entrar sem confirmar o e-mail mostra aviso em português', 'Confirme o seu e-mail' in toast, toast)

        # volta do link de confirmação
        sb.usuarios[uid]['confirmado'] = True
        s = sb.sessao(uid)
        await pg.goto('about:blank')
        await pg.goto(f"http://localhost:8766/index.html#access_token={s['access_token']}&refresh_token={s['refresh_token']}&expires_in=3600&expires_at={s['expires_at']}&token_type=bearer&type=signup")
        await pg.wait_for_timeout(1500)
        toast = await pg.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' | ')")
        ok('link de confirmação conecta a conta e avisa', 'E-mail confirmado' in toast, toast)
        ok('o endereço fica limpo (tokens saem da barra)', 'access_token' not in pg.url, pg.url)
        ok('sessão guardada no aparelho', await pg.evaluate("(async()=>!!(await DB.settings.get('nuvemSessao')))()"))

        # consentimento
        await pg.evaluate("App.go('parent')"); await pin(pg); await pg.wait_for_timeout(700)
        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(800)
        ok('conectado: pede os aceites antes de continuar', 'Antes de continuar' in await texto(pg))
        await pg.click('#c-aceitar'); await pg.wait_for_timeout(400)
        ok('sem marcar os obrigatórios, nada é registrado', not sb.consent)
        await pg.check('input[data-c="termos_de_uso"]'); await pg.check('input[data-c="politica_de_privacidade"]')
        await pg.click('#c-aceitar'); await pg.wait_for_timeout(400)
        ok('sem confirmar 18 anos, os aceites não são registrados', not sb.consent)
        await pg.check('input[data-c="maioridade"]'); await pg.click('#c-aceitar'); await pg.wait_for_timeout(900)
        ok('aceites obrigatórios registrados com a versão do texto', sorted(c['tipo'] for c in sb.consent) == ['maioridade', 'politica_de_privacidade', 'termos_de_uso'] and all(c['versao_documento'] == 'rascunho-2026-12b' for c in sb.consent), sb.consent)
        ok('dados das crianças na nuvem continua opcional e não marcado', not any(c['tipo'] == 'dados_de_criancas_na_nuvem' for c in sb.consent))
        t = await texto(pg)
        ok('painel mostra e-mail, tipo de conta e aceites', 'bia@teste.local' in t and 'Aceites' in t and 'Termos de Uso' in t)
        ok('painel diz que perfis só vão para a nuvem ao tocar em Enviar', 'só vão para a nuvem quando você toca' in t)

        # autorizar e retirar o opcional
        await pg.click('#c-opcional'); await pg.wait_for_timeout(300)
        ok('profissional: a autorização pede também a declaração de autorização da família (item 4)', await pg.locator('.modal input[data-c="autorizacao_familia"]').count() == 1)
        await pg.check('.modal input[data-c="dados_de_criancas_na_nuvem"]')
        await pg.locator('.modal .actions button', has_text='Confirmar').click(); await pg.wait_for_timeout(400)
        ok('sem a declaração da família, nada é registrado', not any(c['tipo'] == 'dados_de_criancas_na_nuvem' for c in sb.consent))
        await pg.check('.modal input[data-c="autorizacao_familia"]')
        await pg.locator('.modal .actions button', has_text='Confirmar').click(); await pg.wait_for_timeout(900)
        ok('autorização de dados das crianças registrada', any(c['tipo'] == 'dados_de_criancas_na_nuvem' and not c['revogado_em'] for c in sb.consent))
        ok('declaração da família registrada', any(c['tipo'] == 'autorizacao_familia' and not c['revogado_em'] for c in sb.consent))
        # aceites repetidos (como os criados pelo problema do cache): a tela mostra um por documento
        base = [c for c in sb.consent if not c['revogado_em']]
        for c in base: sb.consent.append(dict(c, id=str(uuid.uuid4()), aceito_em='2026-12-19T10:00:00Z'))
        await pg.locator('.tab').first.click(); await pg.wait_for_timeout(400)
        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(900)
        t = await texto(pg)
        ok('aceites repetidos aparecem uma vez só', t.count('Termos de Uso ·') == 1 and t.count('Política de Privacidade ·') == 1 and t.count('Dados das crianças na nuvem ·') == 1, t[:400])
        ok('mostra a data do aceite mais recente', '19/12/2026' in t)
        await pg.click('[data-rev]'); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Retirar').click(); await pg.wait_for_timeout(900)
        ok('autorização pode ser retirada', any(c['tipo'] == 'dados_de_criancas_na_nuvem' and c['revogado_em'] for c in sb.consent))
        ok('retirar vale para todos os registros repetidos', not any(c['tipo'] == 'dados_de_criancas_na_nuvem' and not c['revogado_em'] for c in sb.consent))

        # editar conta
        await pg.fill('#c-nome', 'Bia Terapeuta'); await pg.fill('#c-reg', 'CRP 00/0000'); await pg.click('#c-dados button[type=submit]'); await pg.wait_for_timeout(700)
        ok('nome e registro profissional salvos', sb.contas[uid]['nome'] == 'Bia Terapeuta' and sb.contas[uid]['registro_profissional'] == 'CRP 00/0000', sb.contas[uid])

        # trocar senha
        await pg.click('#c-trocar'); await pg.wait_for_timeout(300)
        await pg.fill('#ns-1', 'novaSenha456'); await pg.fill('#ns-2', 'outraCoisa1')
        await pg.locator('.modal .actions button', has_text='Salvar senha').click(); await pg.wait_for_timeout(300)
        ok('senhas diferentes são recusadas', sb.usuarios[uid]['senha'] == 'senhaForte123')
        await pg.fill('#ns-2', 'novaSenha456'); await pg.locator('.modal .actions button', has_text='Salvar senha').click(); await pg.wait_for_timeout(800)
        ok('senha trocada', sb.usuarios[uid]['senha'] == 'novaSenha456')

        # backup não leva a sessão
        bk = await pg.evaluate("(async()=>{const d=await DB.exportAll(); return d.settings.map(x=>x.key)})()")
        ok('backup não leva a sessão da conta', 'nuvemSessao' not in bk, bk)
        await pg.evaluate("(async()=>{const d=await DB.exportAll(); d.settings.push({key:'nuvemSessao', value:{access_token:'invasor'}}); await DB.importAll(d)})()")
        tok = await pg.evaluate("(async()=>(await DB.settings.get('nuvemSessao')).access_token)()")
        ok('importar backup não troca a sessão do aparelho', tok != 'invasor' and tok.startswith('tok-'), tok)

        # sair
        await pg.evaluate("App.go('parent')"); await pg.wait_for_timeout(600)
        if await pg.locator('.pin-pad').count(): await pin(pg)
        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(800)
        await pg.click('#c-sair'); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Sair').click(); await pg.wait_for_timeout(900)
        ok('sair chama logout e apaga só a sessão', any(c[1] == '/auth/v1/logout' for c in sb.chamadas) and not await pg.evaluate("(async()=>!!(await DB.settings.get('nuvemSessao')))()"))
        depois = await pg.evaluate("(async()=>({p:(await DB.profiles.all()).length, a:(await DB.attempts.byProfile(%d)).length}))()" % pid)
        ok('perfis e respostas do aparelho continuam depois de entrar e sair', depois == antes, f'{antes} → {depois}')

        # entrar com senha errada e certa
        await pg.fill('#c-email', 'bia@teste.local'); await pg.fill('#c-senha', 'errada000'); await pg.click('#f-entrar button[type=submit]'); await pg.wait_for_timeout(600)
        toast = await pg.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' | ')")
        ok('senha errada: "E-mail ou senha incorretos."', 'E-mail ou senha incorretos' in toast, toast)
        await pg.fill('#c-senha', 'novaSenha456'); await pg.click('#f-entrar button[type=submit]'); await pg.wait_for_timeout(900)
        ok('entrar com a senha nova funciona', 'Sua conta' in await texto(pg))

        # sessão expirada é renovada
        await pg.evaluate("(async()=>{const s=await DB.settings.get('nuvemSessao'); s.expires_at=1; await DB.settings.set('nuvemSessao', s)})()")
        n0 = sum(1 for c in sb.chamadas if c[1] == '/auth/v1/token')
        await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.evaluate("Nuvem.minhaConta()"); await pg.wait_for_timeout(300)
        ok('token vencido é renovado sozinho', sum(1 for c in sb.chamadas if c[1] == '/auth/v1/token') == n0 + 1)

        # sem internet
        await ctx.unroute(URL + '/**'); await ctx.route(URL + '/**', lambda r: r.abort())
        msg = await pg.evaluate("Nuvem.entrar('a@b.co','12345678').then(()=> 'ok', e => e.message)")
        ok('sem internet: mensagem clara, sem travar', 'Sem conexão' in msg, msg)
        ok('nenhuma chamada usa outra chave além da publicável', all(c[2].get('apikey', '').startswith('sb_publishable_') for c in sb.chamadas))
        ok('sem erros de JavaScript', not erros, erros)
        await ctx.close()

        # versão oficial: sem aba e sem chamadas
        ctx = await b.new_context(service_workers='block'); chamadas = []
        pg = await ctx.new_page(); pg.on('request', lambda r: chamadas.append(r.url) if 'supabase' in r.url else None)
        await pg.goto('http://localhost:8797/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("App.go('parent')"); await pin(pg); await pin(pg); await pg.wait_for_timeout(800)
        ok('versão oficial: aba Conta não aparece', await pg.locator('.tab[data-t="conta"]').count() == 0)
        ok('versão oficial: nenhuma chamada ao Supabase', not chamadas, chamadas)
        await b.close()
    print(f"\n{sum(1 for _, c in res if c)} de {len(res)} verificações passaram")

asyncio.run(main())
