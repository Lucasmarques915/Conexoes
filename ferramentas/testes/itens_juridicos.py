"""Testes das "Alterações Técnicas para o Agente" (19/12/2026): reaceite por versão, sincronização bloqueada
sem aceite atual ou sem plano, convite de familiar, exportação de dados, checkout com renovação automática,
aviso do serviço de voz e bloqueio depois de 7 dias sem conferir a assinatura."""
import asyncio, json, uuid, time
from playwright.async_api import async_playwright
from simulador_supabase import Falso, URL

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
    if email: await pg.evaluate(f"Nuvem.entrar('{email}', 'senhaForte123')")
    return ctx, pg

async def sinc(pg):
    await pg.evaluate("Sinc.agora()"); await pg.wait_for_timeout(200)
    await pg.evaluate("Sinc.agora()"); await pg.wait_for_timeout(200)

res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra and not cond else ''))

V = 'rascunho-2026-12b'
def aceites(sb, uid, tipos, versao=V):
    sb.consent.extend([{'id': str(uuid.uuid4()), 'tipo': t, 'usuario_id': uid, 'aceito_em': '2026-12-19T10:00:00Z', 'revogado_em': None, 'versao_documento': versao} for t in tipos])

async def pin(pg):
    await pg.wait_for_selector('.pin-pad'); await pg.wait_for_timeout(150)
    for k in '1234': await pg.locator(f'.pin-pad button[data-n="{k}"]').last.click()
    await pg.locator('.pin-pad button[data-n="ok"]').last.click(); await pg.wait_for_timeout(400)

async def toasts(pg): return await pg.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' | ')")
NOVO = """(async()=>DB.profiles.save({name:'%s', age:7, xp:0, stars:0, starsSpent:0, medals:[], avatar:{}, lastActive: Date.now()}))()"""

async def main():
    sb = Falso(); erros = []
    ana = novo_usuario(sb, 'ana@teste.local', 'Ana', 'responsavel')
    aceites(sb, ana, ('termos_de_uso', 'politica_de_privacidade', 'dados_de_criancas_na_nuvem'), 'rascunho-2026-12')   # versão antiga
    sb.assinaturas[ana] = {'status': 'cortesia', 'plano': 'familia', 'ciclo': None}
    async with async_playwright() as pw:
        b = await pw.chromium.launch()

        # ---------- item 2: reaceite ----------
        ctx, A = await aparelho(b, sb, 'ana@teste.local', erros)
        pid = await A.evaluate(NOVO % 'Rui Teste')
        await A.evaluate(f"PerfisNuvem.enviar({pid}).catch(e=>null)"); await A.wait_for_timeout(600)
        ok('aceite de versão antiga: a criança não vai para a nuvem', not sb.criancas)
        await A.reload(); await A.wait_for_timeout(4500)
        modal = await A.evaluate("(document.querySelector('.modal')||{}).textContent||''")
        ok('ao abrir o jogo, aparece a janela "Os textos foram atualizados"', 'Os textos foram atualizados' in modal, modal[:200])
        cont = [await A.locator(f'.modal input[data-c="{t}"]').count() for t in ('termos_de_uso', 'politica_de_privacidade', 'maioridade', 'dados_de_criancas_na_nuvem')]
        ok('a janela pede Termos, Política, 18 anos e a autorização que já existia', cont == [1, 1, 1, 1], cont)
        await A.check('.modal input[data-c="termos_de_uso"]'); await A.locator('.modal .actions button', has_text='Aceitar').click(); await A.wait_for_timeout(300)
        ok('sem todos os obrigatórios, a janela não fecha nem registra', await A.locator('.modal').count() == 1 and not any(c['versao_documento'] == V for c in sb.consent))
        for t in ('politica_de_privacidade', 'maioridade', 'dados_de_criancas_na_nuvem'): await A.check(f'.modal input[data-c="{t}"]')
        await A.locator('.modal .actions button', has_text='Aceitar').click(); await A.wait_for_timeout(900)
        novos = sorted(c['tipo'] for c in sb.consent if c['versao_documento'] == V and c['usuario_id'] == ana)
        ok('novo aceite registrado na versão atual', novos == ['dados_de_criancas_na_nuvem', 'maioridade', 'politica_de_privacidade', 'termos_de_uso'], novos)
        await A.evaluate(f"PerfisNuvem.enviar({pid})"); await sinc(A)
        ok('depois do reaceite, o envio funciona', len(sb.criancas) == 1)
        await A.reload(); await A.wait_for_timeout(4000)
        ok('em dia: a janela não aparece de novo', await A.locator('.modal').count() == 0)

        # ---------- item 13: sem plano, nada novo sobe ----------
        sb.assinaturas[ana] = {'status': 'sem_assinatura', 'plano': None, 'ciclo': None}
        await A.evaluate("Assinatura.atualizar()")
        await A.evaluate(f"DB.attempts.add({{profileId:{pid}, ts:Date.now(), skill:'emocoes', correct:true}})"); await sinc(A)
        ok('sem assinatura ativa, as respostas ficam só no aparelho', len(sb.tentativas) == 0, len(sb.tentativas))
        ok('… e continuam guardadas no aparelho', await A.evaluate(f"DB.attempts.byProfile({pid}).then(x=>x.length)") == 1)
        sb.assinaturas[ana] = {'status': 'ativa', 'plano': 'familia', 'ciclo': 'mensal'}
        await A.evaluate("Assinatura.atualizar()"); await sinc(A)
        ok('com a assinatura de volta, elas sobem', len(sb.tentativas) == 1, len(sb.tentativas))

        # ---------- item 11: 7 dias sem conferir ----------
        await A.evaluate("(async()=>{const c=Assinatura.cache; c.verificadoEm=Date.now()-8*864e5;})()")
        ok('mais de 7 dias sem conferir a assinatura: bloqueia o jogo', await A.evaluate("Assinatura.permitidoAgora(null)") is False)
        await A.evaluate("(async()=>{const c=Assinatura.cache; c.verificadoEm=Date.now()-6*864e5;})()")
        ok('até 7 dias sem internet: continua liberado', await A.evaluate("Assinatura.permitidoAgora(null)") is True)

        # ---------- item 6: convite de familiar ----------
        cid = next(iter(sb.criancas))
        await A.evaluate(f"(async()=>{{const cod=await Convites.criar('{cid}','convidado',{{ver:true,registrar:true,editar:false}},7); window.__cod=cod}})()")
        cv = sb.convites[-1]
        ok('convite de familiar (convidado) com permissões limitadas', cv['papel'] == 'convidado' and cv['pode_registrar'] and not cv['pode_editar'], cv)
        ok('nome do papel: "Familiar ou cuidador"', await A.evaluate("Permissoes.PAPEL.convidado") == 'Familiar ou cuidador')
        ok('responsável aparece como "Responsável legal"', await A.evaluate("Permissoes.PAPEL.responsavel") == 'Responsável legal')

        # ---------- item 7: exportar dados ----------
        await A.evaluate("""(async()=>{window.__dl=null; U.download=async(n,c)=>{window.__dl={n,c}; return true}})()""")
        await A.evaluate("App.go('parent')"); await A.wait_for_timeout(600)
        while await A.locator('.pin-pad').count() and await A.locator('.tab[data-t="conta"]').count() == 0: await pin(A)
        await A.click('.tab[data-t="conta"]'); await A.wait_for_timeout(1200)
        ok('aba Conta tem "Exportar meus dados"', await A.locator('#c-exportar').count() == 1)
        await A.click('#c-exportar'); await A.wait_for_timeout(1500)
        dl = await A.evaluate("window.__dl")
        d = json.loads(dl['c']) if dl else {}
        ok('exporta um arquivo JSON com conta, aceites, assinatura e crianças', dl and dl['n'].endswith('.json') and all(k in d for k in ('conta', 'aceites', 'assinatura', 'criancas', 'minhas_anotacoes')), dl and dl['n'])
        ok('a criança vem com perfil e respostas', d.get('criancas') and d['criancas'][0]['perfil'].get('name') == 'Rui Teste' and len(d['criancas'][0]['respostas']) == 1, (d.get('criancas') or [{}])[0].keys() if d.get('criancas') else d)

        # ---------- item 9: checkout ----------
        sb.assinaturas[ana] = {'status': 'sem_assinatura', 'plano': None, 'ciclo': None}
        await A.evaluate("Assinatura.atualizar()")
        await A.evaluate("App.go('acesso')"); await A.wait_for_timeout(1800)
        if await A.locator('[data-plano]').count():
            await A.locator('[data-plano]').first.click(); await A.wait_for_timeout(500)
            m = await A.evaluate("(document.querySelector('.modal')||{}).textContent||''")
            ok('antes do pagamento: valor, renovação automática e como cancelar', 'Renovação automática' in m and 'Cancelamento' in m and 'R$' in m, m[:300])
            await A.locator('.modal .actions button', has_text='Voltar').click(); await A.wait_for_timeout(300)
            ok('"Voltar" não chama o checkout', not any('smart-service' in c[1] for c in sb.chamadas))
        else:
            ok('tela de planos aparece para conferir o checkout', False, await A.evaluate("document.body.innerText.slice(0,300)"))

        # ---------- item 5: retirar a autorização apaga da nuvem ----------
        sb.assinaturas[ana] = {'status': 'ativa', 'plano': 'familia', 'ciclo': 'mensal'}
        await A.evaluate("Assinatura.atualizar()")
        await A.evaluate("App.go('parent')"); await A.wait_for_timeout(600)
        while await A.locator('.pin-pad').count() and await A.locator('.tab[data-t="conta"]').count() == 0: await pin(A)
        await A.click('.tab[data-t="conta"]'); await A.wait_for_timeout(1200)
        await A.locator('[data-rev]').first.click(); await A.wait_for_timeout(300)
        aviso = await A.evaluate("(document.querySelector('.modal')||{}).textContent||''")
        ok('o aviso explica que as crianças saem da nuvem e ficam no aparelho', 'apagadas da nuvem' in aviso and 'continuam aqui' in aviso, aviso[:200])
        await A.locator('.modal .actions button', has_text='Retirar').click(); await A.wait_for_timeout(1500)
        vivas = [c for c in sb.criancas.values() if not c.get('excluido_em')]
        ok('retirar a autorização apaga da nuvem as crianças da conta', not vivas, len(vivas))
        loc = await A.evaluate("DB.profiles.all().then(ps=>ps.filter(p=>p.name==='Rui Teste').map(p=>({n:!!p.nuvem, t:0})))")
        ok('… e a cópia do aparelho continua, sem vínculo com a nuvem', len(loc) == 1 and not loc[0]['n'], loc)
        ok('… com o progresso', await A.evaluate(f"DB.attempts.byProfile({pid}).then(x=>x.length)") == 1)

        # ---------- item 14: aviso do serviço de voz ----------
        src = open('/home/claude/conexoes/dev/js/areas/parent.js').read()
        ok('ligar serviço de voz externo mostra aviso antes de salvar', 'Serviço de voz externo' in src and "o.provider !== 'device'" in src)

        ok('nenhum erro de página', not erros, erros[:3])
        await b.close()
    n = sum(1 for _, c in res if c); print(f'{n} de {len(res)} verificações passaram')

asyncio.run(main())
