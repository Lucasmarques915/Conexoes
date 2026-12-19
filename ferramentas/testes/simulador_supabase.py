"""Supabase simulado em memória para os testes (formato de /auth/v1 e /rest/v1).
Imita as regras do banco que importam para a tela; as regras reais
são testadas em supabase/testes/testar_banco.py."""
import json, time, uuid
from urllib.parse import urlparse, parse_qs
URL = 'https://nkaiviyhsbrtmibxecsa.supabase.co'
CHAVE = 'sb_publishable_CkowLUGUVcwxQwNwiDFOpA_uD75anXM'

class Falso:
    """Supabase simulado em memória."""
    def __init__(s):
        s.usuarios = {}; s.contas = {}; s.consent = []; s.chamadas = []; s.tokens = {}; s.confirmar = True
        s.criancas = {}; s.vinculos = []; s.convites = []; s.log = []; s.falhas = {}
        s.assinaturas = {}; s.planos = [
            {'codigo': 'familia', 'nome': 'Família', 'preco_mensal': 24.9, 'preco_anual': 249, 'limite_criancas': 2, 'disponivel': True},
            {'codigo': 'profissional', 'nome': 'Profissional', 'preco_mensal': 69.9, 'preco_anual': 699, 'limite_criancas': 20, 'disponivel': True},
            {'codigo': 'clinica', 'nome': 'Clínica', 'preco_mensal': 199.9, 'preco_anual': 1999, 'limite_criancas': 150, 'disponivel': False}]
        s.funcoes = []
        s.dados = {}; s.tentativas = {}; s.sessoes = {}; s.apagadas = []; s.relogio = 0; s.anotacoes = {}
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
        if h.get('apikey') != CHAVE: return await resp(401, {'message': 'Invalid API key'})
        p = u.path
        if p == '/rest/v1/planos': return await resp(200, s.planos)
        if p.startswith('/functions/v1/'):
            uid = s.quem(h)
            if not uid: return await resp(401, {'erro': 'Entre na sua conta primeiro.'})
            nome = {'smart-service': 'assinatura-checkout', 'clever-handler': 'assinatura-cancelar'}.get(p.split('/')[-1], p.split('/')[-1]); s.funcoes.append((nome, corpo, uid))
            if nome == 'assinatura-checkout':
                a = s.assinaturas.get(uid)
                if a and a['status'] in ('teste', 'ativa', 'atrasada', 'cortesia'): return await resp(409, {'erro': 'Você já tem uma assinatura ativa.'})
                teste = not (a and a.get('teste_usado'))
                s.assinaturas[uid] = dict(a or {}, status='aguardando', plano=corpo['plano'], ciclo=corpo['ciclo'])
                return await resp(200, {'url': 'https://sandbox.asaas.com/checkoutSession/show?id=chk_teste', 'teste': teste})
            if nome == 'assinatura-cancelar':
                a = s.assinaturas.get(uid); durante = a['status'] == 'teste'
                if durante: a['periodo_fim'] = a.get('teste_ate')   # continua até o fim do teste
                a['status'] = 'cancelada'
                return await resp(200, {'ok': True, 'reembolsada': False, 'durante_teste': durante})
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
                if r.method == 'GET':
                    if 'id' in q and q['id'][0].startswith('in.('):
                        ids = q['id'][0][4:-1].split(',')
                        meus = {v['crianca_id'] for v in s.vinculos if v['usuario_id'] == uid}
                        vis = {v['usuario_id'] for v in s.vinculos if v['crianca_id'] in meus} | {uid}
                        return await resp(200, [{'id': i, 'nome': s.contas[i]['nome']} for i in ids if i in vis and i in s.contas])
                    return await resp(200, [s.contas[uid]])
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
            if '/rest/v1/rpc/' in p:
                return await s.rpc(t, corpo, uid, resp)
            if t == 'convites':
                cid = q['crianca_id'][0].replace('eq.', '')
                if not s.adm(cid, uid): return await resp(200, [])
                return await resp(200, [{k: c[k] for k in ('id', 'papel', 'pode_ver_progresso', 'pode_registrar', 'pode_editar', 'criado_em', 'expira_em')}
                                        for c in s.convites if c['crianca_id'] == cid and not c['usado'] and not c['revogado']])
            if t == 'anotacoes_profissionais':
                eqa = lambda k: q[k][0].replace('eq.', '') if k in q else None
                if r.method == 'GET':
                    return await resp(200, [dict(a) for a in s.anotacoes.values() if a['autor_id'] == uid or (a.get('compartilhada') and s.vinc(a['crianca_id'], uid))])
                if r.method == 'POST':
                    if not s.vinc(corpo['crianca_id'], uid): return await resp(403, {'code': '42501', 'message': 'row-level security'})
                    if 'data:image' in json.dumps(corpo): return await resp(400, {'code': '23514', 'message': 'check constraint'})
                    s.anotacoes[corpo['id']] = dict(corpo, autor_id=uid, versao=1, compartilhada=False); return await resp(201, [{'id': corpo['id']}])
                if r.method == 'PATCH':
                    a = s.anotacoes.get(eqa('id'))
                    if not a or a['autor_id'] != uid or int(eqa('versao')) != a['versao']: return await resp(200, [])
                    a.update(corpo); a['versao'] += 1; return await resp(200, [{'id': a['id']}])
            if t in ('dados_crianca', 'tentativas', 'sessoes'):
                return await s.rest_sinc(t, r.method, q, corpo, uid, resp)
            if t in ('criancas', 'vinculos', 'contas_outros'):
                return await s.rest_criancas(t, r.method, q, corpo, uid, h, resp)
        return await resp(404, {'message': 'não simulado: ' + p})

    def vinc(s, c, uid): return next((v for v in s.vinculos if v['crianca_id'] == c and v['usuario_id'] == uid), None)
    async def rest_criancas(s, t, metodo, q, corpo, uid, h, resp):
        eq = lambda k: q[k][0].replace('eq.', '') if k in q else None
        if t == 'criancas':
            if metodo == 'POST':
                if not any(c['tipo'] == 'dados_de_criancas_na_nuvem' and not c['revogado_em'] and c['usuario_id'] == uid for c in s.consent):
                    return await resp(403, {'code': '42501', 'message': 'new row violates row-level security policy for table "criancas"'})
                if 'data:image' in json.dumps(corpo['dados']): return await resp(400, {'code': '23514', 'message': 'check constraint'})
                s.criancas[corpo['id']] = dict(corpo, criado_por=uid, versao=1, atualizado_em='2026-12-18T21:00:00Z')
                s.vinculos.append({'crianca_id': corpo['id'], 'usuario_id': uid, 'papel': s.contas[uid]['papel'], 'principal': True,
                                   'pode_ver_progresso': True, 'pode_registrar': True, 'pode_editar': True, 'criado_em': '2026-12-18T21:00:00Z'})
                return await resp(201)
            if metodo == 'GET':
                return await resp(200, [{'id': i, 'name': c['dados'].get('name'), 'dados': c['dados'], 'versao': c['versao'], 'atualizado_em': c['atualizado_em'],
                                         'alterado_no_aparelho_em': c.get('alterado_no_aparelho_em')} for i, c in s.criancas.items() if s.vinc(i, uid)])
            cid = eq('id'); v = s.vinc(cid, uid)
            if metodo == 'PATCH':
                if not v or not (v['principal'] or v['papel'] == 'responsavel' or v['pode_editar']): return await resp(200, [])
                if 'versao' in q and int(eq('versao')) != s.criancas[cid]['versao']: return await resp(200, [])
                if 'data:image' in json.dumps(corpo): return await resp(400, {'code': '23514', 'message': 'check constraint'})
                s.criancas[cid].update(corpo); s.criancas[cid]['versao'] += 1; return await resp(200, [{'id': cid, 'versao': s.criancas[cid]['versao']}])
            if metodo == 'DELETE':
                if not v or not v['principal']: return await resp(200, [])
                del s.criancas[cid]; s.vinculos = [x for x in s.vinculos if x['crianca_id'] != cid]; return await resp(200, [{'id': cid}])
        if t == 'vinculos':
            if 'usuario_id' in q: return await resp(200, [v for v in s.vinculos if v['usuario_id'] == uid])
            cid = eq('crianca_id')
            return await resp(200, [v for v in s.vinculos if v['crianca_id'] == cid] if s.vinc(cid, uid) else [])
        return await resp(404, {})

    def perm(s, c, uid):
        v = s.vinc(c, uid)
        if not v: return {'ver': False, 'prog': False, 'reg': False, 'edit': False}
        a = v['principal'] or v['papel'] == 'responsavel'
        return {'ver': True, 'prog': a or v['pode_ver_progresso'], 'reg': a or v['pode_registrar'], 'edit': a or v['pode_editar']}
    def agora(s):
        s.relogio += 1; return '2026-12-19T12:%02d:%02d.%06dZ' % (s.relogio // 3600 % 60, s.relogio // 60 % 60, s.relogio)
    async def rest_sinc(s, t, metodo, q, corpo, uid, resp):
        eq = lambda k: q[k][0].replace('eq.', '') if k in q else None
        if t == 'dados_crianca':
            if metodo == 'GET':
                ids = q['crianca_id'][0][4:-1].split(',') if 'crianca_id' in q else []
                return await resp(200, [dict(d) for (c, k), d in s.dados.items() if c in ids and s.perm(c, uid)['ver']])
            linhas = corpo if isinstance(corpo, list) else [corpo]
            if 'data:image' in json.dumps(linhas): return await resp(400, {'code': '23514', 'message': 'check constraint'})
            if metodo == 'POST':
                out = []
                for l in linhas:
                    pr = s.perm(l['crianca_id'], uid)
                    if not (pr['edit'] or pr['reg']): return await resp(403, {'code': '42501', 'message': 'row-level security'})
                    k = (l['crianca_id'], l['chave'])
                    if k in s.dados: continue
                    s.dados[k] = {'crianca_id': k[0], 'chave': k[1], 'valor': l['valor'], 'versao': 1}; out.append({'chave': k[1]})
                return await resp(201, out)
            if metodo == 'PATCH':
                k = (eq('crianca_id'), eq('chave')); d = s.dados.get(k); pr = s.perm(k[0], uid)
                if not d or not (pr['edit'] or pr['reg']) or ('versao' in q and int(eq('versao')) != d['versao']): return await resp(200, [])
                d['valor'] = corpo['valor']; d['versao'] += 1; return await resp(200, [{'chave': k[1]}])
        tab = s.tentativas if t == 'tentativas' else s.sessoes
        campo = 'recebido_em' if t == 'tentativas' else 'atualizado_em'
        if metodo == 'POST':
            linhas = corpo if isinstance(corpo, list) else [corpo]
            if 'data:image' in json.dumps(linhas): return await resp(400, {'code': '23514', 'message': 'check constraint'})
            for l in linhas:
                if not s.perm(l['crianca_id'], uid)['reg']: return await resp(403, {'code': '42501', 'message': 'new row violates row-level security policy for table "%s"' % t})
            for l in linhas:
                if l['id'] not in tab: tab[l['id']] = dict(l, registrado_por=uid, **{campo: s.agora()})
            return await resp(201)
        if metodo == 'GET':
            cid = eq('crianca_id')
            if not s.perm(cid, uid)['prog']: return await resp(200, [])
            desde = q.get(campo, [''])[0].replace('gte.', '')
            rows = sorted([r for r in tab.values() if r['crianca_id'] == cid and r[campo] >= desde], key=lambda r: r[campo])
            lim = int(q.get('limit', ['1000'])[0])
            return await resp(200, [{'id': r['id'], 'dados': r['dados'], campo: r[campo]} for r in rows[:lim]])
        return await resp(404, {})

    def adm(s, c, uid):
        v = s.vinc(c, uid); return bool(v and (v['principal'] or v['papel'] == 'responsavel'))
    def registrar(s, uid, acao, c, alvo=None): s.log.insert(0, {'ocorreu_em': '2026-12-18T21:%02d:00Z' % (len(s.log) % 60), 'acao': acao, 'usuario_id': uid, 'alvo_usuario_id': alvo, 'detalhes': {}})
    async def rpc(s, nome, a, uid, resp):
        erro = lambda m: resp(400, {'code': 'P0001', 'message': m})
        if nome == 'apagar_crianca_em_todos':
            c = a['p_crianca']; v = s.vinc(c, uid)
            if not v or not v['principal']: return await erro('Só quem tem o cadastro pode apagar a criança de todos os aparelhos.')
            for x in s.vinculos:
                if x['crianca_id'] == c: s.apagadas.append((c, x['usuario_id']))
            s.criancas.pop(c, None); s.vinculos = [x for x in s.vinculos if x['crianca_id'] != c]
            s.anotacoes = {k: x for k, x in s.anotacoes.items() if x['crianca_id'] != c}
            return await resp(200, True)
        if nome == 'criancas_apagadas':
            return await resp(200, [c for (c, u) in s.apagadas if u == uid and c in a['p_ids']])
        if nome == 'minha_assinatura':
            a = s.assinaturas.get(uid) or {}
            pl = next((x for x in s.planos if x['codigo'] == a.get('plano')), {})
            st = a.get('status', 'sem_assinatura')
            return await resp(200, [{'plano': a.get('plano'), 'nome_plano': pl.get('nome'), 'ciclo': a.get('ciclo'), 'status': st,
                'acesso': st in ('teste', 'ativa', 'cortesia') or (st == 'cancelada'), 'teste_usado': a.get('teste_usado', False),
                'teste_ate': a.get('teste_ate'), 'periodo_fim': a.get('periodo_fim'), 'cancelada_em': None,
                'criancas_no_cadastro': sum(1 for v in s.vinculos if v['usuario_id'] == uid and v['principal']),
                'limite_criancas': pl.get('limite_criancas'), 'convidado_em': sum(1 for v in s.vinculos if v['usuario_id'] == uid and not v['principal'])}])
        if nome == 'criar_convite':
            if not s.adm(a['p_crianca'], uid): return await erro('Sem permissão para convidar.')
            import random, string
            cod = ''.join(random.choice('ABCDEFGHJKMNPQRSTUVWXYZ23456789') for _ in range(10))
            r = a['p_papel'] == 'responsavel'
            s.convites.append({'id': str(uuid.uuid4()), 'crianca_id': a['p_crianca'], 'codigo': cod, 'papel': a['p_papel'],
                               'pode_ver_progresso': r or a['p_ver'], 'pode_registrar': r or a['p_registrar'], 'pode_editar': r or a['p_editar'],
                               'criado_por': uid, 'criado_em': '2026-12-18T21:10:00Z', 'expira_em': '2026-12-25T21:10:00Z', 'dias': a['p_dias'], 'usado': False, 'revogado': False})
            s.registrar(uid, 'convite_criado', a['p_crianca'])
            return await resp(200, cod[:5] + '-' + cod[5:])
        if nome == 'aceitar_convite':
            if s.falhas.get(uid, 0) >= 10: return await erro('Muitas tentativas. Tente de novo em uma hora.')
            c = next((c for c in s.convites if c['codigo'] == a['p_codigo'] and not c['usado'] and not c['revogado']), None)
            if not c: s.falhas[uid] = s.falhas.get(uid, 0) + 1; return await resp(200, None)
            if s.vinc(c['crianca_id'], uid): return await erro('Você já tem acesso a esta criança.')
            s.vinculos.append({'crianca_id': c['crianca_id'], 'usuario_id': uid, 'papel': c['papel'], 'principal': False, 'pode_ver_progresso': c['pode_ver_progresso'],
                               'pode_registrar': c['pode_registrar'], 'pode_editar': c['pode_editar'], 'criado_em': '2026-12-18T21:20:00Z'})
            c['usado'] = True; s.registrar(uid, 'convite_aceito', c['crianca_id'], uid)
            return await resp(200, c['crianca_id'])
        if nome == 'revogar_convite':
            c = next((c for c in s.convites if c['id'] == a['p_convite']), None)
            if not c or not s.adm(c['crianca_id'], uid): return await erro('Sem permissão.')
            c['revogado'] = True; s.registrar(uid, 'convite_revogado', c['crianca_id']); return await resp(200, None)
        if nome == 'alterar_permissoes':
            if not s.adm(a['p_crianca'], uid): return await erro('Sem permissão.')
            v = s.vinc(a['p_crianca'], a['p_usuario'])
            if not v or v['papel'] not in ('profissional', 'convidado') or v['principal']: return await erro('Só é possível ajustar permissões de profissionais e familiares convidados.')
            v.update(pode_ver_progresso=a['p_ver'], pode_registrar=a['p_registrar'], pode_editar=a['p_editar'])
            s.registrar(uid, 'permissoes_alteradas', a['p_crianca'], a['p_usuario']); return await resp(200, None)
        if nome == 'encerrar_vinculo':
            v = s.vinc(a['p_crianca'], a['p_usuario'])
            if not v: return await erro('Vínculo não encontrado.')
            if v['principal']: return await erro('Transfira o cadastro antes de sair.')
            if a['p_usuario'] != uid and not s.adm(a['p_crianca'], uid): return await erro('Sem permissão.')
            s.vinculos.remove(v); s.registrar(uid, 'vinculo_encerrado', a['p_crianca'], a['p_usuario']); return await resp(200, None)
        if nome == 'transferir_cadastro':
            eu = s.vinc(a['p_crianca'], uid); novo = s.vinc(a['p_crianca'], a['p_novo'])
            if not eu or not eu['principal']: return await erro('Só quem tem o cadastro pode transferir.')
            if not novo or novo['papel'] != 'responsavel': return await erro('Convide a pessoa como responsável antes de transferir.')
            eu['principal'] = False; novo['principal'] = True; s.registrar(uid, 'cadastro_transferido', a['p_crianca'], a['p_novo']); return await resp(200, None)
        if nome == 'historico_de_acesso':
            if not s.adm(a['p_crianca'], uid): return await erro('Sem permissão.')
            return await resp(200, s.log)
        return await resp(404, {'message': 'rpc não simulada'})
