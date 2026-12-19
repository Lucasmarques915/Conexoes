/* =========================================================
   auth.js — CONTA NA NUVEM (Supabase Auth + API de dados)
   Cliente pequeno, sem biblioteca externa: chama os endereços
   /auth/v1 e /rest/v1 do projeto configurado em Plataforma.
   • A sessão (tokens) fica só neste aparelho, na chave
     'nuvemSessao' (Esquema: sincronizar 'nunca').
   • Entrar ou sair da conta NUNCA apaga os dados locais.
   • Sem Plataforma.configurada(), nada aqui é chamado.
   ========================================================= */
'use strict';

const Nuvem = (() => {
  const CHAVE = 'nuvemSessao';
  // Versão dos textos de aceite. Tem que ser igual a private.versao_textos no banco (migração 5).
  // Ao publicar o texto revisado pelo advogado: trocar aqui e no banco (ex.: 'v1.0-2026-12').
  const VERSAO_CONSENTIMENTO = 'rascunho-2026-12b';
  let sessao = null, carregada = false;
  const ouvintes = new Set();

  const ativa = () => typeof Plataforma !== 'undefined' && Plataforma.configurada();
  const cfg = () => Plataforma.config();
  const avisar = () => ouvintes.forEach(fn => { try { fn(sessao ? sessao.user : null); } catch (e) { } });
  const aoMudar = fn => { ouvintes.add(fn); return () => ouvintes.delete(fn); };

  /* ---------- Mensagens de erro em português ---------- */
  const MSG = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    invalid_grant: 'E-mail ou senha incorretos.',
    email_not_confirmed: 'Confirme o seu e-mail pelo link que enviamos antes de entrar.',
    user_already_exists: 'Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci a senha”.',
    email_exists: 'Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci a senha”.',
    weak_password: 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.',
    over_email_send_rate_limit: 'Muitos e-mails enviados. Aguarde alguns minutos e tente de novo.',
    over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
    email_address_invalid: 'Este e-mail não parece válido.',
    validation_failed: 'Confira os dados digitados.',
    same_password: 'A nova senha precisa ser diferente da anterior.',
    session_not_found: 'Sua sessão terminou. Entre de novo.',
    refresh_token_not_found: 'Sua sessão terminou. Entre de novo.',
    signup_disabled: 'Novos cadastros estão desativados no momento.'
  };
  class ErroNuvem extends Error { constructor(msg, codigo, status) { super(msg); this.codigo = codigo; this.status = status; } }
  function traduzir(status, corpo) {
    // mensagens escritas por nós nas funções do banco (raise exception) já vêm em português
    if (corpo && corpo.code === 'P0001' && corpo.message) return new ErroNuvem(corpo.message, 'banco', status);
    const cod = corpo && (corpo.error_code || corpo.code || corpo.error);
    if (cod && MSG[cod]) return new ErroNuvem(MSG[cod], cod, status);
    const txt = corpo && (corpo.msg || corpo.message || corpo.error_description) || '';
    if (/invalid login/i.test(txt)) return new ErroNuvem(MSG.invalid_credentials, 'invalid_credentials', status);
    if (/already registered/i.test(txt)) return new ErroNuvem(MSG.user_already_exists, 'user_already_exists', status);
    if (/password/i.test(txt) && /(at least|characters|weak)/i.test(txt)) return new ErroNuvem(MSG.weak_password, 'weak_password', status);
    if (status === 401 || status === 403) return new ErroNuvem('Sem permissão para esta ação.', cod || 'sem_permissao', status);
    if (status === 429) return new ErroNuvem(MSG.over_request_rate_limit, 'rate', status);
    return new ErroNuvem('Não foi possível concluir agora. Tente de novo.', cod || 'erro', status);
  }

  /* ---------- HTTP ---------- */
  async function http(caminho, { method = 'GET', body, token, headers = {} } = {}) {
    const c = cfg(); if (!c) throw new ErroNuvem('A conta na nuvem não está disponível nesta versão.', 'sem_config', 0);
    const h = Object.assign({ apikey: c.chavePublica, 'Content-Type': 'application/json' }, headers);
    h.Authorization = 'Bearer ' + (token || c.chavePublica);
    let r;
    try { r = await fetch(c.url + caminho, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch (e) { throw new ErroNuvem('Sem conexão com a internet. Tente de novo quando estiver conectado.', 'offline', 0); }
    const texto = await r.text();
    let dados = null; try { dados = texto ? JSON.parse(texto) : null; } catch (e) { dados = texto; }
    if (!r.ok) throw traduzir(r.status, dados);
    return dados;
  }

  /* ---------- Sessão ---------- */
  async function carregar() {
    if (carregada) return sessao;
    carregada = true;
    try { sessao = await DB.settings.get(CHAVE, null); } catch (e) { sessao = null; }
    return sessao;
  }
  async function guardar(s) {
    if (s && s.access_token) {
      sessao = { access_token: s.access_token, refresh_token: s.refresh_token,
        expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user || (sessao && sessao.user) || null };
    } else sessao = null;
    try { if (sessao) await DB.settings.set(CHAVE, sessao); else await DB.settings.del(CHAVE); } catch (e) { }
    avisar();
    return sessao;
  }
  /** Token válido (renova se faltar menos de 1 minuto). null se não houver sessão. */
  let renovando = null;   // uma renovação por vez: o refresh token só pode ser usado uma vez
  async function token() {
    await carregar();
    if (!sessao) return null;
    if (sessao.expires_at - 60 > Date.now() / 1000) return sessao.access_token;
    if (!renovando) renovando = (async () => {
      try {
        const s = await http('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: sessao.refresh_token } });
        await guardar(s); return sessao.access_token;
      } catch (e) {
        if (e.codigo === 'offline') throw e;       // sem internet: mantém a sessão para tentar depois
        await guardar(null); throw new ErroNuvem(MSG.session_not_found, 'sessao', e.status);
      } finally { renovando = null; }
    })();
    return renovando;
  }
  async function usuario() { await carregar(); return sessao ? sessao.user : null; }

  const voltarPara = () => location.origin + location.pathname;

  /* ---------- Conta ---------- */
  async function cadastrar({ nome, email, senha, papel }) {
    nome = String(nome || '').trim().slice(0, 80); email = String(email || '').trim().toLowerCase();
    if (!nome) throw new ErroNuvem('Informe o seu nome.', 'validacao', 0);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroNuvem(MSG.email_address_invalid, 'validacao', 0);
    if (String(senha || '').length < 8) throw new ErroNuvem(MSG.weak_password, 'validacao', 0);
    if (!['responsavel', 'profissional'].includes(papel)) throw new ErroNuvem('Escolha responsável ou profissional.', 'validacao', 0);
    const r = await http('/auth/v1/signup?redirect_to=' + encodeURIComponent(voltarPara()), { method: 'POST', body: { email, password: senha, data: { nome, papel } } });
    if (r && r.access_token) { await guardar(r); return { conectado: true }; }
    return { conectado: false, confirmarEmail: true };
  }
  async function entrar(email, senha) {
    const s = await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: String(email || '').trim().toLowerCase(), password: senha } });
    await guardar(s); return s.user;
  }
  async function sair() {
    await carregar();
    const t = sessao && sessao.access_token;
    if (t) { try { await http('/auth/v1/logout', { method: 'POST', token: t }); } catch (e) { /* sai do aparelho mesmo sem internet */ } }
    await guardar(null);   // só a sessão: os dados do jogo ficam
  }
  async function recuperarSenha(email) {
    email = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroNuvem(MSG.email_address_invalid, 'validacao', 0);
    await http('/auth/v1/recover?redirect_to=' + encodeURIComponent(voltarPara()), { method: 'POST', body: { email } });
  }
  async function trocarSenha(nova) {
    if (String(nova || '').length < 8) throw new ErroNuvem(MSG.weak_password, 'validacao', 0);
    const u = await http('/auth/v1/user', { method: 'PUT', token: await token(), body: { password: nova } });
    if (sessao) { sessao.user = u; await guardar(sessao); }
  }

  /** Trata a volta do link do e-mail (#access_token=…&type=signup|recovery). Devolve o tipo ou null. */
  async function retornoDoEmail() {
    if (!ativa()) return null;
    const h = location.hash || '';
    if (!/access_token=|error_description=/.test(h)) return null;
    const p = new URLSearchParams(h.slice(1));
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    if (p.get('error_description')) return { tipo: 'erro', mensagem: /expired|invalid/i.test(p.get('error_description')) ? 'O link expirou ou já foi usado. Peça um novo.' : 'Não foi possível confirmar pelo link.' };
    const s = { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600, expires_at: +p.get('expires_at') || 0 };
    try { s.user = await http('/auth/v1/user', { token: s.access_token }); } catch (e) { return { tipo: 'erro', mensagem: e.message }; }
    await guardar(s);
    return { tipo: p.get('type') === 'recovery' ? 'recuperacao' : 'confirmado' };
  }

  /* ---------- Dados da conta (API de dados) ---------- */
  async function rest(caminho, opts = {}) {
    const t = await token(); if (!t) throw new ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    return http('/rest/v1/' + caminho, Object.assign({}, opts, { token: t }));
  }
  /** Chama uma função do banco (supabase.rpc). */
  async function rpc(nome, args = {}) {
    const t = await token(); if (!t) throw new ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    return http('/rest/v1/rpc/' + nome, { method: 'POST', body: args, token: t });
  }
  async function minhaConta() {
    const u = await usuario(); if (!u) return null;
    const r = await rest('contas?select=id,nome,papel,registro_profissional&id=eq.' + encodeURIComponent(u.id));
    return r && r[0] || null;
  }
  async function salvarConta(campos) {
    const u = await usuario(); const permitido = {};
    ['nome', 'papel', 'registro_profissional'].forEach(k => { if (k in campos) permitido[k] = campos[k]; });
    await rest('contas?id=eq.' + encodeURIComponent(u.id), { method: 'PATCH', body: permitido, headers: { Prefer: 'return=minimal' } });
  }
  async function consentimentos() {
    return (await rest('consentimentos?select=id,tipo,versao_documento,aceito_em,revogado_em&revogado_em=is.null&order=aceito_em.desc')) || [];
  }
  async function aceitar(tipos) {
    const linhas = tipos.map(tipo => ({ tipo, versao_documento: VERSAO_CONSENTIMENTO }));
    await rest('consentimentos', { method: 'POST', body: linhas, headers: { Prefer: 'return=minimal' } });
  }
  /** Situação dos aceites na versão atual. papel: 'responsavel' | 'profissional'. */
  function aceitesEmDia(aceitos, papel) {
    const ok = t => (aceitos || []).some(c => c.tipo === t && !c.revogado_em && c.versao_documento === VERSAO_CONSENTIMENTO);
    const obrigatorios = ok('termos_de_uso') && ok('politica_de_privacidade') && ok('maioridade');
    const nuvem = obrigatorios && ok('dados_de_criancas_na_nuvem') && (papel !== 'profissional' || ok('autorizacao_familia'));
    const antigos = (aceitos || []).some(c => c.versao_documento !== VERSAO_CONSENTIMENTO);
    return { obrigatorios, nuvem, antigos, ok };
  }
  async function revogar(id) {
    await rest('consentimentos?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: { revogado_em: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } });
  }

  return { ativa, aoMudar, carregar, usuario, token, cadastrar, entrar, sair, recuperarSenha, trocarSenha, retornoDoEmail,
    rest, rpc, minhaConta, salvarConta, consentimentos, aceitar, revogar, aceitesEmDia, VERSAO_CONSENTIMENTO, ErroNuvem };
})();
