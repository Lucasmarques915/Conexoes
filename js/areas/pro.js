/* =========================================================
   pro.js — Área do profissional (sem nuvem)
   - Painel com todos os pacientes deste aparelho: próxima sessão,
     uso do jogo nos últimos 7 dias, metas PEI, revisões pendentes
     e última anotação.
   - Aba "🗒️ Sessões" na área dos responsáveis: dados do atendimento,
     registro de sessões (anotações) com o resumo do que a criança
     fez no jogo naquele dia, e exportação em PDF e planilha.
   Tudo fica neste aparelho, protegido pelo PIN da área dos responsáveis:
     settings 'pro:<id>'          dados do atendimento
     settings 'pro-sessoes:<id>'  lista de sessões
   ========================================================= */
'use strict';

const Pro = (() => {
  const e = s => U.esc(s == null ? '' : s);
  const KI = pid => 'pro:' + pid, KS = pid => 'pro-sessoes:' + pid;
  const FREQ = ['Semanal', '2 vezes por semana', 'Quinzenal', 'Mensal', 'Outra'];
  const MODE = ['Presencial', 'Online', 'Domiciliar', 'Escola'];
  const SCALE = ['', 'Muito baixo', 'Baixo', 'Médio', 'Bom', 'Muito bom'];
  const parseD = v => { if (!v) return null; const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  const dIn = ts => ts ? U.dayKey(ts) : '';
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  async function info(pid) { return Object.assign({ resp: '', start: null, freq: '', next: null, notes: '' }, (await DB.settings.get(KI(pid), {})) || {}); }
  async function sessions(pid) { const s = (await DB.settings.get(KS(pid), [])) || []; return s.slice().sort((a, b) => b.date - a.date || b.createdAt - a.createdAt); }
  async function saveInfo(pid, v) { await DB.settings.set(KI(pid), v); }
  async function saveSessions(pid, list) { await DB.settings.set(KS(pid), list); }
  async function removeProfile(pid) { await DB.settings.set(KI(pid), null); await DB.settings.set(KS(pid), []); }

  /** O que a criança fez no jogo num dia: perguntas, acertos na 1ª tentativa e habilidades */
  function daySummary(atts, ts) {
    const k = U.dayKey(ts);
    const day = atts.filter(a => a.type === 'question' && U.dayKey(a.ts) === k && a.attempt === 1);
    const by = {};
    day.forEach(a => { const s = a.skill || 'Outras'; (by[s] = by[s] || { skill: s, module: a.module, n: 0, ok: 0 }); by[s].n++; if (a.expected) by[s].ok++; });
    const skills = Object.values(by).sort((a, b) => b.n - a.n).map(s => Object.assign(s, { rate: Math.round(s.ok / s.n * 100) }));
    const n = day.length, ok = day.filter(a => a.expected).length;
    return { n, rate: n ? Math.round(ok / n * 100) : null, skills };
  }
  const sumTxt = s => s && s.n ? `${s.n} perguntas · ${s.rate}% de acertos na 1ª tentativa` : 'Sem uso do jogo neste dia';

  /* ---------- Painel de pacientes ---------- */
  let query = '';
  async function screen(root) {
    if (!Parent.isAuthed()) { root.innerHTML = ''; if (!(await Parent.verify())) return App.back(); }
    let list = [];
    try { list = await DB.profiles.all(); } catch (err) { U.toast('Erro ao carregar pacientes.', 'err'); }
    const now = Date.now(), today = parseD(U.dayKey()), week = now - 7 * 864e5;
    const rows = await Promise.all(list.map(async p => {
      const [atts, inf, ss] = await Promise.all([DB.attempts.byProfile(p.id), info(p.id), sessions(p.id)]);
      const q7 = atts.filter(a => a.type === 'question' && a.attempt === 1 && a.ts >= week);
      const rate = q7.length ? Math.round(q7.filter(a => a.expected).length / q7.length * 100) : null;
      const last = atts.reduce((m, a) => Math.max(m, a.ts || 0), 0);
      const ms = Mastery.compute(atts), due = ms.filter(s => s.dueNow).length, dom = ms.filter(s => s.status === 'dominada' || s.status === 'consolidada').length;
      const gs = typeof Goals !== 'undefined' ? Goals.computeAll(p, atts) : [];
      const gAct = gs.filter(g => g.prog.status === 'andamento' || g.prog.status === 'atrasada').length, gOk = gs.filter(g => g.prog.status === 'atingida').length, gLate = gs.filter(g => g.prog.status === 'atrasada').length;
      return { p, inf, ss, q7: q7.length, rate, last, due, dom, gAct, gOk, gLate, sessWeek: ss.filter(s => s.date >= week).length };
    }));
    rows.sort((a, b) => (a.inf.next && a.inf.next >= today ? a.inf.next : Infinity) - (b.inf.next && b.inf.next >= today ? b.inf.next : Infinity) || a.p.name.localeCompare(b.p.name, 'pt-BR'));
    const nextTxt = r => { if (!r.inf.next) return 'Próxima sessão não marcada'; const d = Math.round((r.inf.next - today) / 864e5); return d < 0 ? `Última marcada: ${U.fmtDate(r.inf.next)}` : d === 0 ? '<b>Sessão hoje</b>' : d === 1 ? '<b>Sessão amanhã</b>' : `Próxima sessão: ${U.fmtDate(r.inf.next)}`; };
    const lastTxt = ts => { if (!ts) return 'nunca jogou'; const d = Math.floor((now - ts) / 864e5); return d === 0 ? 'jogou hoje' : d === 1 ? 'jogou ontem' : `jogou há ${d} dias`; };
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">👩‍⚕️ Área do profissional</h2>
      <p class="screen-sub">Seus pacientes neste aparelho. As anotações ficam só aqui, protegidas pelo PIN.</p>
      <div class="kpis">
        <div class="kpi"><div class="v">${rows.length}</div><div class="l">Pacientes</div></div>
        <div class="kpi"><div class="v">${rows.filter(r => r.inf.next === today).length}</div><div class="l">Sessões hoje</div></div>
        <div class="kpi"><div class="v">${rows.reduce((s, r) => s + r.sessWeek, 0)}</div><div class="l">Sessões registradas (7 dias)</div></div>
        <div class="kpi"><div class="v">${rows.reduce((s, r) => s + r.due, 0)}</div><div class="l">Revisões para hoje</div></div>
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px">
        <div class="field" style="flex:1;min-width:200px;margin:0"><label for="pq">Buscar paciente</label><input id="pq" type="search" value="${e(query)}" placeholder="Nome ou apelido"></div>
        <button class="btn" id="pnew">➕ Novo paciente</button>
        <button class="btn secondary" id="ppar">🔒 Área dos responsáveis</button>
      </div>
      <div class="pro-list" id="plist"></div></section>`;
    const draw = () => {
      const q = query.trim().toLowerCase(), box = U.$('#plist', root);
      const vis = rows.filter(r => !q || r.p.name.toLowerCase().includes(q));
      box.innerHTML = vis.length ? '' : `<div class="card"><p class="muted">${rows.length ? 'Nenhum paciente com esse nome.' : 'Nenhum paciente cadastrado ainda.'}</p></div>`;
      vis.forEach(r => {
        const p = r.p, ls = r.ss[0];
        const c = U.el(`<article class="card pro-card">
          <div class="pro-head"><div class="pro-av">${Wardrobe.photo(p, { headOnly: true })}</div>
            <div style="flex:1;min-width:0"><h3 style="margin:0">${e(p.name)}${p.arquivado ? ' <span class="pill">Arquivado: só anotações</span>' : ''}</h3><div class="small muted">${p.age} anos${r.inf.freq ? ' · ' + e(r.inf.freq) : ''}${r.inf.resp ? ' · Resp.: ' + e(r.inf.resp) : ''}</div><div class="small">${nextTxt(r)}</div></div></div>
          <div class="pro-stats">
            <span class="pill ${r.q7 ? 'info' : ''}">🎮 ${r.q7} perg. em 7 dias${r.rate === null ? '' : ` · ${r.rate}%`}</span>
            <span class="pill">🕒 ${lastTxt(r.last)}</span>
            ${r.gAct || r.gOk ? `<span class="pill ${r.gLate ? 'warn' : 'ok'}">📋 Metas: ${r.gAct} em andamento${r.gOk ? ` · ${r.gOk} atingida${r.gOk > 1 ? 's' : ''}` : ''}${r.gLate ? ` · ${r.gLate} com prazo vencido` : ''}</span>` : ''}
            <span class="pill">🏅 ${r.dom} habilidade${r.dom === 1 ? '' : 's'} dominada${r.dom === 1 ? '' : 's'}</span>
            ${r.due ? `<span class="pill warn">📅 ${r.due} para revisar hoje</span>` : ''}
          </div>
          <p class="small muted" style="margin:6px 0 10px">${ls ? `Última sessão: ${U.fmtDate(ls.date)}${ls.next ? ` · Próxima meta: ${e(ls.next)}` : ''}` : 'Nenhuma sessão registrada.'}</p>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button class="btn small" data-a="sess">🗒️ Sessões</button>
            <button class="btn small secondary" data-a="sem">📈 Evolução</button>
            <button class="btn small secondary" data-a="metas">📋 Metas PEI</button>
            <button class="btn small success" data-a="play">▶ Jogar agora</button>
          </div></article>`);
        U.$$('[data-a]', c).forEach(b => b.onclick = async () => {
          const a = b.dataset.a;
          if (a === 'play') { await App.setProfile(p); App.go('menu', {}, { reset: true }); return; }
          Parent.openTab(p.id, a === 'sess' ? 'sessoes' : a === 'sem' ? 'semanas' : 'metas');
        });
        box.appendChild(c);
      });
    };
    U.$('#pq', root).oninput = ev => { query = ev.target.value; draw(); };
    U.$('#pnew', root).onclick = () => App.go('newProfile');
    U.$('#ppar', root).onclick = () => App.go('parent');
    draw();
  }

  /* ---------- Aba Sessões (área dos responsáveis) ---------- */
  async function sessionsTab(body, p, root) {
    const [inf, ss, atts] = await Promise.all([info(p.id), sessions(p.id), DB.attempts.byProfile(p.id)]);
    const redraw = () => sessionsTab(body, p, root);
    body.innerHTML = `
      <div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:8px">
        <button class="btn success" id="snew">➕ Registrar sessão</button>
        <button class="btn secondary" id="spdf" ${ss.length ? '' : 'disabled'}>📄 Relatório de sessões (PDF)</button>
        <button class="btn secondary" id="sxlsx" ${ss.length ? '' : 'disabled'}>📊 Planilha</button>
        <button class="btn secondary" id="spro">👩‍⚕️ Todos os pacientes</button>
      </div>
      <div class="card"><h3>Dados do atendimento</h3>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <div class="field" style="flex:2;min-width:180px"><label for="ir">Responsável</label><input id="ir" maxlength="80" value="${e(inf.resp)}" placeholder="Nome de quem acompanha"></div>
          <div class="field" style="flex:1;min-width:140px"><label for="is">Início do atendimento</label><input id="is" type="date" value="${dIn(inf.start)}"></div>
        </div>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <div class="field" style="flex:1;min-width:160px"><label for="if">Frequência</label><select id="if"><option value="">—</option>${FREQ.map(f => `<option ${f === inf.freq ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
          <div class="field" style="flex:1;min-width:140px"><label for="in">Próxima sessão</label><input id="in" type="date" value="${dIn(inf.next)}"></div>
        </div>
        <div class="field"><label for="io">Observações gerais (opcional)</label><textarea id="io" rows="2" maxlength="800" placeholder="Ex.: preferências, o que acalma, combinados com a família">${e(inf.notes)}</textarea></div>
        <button class="btn small" id="isave">Salvar dados</button>
        <p class="small muted" style="margin:8px 0 0">Evite colocar aqui dados que identifiquem a criança além do necessário. Tudo fica só neste aparelho e entra no backup.</p></div>
      <h3 style="margin-top:20px">Sessões registradas (${ss.length})</h3>
      <div id="slist">${ss.length ? '' : '<div class="card"><p class="muted">Nenhuma sessão registrada ainda. Use “Registrar sessão” ao fim do atendimento: o jogo já mostra o que a criança fez naquele dia.</p></div>'}</div>`;
    U.$('#isave', body).onclick = async () => {
      await saveInfo(p.id, { resp: U.$('#ir', body).value.trim(), start: parseD(U.$('#is', body).value), freq: U.$('#if', body).value, next: parseD(U.$('#in', body).value), notes: U.$('#io', body).value.trim() });
      U.toast('Dados salvos.', 'ok');
    };
    U.$('#spro', body).onclick = () => App.go('pro');
    U.$('#snew', body).onclick = async () => { const s = await sessionForm(p, atts); if (s) { const all = (await DB.settings.get(KS(p.id), [])) || []; await saveSessions(p.id, all.concat(s)); await bumpNext(p.id, s); U.toast('Sessão registrada.', 'ok'); redraw(); } };
    const list = U.$('#slist', body);
    ss.forEach(s => {
      const c = U.el(`<article class="card pro-sess">
        <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h4 style="margin:0">${U.fmtDate(s.date)} · ${e(s.mode || '')}${s.dur ? ` · ${s.dur} min` : ''}</h4>
          <div class="row" style="gap:6px"><button class="btn small secondary" data-a="pdf" aria-label="PDF da sessão de ${U.fmtDate(s.date)}">📄 PDF</button><button class="btn small secondary" data-a="ed" aria-label="Editar sessão de ${U.fmtDate(s.date)}">✏️</button><button class="btn small danger" data-a="del" aria-label="Apagar sessão de ${U.fmtDate(s.date)}">🗑️</button></div></div>
        ${s.goals && s.goals.length ? `<p style="margin:8px 0 4px"><b>Trabalhado:</b> ${s.goals.map(e).join(', ')}</p>` : ''}
        <p class="small muted" style="margin:4px 0">🎮 No jogo: ${sumTxt(s.game)}</p>
        ${s.eng || s.reg ? `<p class="small" style="margin:4px 0">${s.eng ? `Engajamento: <b>${SCALE[s.eng]}</b>` : ''}${s.eng && s.reg ? ' · ' : ''}${s.reg ? `Regulação: <b>${SCALE[s.reg]}</b>` : ''}</p>` : ''}
        ${s.obs ? `<p style="margin:6px 0;white-space:pre-wrap">${e(s.obs)}</p>` : ''}
        ${s.home ? `<p class="small" style="margin:4px 0"><b>Para casa:</b> ${e(s.home)}</p>` : ''}
        ${s.next ? `<p class="small" style="margin:4px 0"><b>Próxima meta:</b> ${e(s.next)}</p>` : ''}</article>`);
      U.$('[data-a=pdf]', c).onclick = () => PdfReport.save(reportHtml(p, inf, [s], atts), `sessao-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey(s.date)}`);
      U.$('[data-a=ed]', c).onclick = async () => {
        const ns = await sessionForm(p, atts, s); if (!ns) return;
        const all = (await DB.settings.get(KS(p.id), [])) || [];
        await saveSessions(p.id, all.map(x => x.id === s.id ? ns : x)); await bumpNext(p.id, ns); U.toast('Sessão atualizada.', 'ok'); redraw();
      };
      U.$('[data-a=del]', c).onclick = async () => {
        if (!(await U.confirm('Apagar sessão', `Apagar a anotação da sessão de ${U.fmtDate(s.date)}? Essa ação não pode ser desfeita. As respostas do jogo continuam.`, 'Apagar', 'danger'))) return;
        const all = (await DB.settings.get(KS(p.id), [])) || [];
        await saveSessions(p.id, all.filter(x => x.id !== s.id)); U.toast('Sessão apagada.', 'ok'); redraw();
      };
      list.appendChild(c);
    });
    const fname = `sessoes-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey()}`;
    U.$('#spdf', body).onclick = async () => {
      const period = await U.modal({ title: 'Relatório de sessões', body: '<p>Quais sessões entram no relatório?</p>', buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Últimos 30 dias', value: 30 }, { label: 'Últimos 90 dias', value: 90 }, { label: 'Todas', value: 0, cls: 'success' }] });
      if (period == null) return;
      const from = period ? parseD(U.dayKey(Date.now() - period * 864e5)) : 0, sel = ss.filter(s => s.date >= from);
      if (!sel.length) return U.toast('Nenhuma sessão nesse período.', 'err');
      PdfReport.save(reportHtml(p, inf, sel, atts), fname);
    };
    U.$('#sxlsx', body).onclick = async () => {
      try { if (await U.download(fname + '.xlsx', sheet(p, inf, ss))) U.toast('Planilha gerada.', 'ok'); }
      catch (err) { console.error(err); U.toast('Não foi possível gerar a planilha.', 'err'); }
    };
  }
  /** a data de "próxima sessão" anotada na sessão passa para os dados do atendimento */
  async function bumpNext(pid, s) { if (!s.nextDate) return; const inf = await info(pid); if (!inf.next || s.nextDate > inf.next || inf.next < parseD(U.dayKey())) { inf.next = s.nextDate; await saveInfo(pid, inf); } }

  /** Formulário de sessão. Sugere as habilidades praticadas no jogo naquele dia e as metas PEI. */
  async function sessionForm(p, atts, s) {
    const isNew = !s;
    s = s || { date: parseD(U.dayKey()), dur: 50, mode: 'Presencial', goals: [] };
    const pei = typeof Goals !== 'undefined' ? Goals.list(p).filter(g => !g.paused).map(g => g.skill) : [];
    const sugg = d => { const sum = daySummary(atts, d); return [...new Set(pei.concat(sum.skills.map(x => x.skill)))]; };
    const chips = (d, chosen) => { const opts = [...new Set(sugg(d).concat(chosen.filter(c => sugg(d).includes(c))))]; return opts.length ? opts.map(o => `<label class="chk"><input type="checkbox" value="${e(o)}" ${chosen.includes(o) ? 'checked' : ''}> ${e(o)}</label>`).join('') : '<span class="small muted">Nenhuma habilidade praticada no jogo neste dia nem metas PEI.</span>'; };
    const scale = (id, v, label) => `<fieldset class="field" style="border:0;padding:0;margin:0 0 10px"><legend style="font-weight:600;margin-bottom:4px">${label}</legend><div class="row" style="gap:6px;flex-wrap:wrap">${[1, 2, 3, 4, 5].map(n => `<label class="chk"><input type="radio" name="${id}" value="${n}" ${v === n ? 'checked' : ''}> ${SCALE[n]}</label>`).join('')}</div></fieldset>`;
    const body = U.el(`<div class="pro-form">
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:140px"><label for="sd">Data</label><input id="sd" type="date" value="${dIn(s.date)}"></div>
        <div class="field" style="flex:1;min-width:100px"><label for="sdu">Duração (min)</label><input id="sdu" type="number" min="5" max="240" step="5" value="${s.dur || ''}"></div>
        <div class="field" style="flex:1;min-width:140px"><label for="smo">Modalidade</label><select id="smo">${MODE.map(m => `<option ${m === s.mode ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      </div>
      <p class="small muted" id="sgame" style="margin:0 0 8px">🎮 No jogo neste dia: ${sumTxt(daySummary(atts, s.date))}</p>
      <div class="field"><span style="font-weight:600;display:block;margin-bottom:4px">Habilidades trabalhadas</span><div class="row" id="sgo" style="gap:6px;flex-wrap:wrap">${chips(s.date, s.goals || [])}</div>
        <input id="sgx" maxlength="120" placeholder="Outra (opcional): ex.: tolerar mudança de rotina" style="margin-top:6px" value="${e((s.goals || []).filter(g => !sugg(s.date).includes(g)).join(', '))}"></div>
      ${scale('seng', s.eng, 'Engajamento')}
      ${scale('sreg', s.reg, 'Regulação emocional')}
      <div class="field"><label for="sob">Observações da sessão</label><textarea id="sob" rows="4" maxlength="2000" placeholder="O que foi feito, como a criança respondeu, apoios usados">${e(s.obs || '')}</textarea></div>
      <div class="field"><label for="sho">Combinados para casa (opcional)</label><input id="sho" maxlength="200" value="${e(s.home || '')}" placeholder="Ex.: missão de cumprimentar o porteiro"></div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:2;min-width:180px"><label for="snx">Próxima meta (opcional)</label><input id="snx" maxlength="160" value="${e(s.next || '')}" placeholder="Ex.: pedir ajuda sem dica visual"></div>
        <div class="field" style="flex:1;min-width:140px"><label for="snd">Próxima sessão</label><input id="snd" type="date" value="${dIn(s.nextDate)}"></div>
      </div></div>`);
    U.$('#sd', body).onchange = ev => {
      const d = parseD(ev.target.value); if (!d) return;
      const chosen = U.$$('#sgo input:checked', body).map(i => i.value);
      U.$('#sgo', body).innerHTML = chips(d, chosen);
      U.$('#sgame', body).textContent = '🎮 No jogo neste dia: ' + sumTxt(daySummary(atts, d));
    };
    const res = await U.modal({ title: isNew ? 'Registrar sessão' : 'Editar sessão', body, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, {
      label: 'Salvar', cls: 'success',
      validate: b => { if (!parseD(U.$('#sd', b).value)) { U.toast('Informe a data da sessão.', 'err'); return false; } return true; },
      value: b => {
        const date = parseD(U.$('#sd', b).value), extra = U.$('#sgx', b).value.split(',').map(x => x.trim()).filter(Boolean);
        const rv = n => { const r = U.$(`input[name=${n}]:checked`, b); return r ? +r.value : null; };
        return { date, dur: +U.$('#sdu', b).value || null, mode: U.$('#smo', b).value, goals: [...new Set(U.$$('#sgo input:checked', b).map(i => i.value).concat(extra))],
          eng: rv('seng'), reg: rv('sreg'), obs: U.$('#sob', b).value.trim(), home: U.$('#sho', b).value.trim(), next: U.$('#snx', b).value.trim(), nextDate: parseD(U.$('#snd', b).value) };
      }
    }] });
    if (!res) return null;
    return Object.assign({}, s, res, { id: s.id || newId(), game: daySummary(atts, res.date), createdAt: s.createdAt || Date.now(), updatedAt: Date.now() });
  }

  /* ---------- Relatório (PDF) e planilha ---------- */
  function reportHtml(p, inf, list, atts) {
    const one = list.length === 1, sorted = list.slice().sort((a, b) => a.date - b.date);
    const due = Mastery.compute(atts).filter(s => s.dueNow).map(s => s.skill);
    const gs = typeof Goals !== 'undefined' ? Goals.computeAll(p, atts) : [];
    let n = 1;
    return `<div class="report">
      <h1>${one ? 'Registro de sessão' : 'Relatório de sessões'} — Conexões – Desenvolvendo Habilidades</h1>
      <div class="r-meta">Gerado em ${U.fmtDateTime(Date.now())}</div>
      <h2>${n++}. Identificação</h2>
      <table><tr><th>Nome/apelido</th><td>${e(p.name)}</td><th>Idade</th><td>${e(p.age)} anos</td></tr>
      ${inf.resp || inf.start ? `<tr><th>Responsável</th><td>${e(inf.resp) || '—'}</td><th>Início do atendimento</th><td>${inf.start ? U.fmtDate(inf.start) : '—'}</td></tr>` : ''}
      ${inf.freq || inf.next ? `<tr><th>Frequência</th><td>${e(inf.freq) || '—'}</td><th>Próxima sessão</th><td>${inf.next ? U.fmtDate(inf.next) : '—'}</td></tr>` : ''}</table>
      <h2>${n++}. ${one ? 'Sessão' : `Sessões (${sorted.length}, de ${U.fmtDate(sorted[0].date)} a ${U.fmtDate(sorted[sorted.length - 1].date)})`}</h2>
      ${sorted.map(s => `<div class="r-sess">
        <h3>${U.fmtDate(s.date)} · ${e(s.mode || '')}${s.dur ? ` · ${s.dur} min` : ''}</h3>
        ${s.goals && s.goals.length ? `<p><b>Habilidades trabalhadas:</b> ${s.goals.map(e).join(', ')}</p>` : ''}
        ${s.eng || s.reg ? `<p>${s.eng ? `<b>Engajamento:</b> ${SCALE[s.eng]}` : ''}${s.eng && s.reg ? ' · ' : ''}${s.reg ? `<b>Regulação emocional:</b> ${SCALE[s.reg]}` : ''}</p>` : ''}
        ${s.obs ? `<p style="white-space:pre-wrap">${e(s.obs)}</p>` : ''}
        ${s.home ? `<p><b>Combinados para casa:</b> ${e(s.home)}</p>` : ''}
        ${s.next ? `<p><b>Próxima meta:</b> ${e(s.next)}</p>` : ''}
        <p><b>No jogo neste dia:</b> ${sumTxt(s.game)}</p>
        ${s.game && s.game.skills && s.game.skills.length ? `<table><tr><th>Habilidade</th><th>Perguntas</th><th>Acertos na 1ª tentativa</th></tr>${s.game.skills.map(k => `<tr><td>${e(k.skill)}</td><td>${k.n}</td><td>${k.rate}%</td></tr>`).join('')}</table>` : ''}
      </div>`).join('')}
      ${gs.length ? `<h2>${n++}. Metas PEI/PTI (situação hoje)</h2>
      <table><tr><th>Meta</th><th>Habilidade</th><th>Critério</th><th>Situação</th></tr>${gs.map(g => `<tr><td>${e(g.title || g.skill)}</td><td>${e(g.skill)}</td><td>${g.rate}% em ${g.days} dia${g.days > 1 ? 's' : ''}</td><td>${Goals.STATUS[g.prog.status] || ''}${g.prog.status === 'andamento' ? ` (${g.prog.good} de ${g.days})` : ''}</td></tr>`).join('')}</table>` : ''}
      <h2>${n++}. Revisões pendentes no jogo</h2>
      <p>${due.length ? e(due.join(', ')) : 'Nenhuma revisão pendente hoje.'}</p>
      <div class="disclaimer">As anotações foram feitas pela profissional responsável. Os dados de desempenho vêm apenas dos registros do jogo neste dispositivo e não constituem avaliação, diagnóstico ou laudo.</div>
    </div>`;
  }
  function sheet(p, inf, ss) {
    const sc = v => v ? SCALE[v] : '';
    const sorted = ss.slice().sort((a, b) => a.date - b.date);
    return Xlsx.build([
      { name: 'Sessões', widths: [12, 12, 10, 40, 14, 14, 16, 12, 60, 40, 40, 14], rows: [['Data', 'Modalidade', 'Duração (min)', 'Habilidades trabalhadas', 'Engajamento', 'Regulação', 'Perguntas no jogo', 'Acertos (%)', 'Observações', 'Combinados para casa', 'Próxima meta', 'Próxima sessão'],
        ...sorted.map(s => [new Date(s.date), s.mode || '', s.dur || '', (s.goals || []).join(', '), sc(s.eng), sc(s.reg), s.game ? s.game.n : '', s.game && s.game.rate !== null ? s.game.rate : '', s.obs || '', s.home || '', s.next || '', s.nextDate ? new Date(s.nextDate) : ''])] },
      { name: 'Jogo por sessão', widths: [12, 34, 12, 14], rows: [['Data', 'Habilidade', 'Perguntas', 'Acertos (%)'], ...sorted.flatMap(s => ((s.game && s.game.skills) || []).map(k => [new Date(s.date), k.skill, k.n, k.rate]))] },
      { name: 'Atendimento', widths: [24, 50], rows: [['Campo', 'Valor'], ['Nome/apelido', p.name], ['Idade', p.age], ['Responsável', inf.resp || ''], ['Início do atendimento', inf.start ? new Date(inf.start) : ''], ['Frequência', inf.freq || ''], ['Próxima sessão', inf.next ? new Date(inf.next) : ''], ['Observações gerais', inf.notes || ''], ['Gerado em', new Date()], ['Observação', 'Acertos = respostas esperadas na 1ª tentativa, registradas no jogo no dia da sessão.']] }
    ]);
  }

  return { screen, sessionsTab, removeProfile, daySummary };
})();
