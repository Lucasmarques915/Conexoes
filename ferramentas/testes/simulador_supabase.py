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
        s.criancas = {}; s.vinculos = []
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
                return await resp(200, [{'id': i, 'name': c['dados'].get('name'), 'atualizado_em': c['atualizado_em']} for i, c in s.criancas.items() if s.vinc(i, uid)])
            cid = eq('id'); v = s.vinc(cid, uid)
            if metodo == 'PATCH':
                if not v or not (v['principal'] or v['papel'] == 'responsavel' or v['pode_editar']): return await resp(200, [])
                s.criancas[cid].update(corpo); s.criancas[cid]['versao'] += 1; return await resp(200, [{'id': cid}])
            if metodo == 'DELETE':
                if not v or not v['principal']: return await resp(200, [])
                del s.criancas[cid]; s.vinculos = [x for x in s.vinculos if x['crianca_id'] != cid]; return await resp(200, [{'id': cid}])
        if t == 'vinculos':
            if 'usuario_id' in q: return await resp(200, [v for v in s.vinculos if v['usuario_id'] == uid])
            cid = eq('crianca_id')
            return await resp(200, [v for v in s.vinculos if v['crianca_id'] == cid] if s.vinc(cid, uid) else [])
        return await resp(404, {})

