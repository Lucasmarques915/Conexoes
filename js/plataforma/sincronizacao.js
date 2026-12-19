/* =========================================================
   sincronizacao.js — SINCRONIZAÇÃO AUTOMÁTICA (Etapa 7)
   Regras aprovadas em 19/12/2026:
   • automática: ao abrir o jogo, depois de cada mudança
     (fim de rodada, perfil, diário…) e quando a internet volta;
     sem internet, nada se perde: vai na próxima vez;
   • junta por item (ver mesclar.js);
   • quem só pode ver o progresso não envia rodadas; o banco
     confere de novo cada permissão (RLS);
   • o primeiro envio de cada criança continua sendo um toque
     em "Enviar" (escolha do responsável e limite do plano);
   • fotos e gravações nunca saem do aparelho;
   • nada local é apagado porque a conta se conectou. Um perfil
     só some do aparelho quando o dono do cadastro o apaga
     "em todos os aparelhos".
   ========================================================= */
'use strict';

const Sinc = (() => {
  // Chaves extras do perfil que vão para a tabela dados_crianca.
  const CHAVES = ['aac', 'agenda', 'agendaDone', 'diary', 'hints', 'realm', 'vm'];
  const LOCAIS = ['calm'];                 // ficam no localStorage: 'calm-<id do perfil>'
  const LOTE = 200;
  const ESPERA = 4000;                     // junta mudanças seguidas num envio só

  let rodando = null, pedidoDepois = false, timer = null, ligado = false;
  const estado = { ultima: null, erro: null, enviados: 0, recebidos: 0 };
  const ouvintes = [];

  const ativa = () => typeof Nuvem !== 'undefined' && Nuvem.ativa();
  const avisar = () => ouvintes.slice().forEach(fn => { try { fn(Object.assign({}, estado)); } catch (e) { /* segue */ } });

  async function dispositivo() {
    let id = await DB.settings.get('dispositivoId');
    if (!id) { id = DB.novoUid(); await DB.silencioso.put('settings', { key: 'dispositivoId', value: id }); }
    return id;
  }
  const lerBase = async pid => (await DB.settings.get('nuvemBase:' + pid)) || { perfil: undefined, chaves: {} };
  const gravarBase = (pid, b) => DB.silencioso.put('settings', { key: 'nuvemBase:' + pid, value: b });

  function lerLocal(nome, pid) { try { const v = localStorage.getItem(nome + '-' + pid); return v == null ? undefined : JSON.parse(v); } catch (e) { return undefined; } }
  function gravarLocal(nome, pid, v) { try { if (v === undefined) localStorage.removeItem(nome + '-' + pid); else localStorage.setItem(nome + '-' + pid, JSON.stringify(v)); } catch (e) { /* segue */ } }

  const dadosDoPerfil = p => { const c = Object.assign({}, p); delete c.id; delete c.nuvem; return c; };
  const inList = ids => 'in.(' + ids.join(',') + ')';

  /* ---------- Perfis e chaves extras ---------- */
  async function juntarPerfil(p, remoto, perm, base, ctx) {
    const localLimpo = Mesclar.semMidia(dadosDoPerfil(p));
    const localMaisNovo = (p.lastActive || 0) >= Date.parse(remoto.alterado_no_aparelho_em || remoto.atualizado_em || 0);
    const juntado = Mesclar.tres(base.perfil, localLimpo, remoto.dados || {}, localMaisNovo);
    let gravadoNaNuvem = remoto.dados || {};
    if (!Mesclar.igual(juntado, remoto.dados || {}) && perm.editar && ctx.podeEnviarPara(perm)) {
      const r = await Nuvem.rest('criancas?id=eq.' + remoto.id + '&versao=eq.' + remoto.versao + '&select=id,versao',
        { method: 'PATCH', body: { dados: juntado, alterado_no_aparelho_em: new Date(p.lastActive || Date.now()).toISOString() }, headers: { Prefer: 'return=representation' } });
      if (r && r.length) { gravadoNaNuvem = juntado; estado.enviados++; }
      else ctx.repetir = true;            // outro aparelho gravou antes: junta de novo na próxima rodada
    }
    if (!Mesclar.igual(juntado, localLimpo)) {
      const novo = Object.assign(Mesclar.devolverMidia(juntado, dadosDoPerfil(p)), { id: p.id, nuvem: p.nuvem });
      await DB.silencioso.put('profiles', novo);
      ctx.mudouPerfil.add(p.id); estado.recebidos++;
    }
    base.perfil = gravadoNaNuvem;
  }

  async function juntarChaves(p, cid, remotos, perm, base, ctx) {
    const podeGravar = (perm.editar || perm.registrar) && ctx.podeEnviarPara(perm);
    for (const nome of CHAVES.concat(LOCAIS)) {
      const ehLocal = LOCAIS.includes(nome);
      const original = ehLocal ? lerLocal(nome, p.id) : await DB.settings.get(nome + ':' + p.id, undefined);
      const local = original === null ? undefined : Mesclar.semMidia(original);
      const r = remotos.find(x => x.chave === nome);
      const remoto = r ? r.valor : undefined;
      const b = base.chaves[nome];
      const juntado = Mesclar.tres(b, local, remoto);
      let naNuvem = remoto;
      if (juntado !== undefined && !Mesclar.igual(juntado, remoto) && podeGravar) {
        const resp = r
          ? await Nuvem.rest('dados_crianca?crianca_id=eq.' + cid + '&chave=eq.' + nome + '&versao=eq.' + r.versao + '&select=chave',
              { method: 'PATCH', body: { valor: juntado, dispositivo_id: ctx.disp, alterado_no_aparelho_em: new Date().toISOString() }, headers: { Prefer: 'return=representation' } })
          : await Nuvem.rest('dados_crianca?on_conflict=crianca_id,chave&select=chave',
              { method: 'POST', body: { crianca_id: cid, chave: nome, valor: juntado, dispositivo_id: ctx.disp, alterado_no_aparelho_em: new Date().toISOString() }, headers: { Prefer: 'return=representation,resolution=ignore-duplicates' } });
        if (resp && resp.length) { naNuvem = juntado; estado.enviados++; } else ctx.repetir = true;
      }
      if (!Mesclar.igual(juntado, local)) {
        const valor = Mesclar.devolverMidia(juntado, original);
        if (ehLocal) gravarLocal(nome, p.id, valor);
        else if (valor === undefined) await DB.silencioso.del('settings', nome + ':' + p.id);
        else await DB.silencioso.put('settings', { key: nome + ':' + p.id, value: valor });
        ctx.mudouPerfil.add(p.id); estado.recebidos++;
      }
      if (naNuvem === undefined) delete base.chaves[nome]; else base.chaves[nome] = naNuvem;
    }
  }

  /* ---------- Anotações do profissional ----------
     Pertencem a quem escreveu (decisão da Etapa 3): cada conta envia e recebe só as
     próprias anotações, em linhas com autor_id = a conta. Outras pessoas da criança
     não as veem (a opção de compartilhar fica para depois). */
  const ANOT = { pro: 'atendimento', 'pro-sessoes': 'sessao' };
  async function juntarAnotacoes(p, cid, minhas, perm, base, ctx) {
    base.anot = base.anot || {};
    for (const [chave, tipo] of Object.entries(ANOT)) {
      const original = await DB.settings.get(chave + ':' + p.id, undefined);
      const local = original === null ? undefined : Mesclar.semMidia(original);
      const r = minhas.filter(x => x.crianca_id === cid && x.tipo === tipo).sort((a, b) => b.versao - a.versao)[0];
      const remoto = r ? (r.dados || {}).valor : undefined;
      const juntado = Mesclar.tres(base.anot[tipo], local, remoto);
      let naNuvem = remoto;
      const vazio = v => v === undefined || v === null || (Array.isArray(v) && !v.length);
      if (!vazio(juntado) && !Mesclar.igual(juntado, remoto) && ctx.podeEnviarPara(perm)) {
        const corpo = { dados: { valor: juntado }, alterado_no_aparelho_em: new Date().toISOString() };
        const resp = r
          ? await Nuvem.rest('anotacoes_profissionais?id=eq.' + r.id + '&versao=eq.' + r.versao + '&select=id', { method: 'PATCH', body: corpo, headers: { Prefer: 'return=representation' } })
          : await Nuvem.rest('anotacoes_profissionais?select=id', { method: 'POST', body: Object.assign({ id: DB.novoUid(), crianca_id: cid, tipo }, corpo), headers: { Prefer: 'return=representation' } });
        if (resp && resp.length) { naNuvem = juntado; estado.enviados++; } else ctx.repetir = true;
      }
      if (!Mesclar.igual(juntado, local)) {
        const valor = Mesclar.devolverMidia(juntado, original);
        if (valor === undefined) await DB.silencioso.del('settings', chave + ':' + p.id);
        else await DB.silencioso.put('settings', { key: chave + ':' + p.id, value: valor });
        ctx.mudouPerfil.add(p.id); estado.recebidos++;
      }
      if (naNuvem === undefined) delete base.anot[tipo]; else base.anot[tipo] = naNuvem;
    }
  }

  /* ---------- Respostas e rodadas ---------- */
  function paraNuvem(reg, cid, disp, tipo) {
    const dados = Mesclar.semMidia(Object.assign({}, reg)); delete dados.id; delete dados.profileId; delete dados.uid; delete dados.nuvemEm;
    const quando = new Date(reg.ts || reg.start || reg.startedAt || reg.date || Date.now()).toISOString();
    return tipo === 'tentativas'
      ? { id: reg.uid, crianca_id: cid, ocorreu_em: quando, dados, dispositivo_id: disp }
      : { id: reg.uid, crianca_id: cid, iniciada_em: quando, dados, dispositivo_id: disp };
  }

  async function enviarRegistros(store, tabela, p, cid, ctx) {
    const todos = await (store === 'attempts' ? DB.attempts : DB.sessions).byProfile(p.id);
    const faltam = todos.filter(x => !x.nuvemEm);
    for (const x of faltam) if (!x.uid) x.uid = DB.novoUid();
    for (let i = 0; i < faltam.length; i += LOTE) {
      const lote = faltam.slice(i, i + LOTE);
      await Nuvem.rest(tabela, { method: 'POST', body: lote.map(x => paraNuvem(x, cid, ctx.disp, tabela)), headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' } });
      const agora = Date.now();
      for (const x of lote) { x.nuvemEm = agora; await DB.silencioso.put(store, x); }
      estado.enviados += lote.length;
    }
  }

  async function receberRegistros(store, tabela, p, cid, ctx) {
    const cursor = ctx.cursor[cid] || {};
    const campo = tabela === 'tentativas' ? 'recebido_em' : 'atualizado_em';
    const desde = cursor[tabela];
    const conhecidos = new Set((await (store === 'attempts' ? DB.attempts : DB.sessions).byProfile(p.id)).map(x => x.uid).filter(Boolean));
    let ultimo = desde;
    for (let volta = 0; volta < 50; volta++) {
      const filtro = 'crianca_id=eq.' + cid + (ultimo ? '&' + campo + '=gte.' + encodeURIComponent(ultimo) : '');
      const linhas = (await Nuvem.rest(tabela + '?select=id,dados,' + campo + '&' + filtro + '&excluido_em=is.null&order=' + campo + '&limit=1000')) || [];
      let novos = 0;
      for (const l of linhas) {
        if (conhecidos.has(l.id)) continue;
        conhecidos.add(l.id);
        const reg = Object.assign({}, l.dados, { profileId: p.id, uid: l.id, nuvemEm: Date.now() });
        delete reg.id;
        await DB.silencioso.add(store, reg);
        novos++; estado.recebidos++;
      }
      if (novos) ctx.mudouPerfil.add(p.id);
      if (linhas.length) ultimo = linhas[linhas.length - 1][campo];
      if (linhas.length < 1000 || !novos) break;
    }
    if (ultimo) { ctx.cursor[cid] = Object.assign({}, cursor, { [tabela]: ultimo }); }
  }

  /* ---------- Crianças novas, apagadas ou sem acesso ---------- */
  async function baixarNova(remoto, u, ctx) {
    const p = Object.assign({}, remoto.dados || {}, { nuvem: { id: remoto.id, conta: u.id, enviadoEm: Date.now() } });
    delete p.id;
    if (!p.name) p.name = 'Sem nome';
    delete ctx.cursor[remoto.id];          // recebe todo o histórico desde o começo
    const pid = await DB.silencioso.add('profiles', p);
    p.id = pid;
    await gravarBase(pid, { perfil: remoto.dados || {}, chaves: {} });
    ctx.novas.push(p.name);
    return p;
  }

  async function tratarSumidas(sumidas, ctx) {
    if (!sumidas.length) return;
    const apagadas = new Set(((await Nuvem.rpc('criancas_apagadas', { p_ids: sumidas.map(p => p.nuvem.id) })) || []).map(x => typeof x === 'string' ? x : x.criancas_apagadas));
    for (const p of sumidas) {
      if (apagadas.has(p.nuvem.id)) {
        // o dono apagou "em todos os aparelhos": sai daqui também.
        // Decisão de 19/12/2026: a profissional guarda as próprias anotações (prontuário).
        const notas = {};
        for (const k of Object.keys(ANOT)) {
          const v = await DB.settings.get(k + ':' + p.id, null);
          if (v && (Array.isArray(v) ? v.length : Object.values(v).some(x => x))) notas[k] = v;
        }
        await Esquema.excluirPerfilCompleto(p.id);
        if (Object.keys(notas).length) {
          const pid = await DB.silencioso.add('profiles', { name: p.name, age: p.age, gender: p.gender, avatar: {}, arquivado: true, arquivadoEm: Date.now(), stars: 0, xp: 0, medals: [] });
          for (const [k, v] of Object.entries(notas)) await DB.silencioso.put('settings', { key: k + ':' + pid, value: v });
          ctx.arquivadas.push(p.name);
        } else ctx.apagadas.push(p.name);
      } else {
        // perdeu o acesso: o perfil continua neste aparelho, desligado da nuvem
        delete p.nuvem; await DB.silencioso.put('profiles', p);
        await DB.silencioso.del('settings', 'nuvemBase:' + p.id);
        ctx.semAcesso.push(p.name);
      }
      ctx.mudouPerfil.add(p.id);
    }
  }

  /* ---------- Uma rodada completa ---------- */
  async function rodada() {
    const u = await Nuvem.usuario(); if (!u) return;
    const ctx = { disp: await dispositivo(), mudouPerfil: new Set(), novas: [], apagadas: [], arquivadas: [], semAcesso: [], repetir: false,
      cursor: (await DB.settings.get('nuvemCursor')) || {}, podeEnviarPara: () => false };
    const [consent, conta, criancas, vinculos] = await Promise.all([
      Nuvem.consentimentos(),
      Nuvem.minhaConta().catch(() => null),
      Nuvem.rest('criancas?select=id,dados,versao,alterado_no_aparelho_em,atualizado_em&excluido_em=is.null'),
      Nuvem.rest('vinculos?select=crianca_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar&usuario_id=eq.' + u.id)
    ]);
    // Quem tem o cadastro precisa ter autorizado "dados das crianças na nuvem".
    // Convidados enviam com a autorização de quem tem o cadastro (e só o que o convite permite).
    // Aceites na versão atual dos textos (reaceite obrigatório quando mudam) e, item 13 do documento
    // de 19/12/2026, só envia o que é do próprio cadastro com a assinatura ativa.
    const aceites = Nuvem.aceitesEmDia(consent, (conta && conta.papel) || 'responsavel');
    let cacheAss = null;
    if (typeof Assinatura !== 'undefined') { try { await Assinatura.carregar(); const c = Assinatura.cache; if (c && conta && c.conta === conta.id) cacheAss = c.dados; } catch (e) { } }
    const planoAtivo = !cacheAss || !!cacheAss.acesso;   // sem informação, quem decide é o servidor
    ctx.podeEnviarPara = pr => aceites.obrigatorios && (pr.excluir ? (aceites.nuvem && planoAtivo) : true);
    const podeEnviar = ctx.podeEnviarPara;
    const perm = {}; (vinculos || []).forEach(v => { perm[v.crianca_id] = Permissoes.de(v); });
    const remotas = (criancas || []).filter(c => perm[c.id]);
    const ignorar = new Set((await DB.settings.get('nuvemIgnorar')) || []);
    const locais = (await DB.profiles.all()).filter(p => p.nuvem && p.nuvem.id && p.nuvem.conta === u.id);
    const porId = new Map(locais.map(p => [p.nuvem.id, p]));

    // crianças da conta que ainda não estão neste aparelho
    for (const r of remotas) if (!porId.has(r.id) && !ignorar.has(r.id)) porId.set(r.id, await baixarNova(r, u, ctx));
    // ligadas aqui mas fora da lista da nuvem
    await tratarSumidas(locais.filter(p => !remotas.some(r => r.id === p.nuvem.id)), ctx);

    const minhas = (await Nuvem.rest('anotacoes_profissionais?select=id,crianca_id,tipo,dados,versao&autor_id=eq.' + u.id + '&excluido_em=is.null')) || [];
    const extras = remotas.length ? ((await Nuvem.rest('dados_crianca?select=crianca_id,chave,valor,versao&crianca_id=' + inList(remotas.map(r => r.id)))) || []) : [];
    for (const r of remotas) {
      const p = porId.get(r.id); if (!p) continue;
      const pr = perm[r.id];
      const base = await lerBase(p.id);
      await juntarPerfil(p, r, pr, base, ctx);
      await juntarChaves(p, r.id, extras.filter(x => x.crianca_id === r.id), pr, base, ctx);
      await juntarAnotacoes(p, r.id, minhas, pr, base, ctx);
      await gravarBase(p.id, base);
      if (pr.registrar && podeEnviar(pr)) { await enviarRegistros('attempts', 'tentativas', p, r.id, ctx); await enviarRegistros('sessions', 'sessoes', p, r.id, ctx); }
      if (pr.verProgresso) { await receberRegistros('attempts', 'tentativas', p, r.id, ctx); await receberRegistros('sessions', 'sessoes', p, r.id, ctx); }
    }
    await DB.silencioso.put('settings', { key: 'nuvemCursor', value: ctx.cursor });
    return ctx;
  }

  async function agora() {
    if (!ativa() || !navigator.onLine) return null;
    if (rodando) { pedidoDepois = true; return rodando; }
    rodando = (async () => {
      let ctx = null;
      try {
        ctx = await rodada();
        estado.ultima = Date.now(); estado.erro = null;
      } catch (e) {
        estado.erro = (e && e.message) || 'Falha ao sincronizar.';
        if (e && (e.codigo === 'sessao' || e.status === 401)) { /* sem sessão: espera o login */ }
        else console.warn('sincronização', e);
      } finally { rodando = null; }
      if (ctx) await depois(ctx);
      avisar();
      if (pedidoDepois || (ctx && ctx.repetir)) { pedidoDepois = false; agendar(1500); }
      return ctx;
    })();
    return rodando;
  }

  async function depois(ctx) {
    if (ctx.mudouPerfil.size && typeof App !== 'undefined' && App.profile && ctx.mudouPerfil.has(App.profile.id)) {
      const p = await DB.profiles.get(App.profile.id);
      if (p) { try { await App.setProfile(p); } catch (e) { /* segue */ } }
      else if (App.clearProfile) App.clearProfile();
    }
    if (typeof U === 'undefined') return;
    if (ctx.novas.length) U.toast(`Chegou da nuvem: ${ctx.novas.join(', ')}.`, 'ok', 5000);
    if (ctx.apagadas.length) U.toast(`Apagado em todos os aparelhos pelo responsável: ${ctx.apagadas.join(', ')}.`, 'info', 6000);
    if (ctx.arquivadas.length) U.toast(`O responsável apagou ${ctx.arquivadas.join(', ')} de todos os aparelhos. Suas anotações foram guardadas neste aparelho, na Área do profissional.`, 'info', 8000);
    if (ctx.semAcesso.length) U.toast(`Você não tem mais acesso na nuvem a: ${ctx.semAcesso.join(', ')}. A cópia deste aparelho foi mantida.`, 'info', 7000);
  }

  function agendar(ms = ESPERA) { clearTimeout(timer); timer = setTimeout(() => { agora(); }, ms); }

  /** Liga a sincronização automática (chamado uma vez no início do jogo). */
  function ligar() {
    if (ligado || !ativa()) return;
    ligado = true;
    DB.onChange(ev => {
      if (ev.store === 'attempts' || ev.store === 'sessions' || ev.store === 'profiles') return agendar();
      if (ev.store === 'settings' && typeof ev.key === 'string' && (CHAVES.includes(ev.key.split(':')[0]) || ANOT[ev.key.split(':')[0]])) agendar();
    });
    window.addEventListener('online', () => agendar(500));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') agendar(1000); });
    setInterval(() => { if (document.visibilityState === 'visible') agora(); }, 5 * 60 * 1000);
    agendar(1500);
  }

  /** Apagar um perfil ligado à nuvem: só neste aparelho, ou em todos (dono do cadastro). */
  async function apagarPerfil(p, emTodos) {
    if (p.nuvem && p.nuvem.id) {
      if (emTodos) {
        await Nuvem.rpc('apagar_crianca_em_todos', { p_crianca: p.nuvem.id });
      } else {
        const lista = (await DB.settings.get('nuvemIgnorar')) || [];
        if (!lista.includes(p.nuvem.id)) { lista.push(p.nuvem.id); await DB.silencioso.put('settings', { key: 'nuvemIgnorar', value: lista }); }
      }
    }
    await Esquema.excluirPerfilCompleto(p.id);
  }

  /** Traz de volta para este aparelho uma criança apagada só daqui. */
  async function baixarDeNovo(criancaId) {
    const lista = ((await DB.settings.get('nuvemIgnorar')) || []).filter(x => x !== criancaId);
    await DB.silencioso.put('settings', { key: 'nuvemIgnorar', value: lista });
    return agora();
  }

  return { ligar, agora, agendar, apagarPerfil, baixarDeNovo, estado: () => Object.assign({}, estado), ouvir: fn => { ouvintes.push(fn); }, CHAVES };
})();
