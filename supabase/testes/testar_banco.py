#!/usr/bin/env python3
"""Testes do banco do Conexões num Postgres local que imita o Supabase.

Uso: python3 testar_banco.py [porta]   (padrão 54329, socket em /tmp/pgsb)
Cria um banco novo a cada execução, aplica a imitação do Supabase e a
migração, e testa as regras de segurança como cada tipo de usuário.
"""
import os, subprocess, sys, uuid, json

AQUI = os.path.dirname(os.path.abspath(__file__))
MIG = os.path.join(AQUI, '..', 'migrations')
PORTA = sys.argv[1] if len(sys.argv) > 1 else '54329'
BASE = ['psql', '-h', '/tmp/pgsb', '-p', PORTA, '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtAX']
BANCO = 'conexoes_teste'

def psql(sql, banco=BANCO):
    r = subprocess.run(BASE + ['-d', banco], input=sql, capture_output=True, text=True)
    return r.returncode == 0, (r.stdout.strip() if r.returncode == 0 else r.stderr.strip())

def servidor(sql):
    """Roda sql como a chave secreta (service_role), como fazem as funções do servidor."""
    return psql("begin; set local role service_role;\n" + sql + "\ncommit;")

def cortesia(uid, plano='profissional'):
    psql(f"insert into public.assinaturas (usuario_id, plano, status) values ('{uid}', '{plano}', 'cortesia') on conflict (usuario_id) do update set plano = excluded.plano, status = 'cortesia';")

def como(uid, sql):
    """Roda sql como usuário logado (uid) ou anônimo (uid=None), numa transação."""
    papel = 'authenticated' if uid else 'anon'
    cab = f"begin; set local role {papel}; select set_config('request.jwt.claim.sub', '{uid or ''}', true) \\g /dev/null\n"
    return psql(cab + sql + '\ncommit;')

resultados = []
def checar(nome, cond, info=''):
    resultados.append((nome, bool(cond)))
    print(('OK   ' if cond else 'FALHA') + ' ' + nome + ('' if cond else f'  → {info}'))

def deve_passar(nome, uid, sql, esperado=None):
    ok, out = como(uid, sql)
    checar(nome, ok and (esperado is None or out == esperado), out)
    return out

def deve_falhar(nome, uid, sql, trecho=''):
    ok, out = como(uid, sql)
    checar(nome, (not ok) and (trecho in out), out[:200])

# ---------- preparar banco ----------
psql(f'drop database if exists {BANCO};', 'postgres')
psql(f'create database {BANCO};', 'postgres')
ok, out = psql(open(os.path.join(AQUI, '00-imitacao-supabase.sql')).read())
if not ok:
    print('Imitação do Supabase falhou:', out); sys.exit(1)
for f in sorted(os.listdir(MIG)):
    ok, out = psql(open(os.path.join(MIG, f)).read())
    checar(f'migração {f} aplica sem erro', ok, out)
    if not ok: sys.exit(1)

U = {n: str(uuid.uuid4()) for n in ['ana', 'bia', 'caio', 'duda', 'eva']}
meta = {'ana': ('Ana', 'responsavel'), 'bia': ('Bia', 'profissional'), 'caio': ('Caio', 'responsavel'),
        'duda': ('Duda', 'responsavel'), 'eva': ('Eva', 'responsavel')}
for n, uid in U.items():
    psql(f"insert into auth.users (id, email, raw_user_meta_data) values ('{uid}', '{n}@teste.local', '{json.dumps({'nome': meta[n][0], 'papel': meta[n][1]})}');")
psql(f"insert into auth.users (id, email, raw_user_meta_data) values ('{uuid.uuid4()}', 'x@teste.local', '{{\"papel\":\"admin\"}}');")
psql(f"insert into private.administradores (usuario_id) values ('{U['eva']}');")
# Assinaturas para os testes de permissão (as regras de plano têm testes próprios no fim)
for n in ['ana', 'bia']: cortesia(U[n])

ok, out = psql("select count(*) from public.contas where papel = 'profissional'")
checar('cadastro cria conta com o papel escolhido', out == '1', out)
ok, out = psql("select count(*) from public.contas where papel not in ('responsavel','profissional')")
checar('papel "admin" no cadastro vira responsável (não dá para se autopromover)', out == '0', out)

C1, C2 = str(uuid.uuid4()), str(uuid.uuid4())

# ---------- anônimo ----------
for t in ['contas', 'criancas', 'vinculos', 'tentativas', 'sessoes', 'dados_crianca', 'anotacoes_profissionais', 'convites', 'consentimentos']:
    deve_falhar(f'sem login não lê {t}', None, f'select count(*) from public.{t};', 'permission denied')
deve_falhar('sem login não chama aceitar_convite', None, "select public.aceitar_convite('AAAAA-BBBBB');", 'permission denied')
deve_falhar('sem login não lê a auditoria', None, 'select count(*) from private.auditoria;', 'permission denied')

# ---------- consentimento e cadastro ----------
deve_falhar('cadastrar criança sem consentimento é recusado', U['ana'],
            f"insert into public.criancas (id, dados) values ('{C1}', '{{\"name\":\"Léo\"}}');", 'row-level security')
deve_passar('registrar consentimento', U['ana'],
            "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia']) t;")
deve_passar('cadastrar criança com consentimento (com retorno)', U['ana'],
            f"insert into public.criancas (id, dados) values ('{C1}', '{{\"name\":\"Léo\"}}') returning dados->>'name';", 'Léo')
deve_passar('criador vira vínculo principal', U['ana'],
            f"select papel || ',' || principal from public.vinculos where crianca_id = '{C1}';", 'responsavel,true')
deve_falhar('cadastrar criança em nome de outra pessoa é recusado', U['ana'],
            f"insert into public.criancas (id, criado_por) values ('{uuid.uuid4()}', '{U['caio']}');", 'row-level security')

# ---------- isolamento ----------
deve_passar('estranho não vê a criança', U['duda'], f"select count(*) from public.criancas where id = '{C1}';", '0')
deve_passar('estranho não vê nenhuma criança (sem pesquisa)', U['duda'], "select count(*) from public.criancas;", '0')
deve_passar('estranho não vê os vínculos', U['duda'], "select count(*) from public.vinculos;", '0')
deve_passar('estranho não vê a conta da Ana', U['duda'], f"select count(*) from public.contas where id = '{U['ana']}';", '0')
deve_passar('estranho registra o próprio consentimento', U['duda'],
            "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia']) t;")
deve_falhar('upsert com o id da criança de outra pessoa é recusado', U['duda'],
            f"insert into public.criancas (id, dados) values ('{C1}', '{{\"name\":\"X\"}}') on conflict (id) do update set dados = excluded.dados;",
            'row-level security')
deve_passar('… a criança continua com o nome original', U['ana'], f"select dados->>'name' from public.criancas where id = '{C1}';", 'Léo')
deve_falhar('estranho não grava tentativa', U['duda'],
            f"insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{uuid.uuid4()}', '{C1}', now(), '{{}}');", 'row-level security')

# ---------- dados de jogo ----------
T1 = str(uuid.uuid4())
deve_passar('responsável grava tentativa', U['ana'],
            f"insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{T1}', '{C1}', now(), '{{\"ok\":true}}');")
deve_passar('reenvio da mesma tentativa não duplica (idempotente)', U['ana'],
            f"insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{T1}', '{C1}', now(), '{{\"ok\":true}}') on conflict (id) do nothing;"
            f"select count(*) from public.tentativas where crianca_id = '{C1}';", '1')
deve_falhar('foto embutida é recusada pelo banco', U['ana'],
            f"insert into public.dados_crianca (crianca_id, chave, valor) values ('{C1}', 'aac', '{{\"custom\":[{{\"img\":\"data:image/jpeg;base64,AAAA\"}}]}}');", 'check constraint')
deve_falhar('chave que não é "nuvem" (aacvoice) é recusada', U['ana'],
            f"insert into public.dados_crianca (crianca_id, chave, valor) values ('{C1}', 'aacvoice', '{{}}');", 'check constraint')
deve_passar('chave permitida (agenda) é gravada', U['ana'],
            f"insert into public.dados_crianca (crianca_id, chave, valor) values ('{C1}', 'agenda', '[1,2]');"
            f"update public.dados_crianca set valor = '[1,2,3]' where crianca_id = '{C1}' and chave = 'agenda';"
            f"select versao from public.dados_crianca where crianca_id = '{C1}' and chave = 'agenda';", '2')
deve_falhar('dono do registro não pode ser trocado', U['ana'],
            f"update public.criancas set criado_por = '{U['duda']}' where id = '{C1}';", 'permission denied')

# ---------- convites ----------
cod_bia = deve_passar('responsável cria convite para profissional', U['ana'],
                      f"select public.criar_convite('{C1}', 'profissional', true, true, false);")
checar('código tem formato XXXXX-XXXXX', len(cod_bia) == 11 and cod_bia[5] == '-', cod_bia)
deve_passar('o banco guarda só o hash, não o código', U['ana'],
            f"select count(*) from public.convites where crianca_id = '{C1}';", '1')
deve_falhar('… e o hash não é legível pelo app', U['ana'], f"select codigo_hash from public.convites;", 'permission denied')
deve_falhar('estranho não cria convite', U['duda'], f"select public.criar_convite('{C1}', 'responsavel');", 'Sem permissão')
deve_passar('código errado é recusado (devolve vazio)', U['bia'], "select coalesce(public.aceitar_convite('ZZZZZ-ZZZZZ')::text, 'recusado');", 'recusado')
deve_passar('profissional aceita o convite (minúsculas e espaços aceitos)', U['bia'],
            f"select public.aceitar_convite(' {cod_bia.lower()} ');", C1)
deve_passar('convite não pode ser usado duas vezes', U['duda'], f"select coalesce(public.aceitar_convite('{cod_bia}')::text, 'recusado');", 'recusado')
deve_passar('profissional vê a criança', U['bia'], f"select dados->>'name' from public.criancas where id = '{C1}';", 'Léo')
deve_passar('profissional vê as tentativas', U['bia'], f"select count(*) from public.tentativas where crianca_id = '{C1}';", '1')
deve_passar('profissional com "registrar" grava tentativa', U['bia'],
            f"insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{uuid.uuid4()}', '{C1}', now(), '{{}}');")
deve_passar('profissional sem "editar" não muda o perfil (0 linhas)', U['bia'],
            f"with x as (update public.criancas set dados = '{{\"name\":\"Outro\"}}' where id = '{C1}' returning id) select count(*) from x;", '0')
deve_passar('… o perfil continua igual', U['ana'], f"select dados->>'name' from public.criancas where id = '{C1}';", 'Léo')
deve_passar('profissional não exclui a criança (0 linhas)', U['bia'], f"with x as (delete from public.criancas where id = '{C1}' returning id) select count(*) from x;", '0')
deve_passar('… a criança continua cadastrada', U['ana'], f"select count(*) from public.criancas where id = '{C1}';", '1')
deve_falhar('profissional não cria convite', U['bia'], f"select public.criar_convite('{C1}', 'profissional');", 'Sem permissão')
deve_passar('responsável vê o nome da profissional', U['ana'], f"select nome from public.contas where id = '{U['bia']}';", 'Bia')

# Tentativas excessivas de código
for i in range(9):
    como(U['duda'], "select public.aceitar_convite('QQQQQ-QQQQQ');")
deve_falhar('após 10 códigos errados em 1 hora, bloqueia', U['duda'], "select public.aceitar_convite('QQQQQ-QQQQQ');", 'Muitas tentativas')

# ---------- anotações do profissional ----------
N1, N2 = str(uuid.uuid4()), str(uuid.uuid4())
deve_passar('profissional cria anotação privada e uma compartilhada', U['bia'],
            f"insert into public.anotacoes_profissionais (id, crianca_id, tipo, dados) values ('{N1}', '{C1}', 'sessao', '{{\"obs\":\"privada\"}}');"
            f"insert into public.anotacoes_profissionais (id, crianca_id, tipo, dados, compartilhada) values ('{N2}', '{C1}', 'nota', '{{\"obs\":\"para a família\"}}', true);")
deve_passar('responsável não vê anotações do profissional, nem as marcadas como compartilhadas (item 15)', U['ana'],
            f"select count(*) from public.anotacoes_profissionais where crianca_id = '{C1}';", '0')
deve_passar('responsável não altera anotação do profissional', U['ana'],
            f"update public.anotacoes_profissionais set compartilhada = true where id = '{N1}'; select count(*) from public.anotacoes_profissionais where id = '{N1}';", '0')
deve_passar('profissional vê as duas', U['bia'], f"select count(*) from public.anotacoes_profissionais where crianca_id = '{C1}';", '2')

# ---------- permissões ----------
deve_passar('responsável tira "registrar" da profissional', U['ana'],
            f"select public.alterar_permissoes('{C1}', '{U['bia']}', true, false, false);")
deve_falhar('… e ela não grava mais tentativas', U['bia'],
            f"insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{uuid.uuid4()}', '{C1}', now(), '{{}}');", 'row-level security')
deve_passar('responsável tira "ver progresso"', U['ana'], f"select public.alterar_permissoes('{C1}', '{U['bia']}', false, false, false);")
deve_passar('… e ela não vê mais as tentativas', U['bia'], f"select count(*) from public.tentativas where crianca_id = '{C1}';", '0')

# ---------- segundo responsável e transferência ----------
cod_caio = como(U['ana'], f"select public.criar_convite('{C1}', 'responsavel');")[1]
deve_passar('segundo responsável aceita convite', U['caio'], f"select public.aceitar_convite('{cod_caio}');", C1)
deve_passar('segundo responsável vê tudo', U['caio'], f"select count(*) from public.tentativas where crianca_id = '{C1}';", '2')
deve_falhar('principal não pode sair sem transferir', U['ana'], f"select public.encerrar_vinculo('{C1}', '{U['ana']}');", 'Transfira')

# ---------- encerrar vínculo ----------
deve_passar('responsável encerra o vínculo da profissional', U['ana'], f"select public.encerrar_vinculo('{C1}', '{U['bia']}');")
deve_passar('… ela deixa de ver a criança', U['bia'], f"select count(*) from public.criancas where id = '{C1}';", '0')
deve_passar('… mas continua vendo as próprias anotações (registros dela)', U['bia'],
            f"select count(*) from public.anotacoes_profissionais where crianca_id = '{C1}';", '2')
deve_falhar('… e não cria novas anotações', U['bia'],
            f"insert into public.anotacoes_profissionais (id, crianca_id, tipo, dados) values ('{uuid.uuid4()}', '{C1}', 'nota', '{{}}');", 'row-level security')
deve_passar('histórico de acesso registra tudo', U['ana'],
            f"select string_agg(acao, ',' order by ocorreu_em) from public.historico_de_acesso('{C1}');",
            'crianca_cadastrada,convite_criado,convite_aceito,permissoes_alteradas,permissoes_alteradas,convite_criado,convite_aceito,vinculo_encerrado')
deve_falhar('estranho não lê o histórico', U['duda'], f"select * from public.historico_de_acesso('{C1}');", 'Sem permissão')

# ---------- administrador ----------
deve_passar('administrador vê as contas', U['eva'], "select count(*) >= 5 from public.contas;", 't')
deve_passar('administrador NÃO vê crianças', U['eva'], "select count(*) from public.criancas;", '0')
deve_passar('administrador NÃO vê tentativas', U['eva'], "select count(*) from public.tentativas;", '0')
deve_passar('administrador lê o histórico de acesso', U['eva'], f"select count(*) > 0 from public.historico_de_acesso('{C1}');", 't')

# ---------- profissional como principal (clínica) ----------
deve_passar('profissional dá consentimento e cadastra criança', U['bia'],
            "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia']) t;"
            f"insert into public.criancas (id, dados) values ('{C2}', '{{\"name\":\"Mia\"}}');"
            f"select papel || ',' || principal from public.vinculos where crianca_id = '{C2}';", 'profissional,true')
cod_duda = como(U['bia'], f"select public.criar_convite('{C2}', 'responsavel');")[1]
psql("delete from private.tentativas_convite;")
deve_passar('responsável da família entra por convite', U['duda'], f"select public.aceitar_convite('{cod_duda}');", C2)
deve_passar('profissional transfere o cadastro à família', U['bia'], f"select public.transferir_cadastro('{C2}', '{U['duda']}');")
deve_passar('… a família vira principal', U['duda'], f"select principal from public.vinculos where crianca_id = '{C2}' and usuario_id = '{U['duda']}';", 't')

# ---------- exclusão (direito de apagar) ----------
ok, out = psql(f"delete from auth.users where id = '{U['ana']}';")
checar('conta da Ana é apagada sem erro', ok, out)
deve_passar('excluir a conta da Ana: Caio vira principal e os dados ficam', U['caio'],
            f"select principal::text || ',' || (select count(*) from public.tentativas where crianca_id = '{C1}') from public.vinculos where crianca_id = '{C1}' and usuario_id = '{U['caio']}';", 'true,2')
deve_passar('principal exclui a criança', U['caio'], f"delete from public.criancas where id = '{C1}';")
ok, out = psql(f"select (select count(*) from public.tentativas where crianca_id = '{C1}') + (select count(*) from public.dados_crianca where crianca_id = '{C1}') + (select count(*) from public.vinculos where crianca_id = '{C1}') + (select count(*) from public.convites where crianca_id = '{C1}');")
checar('… e não sobra nada dela (tentativas, dados, vínculos, convites)', out == '0', out)
ok, out = psql(f"select count(*) from public.anotacoes_profissionais where crianca_id = '{C1}';")
checar('… inclusive as anotações do profissional', out == '0', out)
ok, out = psql(f"select count(*) from private.auditoria where crianca_id = '{C1}' and acao = 'crianca_excluida';")
checar('… e a exclusão fica registrada na auditoria', out == '1', out)

F, C3 = str(uuid.uuid4()), str(uuid.uuid4())
psql(f"insert into auth.users (id, email) values ('{F}', 'fabi@teste.local');"); cortesia(F, 'familia')
deve_passar('responsável única cadastra criança', F,
            "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia']) t;"
            f"insert into public.criancas (id) values ('{C3}');"
            f"insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{uuid.uuid4()}', '{C3}', now(), '{{}}');")
ok, out = psql(f"delete from auth.users where id = '{F}'; select count(*) from public.criancas where id = '{C3}';")
checar('apagar a conta sem outro responsável exclui a criança e os dados dela', ok and out == '0', out)

# ---------- assinaturas e limites (migração 2) ----------
G, H = str(uuid.uuid4()), str(uuid.uuid4())
psql(f"insert into auth.users (id, email) values ('{G}', 'gabi@teste.local'), ('{H}', 'hugo@teste.local');")
consent = "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia']) t;"
deve_passar('planos são públicos (preços e limites)', None, "select string_agg(codigo || ':' || limite_criancas, ',' order by ordem) from public.planos;", 'familia:2,profissional:20,clinica:150')
deve_passar('sem assinatura: minha_assinatura mostra sem acesso', G, "select status || ',' || acesso from public.minha_assinatura();", 'sem_assinatura,false')
deve_falhar('sem assinatura: não cadastra criança na nuvem', G, consent + f"insert into public.criancas (id) values ('{uuid.uuid4()}');", 'row-level security')
deve_falhar('app não consegue se dar uma assinatura', G, f"insert into public.assinaturas (usuario_id, plano, status) values ('{G}', 'profissional', 'cortesia');", 'permission denied')
deve_falhar('app não chama as funções do servidor', G, "select public.asaas_processar_evento('{}'::jsonb);", 'permission denied')

ok_, out = servidor(f"select public.asaas_pode_testar('{G}', 'gabi@teste.local');")
checar('servidor: teste grátis disponível para conta nova', ok_ and out == 't', out)
ok_, out = servidor(f"select public.asaas_checkout_criado('{G}', 'familia', 'mensal', 'chk_gabi_1', now() + interval '5 days');")
checar('servidor: registra o checkout criado', ok_, out)
deve_passar('checkout criado sem pagar: ainda sem acesso', G, "select status || ',' || acesso from public.minha_assinatura();", 'aguardando,false')
ok_, out = servidor("""select public.asaas_processar_evento('{"id":"evt_1","event":"CHECKOUT_PAID","checkout":{"id":"chk_gabi_1","status":"PAID"}}');""")
checar('aviso CHECKOUT_PAID inicia o teste grátis', out == 'checkout_pago', out)
deve_passar('… acesso liberado como "teste", plano Família', G, "select status || ',' || acesso || ',' || plano || ',' || teste_usado from public.minha_assinatura();", 'teste,true,familia,true')
ok_, out = servidor("""select public.asaas_processar_evento('{"id":"evt_1","event":"CHECKOUT_PAID","checkout":{"id":"chk_gabi_1"}}');""")
checar('o mesmo aviso repetido não conta duas vezes', out == 'repetido', out)
ok_, out = servidor(f"select public.asaas_pode_testar('{G}', 'GABI@teste.local ');")
checar('teste grátis não se repete (nem com o e-mail em maiúsculas)', out == 'f', out)

C4, C5, C6 = (str(uuid.uuid4()) for _ in range(3))
deve_passar('plano Família: cadastra a 1ª e a 2ª criança', G, consent + f"insert into public.criancas (id) values ('{C4}'); insert into public.criancas (id) values ('{C5}'); select private.criancas_no_cadastro();", '2')
deve_falhar('plano Família: a 3ª criança é recusada', G, f"insert into public.criancas (id) values ('{C6}');", 'row-level security')
codigos = []
for i in range(3):
    ok_, c = como(G, f"select public.criar_convite('{C4}', 'profissional');"); codigos.append(ok_)
checar('plano Família: 3 convites para profissionais na mesma criança', all(codigos))
deve_falhar('… o 4º é recusado com o motivo', G, f"select public.criar_convite('{C4}', 'profissional');", 'permite até 3 profissionais convidados')

ok_, out = servidor("""select public.asaas_processar_evento('{"id":"evt_2","event":"PAYMENT_CONFIRMED","payment":{"id":"pay_1","subscription":"sub_gabi","customer":"cus_gabi","dueDate":"2026-12-24","externalReference":null},"customer_email":"gabi@teste.local"}');""")
checar('pagamento confirmado (achado pelo e-mail do cliente) ativa a assinatura', out == 'pagamento_confirmado', out)
ok_, out = psql(f"select status || ',' || asaas_assinatura || ',' || asaas_cliente || ',' || (periodo_fim::date) from public.assinaturas where usuario_id = '{G}';")
checar('… guarda ids do Asaas e vale até 1 mês depois do vencimento', out == 'ativa,sub_gabi,cus_gabi,2027-01-24', out)
ok_, out = servidor("""select public.asaas_processar_evento('{"id":"evt_3","event":"PAYMENT_OVERDUE","payment":{"id":"pay_2","subscription":"sub_gabi","dueDate":"2027-01-24"}}');""")
deve_passar('pagamento atrasado: continua com acesso na tolerância', G, "select status || ',' || acesso from public.minha_assinatura();", 'atrasada,true')
psql(f"update public.assinaturas set atrasada_desde = now() - interval '8 days' where usuario_id = '{G}';")
deve_passar('atraso além de 7 dias: sem acesso', G, "select status || ',' || acesso from public.minha_assinatura();", 'atrasada,false')
deve_falhar('… e não cria convites', G, f"select public.criar_convite('{C5}', 'responsavel');", 'assinatura ativa')
deve_passar('… mas nada é apagado: as 2 crianças continuam visíveis', G, "select count(*) from public.criancas;", '2')
ok_, out = servidor("""select public.asaas_processar_evento('{"id":"evt_4","event":"PAYMENT_RECEIVED","payment":{"id":"pay_2","subscription":"sub_gabi","dueDate":"2027-01-24"}}');""")
deve_passar('pagamento recebido depois do atraso: volta a ter acesso', G, "select status || ',' || acesso from public.minha_assinatura();", 'ativa,true')
ok_, out = servidor(f"select reembolso from public.asaas_dados_cancelamento('{G}');")
checar('dentro de 7 dias da 1ª cobrança, cancelamento dá direito a reembolso', out == 't', out)
ok_, out = servidor(f"select public.asaas_marcar_cancelada('{G}', false);")
deve_passar('cancelada sem reembolso: acesso até o fim do período pago', G, "select status || ',' || acesso from public.minha_assinatura();", 'cancelada,true')
ok_, out = servidor("""select public.asaas_processar_evento('{"id":"evt_5","event":"PAYMENT_REFUNDED","payment":{"id":"pay_1","subscription":"sub_gabi"}}');""")
deve_passar('pagamento devolvido: acesso encerrado', G, "select status || ',' || acesso from public.minha_assinatura();", 'encerrada,false')
ok_, out = servidor("""select public.asaas_processar_evento('{"id":"evt_6","event":"PAYMENT_CONFIRMED","payment":{"id":"pay_x","subscription":"sub_desconhecida","customer":"cus_x"}}');""")
checar('aviso de pagamento sem conta correspondente fica guardado sem afetar ninguém', out == 'sem_conta', out)
ok_, out = psql("select count(*) from private.eventos_asaas where id = 'evt_6' and usuario_id is null;")
checar('… e pode ser conferido depois', out == '1', out)
deve_passar('dono sem assinatura continua vendo a própria criança (nada é bloqueado para leitura)', U['duda'], f"select count(*) from public.criancas where id = '{C2}';", '1')
deve_passar('minha_assinatura conta as crianças em que a conta é convidada', U['bia'], "select status || ',' || acesso || ',' || convidado_em from public.minha_assinatura();", 'cortesia,true,1')
deve_falhar('cliente não lê assinatura de outra pessoa', H, f"select count(*) / (select count(*) from public.assinaturas where usuario_id = '{G}') from public.assinaturas;", 'division by zero')

# ---------- sincronização (migração 4) ----------
C9, T9 = str(uuid.uuid4()), str(uuid.uuid4())
SF, SG = str(uuid.uuid4()), str(uuid.uuid4())   # dona do cadastro e profissional convidada
psql(f"insert into auth.users (id, email, raw_user_meta_data) values ('{SF}', 'fe@teste.local', '{{\"nome\":\"Fê\",\"papel\":\"responsavel\"}}'), ('{SG}', 'gil@teste.local', '{{\"nome\":\"Gil\",\"papel\":\"profissional\"}}');")
cortesia(SF, 'familia')
como(SF, "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem','autorizacao_familia']) t;")
deve_passar('sinc: Ana cadastra outra criança', SF, f"insert into public.criancas (id, dados) values ('{C9}', '{{\"name\":\"Nina\",\"stars\":0}}');")
psql(f"insert into public.vinculos (crianca_id, usuario_id, papel, principal, pode_ver_progresso, pode_registrar, pode_editar) values ('{C9}', '{SG}', 'profissional', false, true, true, false);")
deve_passar('sinc: gravação com a versão lida passa', SF, f"update public.criancas set dados = '{{\"name\":\"Nina\",\"stars\":3}}' where id = '{C9}' and versao = 1 returning versao;", '2')
deve_passar('sinc: gravação com versão antiga não altera nada (outro aparelho gravou antes)', SF, f"update public.criancas set dados = '{{\"name\":\"X\"}}' where id = '{C9}' and versao = 1 returning versao;", '')
deve_passar('… o dado continua o do aparelho que gravou primeiro', SG, f"select dados->>'stars' from public.criancas where id = '{C9}';", '3')
deve_passar('sinc: resposta reenviada não duplica', SG, f"insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{T9}', '{C9}', now(), '{{}}') on conflict (id) do nothing; insert into public.tentativas (id, crianca_id, ocorreu_em, dados) values ('{T9}', '{C9}', now(), '{{}}') on conflict (id) do nothing; select count(*) from public.tentativas where id = '{T9}';", '1')
deve_passar('sinc: convidado com "registrar" grava o diário', SG, f"insert into public.dados_crianca (crianca_id, chave, valor) values ('{C9}', 'diary', '[{{\"id\":1}}]') returning versao;", '1')
deve_passar('sinc: diário com versão lida atualiza', SF, f"update public.dados_crianca set valor = '[{{\"id\":1}},{{\"id\":2}}]' where crianca_id = '{C9}' and chave = 'diary' and versao = 1 returning versao;", '2')
deve_falhar('sinc: convidado não apaga a criança de todos os aparelhos', SG, f"select public.apagar_crianca_em_todos('{C9}');", 'Só quem tem o cadastro')
deve_passar('sinc: ninguém foi apagado ainda', SG, f"select count(*) from public.criancas_apagadas(array['{C9}']::uuid[]);", '0')
deve_passar('sinc: dono apaga em todos os aparelhos', SF, f"select public.apagar_crianca_em_todos('{C9}');", 't')
deve_passar('… a criança some da nuvem', SG, f"select count(*) from public.criancas where id = '{C9}';", '0')
deve_passar('… e o aparelho da convidada sabe que foi apagada (não só que perdeu o acesso)', SG, f"select count(*) from public.criancas_apagadas(array['{C9}']::uuid[]);", '1')
deve_passar('… quem nunca teve acesso não fica sabendo', U['duda'], f"select count(*) from public.criancas_apagadas(array['{C9}']::uuid[]);", '0')
deve_falhar('sem login não consulta crianças apagadas', None, f"select public.criancas_apagadas(array['{C9}']::uuid[]);", 'permission denied')

# ---------- migração 5: versão dos textos, maioridade, profissional, papéis, anotações ----------
SH, SI, SJ = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
psql(f"insert into auth.users (id, email, raw_user_meta_data) values ('{SH}', 'hel@teste.local', '{{\"papel\":\"responsavel\"}}'), ('{SI}', 'ivo@teste.local', '{{\"papel\":\"profissional\"}}'), ('{SJ}', 'juca@teste.local', '{{\"papel\":\"responsavel\"}}');")
for x in (SH, SI): cortesia(x, 'familia')
C10, C11 = str(uuid.uuid4()), str(uuid.uuid4())
como(SH, "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem']) t;")
deve_falhar('aceite de versão antiga não libera enviar criança', SH, f"insert into public.criancas (id, dados) values ('{C10}', '{{}}');", 'row-level security')
deve_passar('o app sabe qual é a versão atual dos textos', SH, "select public.versao_dos_textos();", 'rascunho-2026-12b')
como(SH, "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','dados_de_criancas_na_nuvem']) t;")
deve_falhar('sem confirmar maioridade, não envia criança', SH, f"insert into public.criancas (id, dados) values ('{C10}', '{{}}');", 'row-level security')
como(SH, "insert into public.consentimentos (tipo, versao_documento) values ('maioridade', 'rascunho-2026-12b');")
deve_passar('responsável com os aceites atuais envia (sem declaração de profissional)', SH, f"insert into public.criancas (id, dados) values ('{C10}', '{{}}');")
como(SI, "insert into public.consentimentos (tipo, versao_documento) select t, 'rascunho-2026-12b' from unnest(array['termos_de_uso','politica_de_privacidade','maioridade','dados_de_criancas_na_nuvem']) t;")
deve_falhar('profissional sem declarar autorização da família não envia criança', SI, f"insert into public.criancas (id, dados) values ('{C11}', '{{}}');", 'row-level security')
como(SI, "insert into public.consentimentos (tipo, versao_documento) values ('autorizacao_familia', 'rascunho-2026-12b');")
deve_passar('profissional com a declaração envia', SI, f"insert into public.criancas (id, dados) values ('{C11}', '{{}}');")
deve_falhar('tipo de aceite desconhecido é recusado', SH, "insert into public.consentimentos (tipo, versao_documento) values ('outro', 'x');", 'violates check')
cod = deve_passar('responsável convida um familiar como convidado comum', SH, f"select public.criar_convite('{C10}', 'convidado', true, true, false);")
deve_passar('convidado comum aceita o convite', SJ, f"select public.aceitar_convite('{cod}') is not null;", 't')
deve_passar('… entra com papel "convidado" e as permissões escolhidas', SH, f"select papel || ',' || pode_registrar || ',' || pode_editar from public.vinculos where crianca_id = '{C10}' and usuario_id = '{SJ}';", 'convidado,true,false')
deve_falhar('convidado comum não administra (não convida)', SJ, f"select public.criar_convite('{C10}', 'convidado');", 'Sem permissão')
deve_passar('responsável ajusta permissões do convidado comum', SH, f"select public.alterar_permissoes('{C10}', '{SJ}', true, false, false);")
deve_falhar('cadastro não pode ser transferido para convidado comum', SH, f"select public.transferir_cadastro('{C10}', '{SJ}');", 'responsável')
psql(f"delete from auth.users where id = '{SH}';")
ok_, out = psql(f"select count(*) from public.criancas where id = '{C10}';")
checar('conta apagada só com convidado comum: a criança é apagada (não vai para o convidado)', out == '0', out)
A1 = str(uuid.uuid4())
como(SI, f"insert into public.anotacoes_profissionais (id, crianca_id, tipo, dados, compartilhada) values ('{A1}', '{C11}', 'sessao', '{{}}', true);")
psql(f"insert into public.vinculos (crianca_id, usuario_id, papel, principal, pode_ver_progresso) values ('{C11}', '{SJ}', 'responsavel', false, true);")
deve_passar('anotação marcada como compartilhada continua visível só para quem escreveu', SJ, f"select count(*) from public.anotacoes_profissionais where id = '{A1}';", '0')
deve_passar('… e o autor vê', SI, f"select count(*) from public.anotacoes_profissionais where id = '{A1}';", '1')

# ---------- segurança das funções ----------
ok, out = psql("""select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public','private') and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');""")
checar('toda função security definer fixa o search_path', out == '0', out)
ok, out = psql("""select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;""")
checar('RLS ligado em todas as tabelas do esquema public', out == '0', out)
ok, out = psql("select string_agg(distinct table_name || ':' || privilege_type, ',') from information_schema.role_table_grants where grantee = 'anon' and table_schema in ('public','private');")
checar('papel anônimo só lê a tabela de planos (preços públicos)', out == 'planos:SELECT', out)
ok, out = psql("""select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public','private') and has_function_privilege('anon', p.oid, 'execute');""")
checar('papel anônimo não executa nenhuma função', out == '0', out)

total = len(resultados); passou = sum(1 for _, ok in resultados if ok)
print(f'\n{passou} de {total} verificações passaram')
sys.exit(0 if passou == total else 1)
