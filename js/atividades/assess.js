/* =========================================================
   assess.js — avaliação inicial e reavaliação ("Descoberta")
   • 2 perguntas por módulo (cerca de 20), sem dicas e sem mostrar
     certo/errado: só um retorno neutro e gentil.
   • Escada por módulo: a 1ª pergunta vem no nível de partida; se a
     criança acerta, a 2ª é mais difícil; se não, a 2ª é mais fácil.
     O resultado define o degrau de partida da adaptação automática.
   • Pode ser feita em 2 vezes: o progresso fica salvo no perfil.
   • As respostas entram no histórico normal (marcadas como avaliação),
     então nada é apagado e a evolução fica comparável.
   • Sondagem pedagógica do uso do jogo, não é avaliação clínica.
   ========================================================= */
'use strict';

const Assess = (() => {
  const e = U.esc;
  const PER_MODULE = 2;
  const KIND = { inicial: 'Avaliação inicial', reavaliacao: 'Reavaliação' };
  const BAND = { forte: 'Ponto forte', desenvolvimento: 'Em desenvolvimento', apoio: 'Precisa de mais apoio' };
  const BAND_PILL = { forte: 'ok', desenvolvimento: 'info', apoio: 'warn' };

  /** Módulos que entram na avaliação (com perguntas de escolha disponíveis). */
  function modules(p) {
    return (Content.MODULES || []).filter(m => !m.optional).filter(m => {
      try { return (Content.questionsFor(m.id, p) || []).filter(q => !q.game).length >= 2; } catch (err) { return false; }
    });
  }

  const draftOf = p => p && p.assessDraft && p.assessDraft.items ? p.assessDraft : null;
  const history = p => (p && Array.isArray(p.assessments) ? p.assessments : []);
  const last = p => history(p)[history(p).length - 1] || null;

  function newDraft(p, kind) {
    const mods = modules(p).map(m => m.id);
    const r0 = {};
    mods.forEach(m => { r0[m] = kind === 'reavaliacao' ? Adaptive.rung(p, m) : Adaptive.ageRung(p); });
    p.assessDraft = { id: 'a' + Date.now().toString(36), kind, start: Date.now(), mods, r0, items: [] };
    return p.assessDraft;
  }

  /** Próximo passo da escada: { module, step, rung } ou null quando acabou. */
  function nextSlot(d) {
    for (const m of d.mods) {
      const its = d.items.filter(i => i.module === m);
      if (its.length >= PER_MODULE) continue;
      const r0 = d.r0[m];
      if (!its.length) return { module: m, step: 0, rung: r0 };
      return { module: m, step: 1, rung: Adaptive.clamp(its[0].right ? r0 + 2 : r0 - 2) };
    }
    return null;
  }

  /** Escolhe uma pergunta do degrau, evitando repetir pergunta e habilidade. */
  function pickQuestion(p, slot, d) {
    const L = Adaptive.LADDER[slot.rung];
    const offset = L.offset + (L.diff - 2);
    const used = new Set(d.items.map(i => i.qid)), usedSk = new Set(d.items.filter(i => i.module === slot.module).map(i => i.skill));
    let pool = Engine.poolFor(slot.module, p.level, offset, null, p, L.diff).filter(q => !q.game && !used.has(q.id));
    if (!pool.length) pool = (Content.questionsFor(slot.module, p) || []).filter(q => !q.game && !used.has(q.id));
    if (!pool.length) return null;
    const fresh = pool.filter(q => !usedSk.has(q.skill));
    const q = U.pick(fresh.length ? fresh : pool);
    return Engine.prepareQ(q, p.level, offset, L.diff);
  }

  /** Degrau final do módulo a partir das 2 respostas. */
  function moduleRung(r0, a, b) {
    if (a && b) return Adaptive.clamp(r0 + 2);
    if (a && !b) return Adaptive.clamp(r0 + 1);
    if (!a && b) return Adaptive.clamp(r0 - 1);
    return Adaptive.clamp(r0 - 2);
  }
  const bandOf = (r, ref) => r >= ref + 1 ? 'forte' : r >= ref - 1 ? 'desenvolvimento' : 'apoio';

  /** Fecha a avaliação: calcula o resultado, define os pontos de partida e guarda no histórico. */
  function complete(p) {
    const d = draftOf(p); if (!d) return null;
    const ref = Adaptive.ageRung(p);
    const mods = {};
    d.mods.forEach(m => {
      const its = d.items.filter(i => i.module === m);
      if (!its.length) return;
      const r = its.length >= 2 ? moduleRung(d.r0[m], its[0].right, its[1].right) : Adaptive.clamp(its[0].right ? d.r0[m] + 1 : d.r0[m] - 1);
      mods[m] = { r0: d.r0[m], rung: r, right: its.filter(i => i.right).length, total: its.length, band: bandOf(r, ref) };
    });
    const res = { id: d.id, kind: d.kind, start: d.start, end: Date.now(), ageRung: ref, items: d.items, modules: mods,
      right: d.items.filter(i => i.right).length, total: d.items.length };
    p.assessments = history(p).concat(res);
    Object.entries(mods).forEach(([m, x]) => Adaptive.setStart(p, +m, x.rung, KIND[d.kind]));
    if (Adaptive.seedSkills) Adaptive.seedSkills(p, d.items, KIND[d.kind]);   // ponto de partida de cada habilidade (1 a 5)
    delete p.assessDraft;
    return res;
  }

  /** Habilidades sugeridas como metas (as que não saíram na avaliação, dos módulos com mais necessidade). */
  function suggestions(p, res) {
    if (!res) return [];
    const have = new Set((p.goals || []).map(g => g.skill));
    const order = { apoio: 0, desenvolvimento: 1, forte: 2 };
    const wrong = res.items.filter(i => !i.right && !have.has(i.skill));
    const seen = new Set();
    return wrong.sort((a, b) => (order[(res.modules[a.module] || {}).band] - order[(res.modules[b.module] || {}).band]) || (a.rung - b.rung))
      .filter(i => !seen.has(i.skill) && seen.add(i.skill)).slice(0, 3);
  }

  const modTitle = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.title : String(id); };
  const modIcon = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.icon : ''; };

  /* =========================================================
     Tela do jogo (para a criança)
     ========================================================= */
  function screen(root, params = {}) {
    const p = App.profile;
    if (!p) return App.go('profiles');
    let d = draftOf(p);
    if (!d || params.restart) d = newDraft(p, params.kind || (history(p).length ? 'reavaliacao' : 'inicial'));
    const total = d.mods.length * PER_MODULE;
    const isTeen = p.level === 4;
    const save = async () => { try { await DB.profiles.save(p); } catch (err) { console.error(err); } };

    const intro = () => {
      root.innerHTML = `<section class="screen activity"><div class="card intro-card" style="text-align:center;max-width:640px;margin:0 auto">
        <div style="font-size:56px" aria-hidden="true">🧭</div>
        <h2 class="screen-title">${d.items.length ? 'Vamos continuar a descoberta?' : 'Brincadeira de descoberta'}</h2>
        <p>${isTeen ? 'Algumas perguntas rápidas para o jogo conhecer você e ajustar os desafios ao seu ritmo.' : 'Vamos responder algumas perguntas para o jogo conhecer você!'}</p>
        <p class="muted">Não tem certo nem errado. Responda do seu jeito. ${d.items.length ? `Faltam ${total - d.items.length} perguntas.` : `São ${total} perguntas rápidas e dá para fazer em duas vezes.`}</p>
        <button class="btn accent big" id="go">${Icons.get('play')} ${d.items.length ? 'Continuar' : 'Começar'}</button>
        <p class="small muted" style="margin-top:12px">Para o adulto: nesta etapa o jogo não dá dicas nem mostra se a resposta foi a esperada. O resultado aparece na área dos responsáveis, aba 🧭 Avaliação.</p>
      </div></section>`;
      U.$('#go', root).onclick = () => { Audio.sfx('tap'); ask(); };
      Narrator.say([d.items.length ? 'Vamos continuar a descoberta.' : 'Vamos responder algumas perguntas para o jogo conhecer você. Não tem certo nem errado.']);
    };

    const pause = () => {
      root.innerHTML = `<section class="screen activity"><div class="card" style="text-align:center;max-width:560px;margin:0 auto">
        <div style="font-size:52px" aria-hidden="true">⭐</div><h2 class="screen-title">Metade feita!</h2>
        <p>Você já respondeu ${d.items.length} de ${total}. Quer continuar agora ou depois?</p>
        <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap"><button class="btn accent" id="cont">Continuar agora</button><button class="btn secondary" id="later">Continuar depois</button></div></div></section>`;
      U.$('#cont', root).onclick = () => ask(true);
      U.$('#later', root).onclick = () => App.go('menu', {}, { reset: true });
      Narrator.say(['Metade feita! Quer continuar agora ou depois?']);
    };

    const done = async () => {
      const res = complete(p);
      p.stars = (p.stars || 0) + 3;
      await save();
      if (typeof Mastery !== 'undefined') Mastery.refresh(p);
      App.updateTopbar();
      root.innerHTML = `<section class="screen reward card" style="max-width:600px;margin:0 auto;text-align:center">
        <div style="font-size:60px" aria-hidden="true">🎉</div><h2 class="screen-title">Descoberta concluída!</h2>
        <p>Que bom que você respondeu! Agora o jogo vai preparar desafios do seu jeito.</p>
        <p class="note">${Icons.get('star')} Você ganhou 3 estrelas.</p>
        <button class="btn accent big" id="home">${params.then ? 'Continuar ➜' : 'Voltar ao início'}</button></section>`;
      if (typeof FX !== 'undefined') try { FX.confetti(); } catch (err) { }
      U.$('#home', root).onclick = () => params.then ? App.go(params.then, params.thenParams || {}, { replace: true }) : App.go('menu', {}, { reset: true });
      Narrator.say(['Descoberta concluída! Você ganhou três estrelas.']);
      return res;
    };

    function ask(skipPause) {
      const slot = nextSlot(d);
      if (!slot) return done();
      if (!skipPause && d.items.length === Math.floor(total / 2) && !d.pausedOnce) { d.pausedOnce = true; save(); return pause(); }
      const q = pickQuestion(p, slot, d);
      if (!q) { d.items.push({ module: slot.module, step: slot.step, rung: slot.rung, qid: null, skill: '', right: false, skipped: true }); return ask(true); }
      const placeObj = Content.place(q.place || q.scene);
      const chars = (q.visual && q.visual.chars) || [];
      const t0 = Date.now();
      root.innerHTML = `<section class="screen activity">
        ${ActKit.head('Descoberta', { index: d.items.length, total })}
        ${ActKit.body(q.kind === 'emotion-pick' ? '' : `<div class="scene">${Scenery.svg(placeObj ? placeObj.id : 'estudio', slot.module, { text: q.prompt, setting: q.setting })}
          ${q.visual && q.visual.char ? `<div class="scene-chars"><div class="char main">${Char3D.html(q.visual.char, q.visual.emo, { controls: true })}</div></div>` : ''}
          ${chars.length ? `<div class="scene-chars">${chars.map((c, i) => `<div class="char ${chars.length > 2 ? 'sm' : ''}">${Char3D.html(c.npc, q.kind === 'emotion-situation' ? q.emotion : (c.expr || 'neutro'), { sound: i === 0, mystery: q.kind === 'emotion-situation' })}</div>`).join('')}</div>` : ''}
          ${q.visual && q.visual.props ? `<div class="props" aria-hidden="true">${q.visual.props}</div>` : ''}</div>`, `
          ${ActKit.prompt(q.prompt)}
          ${ActKit.options('', { id: 'opts', cls: q.faceOptions ? 'faces' : q.options.length === 2 ? 'two' : '' })}
          <div id="fb"></div>`)}
      </section>`;
      const opts = U.$('#opts', root);
      q.options.forEach((o, i) => {
        const icon = o.char ? Char3D.html(o.char, o.emotionId, { sound: false, label: o.text })
          : o.headEmo ? Char3D.html(q.optChar || 'guia', o.headEmo, { mode: 'head', static: true, sound: false, label: o.text }) : e(o.icon || '');
        const b = U.el(ActKit.option({ cls: o.char ? 'face-opt' : '', data: { i }, iconHtml: icon, text: o.text, imgText: o.imgText, imgGenero: q.charFemale == null ? null : (q.charFemale ? 'f' : 'm') }));
        b.onclick = () => choose(i, b);
        opts.appendChild(b);
      });
      const optText = q.options.map(o => o.text).join('. ');
      U.$('.speak', root).onclick = () => Narrator.say([q.prompt, optText + '.'], { force: true });
      Audio.setLast(q.prompt + ' ' + optText + '.');
      Narrator.say([q.prompt, p.level <= 2 && q.kind !== 'emotion-pick' ? 'As opções são: ' + optText + '.' : '']);

      async function choose(i, btn) {
        const opt = q.options[i];
        U.$$('.option', opts).forEach(b => { b.disabled = true; if (b !== btn) b.classList.add('dim'); });
        btn.classList.add('chosen-neutral');
        Audio.sfx('select');
        const right = !!opt.expected;
        d.items.push({ module: slot.module, step: slot.step, rung: slot.rung, qid: q.id, skill: q.skill, right, ms: Date.now() - t0 });
        try {
          await DB.attempts.add({ profileId: p.id, module: slot.module, activityId: 'avaliacao', questionId: q.id, skill: q.skill, prompt: q.prompt, choice: opt.record || opt.text,
            expected: right, attempt: 1, firstTry: true, durationMs: Date.now() - t0, ts: Date.now(), type: 'question', level: p.level, hint: 0, rung: slot.rung, assessment: d.kind, area: Adaptive.areaOf(q, slot.module), skillLevel: Adaptive.rungToLevel(slot.rung) });
        } catch (err) { console.error(err); }
        await save();
        const msg = U.pick(['Valeu! Vamos para a próxima.', 'Anotado! Próxima pergunta.', 'Muito bem por responder!', 'Legal! Vamos continuar.']);
        U.$('#fb', root).innerHTML = `<div class="feedback neutral" role="status" style="background:#eef3ff;border-color:#c9d6ff"><div class="f-icon">${Icons.get('star')}</div><div><div class="f-title">${e(msg)}</div>
          <div class="f-actions"><button class="btn" id="next">Continuar ${Icons.get('arrow')}</button></div></div></div>`;
        Narrator.say([msg]);
        U.$('#next', root).onclick = () => { Audio.sfx('tap'); ask(); };
        U.$('#next', root).focus();
      }
    }

    save();
    // logo depois do cadastro: vai direto para a primeira pergunta (sem tela de escolha)
    if (params.auto && !d.items.length) { Narrator.say(['Vamos brincar de descoberta! Não tem certo nem errado.']); ask(true); }
    else intro();
  }

  /* =========================================================
     Área dos responsáveis
     ========================================================= */
  async function parentTab(body, p, root, ctx) {
    const hist = history(p), cur = last(p), first = hist[0] || null, d = draftOf(p);
    const ref = Adaptive.ageRung(p);
    const auto = Adaptive.isAuto(p);
    const sug = suggestions(p, cur);
    const rows = cur ? Object.entries(cur.modules).map(([m, x]) => ({ m: +m, ...x })) : [];
    const cmp = first && cur && first !== cur;
    body.innerHTML = `
      <div class="card"><h3>🧭 Avaliação inicial e reavaliação</h3>
        <p class="small muted">Uma "brincadeira de descoberta" com 2 perguntas por módulo (cerca de ${modules(p).length * PER_MODULE} no total), sem dicas e sem mostrar se a resposta foi a esperada. Se a criança acerta, a próxima pergunta do módulo é mais difícil; se não, é mais fácil. O resultado define o ponto de partida de cada módulo, e depois disso o jogo continua se ajustando sozinho a cada rodada.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${d ? `<button class="btn success" id="acont">▶️ Continuar ${KIND[d.kind].toLowerCase()} (${d.items.length} de ${d.mods.length * PER_MODULE})</button><button class="btn secondary small" id="arestart">Recomeçar</button>`
            : `<button class="btn success" id="anew">${hist.length ? '🔁 Fazer reavaliação' : '▶️ Fazer avaliação inicial'}</button>`}
        </div>
        <p class="small muted" style="margin-top:8px">O botão abre a descoberta no jogo de ${e(p.name)}. Sugestão: faça a reavaliação a cada 2 ou 3 meses.</p></div>
      ${cur ? `
      <div class="kpis" style="margin-top:16px">
        <div class="kpi"><div class="v">${U.fmtDate(cur.end)}</div><div class="l">${KIND[cur.kind]}</div></div>
        <div class="kpi"><div class="v">${cur.right}/${cur.total}</div><div class="l">Respostas esperadas</div></div>
        <div class="kpi"><div class="v">${rows.filter(r => r.band === 'forte').length}</div><div class="l">Pontos fortes</div></div>
        <div class="kpi"><div class="v">${rows.filter(r => r.band === 'apoio').length}</div><div class="l">Precisam de mais apoio</div></div></div>
      <div class="card" style="margin-top:16px"><h3>Resultado por módulo</h3>
        <p class="small muted">Comparado com o esperado para a idade (${e(Adaptive.label(ref))}). O "nível agora" é onde a adaptação automática está hoje.</p>
        <div class="table-wrap"><table class="data"><tr><th>Módulo</th><th>Respostas</th><th>Resultado</th><th>Ponto de partida</th>${cmp ? '<th>1ª avaliação</th>' : ''}<th>Nível agora</th></tr>
        ${rows.map(r => `<tr><td>${modIcon(r.m)} ${e(modTitle(r.m))}</td><td>${r.right} de ${r.total}</td><td><span class="pill ${BAND_PILL[r.band]}">${BAND[r.band]}</span></td><td>${e(Adaptive.label(r.rung))}</td>${cmp ? `<td>${first.modules[r.m] ? e(Adaptive.label(first.modules[r.m].rung)) : '—'}</td>` : ''}<td>${e(Adaptive.levelName(p, r.m))}</td></tr>`).join('')}
        </table></div></div>
      <div class="card" style="margin-top:16px"><h3>Respostas de cada pergunta</h3>
        <div class="table-wrap"><table class="data"><tr><th>Módulo</th><th>Habilidade</th><th>Nível da pergunta</th><th>Resposta</th></tr>
        ${cur.items.filter(i => !i.skipped).map(i => `<tr><td>${e(modTitle(i.module))}</td><td>${e(i.skill)}</td><td>${e(Adaptive.label(i.rung))}</td><td>${i.right ? '<span class="pill ok">Esperada</span>' : '<span class="pill warn">Outra resposta</span>'}</td></tr>`).join('')}
        </table></div></div>
      <div class="card" style="margin-top:16px"><h3>📋 Sugestões de metas (PEI/PTI)</h3>
        ${sug.length ? `<p class="small muted">Habilidades em que a resposta esperada não apareceu, começando pelos módulos que precisam de mais apoio. Toque para criar a meta com o critério padrão (80% em 3 dias); depois você pode editar na aba 📋 Metas PEI.</p>
          <ul class="list-clean">${sug.map((s, k) => `<li style="margin-bottom:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:180px"><b>${e(s.skill)}</b> <span class="small muted">· ${e(modTitle(s.module))}</span></span><button class="btn secondary small" data-sg="${k}">➕ Criar meta</button></li>`).join('')}</ul>`
          : '<p class="muted">Sem sugestões novas: as habilidades avaliadas já apareceram ou já têm meta.</p>'}</div>
      ${hist.length > 1 ? `<div class="card" style="margin-top:16px"><h3>Histórico</h3><table class="data"><tr><th>Data</th><th>Tipo</th><th>Respostas esperadas</th></tr>${hist.slice().reverse().map(h => `<tr><td>${U.fmtDate(h.end)}</td><td>${KIND[h.kind]}</td><td>${h.right} de ${h.total}</td></tr>`).join('')}</table></div>` : ''}`
      : '<div class="card" style="margin-top:16px"><p class="muted">Ainda não há avaliação concluída para este jogador.</p></div>'}
      <p class="small muted" style="margin-top:12px">${auto ? '✨ Adaptação automática ligada.' : '⚠️ Adaptação automática desligada: o resultado fica registrado, mas o nível segue o que foi escolhido manualmente (aba 👤 Perfil e ajustes).'} Esta é uma sondagem pedagógica do uso do jogo e não substitui avaliação profissional.</p>`;

    const play = async (restart, kind) => {
      if (restart) { newDraft(p, kind || (history(p).length ? 'reavaliacao' : 'inicial')); await DB.profiles.save(p); }
      if (!App.profile || App.profile.id !== p.id) await App.setProfile(p);
      else Object.assign(App.profile, { assessDraft: p.assessDraft });
      App.go('assess', {});
    };
    const bn = U.$('#anew', body); if (bn) bn.onclick = () => play(true);
    const bc = U.$('#acont', body); if (bc) bc.onclick = () => play(false);
    const br = U.$('#arestart', body); if (br) br.onclick = async () => { if (await U.confirm('Recomeçar', 'Recomeçar a descoberta do início? As respostas já dadas continuam no histórico.', 'Recomeçar')) play(true, d.kind); };
    U.$$('[data-sg]', body).forEach(b => b.onclick = async () => {
      const s = sug[+b.dataset.sg]; if (!s) return;
      const D = Goals.DEFAULTS;
      const g = { id: Goals.newId(), skill: s.skill, title: '', rate: D.rate, days: D.days, minQ: D.minQ, start: Date.now(), deadline: Date.now() + D.weeks * 7 * 864e5, notes: `Sugerida pela ${KIND[cur.kind].toLowerCase()} de ${U.fmtDate(cur.end)}.`, module: s.module, createdAt: Date.now(), updatedAt: Date.now() };
      p.goals = Goals.list(p).concat(g);
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) App.profile.goals = p.goals;
      Goals.refresh(p);
      U.toast('Meta criada. Veja na aba 📋 Metas PEI.', 'ok');
      if (ctx && ctx.redraw) ctx.redraw();
    });
  }

  /* ---- Relatórios ---- */
  function reportSection(p, n) {
    const cur = last(p); if (!cur) return '';
    const first = history(p)[0], cmp = first !== cur;
    return `<h2>${n}. Avaliação (${e(KIND[cur.kind].toLowerCase())} de ${U.fmtDate(cur.end)})</h2>
      <p>Sondagem com ${cur.total} perguntas, sem dicas. Respostas esperadas: ${cur.right} de ${cur.total}. Referência para a idade: ${e(Adaptive.label(cur.ageRung))}.</p>
      <table><tr><th>Módulo</th><th>Respostas</th><th>Resultado</th><th>Ponto de partida</th>${cmp ? '<th>1ª avaliação</th>' : ''}<th>Nível agora</th></tr>
      ${Object.entries(cur.modules).map(([m, x]) => `<tr><td>${e(modTitle(+m))}</td><td>${x.right} de ${x.total}</td><td>${BAND[x.band]}</td><td>${e(Adaptive.label(x.rung))}</td>${cmp ? `<td>${first.modules[m] ? e(Adaptive.label(first.modules[m].rung)) : '—'}</td>` : ''}<td>${e(Adaptive.levelName(p, +m))}</td></tr>`).join('')}</table>`;
  }
  function sheet(p) {
    const hist = history(p); if (!hist.length) return null;
    const rows = [['Data', 'Tipo', 'Módulo', 'Respostas esperadas', 'Perguntas', 'Resultado', 'Ponto de partida', 'Nível agora']];
    hist.forEach(h => Object.entries(h.modules).forEach(([m, x]) => rows.push([new Date(h.end), KIND[h.kind], modTitle(+m), x.right, x.total, BAND[x.band], Adaptive.label(x.rung), Adaptive.levelName(p, +m)])));
    return { name: 'Avaliações', widths: [16, 18, 30, 12, 10, 22, 30, 30], rows };
  }

  return { screen, parentTab, modules, newDraft, nextSlot, moduleRung, complete, suggestions, reportSection, sheet, history, last, draftOf, KIND, BAND };
})();
