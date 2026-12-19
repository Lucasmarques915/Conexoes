/* =========================================================
   perfis-nuvem.js — PERFIS DAS CRIANÇAS NA NUVEM E PERMISSÕES
   • Envia um perfil do aparelho para a tabela "criancas"
     (UUID gerado aqui; o banco cria o vínculo de dono).
   • Lista as crianças que a conta pode ver e quem tem acesso.
   • Permissoes espelha as regras do banco (private.pode_*),
     só para mostrar na tela: quem decide é sempre o banco.
   Nesta etapa o envio é manual (botão). A sincronização
   automática chega na Etapa 7. Nada local é apagado aqui.
   ========================================================= */
'use strict';

const Permissoes = (() => {
  /** O que um vínculo permite (mesma regra das funções do banco). */
  function de(v) {
    if (!v) return { ver: false, verProgresso: false, registrar: false, editar: false, administrar: false, excluir: false };
    const adm = !!v.principal || v.papel === 'responsavel';
    return {
      ver: true,
      verProgresso: adm || !!v.pode_ver_progresso,
      registrar: adm || !!v.pode_registrar,
      editar: adm || !!v.pode_editar,
      administrar: adm,               // convidar, ajustar permissões, ver histórico de acesso
      excluir: !!v.principal          // apagar o cadastro da nuvem
    };
  }
  const PAPEL = { responsavel: 'Responsável legal', convidado: 'Familiar ou cuidador', profissional: 'Profissional' };
  /** Frases curtas para a tela. */
  function descrever(v) {
    const p = de(v), itens = [];
    if (v.principal) itens.push('dono do cadastro');
    if (p.verProgresso) itens.push('vê o progresso');
    if (p.registrar) itens.push('joga e registra respostas');
    if (p.editar) itens.push('muda configurações');
    if (p.administrar) itens.push('convida e gerencia acessos');
    if (!p.verProgresso && !p.registrar && !p.editar) itens.push('vê só o nome');
    return itens;
  }
  return { de, descrever, PAPEL };
})();

const PerfisNuvem = (() => {
  const LIMITE = 250 * 1024;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  /** Cópia do perfil para a nuvem: sem id local, sem a marca de nuvem e sem imagens/áudios embutidos. */
  function preparar(p) {
    let removidos = 0;
    const limpar = v => {
      if (typeof v === 'string') { if (/^data:|;base64,/.test(v)) { removidos++; return null; } return v; }
      if (Array.isArray(v)) return v.map(limpar);
      if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = limpar(x); return o; }
      return v;
    };
    const copia = Object.assign({}, p); delete copia.id; delete copia.nuvem;
    const dados = limpar(copia);
    const tamanho = new Blob([JSON.stringify(dados)]).size;
    return { dados, removidos, tamanho };
  }

  /** Situação de um perfil local em relação à conta conectada. */
  function situacao(p, u) {
    if (!p.nuvem || !p.nuvem.id) return 'local';
    if (!u || p.nuvem.conta !== u.id) return 'outra-conta';
    return 'nuvem';
  }

  async function temAutorizacao() {
    const [c, conta] = await Promise.all([Nuvem.consentimentos(), Nuvem.minhaConta().catch(() => null)]);
    return Nuvem.aceitesEmDia(c, (conta && conta.papel) || 'responsavel').nuvem;
  }

  /** Envia (ou atualiza) a cópia do perfil na nuvem. Devolve o perfil local atualizado. */
  async function enviar(pid) {
    const u = await Nuvem.usuario(); if (!u) throw new Nuvem.ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    const p = await DB.profiles.get(pid); if (!p) throw new Nuvem.ErroNuvem('Perfil não encontrado.', 'perfil', 0);
    const sit = situacao(p, u);
    if (sit === 'outra-conta') throw new Nuvem.ErroNuvem('Este perfil foi enviado por outra conta. Entre com ela para atualizar.', 'outra_conta', 0);
    if (sit === 'local' && typeof Assinatura !== 'undefined') {
      const c = await Assinatura.atualizar().catch(() => Assinatura.cache);
      const d = c && c.dados;
      if (d && !d.acesso) throw new Nuvem.ErroNuvem('Para enviar crianças para a nuvem, é preciso uma assinatura ativa.', 'sem_plano', 0);
      if (d && d.limite_criancas && d.criancas_no_cadastro >= d.limite_criancas) throw new Nuvem.ErroNuvem(`O plano ${d.nome_plano} permite até ${d.limite_criancas} crianças no seu cadastro.`, 'limite', 0);
    }
    if (!(await temAutorizacao())) throw new Nuvem.ErroNuvem('Para enviar, aceite os textos atuais e autorize “Dados das crianças na nuvem” na aba Conta.', 'sem_consentimento', 0);
    const { dados, tamanho } = preparar(p);
    if (tamanho > LIMITE) throw new Nuvem.ErroNuvem('Este perfil ficou grande demais para enviar.', 'grande', 0);
    const agora = new Date().toISOString();
    if (sit === 'nuvem') {
      // já está na nuvem: a sincronização junta as mudanças dos dois lados (nunca sobrescreve)
      if (typeof Sinc !== 'undefined') await Sinc.agora();
      return (await DB.profiles.get(pid)) || p;
    }
    const id = uuid();
    await Nuvem.rest('criancas', { method: 'POST', body: { id, dados, alterado_no_aparelho_em: agora }, headers: { Prefer: 'return=minimal' } });
    p.nuvem = { id, conta: u.id, enviadoEm: Date.now() };
    await DB.silencioso.put('profiles', p);
    // ponto de partida da junção: o que acabou de ir para a nuvem
    await DB.silencioso.put('settings', { key: 'nuvemBase:' + p.id, value: { perfil: dados, chaves: {} } });
    // a partir daqui é automático: chaves extras, respostas e rodadas vão na sincronização
    if (typeof Sinc !== 'undefined') Sinc.agendar(300);
    return p;
  }

  /** Crianças que a conta vê na nuvem, com o vínculo da conta em cada uma. */
  async function listar() {
    const u = await Nuvem.usuario(); if (!u) return [];
    const [criancas, meus] = await Promise.all([
      Nuvem.rest('criancas?select=id,dados->>name,atualizado_em&excluido_em=is.null&order=criado_em'),
      Nuvem.rest('vinculos?select=crianca_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar&usuario_id=eq.' + u.id)
    ]);
    const porId = {}; (meus || []).forEach(v => { porId[v.crianca_id] = v; });
    return (criancas || []).map(c => ({ id: c.id, nome: c.name || 'Sem nome', atualizadoEm: c.atualizado_em, vinculo: porId[c.id] || null }));
  }

  /** Quem tem acesso a uma criança: nome, papel e permissões. */
  async function acessos(criancaId) {
    const u = await Nuvem.usuario();
    const vs = (await Nuvem.rest('vinculos?select=usuario_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar,criado_em&crianca_id=eq.' + criancaId + '&order=criado_em')) || [];
    const ids = [...new Set(vs.map(v => v.usuario_id))];
    const contas = ids.length ? ((await Nuvem.rest('contas?select=id,nome&id=in.(' + ids.join(',') + ')')) || []) : [];
    const nome = {}; contas.forEach(c => { nome[c.id] = c.nome; });
    return vs.map(v => Object.assign({}, v, { nome: nome[v.usuario_id] || 'Sem nome', voce: !!u && v.usuario_id === u.id }));
  }

  /** Apaga a cópia da nuvem (só o dono do cadastro). O perfil do aparelho continua. */
  async function apagarDaNuvem(pid) {
    const p = await DB.profiles.get(pid); if (!p || !p.nuvem) return p;
    const r = await Nuvem.rest('criancas?id=eq.' + p.nuvem.id + '&select=id', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (!r || !r.length) throw new Nuvem.ErroNuvem('Só quem tem o cadastro pode apagar a cópia da nuvem.', 'sem_permissao', 403);
    delete p.nuvem; await DB.profiles.save(p);
    return p;
  }

  /** Item 5: apaga da nuvem as crianças em que esta conta é dona do cadastro. O aparelho fica com tudo. */
  async function apagarMinhasDaNuvem() {
    const u = await Nuvem.usuario(); if (!u) return 0;
    const minhas = (await listar()).filter(c => c.vinculo && c.vinculo.principal);
    const locais = await DB.profiles.all();
    let n = 0;
    for (const c of minhas) {
      const r = await Nuvem.rest('criancas?id=eq.' + c.id + '&select=id', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      if (r && r.length) n++;
      const p = locais.find(x => x.nuvem && x.nuvem.id === c.id);
      if (p) { delete p.nuvem; await DB.silencioso.put('profiles', p); await DB.silencioso.del('settings', 'nuvemBase:' + p.id); }
    }
    return n;
  }
  return { uuid, preparar, situacao, temAutorizacao, enviar, listar, acessos, apagarDaNuvem, apagarMinhasDaNuvem };
})();
