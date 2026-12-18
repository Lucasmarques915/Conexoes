"""Testes da Etapa 4: cadastro, login, consentimento, troca de senha e saída.
O Supabase é SIMULADO aqui (sem internet): as respostas imitam o formato real
de /auth/v1 e /rest/v1. O teste real é feito no projeto Conexões Desenvolvimento.
Servidores: dev em 8766 (com env.js); cópia oficial em 8797."""
import asyncio, json, re, time, uuid
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
from telas import pin

URL = 'https://nkaiviyhsbrtmibxecsa.supabase.co'
res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra else ''))

class Falso:
    """Supabase simulado em memória."""
    def __init__(s):
        s.usuarios = {}; s.contas = {}; s.consent = []; s.chamadas = []; s.tokens = {}; s.confirmar = True
    def sessao(s, uid):
        t = 'tok-' + uuid.uuid4().hex; s.tokens[t] = uid
        u = s.usuarios[uid]
        return {'access_token': t, 'refresh_token': 'ref-' + uid, 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
                'token_type': 'bearer', 'user': {'id': uid, 'email': u['email']}}
    def quem(s, h):
        a = h.get('authorization', '')
        return s.tokens.get(a.replace('Bearer ', ''))
    async def rota(s, route):
        r = route.request; u = urlparse(r.url); q = parse_qs(u.query); h = r.headers
        corpo = json.loads(r.post_data) if r.post_data else None
        s.chamadas.append((r.method, u.path, dict(h)))
        def resp(st, body=None): return route.fulfill(status=st, content_type='application/json', body=json.dumps(body) if body is not None else '',
                                                      headers={'access-control-allow-origin': '*'})
        if r.method == 'OPTIONS': return await route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
        if h.get('apikey') != 'sb_publishable_CkowLUGUVcwxQwNwiDFOpA_uD75anXM': return await resp(401, {'message': 'Invalid API key'})
        p = u.path
        if p == '/auth/v1/signup':
            if any(x['email'] == corpo['email'] for x in s.usuarios.values()): return await resp(422, {'code': 422, 'error_code': 'user_already_exists', 'msg': 'User already registered'})
            uid = str(uuid.uuid4()); s.usuarios[uid] = {'email': corpo['email'], 'senha': corpo['password'], 'confirmado': not s.confirmar, 'redirect': q.get('redirect_to', [''])[0]}
            papel = corpo['data'].get('papel'); s.contas[uid] = {'id': uid, 'nome': corpo['data'].get('nome'), 'papel': papel if papel in ('responsavel', 'profissional') else 'responsavel', 'registro_profissional': None}
            if s.confirmar: return await resp(200, {'id': uid, 'email': corpo['email']})
            return await resp(200, s.sessao(uid))
        if p == '/auth/v1/token':
            g = q['grant_type'][0]
            if g == 'password':
                for uid, x in s.usuarios.items():
                    if x['email'] == corpo['email'] and x['senha'] == corpo['password']:
                        if not x['confirmado']: return await resp(400, {'code': 400, 'error_code': 'email_not_confirmed', 'msg': 'Email not confirmed'})
                        return await resp(200, s.sessao(uid))
                return await resp(400, {'code': 400, 'error_code': 'invalid_credentials', 'msg': 'Invalid login credentials'})
            if g == 'refresh_token':
                uid = corpo['refresh_token'].replace('ref-', '')
                return await resp(200, s.sessao(uid)) if uid in s.usuarios else await resp(400, {'error_code': 'refresh_token_not_found'})
        if p == '/auth/v1/user':
            uid = s.quem(h)
            if not uid: return await resp(401, {'error_code': 'bad_jwt'})
            if r.method == 'PUT': s.usuarios[uid]['senha'] = corpo['password']
            return await resp(200, {'id': uid, 'email': s.usuarios[uid]['email']})
        if p == '/auth/v1/logout':
            s.tokens.pop(h.get('authorization', '').replace('Bearer ', ''), None); return await resp(204)
        if p == '/auth/v1/recover': return await resp(200, {})
        uid = s.quem(h)
        if p.startswith('/rest/v1/'):
            if not uid: return await resp(401, {'code': '42501', 'message': 'permission denied'})
            t = p.split('/')[-1]
            if t == 'contas':
                if r.method == 'GET': return await resp(200, [s.contas[uid]])
                if r.method == 'PATCH': s.contas[uid].update(corpo); return await resp(204)
            if t == 'consentimentos':
                if r.method == 'GET': return await resp(200, [c for c in s.consent if c['usuario_id'] == uid and not c['revogado_em']])
                if r.method == 'POST':
                    for c in corpo: s.consent.append(dict(c, id=str(uuid.uuid4()), usuario_id=uid, aceito_em='2026-12-18T20:00:00Z', revogado_em=None))
                    return await resp(201)
                if r.method == 'PATCH':
                    cid = q['id'][0].replace('eq.', '')
                    for c in s.consent:
                        if c['id'] == cid and c['usuario_id'] == uid: c['revogado_em'] = corpo['revogado_em']
                    return await resp(204)
        return await resp(404, {'message': 'não simulado: ' + p})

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
        ok('sem conta: mostra Entrar e Criar conta, e diz que a conta é opcional', (lambda t: all(k in t for k in ['Entrar', 'Criar conta', 'opcional']))(await texto(pg)))

        # criar conta (com confirmação por e-mail)
        await pg.click('.tab[data-m="criar"]')
        await pg.fill('#c-nome', 'Bia Teste'); await pg.fill('#c-email', 'bia@teste.local'); await pg.fill('#c-senha', 'curta')
        await pg.check('input[name=c-papel][value=profissional]')
        await pg.click('#f-criar button[type=submit]'); await pg.wait_for_timeout(400)
        ok('senha curta é recusada antes de enviar', not any(c[1] == '/auth/v1/signup' for c in sb.chamadas))
        await pg.fill('#c-senha', 'senhaForte123'); await pg.click('#f-criar button[type=submit]'); await pg.wait_for_timeout(700)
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
        await pg.click('#c-aceitar'); await pg.wait_for_timeout(900)
        ok('aceites obrigatórios registrados com a versão do texto', sorted(c['tipo'] for c in sb.consent) == ['politica_de_privacidade', 'termos_de_uso'] and all(c['versao_documento'] == 'rascunho-2026-12' for c in sb.consent), sb.consent)
        ok('dados das crianças na nuvem continua opcional e não marcado', not any(c['tipo'] == 'dados_de_criancas_na_nuvem' for c in sb.consent))
        t = await texto(pg)
        ok('painel mostra e-mail, tipo de conta e aceites', 'bia@teste.local' in t and 'Aceites' in t and 'Termos de uso' in t)
        ok('painel diz que as crianças continuam só no aparelho nesta etapa', 'continuam neste aparelho' in t)

        # autorizar e retirar o opcional
        await pg.click('#c-opcional'); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Autorizo').click(); await pg.wait_for_timeout(900)
        ok('autorização de dados das crianças registrada', any(c['tipo'] == 'dados_de_criancas_na_nuvem' and not c['revogado_em'] for c in sb.consent))
        await pg.click('[data-rev]'); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Retirar').click(); await pg.wait_for_timeout(900)
        ok('autorização pode ser retirada', any(c['tipo'] == 'dados_de_criancas_na_nuvem' and c['revogado_em'] for c in sb.consent))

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
        await pg.reload(); await pg.wait_for_timeout(1200)
        n0 = sum(1 for c in sb.chamadas if c[1] == '/auth/v1/token')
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
