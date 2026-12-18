/* =========================================================
   ui.js — componentes visuais reutilizáveis (novo visual)
   e as telas principais do menu inferior:
   Início, Atividades, Desafios, Progresso e Perfil.
   Não altera a lógica do jogo: só lê o perfil e as sessões.
   ========================================================= */
'use strict';

const UI = (() => {
  const e = U.esc;
  const IMG = 'assets/ui/';

  /* ---------- Ícones do menu inferior (traço arredondado) ---------- */
  const NAV_ICON = {
    inicio: '<path d="M4 11.2 12 4.5l8 6.7V19a1.6 1.6 0 0 1-1.6 1.6h-3.6v-5.4H9.2v5.4H5.6A1.6 1.6 0 0 1 4 19z"/>',
    atividades: '<path d="M7.6 7h8.8a4.6 4.6 0 0 1 4.5 3.7l.9 4.9a2.8 2.8 0 0 1-4.9 2.3L15 16H9l-1.9 1.9a2.8 2.8 0 0 1-4.9-2.3l.9-4.9A4.6 4.6 0 0 1 7.6 7z"/><path d="M8 10v3.6M6.2 11.8h3.6" class="nv-d"/><circle cx="15.6" cy="10.6" r=".9" class="nv-f"/><circle cx="17.4" cy="12.6" r=".9" class="nv-f"/>',
    progresso: '<rect x="4" y="12.5" width="3.8" height="7.5" rx="1.9"/><rect x="10.1" y="8.5" width="3.8" height="11.5" rx="1.9"/><rect x="16.2" y="4.5" width="3.8" height="15.5" rx="1.9"/>',
    perfil: '<circle cx="12" cy="8.2" r="4"/><path d="M4.5 20.2c.6-4 3.6-6.4 7.5-6.4s6.9 2.4 7.5 6.4"/>'
  };
  const TABS = [
    { id: 'inicio', label: 'Início', route: 'menu' },
    { id: 'atividades', label: 'Atividades', route: 'activities' },
    { id: 'progresso', label: 'Progresso', route: 'progress' },
    { id: 'perfil', label: 'Perfil', route: 'profile' }
  ];
  /* a qual aba cada tela pertence (para destacar no menu) */
  const TAB_OF = { menu: 'inicio', activities: 'atividades', challenges: 'atividades', module: 'atividades', characters: 'atividades', aac: 'atividades', stories: 'atividades', situations: 'atividades', journey: 'atividades', progress: 'progresso', achievements: 'progresso', profile: 'perfil', avatar: 'perfil', settings: 'perfil', wardrobe: 'perfil' };
  const ROOTS = ['menu', 'activities', 'progress', 'profile'];

  const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6.5 15 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Identidade de cada atividade ---------- */
  const ACT = {
    1: { color: '#f7962c', tint: '#fde9dc', art: { img: 'smile' } },
    2: { color: '#3d8ef8', tint: '#dcecfd', art: { img: 'people' } },
    3: { color: '#14a3c7', tint: '#d9f3f9', art: { kid: 'caio', emo: 'alegria' } },
    4: { color: '#e0607e', tint: '#fde3ea', art: { kid: 'jessye', emo: 'surpresa' } },
    5: { color: '#3aa356', tint: '#dcf3e2', art: { kid: 'lia', emo: 'calma' } },
    desafios: { color: '#3aa356', tint: '#dcf3e2', art: { img: 'target' } },
    conquistas: { color: '#7461f0', tint: '#ebe4fc', art: { img: 'trophy' } },
    prancha: { color: '#4f6df5', tint: '#e0e7fe', art: { kid: 'bia', emo: 'alegria' } },
    personagens: { color: '#9a5ae0', tint: '#efe4fb', art: { kid: 'teo', emo: 'alegria' } },
    6: { color: '#f08a3c', tint: '#fde6d6', art: { kid: 'teo', emo: 'calma' } },
    7: { color: '#7461f0', tint: '#ebe4fc', art: { kid: 'caio', emo: 'surpresa' } },
    8: { color: '#14a3c7', tint: '#d9f3f9', art: { kid: 'jessye', emo: 'calma' } },
    9: { color: '#3aa356', tint: '#dcf3e2', art: { kid: 'bia', emo: 'alegria' } },
    10: { color: '#e0607e', tint: '#fde3ea', art: { kid: 'lia', emo: 'surpresa' } },
    11: { color: '#9a5ae0', tint: '#efe4fb', art: { kid: 'jessye', emo: 'alegria' } },
    12: { color: '#3d8ef8', tint: '#dcecfd', art: { kid: 'caio', emo: 'surpresa' } },
    13: { color: '#f7962c', tint: '#fde9dc', art: { kid: 'teo', emo: 'alegria' } },
    calma: { color: '#3aa38c', tint: '#d9f3ec', art: { kid: 'lia', emo: 'calma' } },
    realm: { color: '#3a9b6a', tint: '#dcf1e4', art: { kid: 'jessye', emo: 'orgulho' } },
    agenda: { color: '#4a7fd4', tint: '#dde9fb', art: { kid: 'teo', emo: 'calma' } },
    mystories: { color: '#4a7fd4', tint: '#dde9fb', art: { kid: 'jessye', emo: 'alegria' } },
    vmodel: { color: '#d04f7a', tint: '#fbe1ea', art: { kid: 'caio', emo: 'alegria' } },
    diario: { color: '#d4724a', tint: '#fbe5d9', art: { kid: 'bia', emo: 'alegria' } }
  };
  function art(a) {
    if (a.img) return `<img src="${IMG}${a.img}.webp" alt="" draggable="false">`;
    return `<img class="kid" src="${Char3D.src(a.kid, a.emo)}" alt="" draggable="false">`;
  }
  const img = n => `<img class="ui-ic" src="${IMG}${n}.webp?v=2" alt="" draggable="false">`;

  /** Card de atividade (imagem + nome + descrição + progresso + seta). */
  function activityCard(o, i = 0) {
    const s = ACT[o.key] || ACT[1];
    const pct = Math.max(0, Math.min(100, o.pct || 0));
    const b = U.el(`<button class="act-card" style="--ac:${s.color};--at:${s.tint};--i:${i}" aria-label="${e(o.title)}. ${e(o.desc)}">
      <span class="act-art" aria-hidden="true">${art(s.art)}</span>
      <span class="act-body">
        <span class="act-title">${e(o.title)}</span>
        <span class="act-desc">${e(o.desc)}</span>
        ${o.progress !== false ? `<span class="act-prog"><span class="bar"><i style="width:${pct}%"></i></span><span class="lbl">${e(o.label || '')}</span></span>` : ''}
      </span>
      <span class="act-go" aria-hidden="true">${chevron}</span></button>`);
    b.onclick = () => { Audio.sfx('tap'); o.go(); };
    return b;
  }

  /** Três cards de progresso: nível, estrelas e medalhas + barra até o próximo nível. */
  function stats(p, opts = {}) {
    const lvl = Engine.playerLevel(p.xp), inLvl = Engine.xpInLevel(p.xp);
    return `<div class="stat-cards" role="group" aria-label="Seu progresso">
        <div class="stat-card lvl"><span class="sc-ic">${img('rocket')}</span><span class="sc-txt"><span class="sc-l">Nível</span><b>${lvl}</b></span></div>
        <div class="stat-card stars"><span class="sc-ic">${img('star')}</span><span class="sc-txt"><span class="sc-l">Estrelas</span><b>${p.stars || 0}</b></span></div>
        <div class="stat-card medals"><span class="sc-ic">${img('medal')}</span><span class="sc-txt"><span class="sc-l">Medalhas</span><b>${(p.medals || []).length}</b></span></div>
      </div>
      ${opts.bar === false ? '' : `<div class="level-bar" aria-label="Faltam ${100 - inLvl} pontos para o nível ${lvl + 1}">
        <div class="lb-top"><span>Rumo ao nível ${lvl + 1}</span><b>${inLvl}/100</b></div>
        <div class="lb-track"><i style="width:${Math.max(4, inLvl)}%"></i></div>
      </div>`}`;
  }

  /** Título de seção com ícone 3D. */
  const sectionTitle = (text, icon) => `<h3 class="sec-title">${icon ? img(icon) : ''}<span>${e(text)}</span></h3>`;

  /** Linha de menu (perfil, ferramentas). */
  function row(o) {
    const b = U.el(`<button class="menu-row" style="--ac:${o.color || '#4f6df5'}"><span class="mr-ic">${o.icon}</span><span class="mr-txt"><b>${e(o.title)}</b>${o.desc ? `<span>${e(o.desc)}</span>` : ''}</span><span class="act-go" aria-hidden="true">${chevron}</span></button>`);
    b.onclick = () => { Audio.sfx('tap'); o.go(); };
    return b;
  }

  /* ---------- Menu inferior ---------- */
  function initNav() {
    const nav = U.$('#bottomnav');
    nav.innerHTML = TABS.map(t => `<button class="nav-btn" data-tab="${t.id}" aria-label="${t.label}"><span class="nav-pill"><svg viewBox="0 0 24 24" aria-hidden="true">${NAV_ICON[t.id]}</svg></span><span class="nav-l">${t.label}</span></button>`).join('');
    nav.querySelectorAll('.nav-btn').forEach(b => b.onclick = () => {
      const t = TABS.find(x => x.id === b.dataset.tab);
      const cur = App.stack[App.stack.length - 1];
      if (cur && cur.name === t.route) return;
      Audio.sfx('tap');
      if (t.route === 'menu') App.go('menu', {}, { reset: true });
      else { App.stack = [{ name: 'menu', params: {} }]; App.go(t.route); }
    });
  }
  function updateNav(screen) {
    const tab = TAB_OF[screen];
    const show = !!tab && !!App.profile;
    document.body.classList.toggle('has-nav', show);
    U.$('#bottomnav').classList.toggle('hidden', !show);
    U.$('#bottomnav').querySelectorAll('.nav-btn').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  /* ---------- Dados ---------- */
  /** true se o usuário já saiu desta tela enquanto os dados carregavam */
  const stale = cur => App.stack[App.stack.length - 1] !== cur;
  async function sessionsOf(p) {
    try { return (await DB.sessions.byProfile(p.id)).filter(s => s.completed); } catch (err) { return []; }
  }
  const GOAL = 5;   // rodadas para completar a barra de cada atividade
  const progLabel = n => n === 0 ? 'Ainda não começou' : n === 1 ? '1 rodada feita' : `${n} rodadas feitas`;

  function bannerMsg(p) {
    const name = e(p.avatar.charName || p.name);
    const stars = p.stars || 0;
    const opts = p.level === 4
      ? ['{Pronto|Pronta} para mais um desafio?', 'Bora praticar um pouco hoje?', `Você já tem ${stars} estrelas. Vamos continuar?`]
      : stars === 0
        ? ['Vamos aprender e nos divertir hoje?', 'Que tal começar pelas emoções?']
        : ['Vamos aprender e nos divertir hoje?', `Você já tem ${stars} estrelas. Vamos buscar mais?`, 'Que bom ver você de novo!'];
    const msg = opts[new Date().getDate() % opts.length];
    return { title: `Olá, ${name}!`, msg: e(msg) };
  }

  /* ======================= TELAS ======================= */

  /* ---------- Início ---------- */
  async function home(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const sess = await sessionsOf(p);
    if (stale(cur)) return;
    const n = m => sess.filter(s => s.module === m).length;
    const DES = [7, 9, 10, 4, 5];
    const nd = DES.reduce((a, m) => a + n(m), 0);
    const b = bannerMsg(p);
    root.innerHTML = `<section class="screen home">
      <div class="hello-banner">
        <div class="hb-text"><h2>${b.title}<span class="hb-spark" aria-hidden="true"><i></i><i></i><i></i></span></h2><p>${b.msg}</p></div>
        ${Wardrobe.look(p) ? `<div class="hb-look">${Wardrobe.look(p, { label: 'Seu personagem' })}</div>` : `<img class="hb-char" src="${IMG}banner-teo.webp?v=3" alt="Téo sorrindo" draggable="false">`}
      </div>
      ${stats(p)}
      ${typeof Assess !== 'undefined' && !p.assessSkip && (Assess.draftOf(p) || !Assess.history(p).length) ? `<div class="card" id="disc" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:14px;border-left:5px solid #5b7cfa">
        <span style="font-size:40px" aria-hidden="true">🧭</span><span style="flex:1;min-width:200px"><b>${Assess.draftOf(p) ? 'Vamos continuar a descoberta?' : 'Brincadeira de descoberta'}</b><br><span class="small muted">Perguntas rápidas para o jogo conhecer você e ajustar os desafios.</span></span>
        <span class="row" style="gap:8px"><button class="btn accent small" id="disc-go">${Assess.draftOf(p) ? 'Continuar' : 'Começar'}</button>${Assess.draftOf(p) ? '' : '<button class="btn secondary small" id="disc-no">Agora não</button>'}</span></div>` : ''}
      <button class="feature-card" id="feat" aria-label="Histórias e Momentos: você escolhe o que acontece">
        <span class="fc-imgs" aria-hidden="true"><img src="${Char3D.src('jessye', 'alegria')}" alt=""><img src="${Char3D.src('caio', 'surpresa')}" alt=""></span>
        <span class="fc-body"><span class="fc-tag">Destaque</span><b>Histórias e Momentos</b><span>${p.level === 4 ? 'Situações reais. Você decide o que fazer.' : 'Histórias em que você escolhe o que acontece.'}</span></span>
        <span class="act-go" aria-hidden="true">${chevron}</span></button>
      ${sectionTitle('O que vamos fazer hoje?', 'controller')}
      <div class="act-list" id="acts"></div>
      ${sectionTitle('Explorar mais')}
      <div class="act-list" id="more"></div>
    </section>`;
    U.$('#feat', root).onclick = () => { Audio.sfx('tap'); App.go('stories'); };
    const dg = U.$('#disc-go', root); if (dg) dg.onclick = () => { Audio.sfx('tap'); App.go('assess'); };
    const dn = U.$('#disc-no', root); if (dn) dn.onclick = async () => { p.assessSkip = true; try { await DB.profiles.save(p); } catch (err) { } U.$('#disc', root).remove(); };
    const list = U.$('#acts', root);
    const medalsTotal = Content.MEDALS.length, medals = (p.medals || []).length;
    [
      { key: 1, title: 'Reconhecer emoções', desc: 'Aprenda a identificar e expressar emoções.', pct: n(1) / GOAL * 100, label: progLabel(n(1)), go: () => App.go('module', { id: 1 }) },
      { key: 2, title: 'Situações do dia a dia', desc: 'Veja como agir em diferentes situações.', pct: n(2) / GOAL * 100, label: progLabel(n(2)), go: () => App.go('module', { id: 2 }) },
      { key: 'desafios', title: 'Desafios', desc: 'Coloque seus conhecimentos em prática.', pct: nd / (GOAL * DES.length) * 100, label: progLabel(nd), go: () => App.go('challenges') },
      { key: 'conquistas', title: 'Minhas conquistas', desc: 'Acompanhe seu progresso, estrelas e medalhas.', pct: medals / medalsTotal * 100, label: `${medals} de ${medalsTotal} medalhas`, go: () => App.go('achievements') }
    ].forEach((o, i) => list.appendChild(activityCard(o, i)));
    const more = U.$('#more', root);
    const sd = (p.situationsDone || []).length, jd = Object.values(p.journey || {}).reduce((a, j) => a + (j.completed || 0), 0);
    [
      { key: 12, title: 'Vivendo Situações', desc: 'Entre na cena e escolha como agir.', pct: sd / 7 * 100, label: sd ? `${sd} ${sd === 1 ? 'situação vivida' : 'situações vividas'}` : 'Ainda não começou', go: () => App.go('situations') },
      { key: 13, title: 'Minha Jornada', desc: 'Missões de independência para o dia a dia.', pct: Math.min(100, jd * 20), label: jd ? `${jd} ${jd === 1 ? 'missão concluída' : 'missões concluídas'}` : 'Ainda não começou', go: () => App.go('journey') },
      ...(typeof VideoModel !== 'undefined' && VideoModel.count(p) ? [{ key: 'vmodel', title: 'Veja e faça', desc: 'Assista como os amigos fazem e depois faça você.', progress: false, go: () => App.go('vmodel') }] : []),
      { key: 'mystories', title: 'Minhas histórias', desc: 'Histórias com fotos dos seus lugares. Crie as suas!', progress: false, go: () => App.go('mystories') },
      { key: 'realm', title: 'Missões da semana', desc: 'Desafios para fazer em casa e na escola.', progress: false, go: () => App.go('realm') },
      { key: 'agenda', title: 'Minha agenda', desc: 'Veja o que é agora e o que vem depois.', progress: false, go: () => App.go('agenda') },
      { key: 'diario', title: 'Diário de emoções', desc: 'Conte como você está se sentindo agora.', progress: false, go: () => App.go('diary') },
      { key: 'calma', title: 'Meu espaço de tranquilidade', desc: 'Um lugar calmo para respirar e descansar.', progress: false, go: () => App.go('calm') }
    ].forEach((o, i) => more.appendChild(activityCard(o, i + 4)));
    if (typeof Agenda !== 'undefined') Agenda.summary(App.profile.id).then(t => { const c = [...more.querySelectorAll('.act-card')].find(b => /Minha agenda/.test(b.textContent)); if (t && c) { c.querySelector('.act-desc').textContent = t; c.setAttribute('aria-label', 'Minha agenda. ' + t); } }).catch(() => {});
    const greet = Narrator.line('menuGreet', { name: Narrator.playerName(p) });
    Audio.setLast(greet);
    if (!App._greeted) { App._greeted = true; Audio.speak(greet); }
  }

  /* ---------- Atividades (todas) ---------- */
  async function activities(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const sess = await sessionsOf(p);
    if (stale(cur)) return;
    const n = m => sess.filter(s => s.module === m).length;
    root.innerHTML = `<section class="screen hub">
      <h2 class="screen-title">Atividades</h2>
      <p class="screen-sub">Escolha uma atividade para jogar.</p>
      ${sectionTitle('Aprender')}
      <div class="act-list" id="mods"></div>
      ${sectionTitle('Histórias e situações')}
      <div class="act-list" id="hist"></div>
      ${sectionTitle('Para usar quando quiser')}
      <div class="act-list" id="tools"></div>
    </section>`;
    const mods = U.$('#mods', root), card = (m, i) => activityCard({ key: m.id, title: m.title, desc: m.desc, pct: n(m.id) / GOAL * 100, label: progLabel(n(m.id)), go: () => App.go('module', { id: m.id }) }, i);
    [1, 2, 3, 6, 7, 8, 9, 10].map(id => Content.MODULES.find(m => m.id === id)).forEach((m, i) => mods.appendChild(card(m, i)));
    const hist = U.$('#hist', root);
    hist.appendChild(activityCard({ key: 11, title: 'Histórias e Momentos', desc: 'Histórias sociais em que você escolhe o que acontece.', pct: (p.storiesDone || []).length / 8 * 100, label: progLabel((p.storiesDone || []).length).replace('rodada', 'história'), go: () => App.go('stories') }, 0));
    hist.appendChild(activityCard({ key: 12, title: 'Vivendo Situações', desc: 'Entre na cena e escolha como agir.', pct: (p.situationsDone || []).length / 7 * 100, label: progLabel((p.situationsDone || []).length).replace('rodada', 'situação'), go: () => App.go('situations') }, 1));
    [4, 5].forEach((id, i) => hist.appendChild(card(Content.MODULES.find(m => m.id === id), i + 2)));
    const tools = U.$('#tools', root);
    tools.appendChild(activityCard({ key: 13, title: 'Minha Jornada de Independência', desc: 'Missões com etapas para o dia a dia.', progress: false, go: () => App.go('journey') }, 0));
    tools.appendChild(activityCard({ key: 'calma', title: 'Meu espaço de tranquilidade', desc: 'Respirar, descansar e pedir pausa ou ajuda.', progress: false, go: () => App.go('calm') }, 1));
    tools.appendChild(activityCard({ key: 'prancha', title: 'Prancha de comunicação', desc: 'Monte frases com figuras e ouça em voz alta.', progress: false, go: () => App.go('aac') }, 2));
    tools.appendChild(activityCard({ key: 'personagens', title: 'Personagens', desc: 'Conheça os amigos e as emoções de cada um.', progress: false, go: () => App.go('characters') }, 3));
    Audio.setLast('Escolha uma atividade para jogar.');
  }

  /* ---------- Desafios (comunicação, histórias e lugares) ---------- */
  async function challenges(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const sess = await sessionsOf(p);
    if (stale(cur)) return;
    const n = m => sess.filter(s => s.module === m).length;
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--ac:${ACT.desafios.color};--at:${ACT.desafios.tint}"><span class="ph-art">${img('target')}</span><div><h2 class="screen-title">Desafios</h2><p class="screen-sub">Coloque seus conhecimentos em prática.</p></div></div>
      <div class="act-list" id="mods"></div></section>`;
    const mods = U.$('#mods', root);
    [7, 9, 10, 4, 5].map(id => Content.MODULES.find(m => m.id === id)).forEach((m, i) => mods.appendChild(activityCard({ key: m.id, title: m.title, desc: m.desc, pct: n(m.id) / GOAL * 100, label: progLabel(n(m.id)), go: () => App.go('module', { id: m.id }) }, i)));
    Narrator.say(['Desafios. Escolha uma atividade.']);
  }

  /* ---------- Progresso ---------- */
  async function progress(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const st = await Engine.statsFor(p);
    if (stale(cur)) return;
    root.innerHTML = `<section class="screen hub">
      <h2 class="screen-title">Meu progresso</h2>
      <p class="screen-sub">Veja tudo o que você já conquistou.</p>
      ${stats(p)}
      ${sectionTitle('Por atividade')}
      <div class="card prog-list">
        ${Content.MODULES.concat(Content2.SYSTEMS).map(m => { const k = st.byModule[m.id] || 0; const s = ACT[m.id] || ACT[1]; return `<div class="prog-row" style="--ac:${s.color};--at:${s.tint}"><span class="pr-art">${art(s.art)}</span><div class="pr-body"><div class="pr-top"><b>${e(m.title)}</b><span>${k} ${k === 1 ? 'rodada' : 'rodadas'}</span></div><div class="lb-track"><i style="width:${Math.max(k ? 6 : 0, Math.min(100, k / GOAL * 100))}%"></i></div></div></div>`; }).join('')}
      </div>
      <div class="mini-kpis"><div class="card"><b>${st.rounds}</b><span>atividades concluídas</span></div><div class="card"><b>${st.places}</b><span>lugares visitados</span></div><div class="card"><b>${p.xp || 0}</b><span>pontos de experiência</span></div></div>
      <div class="act-list" id="more"></div>
    </section>`;
    U.$('#more', root).appendChild(activityCard({ key: 'conquistas', title: 'Minhas conquistas', desc: 'Medalhas e prêmios que você liberou.', progress: false, go: () => App.go('achievements') }));
    Narrator.say([Narrator.line('achievements', { stars: p.stars || 0, medals: (p.medals || []).length })]);
  }

  /* ---------- Perfil ---------- */
  function profile(root) {
    const p = App.profile;
    const band = ['', '1 a 4 anos', '5 a 8 anos', '9 a 12 anos', '13 a 17 anos'][p.level] || '';
    root.innerHTML = `<section class="screen hub">
      <div class="profile-hero">
        <div class="ph-avatar">${Wardrobe.photo(p, { headOnly: true, title: p.name })}</div>
        <div><h2>${e(p.avatar.charName || p.name)}</h2><p>${e(p.name)}${p.age ? ` · ${p.age} anos` : ''}</p><span class="chip-lvl">Faixa: ${band}</span></div>
      </div>
      ${Wardrobe.look(p) ? `<div class="card my-look">${Wardrobe.look(p)}<div><b>Meu visual: ${e(Wardrobe.current(p).name)}</b><p class="small muted">Troque de roupa ou volte ao visual original na Loja das Conquistas.</p></div></div>` : ''}
      <div class="menu-list" id="rows"></div>
    </section>`;
    const rows = U.$('#rows', root);
    const ic = (name, color) => Icons.badge(name, color);
    [
      { icon: ic('avatar', '#9a5ae0'), color: '#9a5ae0', title: 'Meu personagem', desc: 'Escolha quem vai ser você no jogo.', go: () => App.go('avatar') },
      { icon: `<span class="ic-badge" style="--bc:#7461f0"><img src="assets/ui/trophy.webp" alt="" style="width:70%"></span>`, color: '#7461f0', title: 'Loja das Conquistas', desc: `Roupas e acessórios. Você tem ${Wardrobe.balance(p)} estrelas para usar.`, go: () => App.go('wardrobe') },
      { icon: ic('settings', '#3d8ef8'), color: '#3d8ef8', title: 'Configurações', desc: 'Sons, voz, animações e letras.', go: () => App.openSettings() },
      { icon: ic('personagens', '#f7962c'), color: '#f7962c', title: 'Trocar de jogador', desc: 'Voltar para a lista de jogadores.', go: () => App.go('profiles', {}, { reset: true }) },
      { icon: ic('pais', '#3aa356'), color: '#3aa356', title: 'Área dos responsáveis', desc: 'Relatórios e ajustes (com senha).', go: () => Parent.open() }
    ].forEach(o => rows.appendChild(row(o)));
    Audio.setLast('Seu perfil.');
  }

  return { initNav, updateNav, ROOTS, TAB_OF, activityCard, stats, sectionTitle, row, art, img, ACT, home, activities, challenges, progress, profile };
})();
