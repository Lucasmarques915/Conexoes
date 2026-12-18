/* =========================================================
   journey.js — MINHA JORNADA DE INDEPENDÊNCIA
   Missões com etapas ilustradas e indicador de conclusão.
   Missões padrão variam pela faixa etária; responsáveis e
   profissionais criam missões próprias no painel.
   ========================================================= */
'use strict';

const Journey = (() => {
  const e = U.esc;
  const S = (t, i) => ({ t, i });
  const DEFAULTS = [
    { id: 'j-escola', ages: [1, 11], title: 'Preparar-se para ir à escola', i: '🎒', steps: [S('Acordar e levantar', '⏰'), S('Ir ao banheiro', '🚽'), S('Vestir a roupa', '👕'), S('Tomar café', '🥣'), S('Escovar os dentes', '🪥'), S('Pegar a mochila', '🎒')] },
    { id: 'j-higiene', ages: [1, 17], title: 'Cuidar da higiene pessoal', i: '🧼', steps: [S('Lavar as mãos', '🧼'), S('Tomar banho', '🚿'), S('Pentear o cabelo', '💇'), S('Escovar os dentes', '🪥'), S('Cortar as unhas (com ajuda, se precisar)', '💅')] },
    { id: 'j-materiais', ages: [5, 17], title: 'Organizar materiais', i: '✏️', steps: [S('Ver a lição do dia', '📓'), S('Guardar lápis no estojo', '✏️'), S('Colocar cadernos na mochila', '🎒'), S('Separar o lanche', '🥪')] },
    { id: 'j-quarto', ages: [3, 11], title: 'Arrumar meu quarto', i: '🛏️', steps: [S('Arrumar a cama', '🛏️'), S('Guardar os brinquedos', '🧸'), S('Roupa suja no cesto', '🧺'), S('Abrir a janela', '🪟')] },
    { id: 'j-lanche', ages: [7, 17], title: 'Preparar um lanche simples', i: '🥪', steps: [S('Lavar as mãos', '🧼'), S('Separar os ingredientes', '🍞'), S('Montar o lanche', '🥪'), S('Guardar o que sobrou', '🧊'), S('Limpar a bancada', '🧽')] },
    { id: 'j-semana', ages: [10, 17], title: 'Organizar compromissos da semana', i: '🗓️', steps: [S('Anotar provas e trabalhos', '📝'), S('Marcar atividades e treinos', '🏃'), S('Separar tempo para descansar', '😌'), S('Conferir a agenda à noite', '🌙')] },
    { id: 'j-compras', ages: [9, 17], title: 'Fazer uma pequena compra', i: '🛒', steps: [S('Fazer a lista', '📝'), S('Conferir quanto dinheiro tenho', '💵'), S('Escolher os itens', '🛒'), S('Pagar e conferir o troco', '🪙'), S('Guardar o comprovante', '🧾')] },
    { id: 'j-dinheiro', ages: [11, 17], title: 'Aprender a usar dinheiro', i: '💰', steps: [S('Saber quanto recebo ou tenho', '💵'), S('Separar o que é essencial', '✅'), S('Guardar uma parte', '🐷'), S('Anotar os gastos', '📒')] },
    { id: 'j-casa', ages: [8, 17], title: 'Responsabilidades da casa', i: '🏠', steps: [S('Levar o lixo', '🗑️'), S('Lavar a louça', '🍽️'), S('Regar as plantas', '🪴'), S('Arrumar a mesa', '🍴')] }
  ];
  const missionsFor = p => DEFAULTS.filter(m => (p.age || 6) >= m.ages[0] && (p.age || 6) <= m.ages[1]).concat((p.missions || []).map(m => Object.assign({ i: '⭐', custom: true }, m)));
  const progressOf = (p, m) => (p.journey && p.journey[m.id]) || { done: [], completed: 0 };

  function list(root) {
    const p = App.profile;
    const ms = missionsFor(p);
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--at:#fde9dc"><span class="ph-art"><img class="kid" src="${Char3D.src('teo', 'alegria')}" alt=""></span><div><h2 class="screen-title">Minha Jornada de Independência</h2><p class="screen-sub">Missões do dia a dia. Marque cada etapa quando fizer.</p></div></div>
      <div class="act-list" id="ml"></div>
      <p class="small muted" style="margin-top:14px">Responsáveis podem criar missões próprias na Área dos responsáveis → Personalizar.</p></section>`;
    const l = U.$('#ml', root);
    ms.forEach((m, k) => {
      const pr = progressOf(p, m), pct = Math.round(pr.done.length / m.steps.length * 100);
      const b = U.el(`<button class="act-card" style="--ac:#f7962c;--at:#fde9dc;--i:${k}"><span class="act-art"><span class="mission-ic">${m.i}</span></span><span class="act-body"><span class="act-title">${e(m.title)}</span><span class="act-desc">${m.steps.length} etapas${m.custom ? ' · criada pelo responsável' : ''}${pr.completed ? ` · concluída ${pr.completed}×` : ''}</span><span class="act-prog"><span class="bar"><i style="width:${pct}%"></i></span><span class="lbl">${pr.done.length}/${m.steps.length}</span></span></span><span class="act-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9.5 6.5 15 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('mission', { id: m.id }); };
      l.appendChild(b);
    });
    Narrator.say(['Minha jornada de independência. Escolha uma missão.']);
  }

  function mission(root, params) {
    const p = App.profile;
    const m = missionsFor(p).find(x => x.id === params.id);
    if (!m) return App.back();
    p.journey = p.journey || {};
    const pr = p.journey[m.id] = p.journey[m.id] || { done: [], completed: 0 };
    const start = Date.now();
    const draw = () => {
      const pct = Math.round(pr.done.length / m.steps.length * 100);
      root.innerHTML = `<section class="screen hub mission">
        <div class="page-head" style="--at:#fde9dc"><span class="ph-art"><span class="mission-ic">${m.i}</span></span><div><h2 class="screen-title">${e(m.title)}</h2><p class="screen-sub">Toque em cada etapa quando terminar.</p></div></div>
        <div class="level-bar"><div class="lb-top"><span>Progresso da missão</span><b>${pr.done.length}/${m.steps.length}</b></div><div class="lb-track"><i style="width:${Math.max(3, pct)}%"></i></div></div>
        <div class="mission-steps">${m.steps.map((s, k) => { const ok = pr.done.includes(k); return `<button class="m-step ${ok ? 'ok' : ''}" data-k="${k}" aria-pressed="${ok}"><span class="ms-n">${k + 1}</span><span class="ms-i">${s.i || '✅'}</span><span class="ms-t">${e(s.t)}</span><span class="ms-c">${ok ? '✓' : ''}</span></button>`; }).join('')}</div>
        <div class="f-actions"><button class="btn secondary" id="reset">Recomeçar</button></div></section>`;
      U.$$('.m-step', root).forEach(b => b.onclick = async () => {
        const k = +b.dataset.k;
        if (pr.done.includes(k)) pr.done = pr.done.filter(x => x !== k);
        else { pr.done.push(k); Audio.sfx('select'); Audio.speak(m.steps[k].t + '. Feito!'); }
        try { await DB.profiles.save(p); } catch (err) { console.error(err); }
        if (pr.done.length === m.steps.length) return finish();
        draw();
      });
      U.$('#reset', root).onclick = async () => { pr.done = []; await DB.profiles.save(p); draw(); };
    };
    async function finish() {
      pr.completed = (pr.completed || 0) + 1; pr.done = []; pr.last = Date.now();
      const res = await Engine.award(p, { moduleId: 13, activityId: 'missao-' + m.id, stars: 3, xp: 20, start, questions: m.steps.length, firstTry: m.steps.length });
      App.updateTopbar();
      App.go('reward', { result: Object.assign({ rate: 1, answered: m.steps.length, adaptMsg: null, moduleId: 13 }, res), module: 13, again: 'journey', againParams: {} }, { replace: true });
    }
    draw();
    Narrator.say([m.title + '. ' + m.steps.map((s, k) => `${k + 1}: ${s.t}`).join('. ')]);
  }

  return { list, mission, DEFAULTS, missionsFor };
})();
