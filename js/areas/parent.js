/* =========================================================
   parent.js — Área dos responsáveis (protegida por PIN):
   painel de acompanhamento, histórico, relatórios mensais,
   gestão de perfis, configurações e backup.
   ========================================================= */
'use strict';

const Parent = (() => {
  const e = U.esc;
  const AUTH_MS = 15 * 60 * 1000;
  let authUntil = 0;
  let aacVoiceCat = null;
  let selectedId = null;
  let tab = 'geral';

  const isAuthed = () => Date.now() < authUntil;

  /* ---------- PIN ---------- */
  function pinPad(title, sub) {
    return new Promise(resolve => {
      let pin = '';
      const body = U.el(`<div style="text-align:center">
        <p class="muted">${e(sub)}</p>
        <div class="pin-dots">${'<span></span>'.repeat(6)}</div>
        <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="del" aria-label="Apagar">⌫</button><button data-n="0">0</button><button data-n="ok" aria-label="Confirmar">✓</button></div>
        <input type="password" inputmode="numeric" maxlength="6" class="sr-only" aria-label="PIN" id="pin-hidden">
        <p class="small muted">PIN de 4 a 6 números.</p></div>`);
      const dots = () => body.querySelectorAll('.pin-dots span').forEach((d, i) => d.classList.toggle('on', i < pin.length));
      U.modal({
        title, body, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Esqueci o PIN', value: 'forgot', cls: 'secondary' }],
        onOpen: back => {
          body.querySelectorAll('.pin-pad button').forEach(b => b.onclick = () => {
            const n = b.dataset.n;
            if (n === 'del') pin = pin.slice(0, -1);
            else if (n === 'ok') { if (pin.length >= 4) { back.remove(); resolve(pin); } else U.toast('O PIN tem de 4 a 6 números.'); return; }
            else if (pin.length < 6) pin += n;
            dots();
          });
          const kb = ev => { if (/^[0-9]$/.test(ev.key) && pin.length < 6) { pin += ev.key; dots(); } else if (ev.key === 'Backspace') { pin = pin.slice(0, -1); dots(); } else if (ev.key === 'Enter' && pin.length >= 4) { document.removeEventListener('keydown', kb); back.remove(); resolve(pin); } };
          document.addEventListener('keydown', kb);
          const obs = new MutationObserver(() => { if (!document.body.contains(back)) { document.removeEventListener('keydown', kb); obs.disconnect(); } });
          obs.observe(document.getElementById('modal-root'), { childList: true });
        }
      }).then(v => resolve(v));
    });
  }

  async function createPin() {
    const a = await pinPad('Criar PIN do responsável', 'Crie um PIN para proteger a área dos responsáveis.');
    if (!a || a === 'forgot') return false;
    const b = await pinPad('Confirmar PIN', 'Digite o mesmo PIN novamente.');
    if (!b || b === 'forgot') return false;
    if (a !== b) { U.toast('Os PINs não são iguais. Tente novamente.', 'err'); return false; }
    await DB.settings.set('pinHash', await U.hash(a));
    U.toast('PIN criado com sucesso.', 'ok');
    return true;
  }

  async function forgot() {
    const x = 6 + Math.floor(Math.random() * 4), y = 7 + Math.floor(Math.random() * 5);
    const ans = await U.modal({
      title: 'Redefinir PIN', body: `<p>Para confirmar que é um adulto, resolva: <b>${x} × ${y} + 13</b></p><div class="field"><input id="adult-ans" inputmode="numeric" aria-label="Resposta"></div>`,
      buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Confirmar', value: back => U.$('#adult-ans', back).value }]
    });
    if (ans == null) return false;
    if (parseInt(ans, 10) !== x * y + 13) { U.toast('Resposta incorreta.', 'err'); return false; }
    return createPin();
  }

  /** Verifica o PIN. Usado para abrir o painel e as configurações protegidas. */
  async function verify() {
    if (isAuthed()) return true;
    const stored = await DB.settings.get('pinHash');
    if (!stored) { const ok = await createPin(); if (ok) authUntil = Date.now() + AUTH_MS; return ok; }
    const pin = await pinPad('Área dos responsáveis', 'Digite o PIN.');
    if (pin === 'forgot') { const ok = await forgot(); if (ok) authUntil = Date.now() + AUTH_MS; return ok; }
    if (!pin) return false;
    if (await U.hash(pin) === stored) { authUntil = Date.now() + AUTH_MS; return true; }
    U.toast('PIN incorreto.', 'err');
    return false;
  }

  async function open() { if (await verify()) App.go('parent'); }
  /** abre a área dos responsáveis já num paciente e numa aba (usado pela área do profissional) */
  function openTab(pid, t) { selectedId = pid; tab = t; App.go('parent'); }
  async function openPro() { if (await verify()) App.go('pro'); }

  /* ---------- Painel ---------- */
  async function screen(root) {
    if (!isAuthed()) { root.innerHTML = ''; if (!(await verify())) return App.back(); }
    let list = [];
    try { list = await DB.profiles.all(); } catch (err) { U.toast('Erro ao carregar dados.', 'err'); }
    if (!selectedId || !list.find(p => p.id === selectedId)) selectedId = (App.profile && App.profile.id) || (list[0] && list[0].id) || null;
    const tabs = [['geral', '📊 Visão geral'], ['dominio', '🏅 Domínio'], ['semanas', '📈 Semanas'], ['sessoes', '🗒️ Sessões'], ['metas', '📋 Metas PEI'], ['avaliacao', '🧭 Avaliação'], ['niveis', '📶 Níveis'], ['historias', '📸 Histórias'], ['historico', '🗓️ Histórico'], ['relatorios', '📄 Relatórios'], ['personalizar', '🎯 Personalizar'], ['perfil', '👤 Perfil e ajustes'], ['voz', '🗣️ Voz'], ['agenda', '🕒 Agenda'], ['missoes', '🌍 Missões'], ['prancha', '🎙️ Voz da prancha'], ['backup', '💾 Backup']];
    if (typeof Nuvem !== 'undefined' && Nuvem.ativa()) tabs.push(['conta', '☁️ Conta']);
    if (tab === 'conta' && !tabs.some(t => t[0] === 'conta')) tab = 'geral';
    const lastBk = await DB.settings.get('lastBackup', 0);
    const bkDays = lastBk ? Math.floor((Date.now() - lastBk) / 864e5) : null;
    const bkDue = list.length && tab !== 'backup' && (bkDays === null || bkDays >= 14);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">🔒 Área dos responsáveis</h2>
      <p class="screen-sub">Acompanhe as atividades registradas. As informações são descritivas e não substituem avaliação profissional.</p>
      <div class="row" style="margin:-4px 0 12px"><button class="btn small secondary" id="gopro">👩‍⚕️ Área do profissional: todos os pacientes</button></div>
      ${list.length ? `<div class="field" style="max-width:360px"><label for="psel">Jogador</label><select id="psel">${list.map(p => `<option value="${p.id}" ${p.id === selectedId ? 'selected' : ''}>${e(p.name)} (${p.age} anos)</option>`).join('')}</select></div>` : ''}
      ${bkDue ? `<div class="card" role="status" style="border-left:4px solid #f2b84b;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px">💾 ${bkDays === null ? 'Você ainda não fez nenhum backup.' : `Último backup há ${bkDays} dias.`} Os dados ficam só neste aparelho: faça um backup para não perder o progresso.</span><button class="btn small" id="bkgo">Fazer backup agora</button></div>` : ''}
      <div class="tabs">${tabs.map(([k, l]) => `<button class="tab ${tab === k ? 'active' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
      <div id="pbody"></div></section>`;
    const sel = U.$('#psel', root);
    if (sel) sel.onchange = () => { selectedId = +sel.value; screen(root); };
    U.$$('.tab[data-t]', root).forEach(t => t.onclick = () => { tab = t.dataset.t; screen(root); });
    U.$('#gopro', root).onclick = () => App.go('pro');
    const bkgo = U.$('#bkgo', root); if (bkgo) bkgo.onclick = () => { tab = 'backup'; screen(root); };
    const body = U.$('#pbody', root);
    const profile = list.find(p => p.id === selectedId);
    if (!profile && tab !== 'backup' && tab !== 'voz' && tab !== 'conta') { body.innerHTML = `<div class="card"><p>Nenhum jogador cadastrado ainda.</p><button class="btn" id="np">Cadastrar jogador</button></div>`; U.$('#np', body).onclick = () => App.go('newProfile'); return; }
    try {
      if (tab === 'geral') await overview(body, profile);
      else if (tab === 'dominio') await masteryTab(body, profile);
      else if (tab === 'semanas') await weeklyTab(body, profile);
      else if (tab === 'metas') await goalsTab(body, profile, root);
      else if (tab === 'sessoes') await Pro.sessionsTab(body, profile, root);
      else if (tab === 'historias') await MyStories.parentTab(body, profile, root);
      else if (tab === 'niveis') await Levels.parentTab(body, profile, root, () => screen(root));
      else if (tab === 'avaliacao') await Assess.parentTab(body, profile, root, { redraw: () => screen(root) });
      else if (tab === 'historico') await history(body, profile);
      else if (tab === 'relatorios') await reports(body, profile);
      else if (tab === 'personalizar') await customizeTab(body, profile, root);
      else if (tab === 'perfil') await profileTab(body, profile, root);
      else if (tab === 'voz') await voiceTab(body, root);
      else if (tab === 'agenda') await Agenda.parentTab(body, profile);
      else if (tab === 'missoes') await RealMissions.parentTab(body, profile);
      else if (tab === 'prancha') await aacVoiceTab(body, profile);
      else if (tab === 'conta') await ContaTela.tab(body, () => screen(root));
      else await backup(body, root);
    } catch (err) { console.error(err); body.innerHTML = `<div class="card"><p>Ocorreu um erro ao montar esta seção.</p></div>`; }
  }

  /** Ajuda do jogo: quantos acertos vieram depois de uma dica, comparando os últimos 30 dias com os 30 anteriores */
  function hintCard(atts) {
    const now = Date.now(), D = 30 * 864e5;
    const rate = (a, b) => { const ok = atts.filter(x => x.expected === true && x.ts >= a && x.ts < b && 'hint' in x); if (ok.length < 5) return null; return { n: ok.length, h: ok.filter(x => x.hint > 0).length }; };
    const cur = rate(now - D, now + 1), prev = rate(now - 2 * D, now - D);
    if (!cur) return '';
    const pc = Math.round(cur.h / cur.n * 100);
    let trend = '';
    if (prev) { const pp = Math.round(prev.h / prev.n * 100); trend = pc < pp ? ` Antes eram ${pp}%: está precisando de menos ajuda.` : pc > pp ? ` Antes eram ${pp}%.` : ''; }
    return `<div class="card" style="margin-top:16px"><h3>💡 Ajuda do jogo</h3>
      <p style="margin:0">Nos últimos 30 dias, <b>${cur.h} de ${cur.n} acertos</b> (${pc}%) vieram depois de uma dica do jogo.${trend}</p>
      <p class="small muted" style="margin:6px 0 0">No erro, o jogo dá uma dica leve, depois deixa só duas opções e, por fim, mostra a resposta. Quanto menor esse número, mais independente a criança está.</p></div>`;
  }

  /** Dicas para casa: temas das habilidades que precisam de mais estímulo (ou as mais praticadas) */
  function tipsCard(all) {
    if (typeof Tips === 'undefined') return '';
    const base = (all.needsMore && all.needsMore.length ? all.needsMore : (all.skills || []).slice().sort((a, b) => b.questions - a.questions)).map(s => s.skill);
    const list = Tips.forSkills(base, 3);
    if (!list.length) return '';
    return `<div class="card" style="margin-top:16px"><h3>🏠 Dicas para praticar em casa</h3>
      <p class="small muted">${all.needsMore && all.needsMore.length ? 'Ligadas às habilidades que precisam de mais estímulo.' : 'Ligadas às habilidades mais praticadas.'}</p>
      <div class="grid grid-2">${list.map(t => `<div class="card" style="box-shadow:none;border:1px solid var(--line, #e3e7f5)"><h4 style="margin:0 0 6px">${e(t.title)}</h4>
        <p class="small" style="margin:0 0 6px"><b>No dia a dia:</b> ${e(t.dia)}</p><p class="small" style="margin:0"><b>Como apoiar:</b> ${e(t.apoio)}</p></div>`).join('')}</div>
      <p class="small muted" style="margin:10px 0 0">${e(Tips.NOTE)}</p></div>`;
  }

  /* ---------- Metas individuais (PEI/PTI) ---------- */
  const PEI_PILL = { andamento: 'info', atingida: 'ok', atrasada: 'warn', pausada: '', futura: '' };
  const pctOrDash = v => v === null ? '—' : v + '%';
  function peiSection(p, atts) {
    const gs = Goals.computeAll(p, atts || []);
    if (!gs.length) return '';
    return `<h2>6. Metas individuais (PEI/PTI)</h2>
      <p>Metas definidas pelo profissional. O progresso conta os dias, desde o início da meta, em que o critério foi cumprido.</p>
      <table><tr><th>Meta</th><th>Critério</th><th>Período</th><th>Linha de base</th><th>Últimos 7 dias</th><th>Progresso</th><th>Situação</th></tr>
      ${gs.map(g => `<tr><td><b>${e(g.title || g.skill)}</b><br>${e(g.skill)}</td><td>${e(Goals.criterion(g))}</td><td>${U.fmtDate(g.start)}${g.deadline ? ' a ' + U.fmtDate(g.deadline) : ''}</td><td>${pctOrDash(g.prog.baseline)}</td><td>${pctOrDash(g.prog.current)}</td><td>${g.prog.good} de ${g.prog.need} dias</td><td>${Goals.STATUS[g.prog.status]}${g.prog.achievedAt ? ' em ' + U.fmtDate(g.prog.achievedAt) : ''}</td></tr>`).join('')}</table>
      ${gs.filter(g => g.notes).map(g => `<p><b>${e(g.title || g.skill)}:</b> ${e(g.notes)}</p>`).join('')}`;
  }
  function peiSheet(p, atts) {
    return { name: 'Metas PEI', widths: [34, 30, 8, 8, 10, 12, 12, 14, 14, 10, 10, 16, 14, 40],
      rows: [['Objetivo', 'Habilidade', 'Critério %', 'Dias', 'Mín. perg./dia', 'Início', 'Prazo', 'Linha de base (%)', 'Últimos 7 dias (%)', 'Dias cumpridos', 'Perguntas', 'Situação', 'Atingida em', 'Observações'],
        ...Goals.computeAll(p, atts).map(g => [g.title || '', g.skill, g.rate, g.days, g.minQ, new Date(g.start), g.deadline ? new Date(g.deadline) : '', g.prog.baseline === null ? '' : g.prog.baseline, g.prog.current === null ? '' : g.prog.current, g.prog.good, g.prog.total, Goals.STATUS[g.prog.status], g.prog.achievedAt ? new Date(g.prog.achievedAt) : '', g.notes || ''])] };
  }

  async function saveGoals(p, goals) {
    p.goals = goals;
    await DB.profiles.save(p);
    if (App.profile && App.profile.id === p.id) App.profile.goals = goals;
    Goals.refresh(p);
  }

  async function goalForm(p, atts, g) {
    const cat = Goals.catalog(p, atts), D = Goals.DEFAULTS, isNew = !g;
    g = g || { rate: D.rate, days: D.days, minQ: D.minQ, start: Date.now(), deadline: Date.now() + D.weeks * 7 * 864e5 };
    const dIn = ts => ts ? U.dayKey(ts) : '';
    const opt = (vals, cur, fmt) => vals.map(v => `<option value="${v}" ${v === cur ? 'selected' : ''}>${fmt(v)}</option>`).join('');
    const body = U.el(`<div>
      <div class="field"><label for="gsk">Habilidade do jogo</label><select id="gsk"><option value="">Escolha…</option>${cat.map(c => `<optgroup label="${e(c.title)}">${c.skills.map(s => `<option ${s === g.skill ? 'selected' : ''}>${e(s)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div class="field"><label for="gti">Objetivo funcional (como no PEI/PTI)</label><input id="gti" maxlength="140" value="${e(g.title || '')}" placeholder="Ex.: Pedir ajuda ao professor quando não entende a tarefa"></div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:120px"><label for="grt">Acertos mínimos</label><select id="grt">${opt([60, 70, 80, 90, 100], g.rate, v => v + '%')}</select></div>
        <div class="field" style="flex:1;min-width:120px"><label for="gdy">Em quantos dias</label><select id="gdy">${opt([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], g.days, v => v + (v > 1 ? ' dias' : ' dia'))}</select></div>
        <div class="field" style="flex:1;min-width:120px"><label for="gmq">Mín. de perguntas/dia</label><select id="gmq">${opt([1, 2, 3, 4, 5], g.minQ, v => String(v))}</select></div>
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:140px"><label for="gst">Início</label><input id="gst" type="date" value="${dIn(g.start)}"></div>
        <div class="field" style="flex:1;min-width:140px"><label for="gdl">Prazo</label><input id="gdl" type="date" value="${dIn(g.deadline)}"></div>
      </div>
      <div class="field"><label for="gno">Observações (opcional)</label><textarea id="gno" rows="2" maxlength="400" placeholder="Ex.: usar dica visual; generalizar na escola com a professora">${e(g.notes || '')}</textarea></div>
      <p class="small muted">Os dias não precisam ser seguidos. A linha de base usa as 2 semanas antes do início.</p></div>`);
    const parseD = v => { if (!v) return null; const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
    const res = await U.modal({ title: isNew ? 'Nova meta' : 'Editar meta', body, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, {
      label: 'Salvar', cls: 'success',
      validate: b => {
        const sk = U.$('#gsk', b).value, st = parseD(U.$('#gst', b).value), dl = parseD(U.$('#gdl', b).value);
        if (!sk) { U.toast('Escolha a habilidade.', 'err'); return false; }
        if (!st) { U.toast('Informe a data de início.', 'err'); return false; }
        if (dl && dl < st) { U.toast('O prazo precisa ser depois do início.', 'err'); return false; }
        return true;
      },
      value: b => ({ skill: U.$('#gsk', b).value, title: U.$('#gti', b).value.trim(), rate: +U.$('#grt', b).value, days: +U.$('#gdy', b).value, minQ: +U.$('#gmq', b).value, start: parseD(U.$('#gst', b).value), deadline: parseD(U.$('#gdl', b).value), notes: U.$('#gno', b).value.trim() })
    }] });
    if (!res) return null;
    const mod = cat.find(c => c.skills.includes(res.skill));
    return Object.assign({}, g, res, { id: g.id || Goals.newId(), module: mod ? mod.module : (g.module || null), createdAt: g.createdAt || Date.now(), updatedAt: Date.now() });
  }

  async function goalsTab(body, p, root) {
    const atts = await DB.attempts.byProfile(p.id);
    const gs = Goals.computeAll(p, atts);
    const order = { andamento: 0, atrasada: 1, futura: 2, pausada: 3, atingida: 4 };
    gs.sort((a, b) => (order[a.prog.status] - order[b.prog.status]) || ((a.deadline || Infinity) - (b.deadline || Infinity)));
    const cnt = k => gs.filter(g => g.prog.status === k).length;
    const dots = g => g.prog.lastDays.map(d => `<span title="${U.fmtDate(d.day)}: ${d.rate}% (${d.q})" class="pill ${d.valid ? 'ok' : d.q < g.minQ ? '' : 'warn'}" style="margin:2px">${new Date(d.day).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · ${d.rate}%</span>`).join('');
    body.innerHTML = `
      <div class="card"><h3>📋 Metas individuais (PEI/PTI)</h3>
        <p class="small muted">Cadastre os objetivos do plano do jogador e ligue cada um a uma habilidade do jogo. O progresso é calculado com as respostas registradas, a partir da data de início. Enquanto a meta está ativa, o jogo traz mais perguntas dessa habilidade nas rodadas.</p>
        <button class="btn success" id="gnew">➕ Nova meta</button></div>
      ${gs.length ? `<div class="kpis" style="margin-top:16px">
        <div class="kpi"><div class="v">${cnt('andamento')}</div><div class="l">Em andamento</div></div>
        <div class="kpi"><div class="v">${cnt('atingida')}</div><div class="l">Atingidas</div></div>
        <div class="kpi"><div class="v">${cnt('atrasada')}</div><div class="l">Prazo vencido</div></div>
        <div class="kpi"><div class="v">${cnt('pausada') + cnt('futura')}</div><div class="l">Pausadas ou futuras</div></div></div>` : ''}
      ${gs.map(g => `<div class="card" style="margin-top:16px" data-g="${g.id}">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">${e(g.title || g.skill)}</h3><span class="pill ${PEI_PILL[g.prog.status]}">${Goals.STATUS[g.prog.status]}${g.prog.achievedAt ? ' em ' + U.fmtDate(g.prog.achievedAt) : ''}</span></div>
        <p class="small muted" style="margin:6px 0">Habilidade: <b>${e(g.skill)}</b> · ${e(Goals.criterion(g))}<br>Período: ${U.fmtDate(g.start)}${g.deadline ? ' a ' + U.fmtDate(g.deadline) : ''}${g.prog.status === 'andamento' && g.prog.daysLeft !== null ? ` · faltam ${g.prog.daysLeft} dia${g.prog.daysLeft === 1 ? '' : 's'}` : ''}</p>
        <div style="background:var(--border);border-radius:8px;height:12px;overflow:hidden;margin:8px 0" role="progressbar" aria-valuenow="${g.prog.pct}" aria-valuemin="0" aria-valuemax="100"><div style="height:100%;width:${g.prog.pct}%;background:var(--success)"></div></div>
        <p style="margin:4px 0"><b>${g.prog.good} de ${g.prog.need}</b> dias com o critério cumprido · Linha de base: <b>${pctOrDash(g.prog.baseline)}</b> · Últimos 7 dias: <b>${pctOrDash(g.prog.current)}</b> · ${g.prog.total} pergunta${g.prog.total === 1 ? '' : 's'} desde o início</p>
        ${g.prog.lastDays.length ? `<div class="small">Últimos dias praticados: ${dots(g)}</div>` : '<p class="small muted">Ainda sem respostas desta habilidade desde o início da meta.</p>'}
        ${g.notes ? `<p class="small" style="margin-top:8px">📝 ${e(g.notes)}</p>` : ''}
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn secondary small" data-a="edit">✏️ Editar</button>
          ${g.prog.status !== 'atingida' ? `<button class="btn secondary small" data-a="pause">${g.paused ? '▶️ Retomar' : '⏸️ Pausar'}</button>` : ''}
          <button class="btn danger small" data-a="del">🗑️ Excluir</button></div></div>`).join('')}
      ${!gs.length ? '<div class="card" style="margin-top:16px"><p class="muted">Nenhuma meta cadastrada. Toque em “Nova meta” para começar.</p></div>' : ''}
      <p class="small muted" style="margin-top:12px">As metas também aparecem no relatório da aba 📈 Semanas (PDF e planilha). Excluir uma meta não apaga as respostas do jogador.</p>`;
    const redraw = () => goalsTab(body, p, root);
    U.$('#gnew', body).onclick = async () => { const g = await goalForm(p, atts); if (g) { await saveGoals(p, Goals.list(p).concat(g)); U.toast('Meta salva.', 'ok'); redraw(); } };
    U.$$('[data-g]', body).forEach(card => card.addEventListener('click', async ev => {
      const btn = ev.target.closest('[data-a]'); if (!btn) return;
      const id = card.dataset.g, cur = Goals.list(p), g = cur.find(x => x.id === id); if (!g) return;
      if (btn.dataset.a === 'edit') { const ng = await goalForm(p, atts, g); if (ng) { await saveGoals(p, cur.map(x => x.id === id ? ng : x)); U.toast('Meta atualizada.', 'ok'); redraw(); } }
      else if (btn.dataset.a === 'pause') { await saveGoals(p, cur.map(x => x.id === id ? Object.assign({}, x, { paused: !x.paused, updatedAt: Date.now() }) : x)); redraw(); }
      else if (btn.dataset.a === 'del') { if (await U.confirm('Excluir meta', `Excluir a meta "${g.title || g.skill}"? As respostas do jogador continuam guardadas.`, 'Excluir', 'danger')) { await saveGoals(p, cur.filter(x => x.id !== id)); U.toast('Meta excluída.', 'ok'); redraw(); } }
    }));
  }

  /* ---------- Evolução por semana + próxima meta ---------- */
  async function weeklyTab(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const wk = Weekly.compute(atts, 8); wk.atts = atts;
    const goals = Weekly.goals(atts, wk, p);
    const ms = Object.fromEntries(Mastery.compute(atts).map(s => [s.skill, s]));
    const cols = wk.weeks.slice(-6), off = wk.weeks.length - cols.length;
    const cell = x => x.rate === null ? '<td class="muted">—</td>' : `<td><span class="pill ${x.rate >= 80 ? 'ok' : x.rate >= 60 ? 'info' : 'warn'}">${x.rate}%</span><div class="small muted">${x.q} perg.</div></td>`;
    const arrow = t => t === null ? '—' : t >= 10 ? `⬆️ +${t}` : t <= -10 ? `⬇️ ${t}` : `➡️ ${t > 0 ? '+' : ''}${t}`;
    const ICON = { pei: '📋', reforco: '🔁', revisao: '📅', dominar: '🎯', apoio: '🤝', novo: '🌱' };
    const tw = wk.weeks[wk.weeks.length - 1], lw = wk.weeks[wk.weeks.length - 2];
    body.innerHTML = `
      <div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:8px"><button class="btn success" id="wpdf">📄 Exportar PDF</button><button class="btn secondary" id="wxlsx">📊 Baixar planilha</button></div>
      <div class="card"><h3>🎯 Próxima meta</h3>
        <ul class="list-clean">${goals.map((g, i) => `<li style="margin-bottom:8px">${ICON[g.kind] || '•'} ${i === 0 ? '<b>' : ''}${e(g.text)}${i === 0 ? '</b>' : ''}</li>`).join('')}</ul>
        <p class="small muted">A meta principal vem primeiro. Ela considera as revisões do domínio por habilidade e o desempenho das últimas 3 semanas.</p></div>
      <div class="kpis" style="margin-top:16px">
        <div class="kpi"><div class="v">${tw.q}</div><div class="l">Perguntas nesta semana</div></div>
        <div class="kpi"><div class="v">${tw.rate === null ? '—' : tw.rate + '%'}</div><div class="l">Acertos na 1ª tentativa (semana)</div></div>
        <div class="kpi"><div class="v">${tw.days}</div><div class="l">Dias com uso (semana)</div></div>
        <div class="kpi"><div class="v">${lw.rate === null ? '—' : lw.rate + '%'}</div><div class="l">Acertos na semana passada</div></div>
      </div>
      <div class="card" style="margin-top:16px"><h3>Evolução das últimas 8 semanas</h3><p class="small muted">Perguntas respondidas e % de acertos na 1ª tentativa, por semana (segunda a domingo)</p><div class="chart-box"><canvas id="c-week"></canvas></div></div>
      <div class="card" style="margin-top:16px"><h3>Por habilidade</h3><p class="small muted">Tendência: última semana com dados comparada com a média das semanas anteriores.</p>
        ${wk.skills.length ? `<div class="table-wrap"><table class="data"><tr><th>Habilidade</th>${cols.map(c => `<th>${c.label}</th>`).join('')}<th>Tendência</th><th>Domínio</th></tr>
        ${wk.skills.slice(0, 25).map(s => `<tr><td>${e(s.skill)}</td>${s.w.slice(off).map(cell).join('')}<td>${arrow(s.trend)}</td><td>${ms[s.skill] ? Mastery.LABEL[ms[s.skill].status] : '—'}</td></tr>`).join('')}
        </table></div>` : '<p class="muted">Ainda não há respostas nas últimas 8 semanas.</p>'}</div>`;
    const chartOpts = { labels: wk.weeks.map(w => w.label.split('–')[0]), series: [{ name: 'Perguntas', values: wk.weeks.map(w => w.q), color: '#5b7cfa' }, { name: '% acertos', values: wk.weeks.map(w => w.rate), color: '#3fa57a' }] };
    Charts.line(U.$('#c-week', body), chartOpts);
    const fname = `evolucao-semanal-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey()}`;
    U.$('#wpdf', body).onclick = () => PdfReport.save(weeklyReportHtml(p, wk, goals, ms, Charts.toImage('line', chartOpts, 640, 240)), fname);
    U.$('#wxlsx', body).onclick = async () => {
      try { if (await U.download(fname + '.xlsx', weeklySheet(p, atts, wk, goals, ms))) U.toast('Planilha gerada.', 'ok'); }
      catch (err) { console.error(err); U.toast('Não foi possível gerar a planilha.', 'err'); }
    };
  }

  const GOAL_KIND = { pei: 'Meta do plano', reforco: 'Reforço', revisao: 'Revisão', dominar: 'Dominar', apoio: 'Mais apoio', novo: 'Novo passo' };
  const trendTxt = t => t === null ? '—' : t >= 10 ? `subiu ${t} p.p.` : t <= -10 ? `caiu ${-t} p.p.` : 'estável';
  const nextTxt = s => !s ? '—' : s.status === 'treino' ? `${s.good} de ${s.need} dias bons` : s.due ? `${s.dueNow ? 'hoje' : U.fmtDate(s.due)} (${s.nextGap} dias)` : '—';

  /** Relatório semanal em HTML (mesmo formato do relatório mensal, para o PDF). */
  function weeklyReportHtml(p, wk, goals, ms, img) {
    // (wk.atts é preenchido em weeklyTab para a seção do PEI)
    const first = wk.weeks[0], last = wk.weeks[wk.weeks.length - 1];
    const cols = wk.weeks.slice(-6), off = wk.weeks.length - cols.length;
    const pct = x => x.rate === null ? '—' : `${x.rate}% (${x.q})`;
    return `<div class="report">
      <h1>Relatório de evolução semanal — Conexões – Desenvolvendo Habilidades</h1>
      <div class="r-meta">Gerado em ${U.fmtDateTime(Date.now())}</div>
      <h2>1. Identificação do jogador</h2>
      <table><tr><th>Nome/apelido</th><td>${e(p.name)}</td><th>Idade</th><td>${e(p.age)} anos</td></tr></table>
      <h2>2. Período analisado</h2>
      <p>Últimas ${wk.weeks.length} semanas, de segunda a domingo (${first.label.split('–')[0]} a ${last.label.split('–')[1]}).</p>
      <h2>3. Próxima meta sugerida</h2>
      <ol>${goals.map(g => `<li><b>${GOAL_KIND[g.kind] || ''}:</b> ${e(g.text)}</li>`).join('')}</ol>
      <h2>4. Evolução por semana</h2>
      <p>Perguntas respondidas e porcentagem de respostas esperadas na 1ª tentativa.</p>
      <img class="chart" src="${img}" alt="Evolução semanal">
      <table><tr><th>Semana</th><th>Perguntas</th><th>Acertos na 1ª tentativa</th><th>Dias com uso</th></tr>
      ${wk.weeks.map(w => `<tr><td>${w.label}</td><td>${w.q}</td><td>${w.rate === null ? '—' : w.rate + '%'}</td><td>${w.days}</td></tr>`).join('')}</table>
      <h2>5. Evolução por habilidade</h2>
      <p>Acertos na 1ª tentativa e, entre parênteses, número de perguntas. A tendência compara a última semana com dados com a média das anteriores.</p>
      ${wk.skills.length ? `<table><tr><th>Habilidade</th>${cols.map(c => `<th>${c.label.split('–')[0]}</th>`).join('')}<th>Tendência</th></tr>
      ${wk.skills.map(s => `<tr><td>${e(s.skill)}</td>${s.w.slice(off).map(x => `<td>${pct(x)}</td>`).join('')}<td>${trendTxt(s.trend)}</td></tr>`).join('')}</table>` : '<p>Sem respostas no período.</p>'}
      ${peiSection(p, wk.atts)}
      <h2>${Goals.list(p).length ? 7 : 6}. Domínio e revisões</h2>
      <p>Dominada: ${Math.round(Mastery.RATE * 100)}% ou mais em ${Mastery.DAYS_TO_MASTER} dias diferentes. Revisões em ${Mastery.CYCLE.concat(Mastery.LONG).join(', ')} dias; se errar, reforço em ${Mastery.RETRY} dias.</p>
      ${wk.skills.length ? `<table><tr><th>Habilidade</th><th>Situação</th><th>Próximo passo</th></tr>
      ${wk.skills.map(s => `<tr><td>${e(s.skill)}</td><td>${ms[s.skill] ? Mastery.LABEL[ms[s.skill].status] : '—'}</td><td>${nextTxt(ms[s.skill])}</td></tr>`).join('')}</table>` : '<p>Sem registros.</p>'}
      ${typeof Assess !== 'undefined' ? Assess.reportSection(p, Goals.list(p).length ? 8 : 7) : ''}
      ${typeof Levels !== 'undefined' ? Levels.reportSection(p, (Goals.list(p).length ? 8 : 7) + (typeof Assess !== 'undefined' && Assess.last(p) ? 1 : 0), wk.atts) : ''}
      <div class="disclaimer">Este relatório foi gerado exclusivamente a partir dos registros feitos durante o uso do jogo neste dispositivo. As metas são sugestões automáticas para orientar a prática e não constituem avaliação, diagnóstico ou laudo. Para interpretação clínica, consulte os profissionais que acompanham o jogador.</div>
    </div>`;
  }

  /** Planilha semanal: Metas, Semanas, Por habilidade (8 semanas) e Domínio. */
  function weeklySheet(p, atts, wk, goals, ms) {
    const mod = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.title : String(id == null ? '' : id); };
    const r = v => v === null ? '' : v;   // % inteiro
    return Xlsx.build([
      { name: 'Metas', widths: [6, 14, 30, 90], rows: [['Ordem', 'Tipo', 'Habilidade', 'Sugestão'], ...goals.map((g, i) => [i + 1, GOAL_KIND[g.kind] || '', g.skill || '', g.text])] },
      { name: 'Semanas', widths: [16, 12, 12, 14, 12], rows: [['Semana', 'Início', 'Perguntas', 'Acertos 1ª tent. (%)', 'Dias com uso'], ...wk.weeks.map(w => [w.label, new Date(w.ws), w.q, r(w.rate), w.days])] },
      { name: 'Por habilidade', widths: [32, 22, ...wk.weeks.map(() => 12), 16], rows: [['Habilidade', 'Módulo', ...wk.weeks.map(w => w.label + ' (%)'), 'Tendência'], ...wk.skills.map(s => [s.skill, mod(s.module), ...s.w.map(x => r(x.rate)), trendTxt(s.trend)])] },
      { name: 'Domínio', widths: [32, 22, 14, 24, 12], rows: [['Habilidade', 'Módulo', 'Situação', 'Próximo passo', 'Perguntas (8 sem.)'], ...wk.skills.map(s => [s.skill, mod(s.module), ms[s.skill] ? Mastery.LABEL[ms[s.skill].status] : '', nextTxt(ms[s.skill]), s.total])] },
      ...(Goals.list(p).length ? [peiSheet(p, atts)] : []),
      ...(typeof Assess !== 'undefined' && Assess.sheet(p) ? [Assess.sheet(p)] : []),
      ...(typeof Levels !== 'undefined' ? Levels.sheets(p) : []),
      { name: 'Jogador', widths: [20, 40], rows: [['Campo', 'Valor'], ['Nome/apelido', p.name], ['Idade', p.age], ['Gerado em', new Date()], ['Observação', 'Taxas = respostas esperadas na 1ª tentativa. Sugestões automáticas; não são avaliação clínica.']] }
    ]);
  }

  /* ---------- Domínio por habilidade (revisão espaçada) ---------- */
  async function masteryTab(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const list = Mastery.compute(atts);
    const ORD = { reforco: 0, dominada: 1, treino: 2, consolidada: 3 };
    list.sort((a, b) => (b.dueNow - a.dueNow) || (ORD[a.status] - ORD[b.status]) || a.skill.localeCompare(b.skill));
    const modName = id => { const m = (Content.MODULES || []).find(x => x.id === id); return m ? m.title : ''; };
    const count = st => list.filter(s => s.status === st).length;
    const due = list.filter(s => s.dueNow);
    const pill = s => `<span class="pill ${s.status === 'treino' ? 'info' : s.status === 'reforco' ? 'warn' : 'ok'}">${Mastery.LABEL[s.status]}</span>`;
    const next = s => {
      if (s.status === 'treino') return `${s.good} de ${s.need} dias com 80% ou mais`;
      const when = s.dueNow ? '<b>hoje</b>' : U.fmtDate(s.due);
      const why = s.status === 'reforco' ? 'revisão de reforço (3 dias)' : `revisão de ${s.nextGap} dias`;
      return `${why}: ${when}`;
    };
    const last = s => s.reviews && s.reviews.length ? s.reviews.slice(-3).map(r => `${U.fmtDate(r.day)} ${r.pass ? '✅' : '🔁'} ${r.rate}%`).join('<br>') : '—';
    body.innerHTML = `
      <div class="card"><h3>🏅 Domínio por habilidade</h3>
        <p class="small muted">Uma habilidade fica <b>dominada</b> quando a criança acerta ${Math.round(Mastery.RATE * 100)}% ou mais na primeira tentativa em ${Mastery.DAYS_TO_MASTER} dias diferentes (com pelo menos ${Mastery.MIN_Q} perguntas no dia). Depois, volta para revisão em ${Mastery.CYCLE.join(', ')} dias. Se ficar abaixo de ${Math.round(Mastery.RATE * 100)}% na revisão, faz um reforço em ${Mastery.RETRY} dias e o ciclo recomeça. Depois da revisão de 30 dias, a habilidade fica <b>consolidada</b> e as revisões passam para ${Mastery.LONG.join(', ')} dias (a de ${Mastery.LONG[Mastery.LONG.length - 1]} se repete). As revisões do dia aparecem primeiro nas rodadas do jogo.</p>
        <div class="kpis">
          <div class="kpi"><div class="v">${count('treino')}</div><div class="l">Em treino</div></div>
          <div class="kpi"><div class="v">${count('dominada')}</div><div class="l">Dominadas</div></div>
          <div class="kpi"><div class="v">${count('consolidada')}</div><div class="l">Consolidadas</div></div>
          <div class="kpi"><div class="v">${count('reforco')}</div><div class="l">Em reforço</div></div>
          <div class="kpi"><div class="v">${due.length}</div><div class="l">Revisões para hoje</div></div>
        </div></div>
      ${list.length ? `<div class="card" style="margin-top:16px"><div class="table-wrap"><table class="data"><tr><th>Habilidade</th><th>Módulo</th><th>Situação</th><th>Próximo passo</th><th>Últimas revisões</th></tr>
        ${list.map(s => `<tr><td>${e(s.skill)}</td><td>${e(modName(s.module))}</td><td>${pill(s)}${s.masteredAt ? `<div class="small muted">desde ${U.fmtDate(s.masteredAt)}</div>` : ''}</td><td>${next(s)}</td><td class="small">${last(s)}</td></tr>`).join('')}
      </table></div></div>` : '<div class="note" style="margin-top:16px">Ainda não há respostas registradas. O domínio aparece aqui depois das primeiras rodadas.</div>'}`;
  }

  async function overview(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const sess = await DB.sessions.byProfile(p.id);
    const all = Analytics.compute(atts, sess);
    const last30 = Analytics.compute(atts, sess, [Date.now() - 30 * 864e5, Date.now() + 1]);
    const lvl = Content.LEVELS.find(l => l.id === p.level);
    const diaryHtml = (typeof Diary !== 'undefined' ? await Diary.parentCard(p) : '') + (typeof RealMissions !== 'undefined' ? await RealMissions.parentCard(p) : '') + (typeof VideoModel !== 'undefined' ? await VideoModel.parentCard(p) : '');
    body.innerHTML = `
      <div class="card" style="margin-bottom:16px"><div class="row">
        <div style="width:90px;height:90px;border-radius:50%;background:var(--primary-soft);overflow:hidden">${Wardrobe.photo(p)}</div>
        <div><h3 style="margin:0">${e(p.name)}</h3>
          <div class="muted small">${p.age} anos · Nível ${p.level} — ${e(lvl ? lvl.name : '')} · Início em ${U.fmtDate(p.startDate)}</div>
          <div class="muted small">Último uso: ${all.lastTs ? U.fmtDateTime(all.lastTs) : '—'} · <img class="star-ic" src="assets/ui/star.webp?v=2" alt=""> ${p.stars || 0} estrelas · ${p.xp || 0} XP · ${(p.medals || []).length} medalhas</div></div>
      </div></div>
      ${!all.questions && !all.aac ? '<div class="note">Ainda não há atividades registradas para este jogador. Os indicadores aparecerão aqui após o primeiro uso.</div>' : ''}
      <div class="kpis">
        <div class="kpi"><div class="v">${all.activities}</div><div class="l">Atividades concluídas</div></div>
        <div class="kpi"><div class="v">${last30.days}</div><div class="l">Dias com uso (30 dias)</div></div>
        <div class="kpi"><div class="v">${U.fmtDuration(all.time)}</div><div class="l">Tempo total</div></div>
        <div class="kpi"><div class="v">${all.questions}</div><div class="l">Perguntas respondidas</div></div>
        <div class="kpi"><div class="v">${all.firstRate == null ? '—' : all.firstRate + '%'}</div><div class="l">Acertos (resposta esperada na 1ª tentativa)</div></div>
        <div class="kpi"><div class="v">${all.answers}</div><div class="l">Número de tentativas</div></div>
        <div class="kpi"><div class="v">${all.aac}</div><div class="l">Frases na prancha</div></div>
      </div>
      <div class="grid grid-2">
        <div class="card"><h3>Evolução por módulo</h3><p class="small muted">Respostas esperadas na 1ª tentativa (%)</p><div class="chart-box"><canvas id="c-mod"></canvas></div></div>
        <div class="card"><h3>Histórico mensal</h3><p class="small muted">Atividades concluídas e % de acertos (6 meses)</p><div class="chart-box"><canvas id="c-month"></canvas></div></div>
        <div class="card"><h3>Frequência de utilização</h3><p class="small muted">Perguntas respondidas por dia (últimos 14 dias)</p><div class="chart-box"><canvas id="c-freq"></canvas></div></div>
        <div class="card"><h3>Habilidades trabalhadas</h3><div class="table-wrap"><table class="data"><tr><th>Habilidade</th><th>Perguntas</th><th>1ª tentativa</th></tr>
          ${all.skills.sort((a, b) => b.questions - a.questions).slice(0, 12).map(s => `<tr><td>${e(s.skill)}</td><td>${s.questions}</td><td>${s.rate}%</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sem registros.</td></tr>'}
        </table></div></div>
        <div class="card"><h3>✅ Atividades com maior facilidade</h3><ul class="list-clean">${all.easiest.map(s => `<li>${e(s.skill)} <span class="pill ok">${s.rate}%</span> <span class="small muted">${s.questions} perguntas</span></li>`).join('') || '<li class="muted">Dados insuficientes (mínimo de 2 perguntas por habilidade).</li>'}</ul></div>
        <div class="card"><h3>🌱 Atividades que necessitam de mais estímulo</h3><ul class="list-clean">${all.needsMore.map(s => `<li>${e(s.skill)} <span class="pill info">${s.rate}%</span> <span class="small muted">média de ${s.avgAttempts} tentativas</span></li>`).join('') || '<li class="muted">Nenhuma habilidade abaixo de 60% com dados suficientes.</li>'}</ul></div>
      </div>
      ${hintCard(atts)}
      ${diaryHtml}
      ${tipsCard(all)}
      <p class="note" style="margin-top:16px">Os números mostram apenas o que foi registrado no jogo. Eles não representam diagnóstico, classificação ou nível clínico.</p>`;
    const mods = Object.values(all.byModule);
    Charts.bar(U.$('#c-mod', body), { labels: mods.map(m => Content.modInfo(m.id).short), values: mods.map(m => m.rate), max: 100, unit: '%', colors: Analytics.MODCOLORS });
    const series = Analytics.monthlySeries(atts, sess, 6);
    Charts.line(U.$('#c-month', body), { labels: series.map(s => U.MONTHS[+s.mk.split('-')[1] - 1].slice(0, 3)), series: [{ name: 'Atividades', values: series.map(s => s.activities), color: '#5b7cfa' }, { name: '% acertos', values: series.map(s => s.firstRate), color: '#3fa57a' }] });
    const days = []; for (let i = 13; i >= 0; i--) days.push(U.dayKey(Date.now() - i * 864e5));
    const counts = days.map(d => atts.filter(a => a.type === 'question' && a.attempt === 1 && U.dayKey(a.ts) === d).length);
    Charts.bar(U.$('#c-freq', body), { labels: days.map(d => d.slice(8)), hideZero: true, values: counts, colors: Array(14).fill('#4a9fd8'), emptyText: 'Sem uso nos últimos 14 dias' });
  }

  /* ---------- Personalizar: níveis, duração, preferências, objetivos, rotinas ---------- */
  async function customizeTab(body, p, root) {
    Personal.ensure(p);
    const atts = await DB.attempts.byProfile(p.id);
    const helps = atts.filter(a => a.type === 'help');
    const bySkill = {};
    atts.filter(a => a.type === 'question' && a.attempt > 1).forEach(a => { bySkill[a.skill || 'Outras'] = (bySkill[a.skill || 'Outras'] || 0) + 1; });
    const needHelp = Object.entries(bySkill).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const vb = Personal.visualBand(p.visualAge || p.age);
    const mods = Content.MODULES;
    const sel = (val, name) => `<select data-k="${name}">${[0, 1, 2, 3].map(d => `<option value="${d}" ${(+val || 0) === d ? 'selected' : ''}>${d ? Personal.DIFF[d].name : 'Nível geral'}</option>`).join('')}</select>`;
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Faixa etária e aparência</h3><p><b>${e(Personal.VISUAL[vb].name)}</b></p>
        <div class="setting"><div><div class="s-label">Faixa visual</div><div class="s-desc">Muda personagens, roupas da loja e aparência, sem alterar a idade real (${p.age} anos).</div></div>
        <select id="vage">${Personal.VISUAL_AGES.map(([v, l]) => `<option value="${v}" ${String(p.visualAge || '') === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></div><p class="muted small">${e(Personal.VISUAL[vb].desc)} A aparência muda automaticamente pela idade cadastrada (${p.age} anos).</p>
        <p class="muted small">A idade define a apresentação inicial. A dificuldade abaixo pode ser ajustada para cada jogador, sem relação obrigatória com a idade.</p>
        <div class="setting"><div><div class="s-label">Concordância das frases</div><div class="s-desc">Frases como "Você está ${Gender.female(p) ? 'preparada' : 'preparado'}?" acompanham o personagem escolhido. Aqui é possível fixar o masculino ou o feminino.</div></div>
        <select id="gend">${Object.entries(Gender.MODES).map(([v, l]) => `<option value="${v}" ${(p.gender || 'auto') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      ${Adaptive.isAuto(p) ? '<div class="card" style="border-left:4px solid #5b7cfa"><p class="small" style="margin:0">✨ O ajuste automático está ligado: o jogo escolhe o nível de cada módulo sozinho. Os níveis abaixo só valem se você desligar o ajuste automático em 👤 Perfil e ajustes.</p></div>' : ''}
      <div class="card"><h3>Nível geral de dificuldade</h3><div class="seg" id="gd">${[1, 2, 3].map(d => `<button data-d="${d}" class="${p.difficulty === d ? 'active' : ''}">${Personal.DIFF[d].name}</button>`).join('')}</div>
        <ul class="list-clean small" style="margin-top:10px">${[1, 2, 3].map(d => `<li><b>${Personal.DIFF[d].name}:</b> ${e(Personal.DIFF[d].desc)}</li>`).join('')}</ul></div>
      <div class="card"><h3>Nível por módulo</h3><p class="muted small">Avançar ou voltar de nível não tira pontos do jogador.</p>
        <div class="mod-diff">${mods.map(m => `<label><span>${m.icon} ${e(m.title)}</span>${sel(p.diffByModule[m.id], m.id)}</label>`).join('')}</div></div>
      <div class="card"><h3>Duração e forma de participar</h3>
        <div class="setting"><div class="s-label">Duração das atividades</div><div class="seg" id="dur">${Object.entries(Personal.DURATION).map(([k, v]) => `<button data-k="${k}" class="${p.duration === k ? 'active' : ''}">${v.name} (${v.q})</button>`).join('')}</div></div>
        <p class="s-label" style="margin:12px 0 6px">Preferências de aprendizagem</p>
        ${Object.entries(Personal.LEARN).map(([k, l]) => `<label class="chk"><input type="checkbox" data-l="${k}" ${p.learn.includes(k) ? 'checked' : ''}> ${e(l)}</label>`).join('')}
        <p class="muted small">Nenhuma atividade exige fala: o jogador sempre pode responder tocando em imagens, símbolos ou texto.</p></div>
      <div class="card"><h3>Objetivos individuais</h3><ul class="list-clean" id="goals">${p.goals.map((g, k) => `<li><label class="chk"><input type="checkbox" data-g="${k}" ${g.done ? 'checked' : ''}> ${e(g.t)}</label> <button class="btn small secondary" data-gdel="${k}">Remover</button></li>`).join('') || '<li class="muted">Nenhum objetivo ainda.</li>'}</ul>
        <div class="row"><input id="gnew" class="inline-input" placeholder="Ex.: pedir ajuda usando a prancha" maxlength="80"><button class="btn small" id="gadd">Adicionar</button></div></div>
      <div class="card"><h3>Rotinas e missões personalizadas</h3><p class="muted small">Aparecem na Jornada de Independência e como atividades de sequência no módulo Autonomia.</p>
        <ul class="list-clean">${p.missions.map((m, k) => `<li><b>${e(m.title)}</b> <span class="small muted">${m.steps.length} etapas</span> <button class="btn small secondary" data-mdel="${k}">Remover</button></li>`).join('') || '<li class="muted">Nenhuma rotina criada.</li>'}</ul>
        <div class="field"><label for="mt">Nome da rotina</label><input id="mt" maxlength="60" placeholder="Ex.: Rotina da noite"></div>
        <div class="field"><label for="ms">Etapas (uma por linha)</label><textarea id="ms" rows="4" placeholder="Tomar banho&#10;Vestir o pijama&#10;Escovar os dentes&#10;Ler uma história"></textarea></div>
        <button class="btn" id="madd">Criar rotina</button></div>
      <div class="card"><h3>Momentos que pediram apoio</h3><p class="muted small">Habilidades com mais de uma tentativa e pedidos de pausa ou ajuda registrados no jogo.</p>
        <ul class="list-clean">${needHelp.map(([s, n]) => `<li>${e(s)} <span class="pill info">${n} ${n === 1 ? 'nova tentativa' : 'novas tentativas'}</span></li>`).join('') || '<li class="muted">Nenhum registro.</li>'}</ul>
        <p class="small"><b>Pedidos de pausa/ajuda:</b> ${helps.length}${helps.length ? ` · último em ${U.fmtDateTime(helps[helps.length - 1].ts)}` : ''}</p></div>
    </div>
    <p class="note" style="margin-top:16px">Desempenho no jogo não é avaliação clínica. Os registros não geram diagnóstico nem indicam evolução terapêutica sem avaliação profissional.</p>`;
    const save = async () => { await DB.profiles.save(p); if (App.profile && App.profile.id === p.id) { if (!('visualAge' in p)) delete App.profile.visualAge; Object.assign(App.profile, p); Personal.apply(App.profile); App.updateTopbar(); } };
    U.$('#gend', body).onchange = async ev => { const v = ev.target.value; if (v === 'm' || v === 'f') p.gender = v; else delete p.gender; await save(); U.toast('Concordância das frases atualizada.', 'ok'); customizeTab(body, p, root); };
    U.$('#vage', body).onchange = async ev => { const v = ev.target.value; if (v) p.visualAge = +v; else delete p.visualAge; await save(); U.toast('Faixa visual atualizada.', 'ok'); customizeTab(body, p, root); };
    U.$$('#gd button', body).forEach(b => b.onclick = async () => { p.difficulty = +b.dataset.d; await save(); U.toast('Nível geral atualizado.', 'ok'); customizeTab(body, p, root); });
    U.$$('select[data-k]', body).forEach(s => s.onchange = async () => { const v = +s.value; if (v) p.diffByModule[s.dataset.k] = v; else delete p.diffByModule[s.dataset.k]; await save(); U.toast('Nível do módulo atualizado.', 'ok'); });
    U.$$('#dur button', body).forEach(b => b.onclick = async () => { p.duration = b.dataset.k; await save(); customizeTab(body, p, root); });
    U.$$('input[data-l]', body).forEach(c => c.onchange = async () => { p.learn = U.$$('input[data-l]', body).filter(x => x.checked).map(x => x.dataset.l); await save(); });
    U.$$('input[data-g]', body).forEach(c => c.onchange = async () => { p.goals[+c.dataset.g].done = c.checked; await save(); });
    U.$$('[data-gdel]', body).forEach(b => b.onclick = async () => { p.goals.splice(+b.dataset.gdel, 1); await save(); customizeTab(body, p, root); });
    U.$('#gadd', body).onclick = async () => { const t = U.$('#gnew', body).value.trim(); if (!t) return; p.goals.push({ t, done: false, created: Date.now() }); await save(); customizeTab(body, p, root); };
    U.$$('[data-mdel]', body).forEach(b => b.onclick = async () => { p.missions.splice(+b.dataset.mdel, 1); await save(); customizeTab(body, p, root); });
    U.$('#madd', body).onclick = async () => {
      const title = U.$('#mt', body).value.trim(), steps = U.$('#ms', body).value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10);
      if (!title || steps.length < 2) return U.toast('Dê um nome e escreva pelo menos 2 etapas.', 'err');
      p.missions.push({ id: 'c' + Date.now(), title, steps: steps.map(t => ({ t, i: '✅' })) });
      await save(); U.toast('Rotina criada.', 'ok'); customizeTab(body, p, root);
    };
  }

  async function history(body, p) {
    const atts = (await DB.attempts.byProfile(p.id)).sort((a, b) => b.ts - a.ts);
    const sess = (await DB.sessions.byProfile(p.id)).sort((a, b) => b.start - a.start);
    const months = Analytics.monthsWithData(atts, sess);
    const modName = id => Content.modInfo(id).title || '—';
    body.innerHTML = `
      <div class="card"><h3>Histórico mensal</h3><div class="table-wrap"><table class="data"><tr><th>Mês</th><th>Dias com uso</th><th>Atividades</th><th>Perguntas</th><th>Acertos 1ª tentativa</th><th>Tempo</th></tr>
        ${months.map(mk => { const c = Analytics.compute(atts, sess, U.monthRange(mk)); return `<tr><td>${e(U.monthLabel(mk))}</td><td>${c.days}</td><td>${c.activities}</td><td>${c.questions}</td><td>${c.firstRate == null ? '—' : c.firstRate + '%'}</td><td>${U.fmtDuration(c.time)}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Sem registros.</td></tr>'}
      </table></div></div>
      <div class="card" style="margin-top:16px"><h3>Atividades realizadas</h3><div class="table-wrap"><table class="data"><tr><th>Data</th><th>Módulo</th><th>Lugar</th><th>Perguntas</th><th>1ª tentativa</th><th>Tempo</th><th>Situação</th></tr>
        ${sess.slice(0, 60).map(s => `<tr><td>${U.fmtDateTime(s.start)}</td><td>${e(modName(s.module))}</td><td>${s.placeId ? e(Content.place(s.placeId).name) : '—'}</td><td>${s.questions}</td><td>${s.firstTryExpected}/${s.questions}</td><td>${U.fmtDuration(s.durationMs)}</td><td>${s.completed ? '<span class="pill ok">Concluída</span>' : '<span class="pill">Interrompida</span>'}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Sem registros.</td></tr>'}
      </table></div></div>
      <div class="card" style="margin-top:16px"><h3>Respostas selecionadas (últimas 80)</h3><div class="table-wrap"><table class="data"><tr><th>Data</th><th>Situação</th><th>Escolha</th><th>Tentativa</th><th>Resultado</th><th>Tempo</th></tr>
        ${atts.slice(0, 80).map(a => `<tr><td>${U.fmtDateTime(a.ts)}</td><td>${e(a.type === 'aac' ? 'Prancha de comunicação' : (a.prompt || a.skill))}</td><td>${e(a.choice)}</td><td>${a.attempt}</td><td>${a.type === 'aac' ? '<span class="pill">Frase</span>' : a.expected ? '<span class="pill ok">Esperada</span>' : '<span class="pill info">Outra resposta</span>'}</td><td>${a.durationMs ? U.fmtDuration(a.durationMs) : '—'}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Sem registros.</td></tr>'}
      </table></div></div>`;
  }

  async function reports(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const sess = await DB.sessions.byProfile(p.id);
    const months = Analytics.monthsWithData(atts, sess);
    const cur = U.monthKey();
    if (!months.includes(cur)) months.unshift(cur);
    body.innerHTML = `<div class="card"><h3>Relatórios pedagógicos mensais</h3>
      <p class="small muted">Gerados automaticamente a partir dos registros reais do jogo. Escolha o mês para visualizar e salvar em PDF, no celular ou no computador.</p>
      <div class="row"><div class="field" style="margin:0;min-width:220px"><select id="rmonth" aria-label="Mês">${months.map(mk => `<option value="${mk}">${e(U.monthLabel(mk))}</option>`).join('')}</select></div>
        <button class="btn" id="rgen">Ver relatório</button></div></div>
      <div class="card" style="margin-top:16px"><h3>Planilha de resultados</h3>
        <p class="small muted">Todas as respostas registradas deste jogador em uma planilha (Excel, Google Planilhas ou Numbers), com uma aba de resumo por habilidade. Útil para anexar ao prontuário ou montar gráficos próprios.</p>
        <div class="row"><div class="field" style="margin:0;min-width:220px"><select id="xper" aria-label="Período"><option value="all">Todo o histórico</option>${months.map(mk => `<option value="${mk}">${e(U.monthLabel(mk))}</option>`).join('')}</select></div>
        <button class="btn secondary" id="xlsx">📊 Baixar planilha</button></div></div>
      <div id="rprev" style="margin-top:16px"></div>`;
    const gen = async () => {
      const mk = U.$('#rmonth', body).value;
      const html = await Reports.build(p, mk);
      const name = `relatorio-${p.name.replace(/[^\w-]+/g, '_')}-${mk}`;
      const prev = U.$('#rprev', body);
      prev.innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn success" id="pdf">📄 Exportar PDF</button><button class="btn secondary small" id="html">⬇️ Baixar arquivo</button></div>${html}`;
      U.$('#pdf', prev).onclick = () => PdfReport.save(html, name);
      U.$('#html', prev).onclick = () => Reports.downloadHTML(html, name);
    };
    U.$('#rgen', body).onclick = gen;
    U.$('#xlsx', body).onclick = async () => {
      const per = U.$('#xper', body).value;
      try {
        const blob = await resultsSheet(p, atts, sess, per);
        if (!blob) return U.toast('Ainda não há respostas registradas neste período.');
        const name = `resultados-${p.name.replace(/[^\w-]+/g, '_')}-${per === 'all' ? 'completo' : per}.xlsx`;
        if (await U.download(name, blob)) U.toast('Planilha gerada.', 'ok');
      } catch (err) { console.error(err); U.toast('Não foi possível gerar a planilha.', 'err'); }
    };
    await gen();
  }

  /** Monta a planilha de resultados (abas: Respostas, Resumo por habilidade, Sessões). */
  async function resultsSheet(p, atts, sess, per) {
    const inPer = ts => per === 'all' || U.monthKey(new Date(ts)) === per;
    const mod = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.title : String(id == null ? '' : id); };
    const plain = t => (typeof Gender !== 'undefined' ? Gender.t(String(t == null ? '' : t), p) : String(t == null ? '' : t));
    const rows = atts.filter(a => inPer(a.ts)).sort((a, b) => a.ts - b.ts);
    if (!rows.length) return null;
    const res = a => (a.expected === true ? 'Esperada' : a.expected === false ? 'Outra resposta' : 'Registro');
    const HINT = ['', 'Dica leve', 'Dica forte', 'Resposta mostrada'];
    const answers = [['Data e hora', 'Módulo', 'Habilidade', 'Pergunta ou atividade', 'Resposta escolhida', 'Resultado', 'Tentativa', 'Na 1ª tentativa', 'Tempo (s)', 'Nível', 'Ajuda recebida antes']]
      .concat(rows.map(a => [new Date(a.ts), mod(a.module), plain(a.skill), plain(a.prompt || a.questionId || a.activityId), plain(a.choice), res(a), a.attempt || 1, a.expected == null ? '' : !!(a.firstTry && a.expected), a.durationMs ? Math.round(a.durationMs / 100) / 10 : '', a.level || '', HINT[a.hint || 0] || '']));
    /* resumo: uma linha por habilidade, contando cada pergunta pela 1ª tentativa */
    const by = {};
    rows.filter(a => a.expected != null && (a.attempt || 1) === 1).forEach(a => {
      const k = plain(a.skill) || 'Sem habilidade';
      const o = by[k] || (by[k] = { mod: mod(a.module), n: 0, ok: 0, t: 0, last: 0 });
      o.n++; if (a.expected) o.ok++; o.t += a.durationMs || 0; o.last = Math.max(o.last, a.ts);
    });
    const hinted = {};
    rows.filter(a => a.expected === true && (a.hint || 0) > 0).forEach(a => { const k = plain(a.skill) || 'Sem habilidade'; hinted[k] = (hinted[k] || 0) + 1; });
    const tip = k => (typeof Tips !== 'undefined' ? Tips.forSkill(k) : null);
    const summary = [['Habilidade', 'Módulo', 'Perguntas', 'Acertos na 1ª tentativa', '% na 1ª tentativa', 'Acertos com ajuda do jogo', 'Tempo médio (s)', 'Última vez', 'Dica: no dia a dia', 'Dica: como apoiar']]
      .concat(Object.entries(by).sort((a, b) => a[1].mod.localeCompare(b[1].mod) || a[0].localeCompare(b[0]))
        .map(([k, o]) => [k, o.mod, o.n, o.ok, Math.round(o.ok / o.n * 1000) / 10, hinted[k] || 0, Math.round(o.t / o.n / 100) / 10, new Date(o.last), tip(k) ? tip(k).dia : '', tip(k) ? tip(k).apoio : '']));
    const sessions = [['Início', 'Módulo', 'Duração (min)', 'Perguntas', 'Acertos na 1ª tentativa', 'Estrelas']]
      .concat(sess.filter(s => inPer(s.start)).sort((a, b) => a.start - b.start)
        .map(s => [new Date(s.start), mod(s.module), s.durationMs ? Math.round(s.durationMs / 6000) / 10 : '', s.questions || '', s.firstTryExpected == null ? '' : s.firstTryExpected, s.starsEarned || 0]));
    const diary = typeof Diary !== 'undefined' ? await Diary.sheetRows(p, inPer) : null;
    const rmiss = typeof RealMissions !== 'undefined' ? await RealMissions.sheetRows(p, inPer) : null;
    const info = [['Campo', 'Valor'], ['Jogador', p.name], ['Idade', p.age], ['Período', per === 'all' ? 'Todo o histórico' : U.monthLabel(per)], ['Gerado em', new Date()],
      ['Observação', 'Dados descritivos registrados pelo jogo. Não substituem avaliação profissional.']];
    return Xlsx.build([
      { name: 'Resumo por habilidade', rows: summary, widths: [38, 26, 11, 22, 18, 22, 16, 18, 60, 60] },
      { name: 'Respostas', rows: answers, widths: [18, 26, 32, 48, 34, 16, 10, 15, 10, 8, 20] },
      { name: 'Sessões', rows: sessions, widths: [18, 26, 14, 11, 22, 10] },
      ...(typeof Levels !== 'undefined' ? Levels.sheets(p) : []),
      ...(diary && diary.length > 1 ? [{ name: 'Diário de emoções', rows: diary, widths: [18, 20, 16, 18] }] : []),
      ...(rmiss && rmiss.length > 1 ? [{ name: 'Missões casa e escola', rows: rmiss, widths: [14, 46, 20, 14, 22, 16, 36] }] : []),
      { name: 'Sobre', rows: info, widths: [16, 70] }
    ]);
  }

  async function profileTab(body, p, root) {
    const unlockAll = await DB.settings.get('unlockAll', false);
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Dados do jogador</h3><p class="muted small">Nome, idade e nível das atividades.</p><button class="btn" id="edit">✏️ Editar perfil</button></div>
      <div class="card"><h3>Estímulos e acessibilidade</h3><p class="muted small">Volume, música, narração, animações, contraste e modo com poucos estímulos.</p><button class="btn" id="acc">⚙️ Configurar estímulos</button></div>
      <div class="card"><h3>Dificuldade adaptativa</h3>
        <div class="setting"><div><div class="s-label">Ajuste automático</div><div class="s-desc">O jogo escolhe sozinho o nível de cada habilidade (1 a 5) e muda conforme as respostas: sobe com acertos constantes e desce quando fica difícil. A criança não precisa escolher. Detalhes e ajuste manual na aba 📶 Níveis.</div></div>
          <label class="switch"><input type="checkbox" id="auto" ${Adaptive.isAuto(p) ? 'checked' : ''}><span class="track"></span></label></div>
        ${Adaptive.isAuto(p) ? `<ul class="list-clean">${Adaptive.skillRows(p).map(r => `<li>${r.icon} ${e(r.name)}: <span class="pill">${r.level} · ${e(r.levelName)}${r.manual ? ' (fixado)' : ''}</span></li>`).join('')}</ul>
        ${(p.rungHistory || []).length ? `<details style="margin-top:8px"><summary class="small">Últimas mudanças</summary><ul class="list-clean small">${(p.rungHistory || []).slice(-8).reverse().map(h => `<li>${U.fmtDate(h.ts)} · ${e((Content.modInfo ? Content.modInfo(h.module) : {}).title || h.module)}: ${h.to > h.from ? '⬆️' : h.to < h.from ? '⬇️' : '•'} ${e(Adaptive.label(h.to))} <span class="muted">(${e(h.reason || '')})</span></li>`).join('')}</ul></details>` : ''}`
        : `<p class="muted small">Desligado: vale o nível escolhido na aba 🎯 Personalizar e na entrada de cada módulo.</p><ul class="list-clean">${Content.MODULES.map(m => { const o = (p.adapt || {})[m.id] || 0; return `<li>${m.icon} ${e(m.title)}: <span class="pill">${o > 0 ? 'Mais desafios' : o < 0 ? 'Mais apoio' : 'Padrão'}</span></li>`; }).join('')}</ul>`}
        <button class="btn secondary small" id="reset-adapt" style="margin-top:8px">Voltar ao ponto de partida</button></div>
      <div class="card"><h3>Prêmios</h3><div class="setting"><div><div class="s-label">Liberar todos os cenários e acessórios</div><div class="s-desc">Para todos os jogadores, sem precisar de estrelas.</div></div>
        <label class="switch"><input type="checkbox" id="unl" ${unlockAll ? 'checked' : ''}><span class="track"></span></label></div></div>
      <div class="card"><h3>Segurança</h3><button class="btn secondary" id="pin">🔑 Alterar PIN</button></div>
      <div class="card"><h3>Excluir jogador</h3><p class="muted small">Remove o perfil e todo o histórico deste jogador neste dispositivo. Faça um backup antes.</p><button class="btn danger" id="del">🗑️ Excluir perfil</button></div>
    </div>`;
    if (typeof UseTest !== 'undefined') { const grid = body.querySelector('.grid'); grid.insertBefore(await UseTest.parentCard(p, () => screen(root)), grid.children[3] || null); }
    U.$('#edit', body).onclick = () => App.go('editProfile', { profile: p });
    U.$('#acc', body).onclick = () => App.go('settings', { profile: p });
    U.$('#reset-adapt', body).onclick = async () => {
      const a = typeof Assess !== 'undefined' ? Assess.last(p) : null;
      if (!(await U.confirm('Voltar ao ponto de partida', a ? `Os níveis voltam ao resultado da ${Assess.KIND[a.kind].toLowerCase()} de ${U.fmtDate(a.end)}.` : 'Os níveis voltam ao padrão da idade.', 'Voltar'))) return;
      p.adapt = {}; p.rung = {}; p.adaptLog = {};
      if (a) Object.entries(a.modules).forEach(([m, x]) => Adaptive.setStart(p, +m, x.rung, 'volta ao ponto de partida'));
      p.skillLevel = {}; p.skillManual = {};
      Adaptive.seedSkills(p, a ? a.items : [], 'Volta ao ponto de partida');
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) Object.assign(App.profile, { adapt: p.adapt, rung: p.rung, adaptLog: p.adaptLog, rungHistory: p.rungHistory, skillLevel: p.skillLevel, skillManual: p.skillManual, skillLog: p.skillLog, skillStats: p.skillStats });
      U.toast('Níveis voltaram ao ponto de partida.', 'ok'); screen(root);
    };
    U.$('#auto', body).onchange = async ev => {
      p.autoAdapt = ev.target.checked;
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) App.profile.autoAdapt = p.autoAdapt;
      U.toast(p.autoAdapt ? 'Ajuste automático ligado.' : 'Ajuste automático desligado.', 'ok'); screen(root);
    };
    U.$('#unl', body).onchange = async ev => { await DB.settings.set('unlockAll', ev.target.checked); App.unlockAll = ev.target.checked; U.toast(ev.target.checked ? 'Todos os prêmios liberados.' : 'Prêmios voltam a depender das estrelas.', 'ok'); };
    U.$('#pin', body).onclick = async () => { await createPin(); };
    U.$('#del', body).onclick = async () => {
      const typed = await U.modal({
        title: 'Excluir perfil', body: `<p>Esta ação não pode ser desfeita. Para confirmar, digite o nome <b>${e(p.name)}</b>:</p>${p.nuvem ? '<p class="small">Este perfil está ligado à nuvem. Depois de confirmar o nome, você escolhe se apaga só neste aparelho ou em todos.</p>' : ''}<div class="field"><input id="cname" aria-label="Nome"></div>`,
        buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Excluir', cls: 'danger', value: back => U.$('#cname', back).value }]
      });
      if (typed == null) return;
      if (typed.trim() !== p.name) return U.toast('O nome digitado não confere.', 'err');
      // Ligado à nuvem: pergunta onde apagar (decisão de 19/12/2026).
      let emTodos = false;
      if (p.nuvem && p.nuvem.id && typeof Sinc !== 'undefined') {
        const onde = await U.modal({
          title: 'Apagar onde?',
          body: '<p><b>Só neste aparelho:</b> a cópia da nuvem e os outros aparelhos continuam com o perfil.</p><p><b>Em todos os aparelhos e na nuvem:</b> só quem tem o cadastro pode escolher. O perfil some de todos os aparelhos ligados à conta e de quem foi convidado.</p>',
          buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Só neste aparelho', value: 'aqui', cls: 'secondary' }, { label: 'Em todos', value: 'todos', cls: 'danger' }]
        });
        if (onde == null) return;
        emTodos = onde === 'todos';
      }
      try {
        // apaga o perfil, o histórico, as histórias com fotos, o atendimento e as chaves extras (nada fica para trás)
        if (typeof Sinc !== 'undefined') await Sinc.apagarPerfil(p, emTodos);
        else await Esquema.excluirPerfilCompleto(p.id);
        if (App.profile && App.profile.id === p.id) App.profile = null;
        selectedId = null; U.toast(emTodos ? 'Perfil apagado em todos os aparelhos e na nuvem.' : 'Perfil excluído deste aparelho.', 'ok'); screen(root);
      } catch (err) { U.toast(err && err.message && emTodos ? err.message : 'Não foi possível excluir.', 'err', 5000); }
    };
  }

  /* ---------- Narração: voz neural online e voz do aparelho ---------- */
  async function voiceTab(body, root) {
    const c = Voice.config();
    let prov = c.provider || 'device';
    const cached = await Voice.cacheCount();
    const devs = Voice.deviceVoices();
    const best = devs[0];
    const qLabel = q => ['básica', 'básica', 'boa', 'natural'][q];
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Voz da narradora</h3>
        <p class="small muted">Para uma voz realmente humana, use um serviço de voz neural (precisa de internet e de uma chave de API do serviço escolhido). Sem internet, o jogo usa automaticamente a voz do aparelho.</p>
        <div class="field"><label for="vprov">Serviço</label><select id="vprov">${Object.entries(Voice.PROVIDERS).map(([k, v]) => `<option value="${k}" ${k === prov ? 'selected' : ''}>${e(v.name)}</option>`).join('')}</select></div>
        <div id="vfields"></div>
        <div class="setting"><div><div class="s-label">Proteger o nome do jogador</div><div class="s-desc">Com a voz online, a narradora não fala o nome da criança (o nome não é enviado ao serviço).</div></div>
          <label class="switch"><input type="checkbox" id="vprot" ${c.protectName !== false ? 'checked' : ''}><span class="track"></span></label></div>
        <div class="row" style="margin-top:10px"><button class="btn success" id="vsave">Salvar</button><button class="btn secondary small" id="vtest">▶️ Testar voz online</button></div>
        <p class="small" id="vmsg" style="margin-top:8px"></p>
      </div>
      <div class="card"><h3>Ouvir por faixa etária</h3><p class="small muted">A narradora muda ritmo, tom, pausas e linguagem conforme a idade cadastrada.</p>
        <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px">${Object.entries(Voice.BANDS).map(([k, b]) => `<button class="btn secondary small" data-band="${k}">▶️ ${e(b.label)}</button>`).join('')}</div>
      </div>
      <div class="card"><h3>Voz do aparelho (offline)</h3><ul class="list-clean">
        <li>Melhor voz encontrada: <b>${best ? e(best.name) : 'nenhuma em português'}</b> ${best ? `<span class="pill ${Voice.quality(best) >= 3 ? 'ok' : 'info'}">${qLabel(Voice.quality(best))}</span>` : ''}</li>
        <li>Vozes em português no aparelho: ${devs.length}</li></ul>
        ${best && Voice.quality(best) >= 3 ? '' : `<p class="small muted">As vozes "básicas" soam robóticas. Para uma voz mais suave e natural sem custo: ${U.esc(Voice.upgradeTip())}</p>`}
      </div>
      <div class="card"><h3>Áudios guardados</h3><p class="small muted">Cada frase gerada pela voz online fica guardada neste aparelho: repete sem custo e funciona sem internet depois.</p>
        <p><b>${cached}</b> frase(s) guardada(s).</p><button class="btn secondary small" id="vclear">Apagar áudios guardados</button></div>
    </div>
    <p class="note" style="margin-top:16px">Privacidade: com a voz online ativa, os textos falados pelo jogo são enviados ao serviço escolhido para gerar o áudio. As chaves ficam salvas apenas neste aparelho e não entram no arquivo de backup. Use chaves com limite de gastos.</p>`;
    const fields = U.$('#vfields', body);
    const drawFields = () => {
      const P = Voice.PROVIDERS[prov];
      if (prov === 'device') { fields.innerHTML = '<p class="small muted">Sem serviço online: a narradora usa a melhor voz instalada no aparelho.</p>'; return; }
      const cur = c[prov] || {};
      fields.innerHTML = P.fields.map(([k, l]) => `<div class="field"><label>${e(l)}</label><input data-f="${k}" ${k === 'key' ? 'type="password" autocomplete="off"' : ''} value="${e(cur[k] || '')}"></div>`).join('') +
        (prov !== 'elevenlabs' ? `<div class="field"><label>Voz</label><select id="vvoice">${P.voices.map(v => `<option ${v === (c.voice || P.voices[0]) ? 'selected' : ''}>${e(v)}</option>`).join('')}</select></div>` : '');
    };
    drawFields();
    const collect = () => {
      const o = { provider: prov, protectName: U.$('#vprot', body).checked };
      if (prov !== 'device') {
        o[prov] = Object.assign({}, c[prov]);
        U.$$('input[data-f]', fields).forEach(i => { o[prov][i.dataset.f] = i.value.trim(); });
        const vv = U.$('#vvoice', fields); o.voice = vv ? vv.value : '';
      }
      return o;
    };
    U.$('#vprov', body).onchange = ev => { prov = ev.target.value; c.voice = ''; drawFields(); };
    U.$('#vsave', body).onclick = async () => {
      const o = collect();
      // Item 14: ao ligar um serviço de voz externo, avisa o que é enviado ao provedor.
      if (o.provider && o.provider !== 'device' && o.provider !== (c.provider || 'device')) {
        const ok = await U.confirm('Serviço de voz externo', 'Com este serviço ligado, o texto das atividades e da prancha é enviado ao provedor de voz escolhido para virar áudio. Fotos e gravações deste aparelho continuam só aqui.', 'Ligar o serviço');
        if (!ok) return;
      }
      await Voice.saveConfig(o); Object.assign(c, o); U.toast('Configuração de voz salva.', 'ok');
    };
    U.$('#vtest', body).onclick = async () => {
      const msg = U.$('#vmsg', body); msg.textContent = 'Testando…';
      const r = await Voice.test(collect());
      msg.textContent = r.ok ? '✅ Voz online funcionando.' : `⚠️ Não funcionou: ${r.error}. Verifique a chave, a região/voz e a internet.`;
    };
    U.$$('[data-band]', body).forEach(b => b.onclick = () => {
      const band = b.dataset.band;
      const lines = [Narrator.line('watch', { band, name: 'Lia', female: true, emotion: 'alegria' }), Narrator.line('askFeeling', { band, name: 'Lia', female: true, opts: 'feliz ou triste' }), Narrator.line('correctEmotion', { band, name: 'Lia', female: true, emotion: 'alegria' }), Narrator.line('encourage', { band })];
      Voice.speak(lines.join(' '), { force: true, band });
    });
    U.$('#vclear', body).onclick = async () => { await Voice.clearCache(); U.toast('Áudios apagados.', 'ok'); screen(root); };
  }

  /* ---------- Voz da prancha: gravações dos responsáveis ---------- */
  async function aacVoiceTab(body, p) {
    const store = Object.assign({ custom: [] }, await DB.settings.get('aac:' + p.id, {}) || {});
    const syms = Content.AAC.concat((store.custom || []).map(c => Object.assign({ cat: 'minhas' }, c)));
    const cats = Object.keys(Content.AAC_CATS).filter(c => c !== 'principais' && syms.some(s => s.cat === c));
    let cat = cats.includes(aacVoiceCat) ? aacVoiceCat : cats[0];
    const label = s => (typeof Gender !== 'undefined' ? Gender.t(s.label, p) : s.label);
    const draw = async () => {
      const m = await AacVoice.load(p.id);
      const total = Object.keys(m).length;
      const list = syms.filter(s => s.cat === cat);
      body.innerHTML = `<div class="card"><h3>🎙️ Voz da prancha de ${e(p.name)}</h3>
        <p class="small muted">Grave sua voz falando cada figura. Quando ${e(p.name)} tocar na figura, ouvirá a sua gravação. Figuras sem gravação continuam com a voz do aparelho. Cada gravação tem até 5 segundos e fica só neste aparelho (entra no backup).</p>
        ${AacVoice.supported() ? '' : '<p class="note">Este navegador não permite gravar áudio. Tente pelo Chrome ou Safari atualizado, ou com o jogo instalado na tela inicial.</p>'}
        <p class="small"><b>${total}</b> figura(s) com voz gravada.</p>
        <div class="tabs" style="margin-top:8px">${cats.map(c => `<button class="tab ${c === cat ? 'active' : ''}" data-c="${c}">${e(Content.AAC_CATS[c])}</button>`).join('')}</div>
        <div class="table-wrap"><table class="data"><tr><th>Figura</th><th>Gravação</th></tr>
        ${list.map((s, i) => { const ok = !!m[AacVoice.symKey(s)]; return `<tr data-i="${i}"><td><span style="font-size:1.4em;margin-right:8px">${s.e || '🖼️'}</span>${e(label(s))}</td>
          <td><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small ${ok ? 'secondary' : ''}" data-act="rec">🎙️ ${ok ? 'Regravar' : 'Gravar'}</button>
          ${ok ? '<button class="btn small secondary" data-act="play">▶️ Ouvir</button><button class="btn small secondary" data-act="del" aria-label="Apagar gravação">🗑️</button>' : ''}</div></td></tr>`; }).join('')}
        </table></div></div>`;
      U.$$('.tab[data-c]', body).forEach(t => t.onclick = () => { cat = aacVoiceCat = t.dataset.c; draw(); });
      U.$$('tr[data-i]', body).forEach(tr => {
        const s = list[+tr.dataset.i];
        tr.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
          const act = b.dataset.act;
          if (act === 'play') return AacVoice.play(p.id, s);
          if (act === 'del') { if (await U.confirm('Apagar gravação', `Apagar a gravação de "${label(s)}"? A figura volta a usar a voz do aparelho.`, 'Apagar', 'danger')) { await AacVoice.remove(p.id, s); draw(); } return; }
          try {
            b.disabled = true; b.textContent = '⏺️ Preparando…';
            const session = await AacVoice.record(ms => { b.textContent = `⏹️ Parar (${Math.max(0, Math.ceil((AacVoice.MAX_MS - ms) / 1000))}s)`; });
            b.disabled = false; b.onclick = () => session.stop();
            const url = await session.result;
            await AacVoice.set(p.id, s, url);
            U.toast(`Voz de "${label(s)}" gravada.`, 'ok');
            await draw();
            AacVoice.play(p.id, s);
          } catch (err) {
            const msg = err.code === 'denied' ? 'O microfone foi bloqueado. Libere o microfone nas permissões do navegador e tente de novo.'
              : err.code === 'unsupported' || err.code === 'nomic' ? 'Não foi possível usar o microfone neste aparelho ou nesta página. Com o jogo instalado na tela inicial ou aberto em um site próprio costuma funcionar.'
              : err.message || 'Não foi possível gravar.';
            U.toast(msg, 'err'); draw();
          }
        });
      });
    };
    await draw();
  }

  /** Assistente de migração (Etapa 8): escolher arquivos → escolher crianças → trazer → relatório. */
  function migracaoUI(body, root) {
    const inp = U.$('#mig-file', body), area = U.$('#mig-area', body);
    U.$('#mig-esc', body).onclick = () => inp.click();
    inp.onchange = async () => {
      const fs = Array.from(inp.files || []); inp.value = ''; if (!fs.length) return;
      if (fs.some(f => f.size > 200 * 1024 * 1024)) return U.toast('Arquivo muito grande.', 'err');
      let pacote, lista;
      try {
        pacote = Migracao.ler(await Promise.all(fs.map(async f => ({ nome: f.name, texto: await f.text() }))));
        lista = await Migracao.analisar(pacote);
      } catch (err) { area.innerHTML = `<p class="small" role="alert" style="color:var(--danger,#c0392b)">${U.esc(err.message)}</p>`; return; }
      const linha = c => `<label class="row" style="gap:10px;align-items:flex-start;flex-wrap:nowrap;min-height:44px;padding:6px 0;border-bottom:1px solid var(--border)">
          <input type="checkbox" data-mig="${c.idAntigo}" ${c.jaTrazida ? 'disabled' : 'checked'} style="margin-top:6px;flex:none;width:22px;height:22px">
          <span style="flex:1;min-width:0"><b>${U.esc(c.nome)}</b>${c.idade ? `, ${c.idade} anos` : ''}<br><span class="small muted">${c.respostas} resposta(s) · ${c.rodadas} rodada(s) · ${c.historias} história(s)${c.fotos ? ` com ${c.fotos} foto(s)` : ''}</span>
          ${c.jaTrazida ? '<br><span class="pill ok">já trazida</span>' : c.mesmoNome ? '<br><span class="small">⚠️ Já existe um perfil com este nome aqui. Ela entra como outro perfil.</span>' : ''}</span></label>`;
      const semHist = lista.some(c => c.historias === 0) && !pacote.historias.length;
      area.innerHTML = `<div style="margin-top:12px">
        ${pacote.avisos.map(a => `<p class="small">⚠️ ${U.esc(a)}</p>`).join('')}
        <p class="small"><b>${lista.length} criança(s)</b> no arquivo de ${pacote.backup.exportedAt ? new Date(pacote.backup.exportedAt).toLocaleDateString('pt-BR') : 'data desconhecida'}.</p>
        ${semHist ? '<p class="small muted">Sem histórias com fotos nos arquivos escolhidos. Se houver, escolha também os arquivos de histórias (ou use o arquivo de migração).</p>' : ''}
        <div>${lista.map(linha).join('')}</div>
        <button class="btn" id="mig-ok" style="margin-top:10px">Trazer as crianças marcadas</button><p class="small muted" id="mig-and" aria-live="polite"></p></div>`;
      U.$('#mig-ok', area).onclick = async ev => {
        const ids = U.$$('input[data-mig]:checked', area).map(i => +i.dataset.mig);
        if (!ids.length) return U.toast('Marque pelo menos uma criança.', 'err');
        ev.currentTarget.disabled = true;
        const r = await Migracao.trazer(pacote, ids, t => { U.$('#mig-and', area).textContent = t; });
        App.profile = null; selectedId = null;
        area.innerHTML = `<div style="margin-top:12px;border-left:4px solid ${r.problemas.length ? '#f2b84b' : '#3aa76d'};padding-left:10px">
          <p><b>${r.feitos.length} criança(s) trazida(s)</b> e conferida(s).</p>
          <ul class="small">${r.feitos.map(f => `<li>${U.esc(f.nome)}: ${f.respostas} resposta(s), ${f.rodadas} rodada(s), ${f.historias} história(s)</li>`).join('')}</ul>
          ${r.problemas.map(p => `<p class="small">⚠️ ${U.esc(p)}</p>`).join('')}
          <p class="small muted">Nada foi apagado. Para mandar uma criança para a nuvem, use "Enviar" na aba ☁️ Conta. Guarde os arquivos do jogo antigo até conferir que está tudo aqui.</p></div>`;
        U.toast(`${r.feitos.length} criança(s) trazida(s).`, r.problemas.length ? 'info' : 'ok', 5000);
      };
    };
  }

  async function backup(body, root) {
    let persisted = false, est = null;
    try { persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; } catch (err) { }
    try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (err) { }
    const lastBk = await DB.settings.get('lastBackup', 0);
    const lastTxt = lastBk ? `Último backup: ${new Date(lastBk).toLocaleDateString('pt-BR')}` : 'Nenhum backup feito ainda neste aparelho.';
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Exportar backup</h3><p class="muted small">Salva todos os perfis, atividades, conquistas, roupas e configurações em um arquivo. Guarde em local seguro (ex.: nuvem ou e-mail). Use o mesmo arquivo para passar o progresso para outro aparelho.</p><p class="small"><b>${lastTxt}</b></p><button class="btn" id="exp">⬇️ Baixar backup</button></div>
      <div class="card"><h3>Importar backup</h3><p class="muted small">Restaura um arquivo de backup. <b>Os dados atuais deste dispositivo serão substituídos.</b></p>
        <input type="file" id="file" accept="application/json,.json" class="hidden"><button class="btn secondary" id="imp">⬆️ Escolher arquivo</button></div>
      <div class="card" id="mig-card"><h3>🚚 Trazer do jogo antigo</h3><p class="muted small">Traz as crianças da versão anterior do jogo (a do claude.ai) a partir do arquivo de migração, ou do backup mais os arquivos de histórias. <b>Nada deste aparelho é apagado</b>: cada criança entra como um perfil novo, e você escolhe quais trazer.</p>
        <input type="file" id="mig-file" accept="application/json,.json" multiple class="hidden"><button class="btn secondary" id="mig-esc">📂 Escolher arquivos</button><div id="mig-area"></div></div>
      <div class="card"><h3>Armazenamento</h3><ul class="list-clean">
        <li>Banco de dados: ${DB.isMemoryMode() ? '<span class="pill info">Indisponível (dados temporários)</span>' : '<span class="pill ok">IndexedDB ativo</span>'}</li>
        <li>Armazenamento persistente: ${persisted ? '<span class="pill ok">Concedido</span>' : '<span class="pill">Não concedido pelo navegador</span>'}</li>
        ${est ? `<li>Espaço usado: ${(est.usage / 1024).toFixed(0)} KB</li>` : ''}</ul>
        ${persisted ? '' : '<p class="small muted">Sem armazenamento persistente, o navegador pode apagar dados se o aparelho ficar sem espaço. Faça backups regulares. Instalar o jogo na tela inicial costuma ajudar.</p>'}
        ${persisted ? '' : '<button class="btn secondary small" id="persist">Solicitar armazenamento persistente</button>'}</div>
    </div>`;
    U.$('#exp', body).onclick = async () => {
      try { const data = await DB.exportAll(); if (await U.download(`desenvolvendo-habilidades-backup-${U.dayKey()}.json`, JSON.stringify(data, null, 1))) { await DB.settings.set('lastBackup', Date.now()); U.toast('Backup gerado.', 'ok'); screen(root); } }
      catch (err) { U.toast('Não foi possível gerar o backup.', 'err'); }
    };
    const file = U.$('#file', body);
    U.$('#imp', body).onclick = () => file.click();
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      if (f.size > 50 * 1024 * 1024) return U.toast('Arquivo muito grande.', 'err');
      let data;
      try { data = JSON.parse(await f.text()); } catch (err) { return U.toast('O arquivo não é um JSON válido.', 'err'); }
      const problem = DB.validateBackup(data);
      if (problem) return U.toast(problem, 'err');
      const ok = await U.confirm('Importar backup', `O backup contém ${data.profiles.length} perfil(is) e ${data.attempts.length} registro(s). Os dados atuais serão substituídos. Continuar?`, 'Importar', 'danger');
      if (!ok) return;
      try {
        await DB.importAll(data);
        App.profile = null; selectedId = null; App.unlockAll = await DB.settings.get('unlockAll', false);
        U.toast('Backup importado com sucesso.', 'ok'); screen(root);
      } catch (err) { console.error(err); U.toast('Falha ao importar: ' + err.message, 'err'); }
    };
    migracaoUI(body, root);
    const per = U.$('#persist', body);
    if (per) per.onclick = async () => { const ok = await DB.requestPersistence(); U.toast(ok ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu agora. Tente após usar o jogo por mais tempo ou instalá-lo.', ok ? 'ok' : ''); screen(root); };
  }

  return { open, openPro, openTab, verify, screen, isAuthed };
})();
