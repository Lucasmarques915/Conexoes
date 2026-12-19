/* =========================================================
   assinatura.js — ASSINATURA, ACESSO AO JOGO E TELA DE PLANOS
   Regras (decididas em 18/12/2026):
   • Sem versão gratuita: para jogar é preciso conta e um plano
     (teste de 5 dias, pago ou cortesia) ou ser convidado — e o
     convidado joga só com as crianças compartilhadas com ele.
   • Sem internet: vale a última confirmação por até 7 dias.
   • A Área dos responsáveis (backup e relatórios) nunca é bloqueada.
   • O pagamento acontece na página do Asaas; o app só abre o link.
   Só vale onde há backend configurado (Plataforma.configurada()):
   a versão sem conta continua como está.
   ========================================================= */
'use strict';

const Assinatura = (() => {
  const CHAVE = 'assinaturaCache';
  const VALIDADE_OFFLINE = 7 * 864e5;
  let cache = null;          // { dados, compartilhadas: [ids na nuvem], verificadoEm }
  let carregado = false;

  async function carregar() {
    if (carregado) return cache;
    carregado = true;
    try { cache = await DB.settings.get(CHAVE, null); } catch (e) { cache = null; }
    return cache;
  }
  async function guardar(c) { cache = c; try { if (c) await DB.settings.set(CHAVE, c); else await DB.settings.del(CHAVE); } catch (e) { } }

  /** Consulta a nuvem (se der) e atualiza o cache. Devolve o cache. */
  async function atualizar() {
    await carregar();
    const u = await Nuvem.usuario();
    if (!u) { await guardar(null); return null; }
    try {
      const [linhas, vincs] = await Promise.all([
        Nuvem.rpc('minha_assinatura'),
        Nuvem.rest('vinculos?select=crianca_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar&usuario_id=eq.' + u.id)
      ]);
      const dados = (linhas && linhas[0]) || { status: 'sem_assinatura', acesso: false, convidado_em: 0 };
      const compartilhadas = (vincs || []).filter(v => !v.principal && Permissoes.de(v).registrar).map(v => v.crianca_id);
      await guardar({ conta: u.id, dados, compartilhadas, verificadoEm: Date.now() });
    } catch (err) {
      if (err.codigo !== 'offline') throw err;   // sem internet: fica com o que já sabia
    }
    return cache;
  }

  /**
   * Pode jogar? { ok, modo: 'livre'|'plano'|'convidado', motivo }
   * motivo: 'sem_conta' | 'sem_plano' | 'confirmar_online'
   */
  async function situacao() {
    if (!Nuvem.ativa()) return { ok: true, modo: 'livre' };
    await carregar();
    const u = await Nuvem.usuario();
    if (!u) return { ok: false, motivo: 'sem_conta' };
    let c = cache;
    try { c = await atualizar(); } catch (e) { /* usa o cache */ }
    if (!c || c.conta !== u.id) return { ok: false, motivo: 'confirmar_online' };
    if (Date.now() - c.verificadoEm > VALIDADE_OFFLINE) return { ok: false, motivo: 'confirmar_online' };
    if (c.dados.acesso) return { ok: true, modo: 'plano', dados: c.dados };
    if (c.compartilhadas.length) return { ok: true, modo: 'convidado', dados: c.dados, compartilhadas: c.compartilhadas };
    return { ok: false, motivo: 'sem_plano', dados: c.dados };
  }

  /** Versão rápida (sem rede) para a navegação: usa só o cache. */
  function permitidoAgora(perfil, opts = {}) {
    if (!Nuvem.ativa()) return true;
    const c = cache;
    if (!c || Date.now() - c.verificadoEm > VALIDADE_OFFLINE) return false;
    if (c.dados.acesso) return true;
    if (opts.criar) return false;                 // convidado não cria perfis novos
    if (!perfil) return c.compartilhadas.length > 0;
    return !!(perfil.nuvem && c.compartilhadas.includes(perfil.nuvem.id));
  }

  async function chamarFuncao(nome, corpo) {
    const c = Plataforma.config(), t = await Nuvem.token();
    if (!t) throw new Nuvem.ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    let r;
    try {
      r = await fetch(c.url + '/functions/v1/' + nome, { method: 'POST', headers: { apikey: c.chavePublica, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) });
    } catch (e) { throw new Nuvem.ErroNuvem('Sem conexão com a internet. Tente de novo quando estiver conectado.', 'offline', 0); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Nuvem.ErroNuvem(d.erro || 'Não foi possível concluir agora. Tente de novo.', 'funcao', r.status);
    return d;
  }

  /** Abre a página de pagamento do Asaas. */
  async function assinar(plano, ciclo) {
    const d = await chamarFuncao(Plataforma.config().funcoes.checkout, { plano, ciclo });
    if (!/^https:\/\/(sandbox\.)?asaas\.com\//.test(d.url || '')) throw new Nuvem.ErroNuvem('Endereço de pagamento inesperado.', 'url', 0);
    location.href = d.url;
    return d;
  }
  async function cancelar() { const d = await chamarFuncao(Plataforma.config().funcoes.cancelar, {}); await atualizar().catch(() => { }); return d; }

  return { carregar, atualizar, situacao, permitidoAgora, assinar, cancelar, get cache() { return cache; } };
})();

const AssinaturaTela = (() => {
  const e = U.esc;
  const real = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const data = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : '';
  const STATUS = { teste: 'Teste grátis', ativa: 'Ativa', atrasada: 'Pagamento atrasado', cancelada: 'Cancelada', encerrada: 'Encerrada', cortesia: 'Cortesia', aguardando: 'Aguardando pagamento', sem_assinatura: 'Sem assinatura' };
  let ciclo = 'mensal';

  async function listaPlanos() {
    const c = Plataforma.config();
    const r = await fetch(c.url + '/rest/v1/planos?select=codigo,nome,preco_mensal,preco_anual,limite_criancas,disponivel&order=ordem', { headers: { apikey: c.chavePublica, Authorization: 'Bearer ' + c.chavePublica } });
    if (!r.ok) throw new Error('planos');
    return r.json();
  }
  const DESCR = {
    familia: ['Para pais e cuidadores', 'Até 2 crianças', 'Relatórios, metas e avaliação', 'Convide terapeutas e outros responsáveis'],
    profissional: ['Para terapeutas, psicólogos e professores', 'Até 20 crianças', 'Área do profissional completa', 'Convide as famílias sem custo para elas'],
    clinica: ['Para equipes', 'Até 150 crianças e 3 profissionais']
  };

  /** Tela de acesso (rota "acesso"): conta, planos, convite e saída para a Área dos responsáveis. */
  async function screen(root) {
    root.innerHTML = '<div class="screen" style="max-width:760px;margin:0 auto"><div class="card"><p>Conferindo o seu acesso…</p></div></div>';
    const s = await Assinatura.situacao();
    if (s.ok && s.modo !== 'convidado') { App.go('profiles', {}, { reset: true }); return; }
    const box = U.$('.screen', root);
    const rodape = `<div class="card" style="margin-top:16px"><p class="small">Precisa ver relatórios ou fazer o backup dos dados deste aparelho?</p>
      <button class="btn secondary small" id="ac-pais">Área dos responsáveis</button></div>`;

    if (s.motivo === 'sem_conta') {
      box.innerHTML = `<div class="card"><h2>Bem-vindo ao Conexões</h2><p>Para jogar, entre na sua conta ou crie uma. Quem cria a conta ganha <b>5 dias grátis</b> para experimentar.</p></div>
        <div id="ac-conta"></div>${rodape}`;
      await ContaTela.tab(U.$('#ac-conta', box), () => screen(root));
    } else if (s.motivo === 'confirmar_online') {
      box.innerHTML = `<div class="card"><h2>Conecte-se à internet</h2><p>Faz mais de 7 dias que o jogo não confirma a sua assinatura. Conecte o aparelho à internet e toque em “Tentar de novo”.</p>
        <button class="btn" id="ac-de-novo">Tentar de novo</button></div>${rodape}`;
      U.$('#ac-de-novo', box).onclick = () => screen(root);
    } else {
      // antes dos planos, os aceites obrigatórios (termos e privacidade)
      const aceitos = await Nuvem.consentimentos().catch(() => null);
      if (aceitos && !Nuvem.aceitesEmDia(aceitos).obrigatorios) {   // aceites da versão atual (reaceite quando os textos mudam)
        box.innerHTML = `<div id="ac-conta"></div>${rodape}`;
        await ContaTela.tab(U.$('#ac-conta', box), () => screen(root));
        const pais0 = U.$('#ac-pais', box); if (pais0) pais0.onclick = () => App.go('parent');
        return;
      }
      const d = s.dados || {};
      const u = await Nuvem.usuario();
      let planos = [];
      try { planos = await listaPlanos(); } catch (err) { }
      const aguardando = d.status === 'aguardando';
      const aviso = s.ok && s.modo === 'convidado' ? `<div class="card" role="status" style="border-left:4px solid #4b8bf2"><p>Sua conta é de convidado: você joga só com as crianças compartilhadas com você (${s.compartilhadas.length}). Para jogar com outras crianças ou criar perfis, escolha um plano.</p><button class="btn small secondary" id="ac-perfis">Voltar aos perfis</button></div>`
        : aguardando ? `<div class="card" role="status" style="border-left:4px solid #f2b84b"><p>Se você acabou de informar o cartão, a confirmação pode levar alguns minutos.</p><button class="btn small" id="ac-conferir">Conferir de novo</button></div>`
        : d.status === 'atrasada' ? '<div class="card" role="alert" style="border-left:4px solid #e5534b"><p>O pagamento da sua assinatura não foi aprovado. Atualize o cartão para voltar a jogar.</p></div>'
        : ['cancelada', 'encerrada'].includes(d.status) ? '<div class="card"><p>Sua assinatura terminou. Os dados continuam guardados: assine de novo para voltar a jogar.</p></div>' : '';
      const teste = !d.teste_usado;
      const cards = planos.map(p => {
        const preco = ciclo === 'anual' ? p.preco_anual : p.preco_mensal;
        const itens = (DESCR[p.codigo] || []).map(t => `<li>${e(t)}</li>`).join('');
        return `<div class="card" style="display:flex;flex-direction:column;gap:6px">
          <h3 style="margin:0">${e(p.nome)}</h3>
          <p style="font-size:1.6em;font-weight:700;margin:0">${e(real(preco))}<span class="small muted" style="font-weight:400">/${ciclo === 'anual' ? 'ano' : 'mês'}</span></p>
          ${ciclo === 'anual' ? `<p class="small muted" style="margin:0">equivale a ${e(real(preco / 12))}/mês</p>` : ''}
          <ul class="small" style="margin:4px 0 8px;padding-left:18px">${itens}</ul>
          ${p.disponivel ? `<button class="btn" data-plano="${e(p.codigo)}">${teste ? 'Começar 5 dias grátis' : 'Assinar'}</button>` : '<p class="small muted" style="margin:0">Em breve.</p>'}
        </div>`;
      }).join('');
      box.innerHTML = `${aviso}<div class="card"><h2>Escolha um plano</h2>
          <p class="small">Conta: <b>${e(u && u.email || '')}</b></p>
          ${teste ? '<p>Experimente <b>5 dias grátis</b>. O cartão é informado na página segura do Asaas; a primeira cobrança acontece só no 6º dia, e você pode cancelar antes sem pagar nada.</p>' : '<p>O seu teste grátis já foi usado. A cobrança acontece no dia da assinatura.</p>'}
          <div class="tabs" role="tablist" style="margin:8px 0"><button class="tab ${ciclo === 'mensal' ? 'active' : ''}" data-ciclo="mensal">Mensal</button><button class="tab ${ciclo === 'anual' ? 'active' : ''}" data-ciclo="anual">Anual (2 meses grátis)</button></div>
          ${planos.length ? '' : '<p role="alert">Não foi possível carregar os planos. Verifique a internet.</p>'}
        </div>
        <div class="grid grid-2" style="margin-top:12px">${cards}</div>
        <div id="ac-convite"></div>
        <div class="card" style="margin-top:16px"><button class="btn secondary small" id="ac-sair">Entrar com outra conta</button></div>${rodape}`;
      U.$$('[data-ciclo]', box).forEach(b => b.onclick = () => { ciclo = b.dataset.ciclo; screen(root); });
      U.$$('[data-plano]', box).forEach(b => b.onclick = async () => {
        const p = planos.find(x => x.codigo === b.dataset.plano), preco = ciclo === 'anual' ? p.preco_anual : p.preco_mensal;
        const quando = teste ? `A primeira cobrança de ${real(preco)} será em ${data(Date.now() + 5 * 864e5)}, se você não cancelar antes.` : `A cobrança de ${real(preco)} acontece hoje.`;
        // Item 9: valor, data da 1ª cobrança, renovação automática e cancelamento em destaque, antes do cartão.
        const per = ciclo === 'anual' ? 'ano' : 'mês';
        const ok = await U.modal({ title: `Plano ${p.nome} — ${ciclo}`, body: `<ul style="padding-left:18px;line-height:1.6">
            <li>Valor: <b>${real(preco)} por ${per}</b>.</li>
            <li>${teste ? `Primeira cobrança: <b>${data(Date.now() + 5 * 864e5)}</b> (6º dia). Cancelando antes, nada é cobrado.` : '<b>Cobrança hoje</b> (o teste grátis já foi usado).'}</li>
            <li><b>Renovação automática</b> a cada ${per}, até você cancelar.</li>
            <li>Cancelamento a qualquer momento na aba <b>☁️ Conta</b>. Em até 7 dias da primeira cobrança, o valor é devolvido.</li></ul>
          <p class="small muted">O cartão é informado na página segura do Asaas; o Conexões não recebe os dados do cartão. <a href="termos.html#termos" target="_blank" rel="noopener">Termos de Uso</a></p>`,
          buttons: [{ label: 'Voltar', value: false, cls: 'secondary' }, { label: 'Ir para o pagamento', value: true }] });
        if (!ok) return;
        b.disabled = true; b.textContent = 'Abrindo o pagamento…';
        try { await Assinatura.assinar(p.codigo, ciclo); } catch (err) { b.disabled = false; b.textContent = teste ? 'Começar 5 dias grátis' : 'Assinar'; U.toast(err.message, 'err', 5000); }
      });
      const conf = U.$('#ac-conferir', box); if (conf) conf.onclick = () => screen(root);
      const vp = U.$('#ac-perfis', box); if (vp) vp.onclick = () => { App.profile = null; App.go('profiles', {}, { reset: true }); };
      U.$('#ac-sair', box).onclick = async () => { await Nuvem.sair(); await Assinatura.atualizar().catch(() => { }); screen(root); };
      ConvitesTela.quadroAceitar(U.$('#ac-convite', box), () => screen(root));
    }
    const pais = U.$('#ac-pais', box); if (pais) pais.onclick = () => App.go('parent');
  }

  /** Quadro "Assinatura" na aba ☁️ Conta. */
  async function quadro(box, redraw) {
    let c;
    try { c = await Assinatura.atualizar(); } catch (err) { box.innerHTML = ''; return; }
    if (!c) { box.innerHTML = ''; return; }
    const d = c.dados;
    const linhas = [];
    if (d.plano) linhas.push(`Plano: <b>${e(d.nome_plano || d.plano)}</b> (${e(d.ciclo || '')})`);
    linhas.push(`Situação: <b>${e(STATUS[d.status] || d.status)}</b>`);
    if (d.status === 'teste' && d.teste_ate) linhas.push(`Primeira cobrança em ${e(data(d.teste_ate))}. Cancele antes para não pagar nada.`);
    if (['ativa', 'atrasada'].includes(d.status) && d.periodo_fim) linhas.push(`Período pago até ${e(data(d.periodo_fim))}.`);
    if (d.status === 'cancelada' && d.periodo_fim) linhas.push(`Acesso até ${e(data(d.periodo_fim))}.`);
    if (d.limite_criancas) linhas.push(`Crianças no seu cadastro: ${d.criancas_no_cadastro} de ${d.limite_criancas}.`);
    if (d.convidado_em) linhas.push(`Crianças compartilhadas com você: ${d.convidado_em}.`);
    const podeCancelar = ['teste', 'ativa', 'atrasada'].includes(d.status);
    box.innerHTML = `<div class="card" style="margin-top:16px"><h3>Assinatura</h3>${linhas.map(l => `<p class="small" style="margin:4px 0">${l}</p>`).join('')}
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">${podeCancelar ? '<button class="btn secondary small" id="as-cancelar">Cancelar assinatura</button>' : ''}
      ${!d.acesso ? '<button class="btn small" id="as-planos">Ver planos</button>' : ''}</div></div>`;
    const pl = U.$('#as-planos', box); if (pl) pl.onclick = () => App.go('acesso');
    const cb = U.$('#as-cancelar', box);
    if (cb) cb.onclick = async () => {
      const texto = d.status === 'teste' ? `Você está no teste grátis: cancelando agora, nada será cobrado e você continua usando até ${data(d.teste_ate)}.`
        : 'As próximas cobranças serão canceladas. Se a primeira cobrança foi há menos de 7 dias, o valor é devolvido e o acesso termina hoje; senão, o acesso continua até o fim do período pago.';
      if (!(await U.confirm('Cancelar assinatura', texto + ' Os dados das crianças não são apagados.', 'Cancelar assinatura', 'danger'))) return;
      cb.disabled = true;
      try {
        const r = await Assinatura.cancelar();
        U.toast(r.reembolsada ? 'Assinatura cancelada e valor devolvido.' : 'Assinatura cancelada.', 'ok', 5000); redraw();
      } catch (err) { cb.disabled = false; U.toast(err.message, 'err', 5000); }
    };
  }

  /** Volta da página de pagamento (?assinatura=ok|cancelada|expirada). */
  function aoAbrir() {
    const q = new URLSearchParams(location.search), v = q.get('assinatura');
    if (!v) return null;
    try { history.replaceState(history.state, '', location.pathname); } catch (err) { }
    if (v === 'ok') U.toast('Cartão informado! A confirmação do Asaas pode levar alguns minutos.', 'ok', 6000);
    else if (v === 'cancelada') U.toast('Pagamento não concluído. Você pode tentar de novo quando quiser.', 'info', 5000);
    else if (v === 'expirada') U.toast('A página de pagamento expirou. Tente de novo.', 'info', 5000);
    return v;
  }

  return { screen, quadro, aoAbrir };
})();
