/* =========================================================
   conta-tela.js — ABA "CONTA" NA ÁREA DOS RESPONSÁVEIS
   Cadastro, login, consentimento, troca de senha e saída.
   Só aparece quando Plataforma.configurada() (versão de testes
   por enquanto). Sair da conta não apaga nada do aparelho.
   ========================================================= */
'use strict';

const ContaTela = (() => {
  const e = U.esc;
  let modo = 'entrar';            // 'entrar' | 'criar' | 'esqueci'
  let avisoEmail = '';            // mensagem depois do cadastro ou recuperação

  const PAPEL = { responsavel: 'Responsável (mãe, pai ou cuidador)', profissional: 'Profissional (terapeuta, psicólogo, professor)' };

  const TEXTOS = {
    termos_de_uso: { titulo: 'Termos de uso', obrigatorio: true,
      texto: 'O Conexões é uma ferramenta de apoio ao desenvolvimento de habilidades sociais. Ele não faz diagnóstico e não substitui avaliação nem acompanhamento profissional. Cada pessoa é responsável pela própria conta e pelo sigilo da senha.' },
    politica_de_privacidade: { titulo: 'Política de privacidade', obrigatorio: true,
      texto: 'Guardamos o seu nome, e-mail e tipo de conta para o login funcionar. Os dados ficam no Supabase, na região de São Paulo. Fotos e gravações de voz nunca saem do aparelho. Ninguém pesquisa crianças: só vê quem você convidar. Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento.' },
    dados_de_criancas_na_nuvem: { titulo: 'Dados das crianças na nuvem', obrigatorio: false,
      texto: 'Como responsável legal (ou profissional autorizado pela família), autorizo guardar na nuvem o perfil e o progresso das crianças que eu cadastrar, para acessar em outros aparelhos e compartilhar com quem eu convidar. Posso retirar esta autorização quando quiser. Sem ela, os dados continuam só no aparelho.' }
  };

  function erro(err) { U.toast(err && err.message ? err.message : 'Não foi possível concluir agora.', 'err', 5000); }
  async function ocupado(btn, fn) {
    const t = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…';
    try { return await fn(); } finally { btn.disabled = false; btn.textContent = t; }
  }

  async function tab(body, redraw) {
    if (!Nuvem.ativa()) { body.innerHTML = '<div class="card"><p>A conta na nuvem não está disponível nesta versão.</p></div>'; return; }
    const u = await Nuvem.usuario();
    if (!u) return formulario(body, redraw);
    return painel(body, redraw, u);
  }

  /* ---------- Sem conta conectada ---------- */
  function formulario(body, redraw) {
    const aviso = avisoEmail ? `<div class="card" role="status" style="border-left:4px solid #3aa76d"><p>${e(avisoEmail)}</p></div>` : '';
    const abas = `<div class="tabs" style="margin-bottom:12px"><button class="tab ${modo === 'entrar' ? 'active' : ''}" data-m="entrar">Entrar</button><button class="tab ${modo === 'criar' ? 'active' : ''}" data-m="criar">Criar conta</button></div>`;
    let form = '';
    if (modo === 'entrar') form = `<form id="f-entrar" novalidate>
        <div class="field"><label for="c-email">E-mail</label><input id="c-email" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="field"><label for="c-senha">Senha</label><input id="c-senha" type="password" autocomplete="current-password" required></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Entrar</button><button class="btn secondary small" type="button" id="c-esqueci">Esqueci a senha</button></div></form>`;
    else if (modo === 'criar') form = `<form id="f-criar" novalidate>
        <div class="field"><label for="c-nome">Seu nome</label><input id="c-nome" autocomplete="name" maxlength="80" required></div>
        <div class="field"><label for="c-email">E-mail</label><input id="c-email" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="field"><label for="c-senha">Senha (mínimo 8 caracteres)</label><input id="c-senha" type="password" autocomplete="new-password" minlength="8" required></div>
        <fieldset class="field" style="border:0;padding:0"><legend class="s-label">Você vai usar como</legend>
          ${Object.entries(PAPEL).map(([k, l], i) => `<label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="c-papel" value="${k}" ${i === 0 ? 'checked' : ''}> ${e(l)}</label>`).join('')}</fieldset>
        <button class="btn" type="submit">Criar conta</button></form>`;
    else form = `<form id="f-esqueci" novalidate><p class="small">Informe o e-mail da conta. Enviaremos um link para criar uma nova senha.</p>
        <div class="field"><label for="c-email">E-mail</label><input id="c-email" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Enviar link</button><button class="btn secondary small" type="button" id="c-voltar">Voltar</button></div></form>`;

    body.innerHTML = `${aviso}<div class="card" style="max-width:560px">
      <h3>☁️ Conta na nuvem <span class="pill info">em teste</span></h3>
      <p class="small muted">A conta é opcional. Sem ela, o jogo funciona como sempre, com os dados só neste aparelho. Entrar ou sair da conta não apaga nada daqui.</p>
      ${modo === 'esqueci' ? '' : abas}${form}</div>`;

    U.$$('.tab[data-m]', body).forEach(b => b.onclick = () => { modo = b.dataset.m; avisoEmail = ''; formulario(body, redraw); });
    const esq = U.$('#c-esqueci', body); if (esq) esq.onclick = () => { modo = 'esqueci'; avisoEmail = ''; formulario(body, redraw); };
    const volt = U.$('#c-voltar', body); if (volt) volt.onclick = () => { modo = 'entrar'; formulario(body, redraw); };
    const f = U.$('form', body);
    f.onsubmit = async ev => {
      ev.preventDefault();
      const btn = U.$('button[type=submit]', f);
      const email = U.$('#c-email', f).value;
      try {
        if (modo === 'entrar') {
          await ocupado(btn, () => Nuvem.entrar(email, U.$('#c-senha', f).value));
          if (typeof Sinc !== 'undefined') Sinc.agendar(800);
          avisoEmail = ''; U.toast('Você entrou na sua conta.', 'ok'); redraw();
        } else if (modo === 'criar') {
          const papel = (U.$('input[name=c-papel]:checked', f) || {}).value;
          const r = await ocupado(btn, () => Nuvem.cadastrar({ nome: U.$('#c-nome', f).value, email, senha: U.$('#c-senha', f).value, papel }));
          if (r.conectado) { avisoEmail = ''; U.toast('Conta criada.', 'ok'); }
          else { modo = 'entrar'; avisoEmail = `Conta criada. Enviamos um link de confirmação para ${email.trim()}. Abra o e-mail neste aparelho e toque no link; depois volte aqui.`; }
          redraw();
        } else {
          await ocupado(btn, () => Nuvem.recuperarSenha(email));
          modo = 'entrar'; avisoEmail = `Se existir uma conta com ${email.trim()}, enviamos um link para criar uma nova senha.`; redraw();
        }
      } catch (err) { erro(err); }
    };
  }

  /* ---------- Conta conectada ---------- */
  async function painel(body, redraw, u) {
    body.innerHTML = '<div class="card"><p>Carregando a sua conta…</p></div>';
    let conta = null, aceitos = [], falha = null;
    try { [conta, aceitos] = await Promise.all([Nuvem.minhaConta(), Nuvem.consentimentos()]); }
    catch (err) { falha = err; }
    if (falha && falha.codigo === 'sessao') { avisoEmail = falha.message; return redraw(); }

    const tem = t => aceitos.some(c => c.tipo === t);
    const faltam = Object.keys(TEXTOS).filter(t => TEXTOS[t].obrigatorio && !tem(t));
    const consentHtml = faltam.length ? `<div class="card" style="border-left:4px solid #f2b84b">
        <h3>Antes de continuar</h3><p class="small muted">Rascunho para testes: o texto final será revisado antes da versão oficial.</p>
        ${Object.entries(TEXTOS).filter(([t]) => !tem(t)).map(([t, d]) => `<div style="margin:12px 0"><b>${e(d.titulo)}</b><p class="small">${e(d.texto)}</p>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" data-c="${t}"> ${d.obrigatorio ? 'Li e aceito' : 'Autorizo (opcional)'}</label></div>`).join('')}
        <button class="btn" id="c-aceitar">Continuar</button></div>` : '';

    // Um aceite por documento (o mais recente). O histórico continua guardado no banco.
    const porTipo = {};
    aceitos.forEach(c => { (porTipo[c.tipo] = porTipo[c.tipo] || []).push(c); });
    const unicos = Object.values(porTipo).map(l => l.reduce((a, b) => (a.aceito_em >= b.aceito_em ? a : b)));
    const lista = unicos.length ? `<ul class="list-clean">${unicos.map(c => `<li class="row" style="gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">
        <span>✅ ${e((TEXTOS[c.tipo] || {}).titulo || c.tipo)} <span class="small muted">· ${new Date(c.aceito_em).toLocaleDateString('pt-BR')}</span></span>
        ${TEXTOS[c.tipo] && !TEXTOS[c.tipo].obrigatorio ? `<button class="btn secondary small" data-rev="${e(c.tipo)}">Retirar</button>` : ''}</li>`).join('')}</ul>` : '<p class="small muted">Nenhum aceite registrado.</p>';
    const opcionalFaltando = !faltam.length && !tem('dados_de_criancas_na_nuvem');

    body.innerHTML = `${falha ? `<div class="card" role="alert"><p>${e(falha.message)}</p></div>` : ''}${consentHtml}
      <div class="grid grid-2">
      <div class="card"><h3>☁️ Sua conta <span class="pill info">em teste</span></h3>
        <form id="c-dados" novalidate>
          <p class="small">E-mail: <b>${e(u.email || '')}</b></p>
          <div class="field"><label for="c-nome">Nome</label><input id="c-nome" maxlength="80" value="${e(conta ? conta.nome : '')}"></div>
          <div class="field"><label for="c-papel">Tipo de conta</label><select id="c-papel">${Object.entries(PAPEL).map(([k, l]) => `<option value="${k}" ${conta && conta.papel === k ? 'selected' : ''}>${e(l)}</option>`).join('')}</select></div>
          <div class="field" id="c-reg-campo" ${conta && conta.papel === 'profissional' ? '' : 'hidden'}><label for="c-reg">Registro profissional (opcional)</label><input id="c-reg" maxlength="40" value="${e(conta && conta.registro_profissional || '')}"></div>
          <button class="btn small" type="submit" ${conta ? '' : 'disabled'}>Salvar</button></form>
        <p class="small muted" style="margin-top:12px">Os perfis só vão para a nuvem quando você toca em “Enviar”. A atualização automática chega numa próxima etapa.</p></div>
      <div class="card"><h3>Aceites</h3>${lista}
        ${opcionalFaltando ? '<button class="btn secondary small" id="c-opcional">Autorizar dados das crianças na nuvem</button>' : ''}
        <h3 style="margin-top:16px">Segurança</h3>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn secondary small" id="c-trocar">Trocar senha</button><button class="btn secondary small" id="c-sair">Sair desta conta</button></div></div>
      </div><div id="c-assinatura"></div><div id="c-criancas"></div><div id="c-convite"></div>`;
    if (!faltam.length && !falha) {
      AssinaturaTela.quadro(U.$('#c-assinatura', body), redraw);
      secaoCriancas(U.$('#c-criancas', body), u, redraw, tem('dados_de_criancas_na_nuvem'));
      ConvitesTela.quadroAceitar(U.$('#c-convite', body), redraw);
    }

    const papelSel = U.$('#c-papel', body);
    papelSel.onchange = () => { U.$('#c-reg-campo', body).hidden = papelSel.value !== 'profissional'; };
    U.$('#c-dados', body).onsubmit = async ev => {
      ev.preventDefault();
      const btn = U.$('button[type=submit]', ev.target);
      try {
        await ocupado(btn, () => Nuvem.salvarConta({ nome: U.$('#c-nome', body).value.trim().slice(0, 80), papel: papelSel.value,
          registro_profissional: papelSel.value === 'profissional' ? (U.$('#c-reg', body).value.trim() || null) : null }));
        U.toast('Dados salvos.', 'ok');
      } catch (err) { erro(err); }
    };
    const ac = U.$('#c-aceitar', body);
    if (ac) ac.onclick = async () => {
      const marcados = U.$$('input[data-c]:checked', body).map(i => i.dataset.c);
      if (faltam.some(t => !marcados.includes(t))) return U.toast('Para usar a conta, aceite os termos de uso e a política de privacidade.', 'err', 5000);
      try { await ocupado(ac, () => Nuvem.aceitar(marcados)); U.toast('Aceite registrado.', 'ok'); redraw(); } catch (err) { erro(err); }
    };
    const op = U.$('#c-opcional', body);
    if (op) op.onclick = async () => {
      const ok = await U.confirm(TEXTOS.dados_de_criancas_na_nuvem.titulo, TEXTOS.dados_de_criancas_na_nuvem.texto, 'Autorizo');
      if (!ok) return;
      try { await Nuvem.aceitar(['dados_de_criancas_na_nuvem']); U.toast('Autorização registrada.', 'ok'); redraw(); } catch (err) { erro(err); }
    };
    U.$$('[data-rev]', body).forEach(b => b.onclick = async () => {
      const ok = await U.confirm('Retirar autorização', 'Os dados das crianças deixarão de ser enviados para a nuvem. Os dados deste aparelho continuam aqui.', 'Retirar', 'danger');
      if (!ok) return;
      // Retira todos os registros ativos desse documento, inclusive aceites repetidos.
      try { for (const c of porTipo[b.dataset.rev] || []) await Nuvem.revogar(c.id); U.toast('Autorização retirada.', 'ok'); redraw(); } catch (err) { erro(err); }
    });
    U.$('#c-trocar', body).onclick = () => novaSenha();
    U.$('#c-sair', body).onclick = async () => {
      const ok = await U.confirm('Sair da conta', 'Você sai da conta neste aparelho. Os perfis e o progresso do jogo continuam aqui.', 'Sair');
      if (!ok) return;
      await Nuvem.sair(); modo = 'entrar'; avisoEmail = ''; U.toast('Você saiu da conta.', 'ok'); redraw();
    };
  }

  /* ---------- Crianças na nuvem ---------- */
  const fmt = ts => ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

  function textoSinc() {
    const est = typeof Sinc !== 'undefined' ? Sinc.estado() : {};
    if (!navigator.onLine) return 'Sem internet: as mudanças ficam guardadas e vão quando a conexão voltar.';
    if (est.erro) return 'Última tentativa de sincronizar falhou. O jogo tenta de novo sozinho.';
    if (est.ultima) return 'Sincronização automática · última às ' + new Date(est.ultima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.';
    return 'Sincronização automática ligada.';
  }
  async function secaoCriancas(box, u, redraw, autorizado) {
    box.innerHTML = '<div class="card" style="margin-top:16px"><p>Carregando as crianças…</p></div>';
    let locais = [], nuvem = [], falha = null;
    try { [locais, nuvem] = await Promise.all([DB.profiles.all(), PerfisNuvem.listar()]); } catch (err) { falha = err; }
    if (falha) { box.innerHTML = `<div class="card" style="margin-top:16px" role="alert"><p>${e(falha.message)}</p></div>`; return; }
    const porId = {}; nuvem.forEach(c => { porId[c.id] = c; });
    const ligados = new Set();
    const linhaLocal = p => {
      const sit = PerfisNuvem.situacao(p, u), c = sit === 'nuvem' ? porId[p.nuvem.id] : null;
      if (c) ligados.add(c.id);
      const perm = c ? Permissoes.de(c.vinculo) : null;
      let estado, botoes = '';
      if (sit === 'local') {
        estado = '<span class="pill">Só neste aparelho</span>';
        botoes = `<button class="btn small" data-env="${p.id}">Enviar para a nuvem</button>`;
      } else if (sit === 'outra-conta') {
        const oc = porId[p.nuvem.id];
        estado = '<span class="pill">Enviado por outra conta</span>';
        if (oc) {
          ligados.add(oc.id);
          estado += `<div class="small muted" style="width:100%">Você: ${e(Permissoes.descrever(oc.vinculo || {}).join(' · '))}</div>`;
          botoes = `<button class="btn small secondary" data-ac="${e(oc.id)}" data-nome="${e(p.name)}">${Permissoes.de(oc.vinculo).administrar ? 'Acessos e convites' : 'Quem tem acesso'}</button>`;
        }
      } else if (!c) {
        estado = '<span class="pill">Cópia na nuvem não encontrada</span>';
        botoes = `<button class="btn small secondary" data-env="${p.id}">Enviar de novo</button>`;
      } else {
        estado = `<span class="pill ok">Na nuvem</span> <span class="small muted">${perm.editar || perm.registrar ? 'sincroniza sozinho' : 'só recebe (você não pode alterar)'}</span>`;
        botoes = `<button class="btn small secondary" data-ac="${e(c.id)}" data-nome="${e(p.name)}">${perm.administrar ? 'Acessos e convites' : 'Quem tem acesso'}</button>${perm.excluir ? `<button class="btn small danger" data-apg="${p.id}">Apagar da nuvem</button>` : ''}`;
      }
      return `<li style="padding:10px 0;border-bottom:1px solid var(--border)"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>${e(p.name)}</b> ${estado}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">${botoes}</div></li>`;
    };
    const htmlLocais = locais.map(linhaLocal).join('');
    const soNuvem = nuvem.filter(c => !ligados.has(c.id));
    const htmlNuvem = soNuvem.map(c => `<li style="padding:10px 0;border-bottom:1px solid var(--border)"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>${e(c.nome)}</b> <span class="pill info">Na nuvem, não neste aparelho</span></div>
        <p class="small muted" style="margin:4px 0">${e(Permissoes.descrever(c.vinculo || {}).join(' · '))}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" data-baixar="${e(c.id)}">Baixar neste aparelho</button><button class="btn small secondary" data-ac="${e(c.id)}" data-nome="${e(c.nome)}">${Permissoes.de(c.vinculo).administrar ? 'Acessos e convites' : 'Quem tem acesso'}</button></div></li>`).join('');

    box.innerHTML = `<div class="card" style="margin-top:16px"><h3>Crianças na nuvem <span class="pill info">em teste</span></h3>
      <p class="small muted">Use só perfis fictícios neste ambiente. Fotos e gravações nunca são enviadas.</p>
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0"><span class="small" id="c-sinc-estado">${e(textoSinc())}</span><button class="btn small secondary" id="c-sinc">Sincronizar agora</button></div>
      ${autorizado ? '' : '<p class="note">Para enviar um perfil, autorize antes “Dados das crianças na nuvem” no quadro Aceites.</p>'}
      ${locais.length ? `<h4 style="margin:12px 0 0">Neste aparelho</h4><ul class="list-clean">${htmlLocais}</ul>` : '<p class="small">Nenhum perfil neste aparelho.</p>'}
      ${soNuvem.length ? `<h4 style="margin:16px 0 0">Só na nuvem</h4><p class="small muted">Foram apagadas só deste aparelho. Toque em “Baixar” para trazer de volta.</p><ul class="list-clean">${htmlNuvem}</ul>` : ''}</div>`;

    U.$$('[data-env]', box).forEach(b => b.onclick = async () => {
      const pid = +b.dataset.env;
      try { await ocupado(b, () => PerfisNuvem.enviar(pid)); U.toast('Perfil enviado para a nuvem.', 'ok'); redraw(); }
      catch (err) {
        if (err.codigo === 'nao_encontrada') {
          const ok = await U.confirm('Cópia não encontrada', 'A cópia deste perfil não existe mais na nuvem ou você perdeu o acesso. Enviar como uma cópia nova?', 'Enviar cópia nova');
          if (!ok) return;
          const p = await DB.profiles.get(pid); delete p.nuvem; await DB.profiles.save(p);
          try { await PerfisNuvem.enviar(pid); U.toast('Perfil enviado para a nuvem.', 'ok'); redraw(); } catch (e2) { erro(e2); }
        } else erro(err);
      }
    });
    U.$$('[data-ac]', box).forEach(b => b.onclick = () => ConvitesTela.gerenciar(b.dataset.ac, b.dataset.nome, redraw));
    U.$$('[data-baixar]', box).forEach(b => b.onclick = async () => {
      try { await ocupado(b, () => Sinc.baixarDeNovo(b.dataset.baixar)); U.toast('Criança trazida para este aparelho.', 'ok'); redraw(); } catch (err) { erro(err); }
    });
    const bs = U.$('#c-sinc', box);
    if (bs) bs.onclick = async () => {
      if (!navigator.onLine) return U.toast('Sem internet agora. A sincronização acontece sozinha quando a conexão voltar.', 'info', 5000);
      await ocupado(bs, () => Sinc.agora());
      const est = Sinc.estado();
      if (est.erro) U.toast('Não foi possível sincronizar agora: ' + est.erro, 'err', 6000); else { U.toast('Tudo sincronizado.', 'ok'); redraw(); }
    };
    U.$$('[data-apg]', box).forEach(b => b.onclick = async () => {
      const ok = await U.confirm('Apagar da nuvem', 'A cópia na nuvem e todos os acessos de outras pessoas a esta criança serão apagados. O perfil e o progresso neste aparelho continuam aqui.', 'Apagar da nuvem', 'danger');
      if (!ok) return;
      try { await PerfisNuvem.apagarDaNuvem(+b.dataset.apg); U.toast('Cópia da nuvem apagada. O perfil continua neste aparelho.', 'ok'); redraw(); } catch (err) { erro(err); }
    });
  }

  /** Janela para criar uma nova senha (troca normal ou volta do link de recuperação). */
  async function novaSenha() {
    const v = await U.modal({ title: 'Nova senha',
      body: '<div class="field"><label for="ns-1">Nova senha (mínimo 8 caracteres)</label><input id="ns-1" type="password" autocomplete="new-password"></div><div class="field"><label for="ns-2">Repita a nova senha</label><input id="ns-2" type="password" autocomplete="new-password"></div>',
      buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Salvar senha', value: b => U.$('#ns-1', b).value,
        validate: async b => {
          const a = U.$('#ns-1', b).value, c = U.$('#ns-2', b).value;
          if (a.length < 8) { U.toast('Use pelo menos 8 caracteres.', 'err'); return false; }
          if (a !== c) { U.toast('As senhas não são iguais.', 'err'); return false; }
          return true;
        } }] });
    if (!v) return false;
    try { await Nuvem.trocarSenha(v); U.toast('Senha alterada.', 'ok'); return true; } catch (err) { erro(err); return false; }
  }

  /** Chamado na abertura do jogo: trata a volta do link do e-mail. */
  async function aoAbrir() {
    let r = null;
    try { r = await Nuvem.retornoDoEmail(); } catch (err) { return; }
    if (!r) return;
    if (r.tipo === 'erro') U.toast(r.mensagem, 'err', 6000);
    else if (r.tipo === 'confirmado') U.toast('E-mail confirmado. Sua conta está conectada neste aparelho.', 'ok', 5000);
    else if (r.tipo === 'recuperacao') setTimeout(() => novaSenha(), 600);
  }

  return { tab, aoAbrir, TEXTOS };
})();
