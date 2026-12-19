/* =========================================================
   convites.js — COMPARTILHAMENTO POR CONVITE E GESTÃO DE ACESSOS
   Tudo passa pelas funções do banco (criar_convite,
   aceitar_convite, revogar_convite, alterar_permissoes,
   encerrar_vinculo, transferir_cadastro, historico_de_acesso),
   que conferem a permissão de quem chama. A tela só esconde
   o que a pessoa não pode fazer.
   ========================================================= */
'use strict';

const Convites = (() => {
  const criar = (crianca, papel, perm = {}, dias = 7) => Nuvem.rpc('criar_convite', {
    p_crianca: crianca, p_papel: papel, p_ver: perm.ver !== false, p_registrar: !!perm.registrar, p_editar: !!perm.editar, p_dias: dias });
  const abertos = crianca => Nuvem.rest('convites?select=id,papel,pode_ver_progresso,pode_registrar,pode_editar,criado_em,expira_em&crianca_id=eq.' + crianca +
    '&usado_em=is.null&revogado_em=is.null&expira_em=gt.' + encodeURIComponent(new Date().toISOString()) + '&order=criado_em.desc');
  const revogar = id => Nuvem.rpc('revogar_convite', { p_convite: id });
  /** Devolve o id da criança, ou null se o código for inválido ou vencido. */
  async function aceitar(codigo) {
    const limpo = String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (limpo.length !== 10) throw new Nuvem.ErroNuvem('O código tem 10 letras e números (por exemplo, K7M2P-QX9RB).', 'validacao', 0);
    return Nuvem.rpc('aceitar_convite', { p_codigo: limpo });
  }
  const alterar = (crianca, usuario, p) => Nuvem.rpc('alterar_permissoes', { p_crianca: crianca, p_usuario: usuario, p_ver: !!p.ver, p_registrar: !!p.registrar, p_editar: !!p.editar });
  const encerrar = (crianca, usuario) => Nuvem.rpc('encerrar_vinculo', { p_crianca: crianca, p_usuario: usuario });
  const transferir = (crianca, novo) => Nuvem.rpc('transferir_cadastro', { p_crianca: crianca, p_novo: novo });
  const historico = crianca => Nuvem.rpc('historico_de_acesso', { p_crianca: crianca });
  return { criar, abertos, revogar, aceitar, alterar, encerrar, transferir, historico };
})();

const ConvitesTela = (() => {
  const e = U.esc;
  const data = ts => new Date(ts).toLocaleDateString('pt-BR');
  const dataHora = ts => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ACOES = {
    crianca_cadastrada: 'cadastrou a criança na nuvem', convite_criado: 'criou um convite', convite_aceito: 'entrou por convite',
    convite_revogado: 'cancelou um convite', vinculo_encerrado: 'encerrou um acesso', permissoes_alteradas: 'mudou permissões',
    cadastro_transferido: 'transferiu o cadastro', cadastro_transferido_por_exclusao_de_conta: 'cadastro transferido (conta apagada)', crianca_excluida: 'apagou a criança da nuvem'
  };
  const PAPEL = { responsavel: 'responsável legal', convidado: 'familiar ou cuidador', profissional: 'profissional' };
  const erro = err => U.toast(err && err.message ? err.message : 'Não foi possível concluir agora.', 'err', 5000);

  /** Janela "Quem tem acesso": pessoas, permissões, convites, histórico. onMudar é chamado ao fechar se algo mudou. */
  async function gerenciar(criancaId, nome, onMudar) {
    let mudou = false, caixa = null;
    const marcar = () => { mudou = true; };

    async function desenhar(msg) {
      caixa.innerHTML = '<p>Carregando…</p>';
      let pessoas, abertos = [];
      try { pessoas = await PerfisNuvem.acessos(criancaId); } catch (err) { caixa.innerHTML = `<p role="alert">${e(err.message)}</p>`; return; }
      const eu = pessoas.find(p => p.voce), perm = Permissoes.de(eu);
      if (!eu) { caixa.innerHTML = '<p>Você não tem mais acesso a esta criança.</p>'; return; }
      if (perm.administrar) { try { abertos = (await Convites.abertos(criancaId)) || []; } catch (err) { /* segue sem a lista */ } }
      const responsaveis = pessoas.filter(p => p.papel === 'responsavel' && !p.principal);

      const linhaPessoa = p => {
        const editavel = perm.administrar && (p.papel === 'profissional' || p.papel === 'convidado') && !p.principal && !p.voce;
        const chk = (k, l) => `<label class="row" style="gap:6px;align-items:center;min-height:40px"><input type="checkbox" data-perm="${k}" ${p['pode_' + k] ? 'checked' : ''}> ${l}</label>`;
        return `<li data-u="${e(p.usuario_id)}" style="padding:10px 0;border-bottom:1px solid var(--border)">
          <b>${e(p.nome)}</b>${p.voce ? ' <span class="pill info">você</span>' : ''}${p.principal ? ' <span class="pill ok">dono do cadastro</span>' : ''}
          <div class="small">${e(Permissoes.PAPEL[p.papel] || p.papel)}</div>
          ${editavel ? `<div class="small" style="margin-top:4px">${chk('ver_progresso', 'Vê o progresso')}${chk('registrar', 'Joga e registra respostas')}${chk('editar', 'Muda configurações')}</div>
            <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" data-salvar>Salvar permissões</button><button class="btn small danger" data-tirar>Remover acesso</button></div>`
          : `<div class="small muted">${e(Permissoes.descrever(p).join(' · '))}</div>
            ${!p.principal && !p.voce && perm.administrar ? '<button class="btn small danger" data-tirar style="margin-top:6px">Remover acesso</button>' : ''}
            ${p.voce && !p.principal ? '<button class="btn small secondary" data-sair style="margin-top:6px">Sair do acesso a esta criança</button>' : ''}`}
        </li>`;
      };

      const listaConvites = abertos.length ? `<h4 style="margin:16px 0 4px">Convites em aberto</h4><ul class="list-clean">${abertos.map(c => `<li class="row" style="gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:6px 0">
          <span class="small">Para ${e(PAPEL[c.papel])} · criado em ${e(data(c.criado_em))} · vale até ${e(data(c.expira_em))}</span>
          <button class="btn small secondary" data-cancelar="${e(c.id)}">Cancelar</button></li>`).join('')}</ul>` : '';

      caixa.innerHTML = `${msg || ''}<ul class="list-clean">${pessoas.map(linhaPessoa).join('')}</ul>
        ${perm.administrar ? `<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn small" id="cv-novo">Convidar alguém</button><button class="btn small secondary" id="cv-hist">Histórico de acesso</button></div>${listaConvites}` : ''}
        ${perm.excluir && responsaveis.length ? `<details style="margin-top:16px"><summary class="small">Transferir o cadastro</summary>
          <p class="small muted">Passa a posição de dono do cadastro para outro responsável. Você continua com acesso de responsável.</p>
          <div class="row" style="gap:8px;flex-wrap:wrap"><select id="cv-novo-dono" aria-label="Novo dono">${responsaveis.map(p => `<option value="${e(p.usuario_id)}">${e(p.nome)}</option>`).join('')}</select>
          <button class="btn small secondary" id="cv-transferir">Transferir</button></div></details>` : ''}
        <div id="cv-area"></div>`;

      U.$$('li[data-u]', caixa).forEach(li => {
        const uid = li.dataset.u, pessoa = pessoas.find(p => p.usuario_id === uid);
        const salvar = U.$('[data-salvar]', li);
        if (salvar) salvar.onclick = async () => {
          const v = k => U.$(`[data-perm="${k}"]`, li).checked;
          try { await Convites.alterar(criancaId, uid, { ver: v('ver_progresso'), registrar: v('registrar'), editar: v('editar') }); marcar(); U.toast('Permissões salvas.', 'ok'); desenhar(); } catch (err) { erro(err); }
        };
        const tirar = U.$('[data-tirar]', li);
        if (tirar) tirar.onclick = async () => {
          if (!(await U.confirm('Remover acesso', `${pessoa.nome} deixará de ver ${nome}. Anotações que essa pessoa escreveu continuam com ela.`, 'Remover', 'danger'))) return;
          try { await Convites.encerrar(criancaId, uid); marcar(); U.toast('Acesso removido.', 'ok'); desenhar(); } catch (err) { erro(err); }
        };
        const sair = U.$('[data-sair]', li);
        if (sair) sair.onclick = async () => {
          if (!(await U.confirm('Sair do acesso', `Você deixará de ver ${nome} na nuvem. Para voltar, será preciso um novo convite.`, 'Sair', 'danger'))) return;
          try { await Convites.encerrar(criancaId, uid); marcar(); U.toast('Você saiu do acesso a esta criança.', 'ok'); desenhar(); } catch (err) { erro(err); }
        };
      });
      U.$$('[data-cancelar]', caixa).forEach(b => b.onclick = async () => {
        try { await Convites.revogar(b.dataset.cancelar); marcar(); U.toast('Convite cancelado.', 'ok'); desenhar(); } catch (err) { erro(err); }
      });
      const tr = U.$('#cv-transferir', caixa);
      if (tr) tr.onclick = async () => {
        const sel = U.$('#cv-novo-dono', caixa), quem = sel.options[sel.selectedIndex].text;
        if (!(await U.confirm('Transferir o cadastro', `${quem} passa a ser dono do cadastro de ${nome}. Só essa pessoa poderá apagar a criança da nuvem.`, 'Transferir'))) return;
        try { await Convites.transferir(criancaId, sel.value); marcar(); U.toast('Cadastro transferido.', 'ok'); desenhar(); } catch (err) { erro(err); }
      };
      const nv = U.$('#cv-novo', caixa); if (nv) nv.onclick = () => formConvite();
      const hs = U.$('#cv-hist', caixa); if (hs) hs.onclick = () => verHistorico(pessoas);
    }

    function formConvite() {
      const area = U.$('#cv-area', caixa);
      area.innerHTML = `<div class="card" style="margin-top:12px"><h4>Novo convite</h4>
        <fieldset style="border:0;padding:0"><legend class="small">A pessoa entra como</legend>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="cv-papel" value="profissional" checked> Profissional</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="cv-papel" value="convidado"> Familiar ou cuidador (avós, babá…)</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="cv-papel" value="responsavel"> Outro responsável legal (acesso completo)</label></fieldset>
        <p class="small muted" style="margin:4px 0">Só um responsável legal pode receber o cadastro da criança se a sua conta for apagada.</p>
        <div id="cv-perms"><p class="small" style="margin:6px 0 0">A pessoa pode:</p>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="cv-ver" checked> Ver o progresso e os relatórios</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="cv-reg"> Jogar com a criança e registrar respostas</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="cv-edit"> Mudar configurações do perfil</label></div>
        <div class="field"><label for="cv-dias">Validade do código</label><select id="cv-dias"><option value="1">1 dia</option><option value="7" selected>7 dias</option><option value="15">15 dias</option><option value="30">30 dias</option></select></div>
        <button class="btn small" id="cv-criar">Criar código</button></div>`;
      const perms = U.$('#cv-perms', area);
      U.$$('input[name=cv-papel]', area).forEach(r => r.onchange = () => { perms.hidden = U.$('input[name=cv-papel]:checked', area).value === 'responsavel'; });
      U.$('#cv-criar', area).onclick = async ev => {
        const papel = U.$('input[name=cv-papel]:checked', area).value, dias = +U.$('#cv-dias', area).value;
        const b = ev.currentTarget; b.disabled = true;
        try {
          const cod = await Convites.criar(criancaId, papel, { ver: U.$('#cv-ver', area).checked, registrar: U.$('#cv-reg', area).checked, editar: U.$('#cv-edit', area).checked }, dias);
          marcar();
          const vence = new Date(Date.now() + dias * 864e5);
          area.innerHTML = `<div class="card" style="margin-top:12px;border-left:4px solid #3aa76d"><h4>Código do convite</h4>
            <p style="font:700 1.6em/1.2 ui-monospace,monospace;letter-spacing:.08em;margin:8px 0" id="cv-cod">${e(cod)}</p>
            <p class="small">Este código aparece <b>só agora</b>. Envie para a pessoa por mensagem. Ela entra na conta dela, abre ☁️ Conta e digita o código. Vale para uma pessoa até ${e(vence.toLocaleDateString('pt-BR'))}.</p>
            <button class="btn small" id="cv-copiar">Copiar código</button></div>`;
          U.$('#cv-copiar', area).onclick = async () => {
            try { await navigator.clipboard.writeText(cod); U.toast('Código copiado.', 'ok'); } catch (err) { U.toast('Não foi possível copiar. Anote o código.', 'err'); }
          };
        } catch (err) { b.disabled = false; erro(err); }
      };
    }

    async function verHistorico(pessoas) {
      const area = U.$('#cv-area', caixa);
      area.innerHTML = '<p>Carregando o histórico…</p>';
      let linhas;
      try { linhas = (await Convites.historico(criancaId)) || []; } catch (err) { area.innerHTML = `<p role="alert">${e(err.message)}</p>`; return; }
      const nomeDe = id => { const p = pessoas.find(x => x.usuario_id === id); return p ? (p.voce ? 'Você' : p.nome) : 'Pessoa sem acesso atual'; };
      area.innerHTML = `<div class="card" style="margin-top:12px"><h4>Histórico de acesso</h4>${linhas.length ? `<ul class="list-clean">${linhas.map(l => `<li class="small" style="padding:4px 0">
          <span class="muted">${e(dataHora(l.ocorreu_em))}</span> · <b>${e(nomeDe(l.usuario_id))}</b> ${e(ACOES[l.acao] || l.acao)}${l.alvo_usuario_id && l.alvo_usuario_id !== l.usuario_id ? ` (${e(nomeDe(l.alvo_usuario_id))})` : ''}</li>`).join('')}</ul>` : '<p class="small">Nenhum registro.</p>'}</div>`;
    }

    await U.modal({ title: 'Quem tem acesso a ' + nome, body: '<div id="cv-caixa"></div>', buttons: [{ label: 'Fechar', value: true }],
      onOpen: back => { caixa = U.$('#cv-caixa', back); desenhar(); } });
    if (mudou && onMudar) onMudar();
  }

  /** Quadro "Tenho um código de convite". */
  function quadroAceitar(box, aoEntrar) {
    box.innerHTML = `<div class="card" style="margin-top:16px"><h3>Tenho um código de convite</h3>
      <p class="small muted">Recebeu um código de um responsável ou profissional? Digite aqui para ter acesso à criança.</p>
      <form id="cv-aceitar" class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end" novalidate>
        <div class="field" style="flex:1;min-width:180px;margin:0"><label for="cv-codigo">Código</label><input id="cv-codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="K7M2P-QX9RB"></div>
        <button class="btn" type="submit">Entrar com o código</button></form></div>`;
    U.$('#cv-aceitar', box).onsubmit = async ev => {
      ev.preventDefault();
      const b = U.$('button[type=submit]', box), campo = U.$('#cv-codigo', box);
      b.disabled = true;
      try {
        const id = await Convites.aceitar(campo.value);
        if (!id) { U.toast('Código inválido, já usado ou vencido. Confira com quem enviou.', 'err', 5000); return; }
        campo.value = ''; U.toast('Pronto! A criança aparece em “Só na nuvem”.', 'ok', 5000); aoEntrar();
      } catch (err) { erro(err); }
      finally { b.disabled = false; }
    };
  }

  return { gerenciar, quadroAceitar };
})();
