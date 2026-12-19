"""Testes da Etapa 6: convites e gestão de acessos (Supabase simulado).
Também confere que os nomes dos parâmetros usados pelo app existem nas funções do banco."""
import asyncio, json, re, uuid
from playwright.async_api import async_playwright
from telas import pin
from simulador_supabase import Falso, URL

DEV = '/home/claude/conexoes/dev'
res = []
def ok(nome, cond, extra=''):
    res.append((nome, bool(cond))); print(('PASSOU ' if cond else 'FALHOU ') + nome + (' — ' + str(extra) if extra else ''))

# 0) parâmetros das chamadas = assinatura das funções no SQL
sql = open(DEV + '/supabase/migrations/20261218000001_esquema_inicial.sql', encoding='utf-8').read()
js = open(DEV + '/js/plataforma/convites.js', encoding='utf-8').read()
chamadas = re.findall(r"Nuvem\.rpc\('(\w+)', \{([^}]*)\}", js)
certo = True; det = []
for fn, args in chamadas:
    m = re.search(r'create or replace function public\.' + fn + r'\((.*?)\)\s*returns', sql, re.S)
    params = set(re.findall(r'(p_\w+)', m.group(1))) if m else set()
    usados = set(re.findall(r'(p_\w+):', args))
    if not m or not usados <= params: certo = False; det.append((fn, sorted(usados - params)))
ok(f'as {len(chamadas)} chamadas do app usam funções e parâmetros que existem no banco', certo and len(chamadas) == 7, det)

def novo(sb, email, nome, papel):
    uid = str(uuid.uuid4())
    sb.usuarios[uid] = {'email': email, 'senha': 'senhaForte123', 'confirmado': True, 'redirect': ''}
    sb.contas[uid] = {'id': uid, 'nome': nome, 'papel': papel, 'registro_profissional': None}
    return uid

async def toasts(pg): return await pg.evaluate("Array.from(document.querySelectorAll('.toast')).map(t=>t.textContent).join(' | ')")
async def entrar(pg, email):
    await pg.evaluate(f"(async()=>{{await Nuvem.sair(); await Nuvem.entrar('{email}','senhaForte123'); await Nuvem.aceitar(['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia'])}})()")
async def aba(pg):
    await pg.evaluate("App.go('parent')"); await pg.wait_for_timeout(500)
    if await pg.locator('.pin-pad').count(): await pin(pg)
    await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(1300)
def linha(pg, nome): return pg.locator('#c-criancas li', has_text=nome)
async def abrir_acessos(pg, nome):
    await linha(pg, nome).locator('[data-ac]').click(); await pg.wait_for_timeout(1000)
async def modal(pg): return await pg.evaluate("(document.querySelector('.modal')||{}).textContent||''")
async def fechar(pg):
    await pg.locator('.modal .actions button', has_text='Fechar').click(); await pg.wait_for_timeout(1200)
def pessoa(pg, nome): return pg.locator('.modal li[data-u]', has_text=nome)

async def main():
    sb = Falso()
    ana = novo(sb, 'ana@teste.local', 'Ana', 'responsavel'); bia = novo(sb, 'bia@teste.local', 'Bia', 'profissional'); caio = novo(sb, 'caio@teste.local', 'Caio', 'responsavel')
    for _u in list(sb.contas):
        sb.assinaturas[_u] = {'status': 'cortesia', 'plano': 'profissional', 'ciclo': None}
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        ctx = await b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})
        await ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
        await ctx.route(URL + '/**', sb.rota)
        pg = await ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1500)
        leo = await pg.evaluate("(async()=>{await DB.open(); return await DB.profiles.save({name:'Léo Teste', age:7, xp:0, stars:0, avatar:{}})})()")
        await entrar(pg, 'ana@teste.local')
        await pg.evaluate("App.go('parent')"); await pin(pg); await pin(pg); await pg.wait_for_timeout(500)
        await pg.click('.tab[data-t="conta"]'); await pg.wait_for_timeout(1300)
        await linha(pg, 'Léo Teste').locator('[data-env]').click(); await pg.wait_for_timeout(1200)
        cid = next(iter(sb.criancas))
        ok('dono vê o botão "Acessos e convites"', 'Acessos e convites' in await linha(pg, 'Léo Teste').text_content())

        # criar convite para profissional
        await abrir_acessos(pg, 'Léo Teste')
        await pg.click('#cv-novo'); await pg.wait_for_timeout(300)
        await pg.check('#cv-reg'); await pg.select_option('#cv-dias', '15'); await pg.click('#cv-criar'); await pg.wait_for_timeout(800)
        cod = (await pg.text_content('#cv-cod')).strip()
        cv = sb.convites[-1]
        ok('código aparece no formato XXXXX-XXXXX', re.fullmatch(r'[A-Z0-9]{5}-[A-Z0-9]{5}', cod), cod)
        ok('convite guarda papel, permissões escolhidas e validade', cv['papel'] == 'profissional' and cv['pode_ver_progresso'] and cv['pode_registrar'] and not cv['pode_editar'] and cv['dias'] == 15, cv)
        ok('tela avisa que o código aparece só agora', 'só agora' in await modal(pg))
        await pg.click('#cv-copiar'); await pg.wait_for_timeout(300)
        ok('botão copiar copia o código', await pg.evaluate("navigator.clipboard.readText()") == cod)
        await fechar(pg)
        await abrir_acessos(pg, 'Léo Teste')
        ok('convite aparece em "Convites em aberto"', 'Convites em aberto' in await modal(pg) and 'Para profissional' in await modal(pg))
        await fechar(pg)

        # profissional aceita
        await entrar(pg, 'bia@teste.local'); await aba(pg)
        ok('quadro "Tenho um código de convite" aparece', await pg.locator('#cv-aceitar').count() == 1)
        await pg.fill('#cv-codigo', 'ABC'); await pg.click('#cv-aceitar button[type=submit]'); await pg.wait_for_timeout(500)
        ok('código curto é recusado antes de enviar', '10 letras' in await toasts(pg) and sb.falhas.get(bia, 0) == 0, await toasts(pg))
        await pg.fill('#cv-codigo', 'ZZZZZ-ZZZZZ'); await pg.click('#cv-aceitar button[type=submit]'); await pg.wait_for_timeout(700)
        ok('código errado: aviso claro', 'inválido, já usado ou vencido' in await toasts(pg), await toasts(pg))
        await pg.fill('#cv-codigo', ' ' + cod.lower().replace('-', ' ') + ' '); await pg.click('#cv-aceitar button[type=submit]'); await pg.wait_for_timeout(1500)
        ok('código certo (minúsculas e espaços) dá acesso', sb.vinc(cid, bia) is not None)
        ln = await linha(pg, 'Léo Teste').text_content()
        ok('criança aparece com as permissões do convite (mesmo aparelho: "Enviado por outra conta")', 'Enviado por outra conta' in ln and 'joga e registra respostas' in ln and 'muda configurações' not in ln, ln)
        ok('profissional convidado vê "Quem tem acesso" (não "Acessos e convites")', 'Quem tem acesso' in ln and 'Acessos e convites' not in ln)
        await abrir_acessos(pg, 'Léo Teste'); m = await modal(pg)
        ok('profissional não vê botão de convidar nem histórico', await pg.locator('#cv-novo, #cv-hist').count() == 0)
        ok('profissional vê a opção de sair do acesso', await pessoa(pg, 'Bia').locator('[data-sair]').count() == 1)
        await fechar(pg)
        r = await pg.evaluate(f"Convites.criar('{cid}','profissional').then(()=>'criou', e=>e.message)")
        ok('se tentar convidar por fora da tela, o banco recusa com mensagem em português', r == 'Sem permissão para convidar.', r)
        await pg.fill('#cv-codigo', cod); await pg.click('#cv-aceitar button[type=submit]'); await pg.wait_for_timeout(700)
        ok('convite já usado não funciona de novo', 'inválido, já usado ou vencido' in await toasts(pg) or 'já tem acesso' in await toasts(pg), await toasts(pg))

        # dono ajusta permissões e vê histórico
        await entrar(pg, 'ana@teste.local'); await aba(pg); await abrir_acessos(pg, 'Léo Teste')
        bl = pessoa(pg, 'Bia')
        ok('dono vê as caixas de permissão da profissional', await bl.locator('[data-perm]').count() == 3)
        await bl.locator('[data-perm="registrar"]').uncheck(); await bl.locator('[data-salvar]').click(); await pg.wait_for_timeout(900)
        v = sb.vinc(cid, bia)
        ok('dono tira "joga e registra" e salva', v['pode_ver_progresso'] and not v['pode_registrar'], v)
        await pg.click('#cv-hist'); await pg.wait_for_timeout(700); m = await modal(pg)
        ok('histórico mostra quem fez o quê, com nomes', 'Você criou um convite' in m and 'Bia entrou por convite' in m and 'mudou permissões (Bia)' in m, m[-400:])

        # convite para responsável, transferência
        await pg.click('#cv-novo'); await pg.wait_for_timeout(300)
        await pg.check('input[name=cv-papel][value=responsavel]'); await pg.wait_for_timeout(200)
        ok('para responsável, as caixas de permissão somem (acesso completo)', await pg.locator('#cv-perms').is_hidden())
        await pg.click('#cv-criar'); await pg.wait_for_timeout(800)
        cod2 = (await pg.text_content('#cv-cod')).strip()
        await fechar(pg)
        await entrar(pg, 'caio@teste.local'); await aba(pg)
        await pg.fill('#cv-codigo', cod2); await pg.click('#cv-aceitar button[type=submit]'); await pg.wait_for_timeout(1500)
        ok('segundo responsável entra com acesso completo', Permissoes_ok := sb.vinc(cid, caio)['papel'] == 'responsavel')
        ln = await linha(pg, 'Léo Teste').text_content()
        ok('segundo responsável também pode convidar ("Acessos e convites")', 'Acessos e convites' in ln, ln)

        await entrar(pg, 'ana@teste.local'); await aba(pg); await abrir_acessos(pg, 'Léo Teste')
        await pg.click('details summary'); await pg.select_option('#cv-novo-dono', caio); await pg.click('#cv-transferir'); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Transferir').last.click(); await pg.wait_for_timeout(1000)
        ok('dono transfere o cadastro para o outro responsável', sb.vinc(cid, caio)['principal'] and not sb.vinc(cid, ana)['principal'])
        m = await modal(pg)
        ok('após transferir, Caio aparece como dono do cadastro', 'dono do cadastro' in await pessoa(pg, 'Caio').text_content())

        # remover acesso da profissional
        await pessoa(pg, 'Bia').locator('[data-tirar]').click(); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Remover').last.click(); await pg.wait_for_timeout(1000)
        ok('responsável remove o acesso da profissional', sb.vinc(cid, bia) is None)

        # convite criado e cancelado
        await pg.click('#cv-novo'); await pg.wait_for_timeout(300); await pg.click('#cv-criar'); await pg.wait_for_timeout(800)
        await fechar(pg); await abrir_acessos(pg, 'Léo Teste')
        await pg.locator('[data-cancelar]').first.click(); await pg.wait_for_timeout(900)
        ok('convite em aberto pode ser cancelado', sb.convites[-1]['revogado'])
        await fechar(pg)

        # Ana (já não é dona) não vê "Apagar da nuvem" e pode sair
        ln = linha(pg, 'Léo Teste')
        ok('quem deixou de ser dono não vê "Apagar da nuvem"', await ln.locator('[data-apg]').count() == 0)
        await abrir_acessos(pg, 'Léo Teste')
        await pessoa(pg, 'Ana').locator('[data-sair]').click(); await pg.wait_for_timeout(300)
        await pg.locator('.modal .actions button', has_text='Sair').last.click(); await pg.wait_for_timeout(1000)
        ok('pessoa sai do próprio acesso', sb.vinc(cid, ana) is None and 'não tem mais acesso' in await modal(pg))
        await fechar(pg)
        ok('o perfil continua no aparelho', (await pg.evaluate(f"(async()=>(await DB.profiles.get({leo})).name)()")) == 'Léo Teste')
        ok('sem erros de JavaScript', not erros, erros)
        await b.close()
    print(f"\n{sum(1 for _, c in res if c)} de {len(res)} verificações passaram")

asyncio.run(main())
