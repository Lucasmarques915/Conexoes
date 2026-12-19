/* =========================================================
   screens.js — telas do jogador
   Cada tela recebe (root, params) e desenha seu conteúdo.
   ========================================================= */
'use strict';

const Screens = (() => {
  const e = U.esc;

  /* ---------- Tela inicial ---------- */
  function splash(root) {
    root.innerHTML = `<section class="screen splash">
      <div class="hello-banner splash-banner">
        <div class="hb-text"><h1>Conexões</h1><p>Desenvolvendo Habilidades<br>No seu ritmo.</p></div>
        <img class="hb-char" src="assets/ui/banner-teo.webp?v=3" alt="Téo sorrindo" draggable="false">
      </div>
      <p class="splash-desc">Descubra emoções, converse, faça amigos e explore novos lugares!</p>
      <div class="splash-friends">
        ${[['bia', 'alegria'], ['caio', 'alegria'], ['jessye', 'alegria'], ['lia', 'alegria']].map(([k, em]) => `<div class="friend">${Char3D.html(k, em, { sound: false, mode: 'head' })}</div>`).join('')}
      </div>
      <div class="splash-actions">
        <button class="btn accent big" id="go-play">${Icons.get('play')} Começar</button>
        <button class="btn secondary" id="go-parent">${Icons.get('pais')} Área dos responsáveis</button>
        <button class="btn secondary" id="go-pro">👩‍⚕️ Área do profissional</button>
      </div>
      ${DB.isMemoryMode() ? '<p class="note" style="margin-top:20px">Atenção: este navegador não permite salvar dados. O progresso será perdido ao fechar.</p>' : ''}
    </section>`;
    Audio.setLast(Narrator.line('splash', { band: 'crianca' }));
    U.$('#go-play', root).onclick = () => { Audio.sfx('tap'); App.go('profiles'); };
    U.$('#go-parent', root).onclick = () => Parent.open();
    U.$('#go-pro', root).onclick = () => Parent.openPro();
  }

  /* ---------- Seleção de perfil ---------- */
  async function profiles(root) {
    let list = [];
    try { list = (await DB.profiles.all()).filter(p => !p.arquivado); } catch (err) { U.toast('Erro ao carregar perfis.', 'err'); }   // arquivado = só anotações do profissional
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Quem vai jogar?</h2>
      <p class="screen-sub">Toque no seu personagem.</p>
      <div class="grid grid-4" id="plist"></div>
    </section>`;
    const grid = U.$('#plist', root);
    list.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0)).forEach(p => {
      const b = U.el(`<button class="profile-card" aria-label="Jogar como ${e(p.name)}">
        <div class="avatar-wrap">${Wardrobe.photo(Wardrobe.ensure(p))}</div>
        <div class="pname">${e(p.name)}</div><div class="muted small"><img class="star-ic" src="assets/ui/star.webp?v=2" alt=""> ${p.stars || 0} · Nível ${p.level}</div></button>`);
      b.onclick = async () => { Audio.sfx('tap'); await App.setProfile(p); App.go('menu', {}, { reset: true }); };
      grid.appendChild(b);
    });
    const add = U.el(`<button class="profile-card add"><span class="plus">＋</span>Novo jogador</button>`);
    add.onclick = () => App.go('newProfile');
    grid.appendChild(add);
    Audio.setLast(Narrator.line('chooseProfile'));
  }

  /* ---------- Cadastro / edição de perfil ---------- */
  function profileForm(root, params = {}) {
    const p = params.profile || null;
    let level = p ? p.level : 2;
    root.innerHTML = `<section class="screen" style="max-width:640px;margin:0 auto">
      <h2 class="screen-title">${p ? 'Editar jogador' : 'Novo jogador'}</h2>
      <p class="screen-sub">${p ? 'Atualize os dados do perfil.' : 'Peça ajuda a um adulto para preencher.'}</p>
      <form class="card" id="pform" novalidate>
        <div class="field"><label for="f-name">Nome ou apelido</label>
          <input id="f-name" maxlength="30" autocomplete="off" value="${p ? e(p.name) : ''}" placeholder="Ex.: Pedro">
          <span class="error" id="err-name"></span></div>
        <div class="field"><label for="f-age">Idade</label>
          <input id="f-age" type="number" inputmode="numeric" min="1" max="17" value="${p ? p.age : ''}" placeholder="1 a 17">
          <span class="error" id="err-age"></span></div>
        <div class="field"><label>Como as frases falam com o jogador</label>
          <span class="hint">Ex.: "Você está preparado?" ou "Você está preparada?". Segue o personagem escolhido, ou fica fixo.</span>
          <div class="seg" id="fgen">${Object.entries(Gender.MODES).map(([v, l]) => `<button type="button" data-g="${v}">${v === 'auto' ? 'Pelo personagem' : l}</button>`).join('')}</div></div>
        ${p ? '' : `<p class="note small">Não é preciso escolher nível: depois de salvar começa uma brincadeira de descoberta, e o jogo ajusta sozinho a dificuldade de cada habilidade.</p>`}
        <div class="field"><label>Como prefere participar</label>
          ${Object.entries(Personal.LEARN).map(([k, l]) => `<label class="chk"><input type="checkbox" data-l="${k}"> ${l}</label>`).join('')}
          <span class="hint">Nenhuma atividade exige fala: dá para responder tocando em imagens, símbolos ou texto.</span></div>
        <div class="row"><button type="button" class="btn secondary" id="cancel">Cancelar</button><span class="spacer"></span>
          <button type="submit" class="btn success">${p ? 'Salvar' : 'Continuar ➜'}</button></div>
      </form></section>`;
    // nível e dificuldade não são escolhidos no cadastro: vêm da idade e da avaliação inicial
    // (o profissional pode ajustar na área dos responsáveis, aba 📈 Níveis)
    const drawLevels = () => { };
    let diff = p ? Personal.difficulty(p) : 2;
    let learn = p && p.learn ? p.learn.slice() : ['imagens', 'texto', 'audio'];
    let gen = p && (p.gender === 'm' || p.gender === 'f') ? p.gender : 'auto';
    const drawGen = () => U.$$('#fgen button', root).forEach(b => { b.classList.toggle('active', b.dataset.g === gen); b.setAttribute('aria-pressed', b.dataset.g === gen); });
    U.$$('#fgen button', root).forEach(b => b.onclick = () => { gen = b.dataset.g; drawGen(); });
    drawGen();
    const drawExtra = () => {
      U.$$('input[data-l]', root).forEach(c => { c.checked = learn.includes(c.dataset.l); });
    };
    U.$$('input[data-l]', root).forEach(c => c.onchange = () => { learn = U.$$('input[data-l]', root).filter(x => x.checked).map(x => x.dataset.l); });
    drawExtra();
    U.$('#f-age', root).addEventListener('change', ev => { const a = parseInt(ev.target.value, 10); if (a >= 1 && a <= 17 && p) { if (p.levelAuto !== false) level = Content.levelForAge(a); return; }
      if (a >= 1 && a <= 17) { level = Content.levelForAge(a); diff = Personal.defaultDifficulty(a); learn = a <= 5 ? ['imagens', 'audio'] : ['imagens', 'texto', 'audio']; drawLevels(); drawExtra(); } });
    U.$('#cancel', root).onclick = () => App.back();
    U.$('#pform', root).onsubmit = async ev => {
      ev.preventDefault();
      const name = U.$('#f-name', root).value.trim();
      const age = parseInt(U.$('#f-age', root).value, 10);
      let ok = true;
      U.$('#err-name', root).textContent = ''; U.$('#err-age', root).textContent = '';
      if (!name || name.length < 1 || name.length > 30) { U.$('#err-name', root).textContent = 'Digite um nome ou apelido (até 30 letras).'; ok = false; }
      if (!Number.isInteger(age) || age < 1 || age > 17) { U.$('#err-age', root).textContent = 'Digite uma idade entre 1 e 17 anos.'; ok = false; }
      if (!ok) return;
      try {
        if (p) {
          Object.assign(p, { name, age, level, learn, gender: gen });
          await DB.profiles.save(p);
          if (App.profile && App.profile.id === p.id) await App.setProfile(p);
          U.toast('Perfil atualizado.', 'ok');
          App.back();
        } else {
          const np = {
            name, age, level, avatar: Object.assign({}, Avatar.DEFAULT, { kid: U.pick(Char3D.KIDS) }), startDate: Date.now(),
            prefs: App.defaultPrefs(level), xp: 0, stars: 0, medals: [], adapt: {}, lastActive: Date.now(),
            difficulty: diff, learn, duration: age <= 3 ? 'curta' : 'media', autoAdapt: true, gender: gen
          };
          np.level = Content.levelForAge(age); np.prefs = App.defaultPrefs(np.level);
          np.difficulty = Personal.defaultDifficulty(age);
          np.id = await DB.profiles.save(np);
          await App.setProfile(np);
          // avaliação inicial automática, direto na primeira pergunta; depois, a escolha do avatar
          App.go('assess', { restart: true, kind: 'inicial', auto: true, then: 'avatar', thenParams: { isNew: true } }, { replace: true });
        }
      } catch (err) { console.error(err); U.toast('Não foi possível salvar o perfil.', 'err'); }
    };
    U.$('#f-name', root).focus();
  }

  /* ---------- Editor de avatar ---------- */
  function avatar(root, params = {}) {
    const p = App.profile;
    const a = Object.assign({}, Avatar.DEFAULT, p.avatar);
    let cat = 0;
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">${params.isNew ? 'Crie seu personagem' : 'Meu personagem'}</h2>
      <p class="screen-sub">Escolha quem vai ser você no jogo. Tudo é salvo automaticamente.</p>
      <div class="avatar-editor">
        <div class="avatar-preview card">
          <div class="big-avatar" id="prev"></div>
          <div class="chips av-emos" id="av-emos" aria-label="Ver as expressões"></div>
          <div class="field" style="margin-top:14px"><label for="av-name">Nome do personagem</label>
            <input id="av-name" maxlength="30" value="${e(a.charName || p.name)}"></div>
          <button class="btn success block" id="done">Pronto! ✓</button>
        </div>
        <div class="card"><div class="tabs" role="tablist" id="tabs"></div><div class="swatches" id="sw"></div></div>
      </div></section>`;
    const prev = U.$('#prev', root), tabs = U.$('#tabs', root), sw = U.$('#sw', root);
    const save = async () => { p.avatar = Object.assign({}, a); try { await DB.profiles.save(p); App.updateTopbar(); } catch (err) { U.toast('Não foi possível salvar o avatar.', 'err'); } };
    if (!a.kid) a.kid = 'desenho';
    if (({ duda: 1, davi: 1 })[a.kid]) a.kid = ({ duda: 'lia', davi: 'teo' })[a.kid];                 // perfis antigos continuam com o desenho que já tinham
    let showEmo = 'alegria';
    const KID_CAT = { key: 'kid', label: 'Personagem' };
    const draw = () => {
      const isKid = a.kid !== 'desenho';
      const cats = isKid ? [KID_CAT] : [KID_CAT].concat(Avatar.CATEGORIES);
      if (cat >= cats.length) cat = 0;
      const key3d = JSON.stringify(a) + showEmo;
      if (prev.dataset.k !== key3d) {
        prev.dataset.k = key3d;
        prev.innerHTML = Char3D.html(Avatar.to3D(a), isKid ? showEmo : (a.expression || 'alegria'), { controls: true, label: 'Seu personagem' });
      }
      const emoRow = U.$('#av-emos', root);
      emoRow.innerHTML = isKid ? Content.EMOTIONS.filter(x => Char3D.has(x.id)).map(x => `<button class="chip-btn ${x.id === showEmo ? 'active' : ''}" data-emo="${x.id}">${e(x.label)}</button>`).join('') : '';
      emoRow.querySelectorAll('.chip-btn').forEach(b => b.onclick = () => {
        showEmo = b.dataset.emo; prev.dataset.k = JSON.stringify(a) + showEmo;
        emoRow.querySelectorAll('.chip-btn').forEach(x => x.classList.toggle('active', x === b));
        Char3D.play(prev, showEmo);
      });
      tabs.innerHTML = '';
      cats.forEach((c, i) => {
        const t = U.el(`<button class="tab ${i === cat ? 'active' : ''}" role="tab" aria-selected="${i === cat}">${e(c.label)}</button>`);
        t.onclick = () => { cat = i; draw(); Audio.sfx('tap'); };
        tabs.appendChild(t);
      });
      const c = cats[cat];
      sw.innerHTML = '';
      sw.classList.toggle('kids', c.key === 'kid');
      if (c.key === 'kid') {
        Char3D.KIDS.concat('desenho').forEach(k => {
          const label = k === 'desenho' ? 'Meu desenho' : Char3D.names(k);
          const visual = k === 'desenho' ? Avatar.render(a, { forceDrawing: true }) : `<span class="kid-thumb"><img src="${Char3D.src(k, 'alegria')}" alt="" draggable="false"></span>`;
          const b = U.el(`<button class="swatch kid-sw ${a.kid === k ? 'selected' : ''}" aria-pressed="${a.kid === k}" aria-label="${e(label)}">${visual}<span>${e(label)}</span></button>`);
          b.onclick = () => { a.kid = k; showEmo = 'alegria'; if (k !== 'desenho') Char3D.preload(k); Audio.sfx('select'); draw(); save(); };
          sw.appendChild(b);
        });
        return;
      }
      c.items.forEach(it => {
        const unlocked = Avatar.isUnlocked(it, p.stars || 0, App.unlockAll);
        let visual;
        if (c.kind === 'color') visual = `<span class="dot" style="background:${it.value}"></span>`;
        else visual = Avatar.render(Object.assign({}, a, { [c.key]: it.id }), Object.assign({ forceDrawing: true }, c.key === 'expression' ? { expression: it.id } : {}));
        const b = U.el(`<button class="swatch ${a[c.key] === it.id ? 'selected' : ''} ${unlocked ? '' : 'locked'}" aria-pressed="${a[c.key] === it.id}" aria-label="${e(it.label)}${unlocked ? '' : ' (bloqueado)'}">
          ${unlocked ? '' : '<span class="lock">🔒</span>'}${visual}<span>${e(it.label)}</span></button>`);
        b.onclick = () => {
          if (!unlocked) { U.toast(`Junte ${it.unlockAt} estrelas para liberar! Você tem ${p.stars || 0}.`); Audio.speak(`Junte ${it.unlockAt} estrelas para liberar.`); return; }
          a[c.key] = it.id;
          Audio.sfx('select'); draw(); save();
        };
        sw.appendChild(b);
      });
    };
    draw();
    U.$('#av-name', root).addEventListener('input', ev => { a.charName = ev.target.value.trim().slice(0, 30); save(); });
    U.$('#done', root).onclick = async () => { await save(); Audio.sfx('reward'); App.go('menu', {}, { replace: params.isNew }); if (params.isNew) U.toast(`Bem-{vindo|vinda}, ${p.name}!`, 'ok'); };
    if (params.isNew) Narrator.say([Narrator.line('avatar')]); else Audio.setLast(Narrator.line('avatar'));
  }

  /* ---------- Introdução do módulo ---------- */
  function module(root, params) {
    const m = Content.MODULES.find(x => x.id === params.id);
    if (!m) return App.go('menu');
    if (m.id === 5) return places(root, m);
    const extra = m.id === 1
      ? `<div class="card" style="margin-top:16px"><h3>Conheça as emoções</h3><p class="muted small">Toque em um rosto para ouvir o nome da emoção.</p><div class="grid grid-4" id="emos"></div></div>`
      : m.id === 3 ? `<button class="btn secondary block" id="to-aac" style="margin-top:14px">${Icons.get('prancha')} Abrir a prancha de comunicação</button>` : '';
    root.innerHTML = `<section class="screen activity">
      <div class="card intro-card" style="--ac:${UI.ACT[m.id].color};--at:${UI.ACT[m.id].tint}">
        <div class="intro-art3d" aria-hidden="true">${UI.art(UI.ACT[m.id].art)}</div>
        <h2 class="screen-title">${e(m.title)}</h2>
        <p class="muted">${e(m.desc)}</p>
        <button class="btn accent big" id="start">${Icons.get('play')} Começar atividade</button>
      </div>${extra}</section>`;
    U.$('#start', root).onclick = () => { Audio.sfx('tap'); App.go('activity', { module: m.id }); };
    // modo automático: o jogo escolhe o nível sozinho (sem pedir escolha à criança)
    if (typeof Adaptive !== 'undefined' && Adaptive.isAuto(App.profile)) {
      U.$('#start', root).insertAdjacentHTML('beforebegin', `<p class="small muted diff-auto" style="margin:4px 0 12px">✨ O nível se ajusta sozinho conforme você joga.</p>`);
    } else {
      const dp = U.el(`<div class="diff-box"><span class="small muted">Nível das atividades (pode mudar quando quiser):</span></div>`);
      dp.appendChild(Personal.diffPicker(App.profile, m.id));
      U.$('#start', root).before(dp);
    }
    if (m.optional) U.$('#start', root).insertAdjacentHTML('afterend', '<p class="small muted" style="margin-top:10px">Este módulo é opcional. Os sons são suaves e você pode ajustar o volume.</p>');
    if (m.id === 3) U.$('#to-aac', root).onclick = () => App.go('aac');
    if (m.id === 1) {
      const g = U.$('#emos', root);
      Content.EMOTIONS.filter(x => x.levels.some(l => l <= App.profile.level + 1)).forEach((em, i) => {
        const b = U.el(`<button class="emo-card" aria-label="${e(em.label)}">${Char3D.has(em.id) ? Char3D.html(Content.NPCS[i % Content.NPCS.length], em.id, { static: true, sound: false, label: em.label }) : `<span class="emo-emoji" aria-hidden="true">${em.emoji}</span>`}<span>${e(em.label)}</span></button>`);
        b.onclick = ev => { if (!ev.target.closest('.c3d')) Char3D.play(b); Narrator.say([`${em.label}.`, Narrator.simplify(em.desc)], { force: true }); };
        g.appendChild(b);
      });
    }
    Narrator.say([Narrator.line('moduleIntro', { title: m.title, desc: m.desc })]);
  }

  /* ---------- Módulo 5: escolha do lugar ---------- */
  function places(root, m) {
    const stars = App.profile.stars || 0;
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">${e(m.title)}</h2><p class="screen-sub">Escolha um lugar para explorar.</p>
      <div class="grid grid-3" id="pl"></div></section>`;
    const g = U.$('#pl', root);
    Content.PLACES.forEach(pl => {
      const open = App.unlockAll || stars >= pl.unlockAt;
      const b = U.el(`<button class="place-card ${open ? '' : 'locked'}" aria-label="${e(pl.name)}${open ? '' : ' (bloqueado)'}">
        ${Scenery.svg(pl.id)}${open ? '' : `<span class="lock">${Icons.get('lock')} ${pl.unlockAt} ${Icons.get('star')}</span>`}<span class="pt">${e(pl.name)}</span></button>`);
      b.onclick = () => {
        if (!open) { U.toast(`Junte ${pl.unlockAt} estrelas para visitar este lugar. Você tem ${stars}.`); Audio.speak(`Junte ${pl.unlockAt} estrelas para visitar este lugar.`); return; }
        Audio.sfx('tap'); App.go('activity', { module: 5, placeId: pl.id });
      };
      g.appendChild(b);
    });
    Narrator.say([Narrator.line('places')]);
  }

  /* ---------- Atividade (rodada de perguntas) ---------- */
  function activity(root, params) {
    const round = Engine.start(App.profile, params.module, { placeId: params.placeId });
    if (!round.questions.length) { U.toast('Não há atividades para este nível ainda.'); return App.back(); }
    const mod = Content.MODULES.find(m => m.id === params.module);

    const renderQ = () => {
      const q = Engine.current();
      if (Games.handles(q)) return Games.render(root, q, { next: goNext });
      const r = Engine.getRound();
      const placeObj = Content.place(q.place || q.scene || params.placeId);
      const chars = (q.visual && q.visual.chars) || [];
      root.innerHTML = `<section class="screen activity">
        ${ActKit.head(mod.title, { index: r.index, total: r.questions.length })}
        ${ActKit.body(q.kind === 'emotion-pick' ? '' : `<div class="scene">${Scenery.svg(placeObj ? placeObj.id : 'estudio', mod.id, { text: q.prompt, setting: q.setting })}
          ${placeObj ? `<span class="scene-tag">${Icons.get('lugares')} ${e(placeObj.name)}</span>` : ''}
          ${q.visual && q.visual.char ? `<div class="scene-chars"><div class="char main">${Char3D.html(q.visual.char, q.visual.emo, { controls: true })}</div></div>` : ''}
          ${chars.length ? `<div class="scene-chars">${chars.map((c, i) => `<div class="char ${chars.length > 2 ? 'sm' : ''}" data-ci="${i}">${Char3D.html(c.npc, q.kind === 'emotion-situation' ? q.emotion : (c.expr || 'neutro'), { controls: chars.length === 1 && q.kind !== 'emotion-situation', sound: i === 0, mystery: q.kind === 'emotion-situation' })}</div>`).join('')}</div>` : ''}
          ${q.visual && q.visual.props ? `<div class="props" aria-hidden="true">${q.visual.props}</div>` : ''}
        </div>`, `
        <div class="watch hidden" id="watch">Observe ${e(Char3D.names(q.visual && q.visual.char) || 'o personagem')}…</div>
        ${ActKit.prompt(q.prompt)}
        ${ActKit.options('', { id: 'opts', cls: q.faceOptions ? 'faces' : q.options.length === 2 ? 'two' : '' })}
        <div id="fb"></div>`)}
      </section>`;
      const opts = U.$('#opts', root);
      let otherCount = 0;
      q.options.forEach((o, i) => {
        const icon = o.char ? Char3D.html(o.char, o.emotionId, { sound: false, label: o.text })
          : o.headEmo ? Char3D.html(q.optChar || 'guia', o.headEmo, { mode: 'head', static: true, sound: false, label: o.text })
          : e(o.icon || '');
        const b = U.el(ActKit.option({ cls: o.char ? 'face-opt' : '', data: { i }, iconHtml: icon, text: o.text, imgText: o.imgText, imgGenero: q.charFemale == null ? null : (q.charFemale ? 'f' : 'm') }));
        b.onclick = () => choose(i, b);
        opts.appendChild(b);
      });
      const optText = q.options.map(o => o.text).join('. ');
      const easy = App.profile && App.profile.level <= 2;
      const isEmoQ = q.kind && q.kind.startsWith('emotion');
      const npcMain = q.visual && q.visual.char;
      const askLine = q.kind === 'emotion-face'
        ? Narrator.line('askFeeling', { name: Char3D.names(npcMain), female: Narrator.isFemale(npcMain), opts: q.options.map(o => o.text.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' ou $1') })
        : q.kind === 'emotion-pick' ? Narrator.line('askWho', { emotion: q.emotion }) : q.prompt;
      U.$('.speak', root).onclick = () => Narrator.say([askLine, optText + '.'], { force: true });
      Audio.setLast(askLine + ' ' + optText + '.');
      // Emoção no rosto: o personagem demonstra por ~3 s e só então o jogo pergunta
      if (q.kind === 'emotion-face' && !document.body.classList.contains('anim-off')) {
        const watch = U.$('#watch', root), pr = U.$('#prompt', root);
        watch.classList.remove('hidden'); pr.classList.add('hidden'); opts.classList.add('hidden');
        let shown = false;
        const reveal = () => { if (shown || !opts.isConnected) return; shown = true; watch.classList.add('hidden'); pr.classList.remove('hidden'); opts.classList.remove('hidden'); Narrator.say([askLine]); };
        // sincronia: a pergunta só vem depois da animação (~3 s) E da fala de abertura
        const animEnd = new Promise(res => { root.addEventListener('c3d-end', res, { once: true }); setTimeout(res, Char3D.DURATION * 1000 / (document.body.classList.contains('anim-slow') ? 0.5 : 1) + 1500); });
        const intro = Narrator.say([Narrator.line('watch', { name: Char3D.names(npcMain), female: Narrator.isFemale(npcMain), emotion: q.emotion })]);
        Promise.all([animEnd, Promise.race([intro, new Promise(r => setTimeout(r, 9000))])]).then(() => setTimeout(reveal, 250));
        watch.onclick = reveal;
      } else {
        const pre = !isEmoQ && r.index > 0 && Math.random() < 0.35 ? Narrator.line('questionIntro') : '';
        // níveis 1 e 2: a narradora também lê as opções, para quem ainda não lê
        const readOpts = easy && q.kind !== 'emotion-face' ? (q.kind === 'emotion-pick' ? '' : 'As opções são: ' + optText + '.') : '';
        Narrator.say([pre, askLine, readOpts]);
      }

      /** Níveis 1 e 2: mostra só a primeira frase do retorno; o resto fica em "Ler mais" (para o adulto) */
      const short = t => {
        t = String(t || '');
        if (!easy) return e(t);
        const parts = t.split(/(?<=[.!?])\s+/);
        if (parts.length < 2) return e(t);
        return `${e(parts[0])} <details class="fb-more"><summary>Ler mais</summary>${e(parts.slice(1).join(' '))}</details>`;
      };
      async function choose(i, btn) {
        const res = await Engine.answer(i);
        if (!res) return;
        if (res.attempt === 1 && App.profile) Hints.update(App.profile.id, q.skill, res.expected);
        const fb = U.$('#fb', root);
        if (res.expected) {
          Audio.sfx('expected');
          btn.classList.add('chosen-expected'); FX.sparkle(btn);
          Char3D.play(btn);   // a emoção escolhida é animada
          U.$$('.option', opts).forEach(b => { b.disabled = true; if (b !== btn) b.classList.add('dim'); });
          // revela a emoção no personagem da situação
          if (q.kind === 'emotion-situation' && chars[0]) {
            const c = U.$('.char', root);
            if (c) setTimeout(() => Char3D.play(c, q.emotion), 250);
          }
          const title = U.pick(Content.MESSAGES_EXPECTED);
          const sitNpc = (chars[0] || {}).npc || (q.visual && q.visual.char);
          const opener = isEmoQ && q.kind !== 'emotion-pick'
            ? Narrator.line('correctEmotion', { name: Char3D.names(sitNpc), female: Narrator.isFemale(sitNpc), emotion: q.emotion })
            : Narrator.line('correct');
          const cheer = r.index === 2 && r.questions.length > 3 ? Narrator.line('encourage') : '';
          fb.innerHTML = `<div class="feedback expected" role="status"><div class="f-icon">${Icons.get('star')}</div><div>
            <div class="f-title">${e(isEmoQ && q.kind !== 'emotion-pick' && sitNpc ? opener : title)}</div><div>${short(res.option.feedback)}</div>
            <div class="f-actions"><button class="btn success" id="next">Continuar ${Icons.get('arrow')}</button></div></div></div>`;
          const fbSpeech = () => Narrator.say([opener, Narrator.simplify(res.option.feedback || ''), cheer]);
          // nas situações, a narradora espera o personagem começar a reagir
          if (q.kind === 'emotion-situation') setTimeout(() => { if (fb.isConnected) fbSpeech(); }, 900); else fbSpeech();
          U.$('#next', root).onclick = goNext;
          U.$('#next', root).focus();
        } else {
          otherCount++;
          Audio.sfx('other');
          btn.classList.add('chosen-other'); btn.disabled = true;
          Char3D.play(btn);
          const hq = { kind: q.kind, module: (Engine.getRound() || {}).moduleId, skill: q.skill };
          const wrongLeft = () => U.$$('.option:not(:disabled)', opts).filter(b => !q.options[+b.dataset.i].expected);
          // 1º erro: dica leve · 2º erro: sobram duas opções + dica forte · depois: mostra a resposta
          const level = otherCount === 1 && wrongLeft().length ? 1 : otherCount === 2 && wrongLeft().length >= 1 ? 2 : 3;
          Engine.markHint(level);
          const showAnswer = level === 3;
          const title = U.pick(Content.MESSAGES_OTHER);
          let extra = '', hintTxt = '';
          if (level === 1 || (level === 3 && otherCount === 1)) hintTxt = await Hints.light(App.profile && App.profile.id, hq);
          else if (level === 3 && otherCount === 2 && !q.options.some((o, j) => !o.expected && U.$(`.option[data-i="${j}"].hint-off`, opts))) hintTxt = Hints.strong(hq);
          if (level === 2) {
            hintTxt = Hints.strong(hq);
            const left = wrongLeft(); const keep = U.pick(left);
            left.forEach(b => { if (b !== keep) { b.disabled = true; b.classList.add('dim', 'hint-off'); } });
          }
          if (showAnswer) {
            const expIdx = q.options.findIndex(o => o.expected);
            const eb = U.$(`.option[data-i="${expIdx}"]`, opts);
            U.$$('.option', opts).forEach(b => { b.disabled = true; });
            if (eb) { eb.classList.add('chosen-expected', 'hint-pulse'); }
            extra = `<div style="margin-top:8px"><b>Uma ideia que pode ajudar:</b> ${e(q.options[expIdx].text)}. ${short(q.options[expIdx].feedback)}</div>`;
          }
          const hintBox = hintTxt ? `<div class="hint-box" style="margin-top:8px"><b>💡 Dica:</b> ${e(hintTxt)}</div>` : '';
          fb.innerHTML = `<div class="feedback other" role="status"><div class="f-icon">${Icons.get('bulb')}</div><div>
            <div class="f-title">${e(isEmoQ && q.kind !== 'emotion-pick' && sitNpc ? opener : title)}</div><div>${short(res.option.feedback)}</div>${hintBox}${extra}
            <div class="f-actions">${showAnswer ? '' : '<button class="btn" id="retry">Tentar novamente</button>'}<button class="btn ${showAnswer ? 'success' : 'secondary'}" id="next">${showAnswer ? 'Continuar' : 'Próxima'} ${Icons.get('arrow')}</button></div></div></div>`;
          const idx = q.options.findIndex(o => o.expected);
          Narrator.say([showAnswer ? Narrator.line('showIdea') : Narrator.line('tryAgain'), Narrator.simplify(res.option.feedback || ''), hintTxt,
            showAnswer ? `${q.options[idx].text}. ${Narrator.simplify(q.options[idx].feedback || '')}` : '']);
          const retry = U.$('#retry', root);
          if (retry) retry.onclick = () => { fb.innerHTML = ''; const first = U.$('.option:not(:disabled)', opts); if (first) first.focus(); Narrator.say([level === 2 ? 'Sobraram duas opções. Escolha uma.' : 'Escolha outra opção.']); };
          U.$('#next', root).onclick = goNext;
        }
      }
    };

    async function goNext() {
      Audio.sfx('tap');
      if (Engine.next()) renderQ();
      else {
        const result = await Engine.finish(App.profile);
        App.updateTopbar();
        App.go('reward', { result, module: params.module, placeId: params.placeId }, { replace: true });
      }
    }
    renderQ();
  }

  /* ---------- Recompensa ---------- */
  function reward(root, params) {
    const r = params.result;
    const msg = r.stars === 3 ? 'Incrível! Você foi demais!' : r.stars === 2 ? 'Muito bem! Você conseguiu!' : 'Parabéns por completar! Você está aprendendo!';
    root.innerHTML = `<section class="screen reward card" style="max-width:640px;margin:0 auto">
      ${Wardrobe.look(App.profile) ? `<div class="reward-look">${Wardrobe.look(App.profile, { label: 'Seu personagem comemorando' })}</div>` : `<div class="reward-3d">${Char3D.html(Avatar.to3D(App.profile.avatar), r.stars === 3 ? 'alegria' : 'orgulho', { controls: true, sound: false, label: 'Seu personagem comemorando' })}</div>`}
      <div class="stars" aria-label="${r.stars} estrelas">${'<span><img src="assets/ui/star.webp?v=2" alt=""></span>'.repeat(r.stars)}</div>
      <h2>${e(msg)}</h2>
      <p class="muted">Você ganhou <b>+${r.stars} estrela(s)</b> e <b>+${r.xp} pontos de experiência</b>.</p>
      <p class="small muted">Você tem ${Wardrobe.balance(App.profile)} estrelas para usar na Loja das Conquistas.</p>
      ${r.adaptMsg ? `<p class="note">${Icons.get('rocket')} ${e(r.adaptMsg)}</p>` : ''}
      ${r.unlocks.length ? `<h3>Novidades liberadas!</h3><div class="unlock-list">${r.unlocks.map(u => `<span class="unlock-chip">${Icons.get('gift')} ${e(u)}</span>`).join('')}</div>` : ''}
      ${r.newMedals.length ? `<h3>Nova medalha!</h3><div class="unlock-list">${r.newMedals.map(m => `<span class="unlock-chip">${m.icon} ${e(m.name)}</span>`).join('')}</div>` : ''}
      <div class="row" style="justify-content:center;margin-top:18px">
        <button class="btn accent" id="again">${Icons.get('replay')} Jogar de novo</button>
        <button class="btn secondary" id="home">${Icons.get('home')} Início</button>
      </div></section>`;
    Audio.sfx('reward'); FX.confetti();
    for (let i = 0; i < r.stars; i++) setTimeout(() => Audio.sfx('star'), 500 + i * 250);
    if (r.unlocks.length) setTimeout(() => Audio.sfx('unlock'), 1400);
    if (r.newMedals.length) setTimeout(() => Audio.sfx('medal'), 2000);
    setTimeout(() => Narrator.say([Narrator.line('roundEnd', { stars: r.stars }), r.newMedals.length ? Narrator.line('medal', { medal: r.newMedals.map(m => m.name).join(' e ') }) : '']), 600);
    U.$('#again', root).onclick = () => params.again ? App.go(params.again, params.againParams || {}, { replace: true }) : App.go('activity', { module: params.module, placeId: params.placeId }, { replace: true });
    U.$('#home', root).onclick = () => App.go('menu', {}, { reset: true });
  }

  /* ---------- Conquistas ---------- */
  async function achievements(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const stats = await Engine.statsFor(p);
    if (App.stack[App.stack.length - 1] !== cur) return;
    const items = [];
    Avatar.CATEGORIES.forEach(c => c.items.filter(i => i.unlockAt).forEach(i => items.push({ label: `${c.label}: ${i.label}`, at: i.unlockAt })));
    Content.PLACES.filter(pl => pl.unlockAt).forEach(pl => items.push({ label: `Lugar: ${pl.name}`, at: pl.unlockAt }));
    items.sort((a, b) => a.at - b.at);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Minhas conquistas</h2>
      <p class="screen-sub">${stats.rounds} ${stats.rounds === 1 ? 'atividade concluída' : 'atividades concluídas'} · ${p.xp || 0} pontos de experiência</p>
      ${UI.stats(p)}
      <div class="card ach-look">${Wardrobe.figure(Wardrobe.ensure(p), Wardrobe.equipped(p))}<div><b>${e(Wardrobe.equipped(p) ? 'Meu visual: ' + Wardrobe.equipped(p).name : 'Meu visual original')}</b><p class="small muted">${Wardrobe.balance(p)} estrelas para usar na loja.</p><button class="btn accent" id="to-shop">🛍️ Loja das Conquistas</button></div></div>
      <div class="card"><h3>Medalhas</h3><div class="medal-grid">
        ${Content.MEDALS.map(m => { const has = (p.medals || []).includes(m.id); return `<div class="medal ${has ? '' : 'locked'}"><div class="mi"><img src="assets/ui/medal.webp?v=2" alt=""><span>${m.icon}</span></div><b>${e(m.name)}</b><div class="small muted">${e(m.desc)}</div></div>`; }).join('')}
      </div></div>
      <div class="card" style="margin-top:16px"><h3>Coleção de prêmios</h3><ul class="list-clean">
        ${items.map(i => { const ok = App.unlockAll || (p.stars || 0) >= i.at; return `<li>${ok ? '✅' : '🔒'} ${e(i.label)} <span class="pill ${ok ? 'ok' : ''}">${i.at} <img class="star-ic" src="assets/ui/star.webp?v=2" alt=""></span></li>`; }).join('')}
      </ul></div></section>`;
    U.$('#to-shop', root).onclick = () => App.go('wardrobe');
    Narrator.say([Narrator.line('achievements', { stars: p.stars || 0, medals: (p.medals || []).length })]);
  }

  /* ---------- Cards dos personagens ---------- */
  function characters(root) {
    const lvl = App.profile ? App.profile.level : 4;
    const emos = Content.EMOTIONS.filter(x => Char3D.has(x.id) && x.levels.some(l => l <= lvl + 1));
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Personagens</h2>
      <p class="screen-sub">Toque em uma emoção para ver o personagem demonstrar.</p>
      <div class="grid grid-3" id="cards"></div></section>`;
    const g = U.$('#cards', root);
    Content.NPCS.forEach((k, i) => {
      const card = U.el(`<article class="char-card">
        <div class="studio stage">${Char3D.html(k, 'alegria', { controls: true, sound: false, static: i > 0 })}</div>
        <h3>${e(Char3D.names(k))}</h3><p class="muted small">${e(Char3D.bio(k) || '')}</p>
        <div class="chips">${emos.map(em => `<button class="chip-btn" data-emo="${em.id}">${e(em.label)}</button>`).join('')}</div></article>`);
      card.querySelectorAll('.chip-btn').forEach(b => b.onclick = () => {
        card.querySelectorAll('.chip-btn').forEach(x => x.classList.toggle('active', x === b));
        Char3D.play(U.$('.stage', card), b.dataset.emo);
        const em = Content.emo(b.dataset.emo);
        Narrator.say([`${em.label}.`, Narrator.simplify(em.desc)], { force: true });
      });
      g.appendChild(card);
    });
    Audio.setLast('Toque em uma emoção para ver o personagem demonstrar.');
  }

  /* ---------- Prancha de comunicação alternativa ----------
     Categorias, frases prontas, busca, figuras mais usadas,
     tamanho das figuras e figuras próprias com foto. */
  async function aac(root) {
    const p = App.profile;
    const key = 'aac:' + p.id;
    let store = Object.assign({ custom: [], counts: {}, size: 'm', speakOnTap: true }, await DB.settings.get(key, {}) || {});
    const persist = () => DB.settings.set(key, store).catch(() => U.toast('Não foi possível salvar a prancha.', 'err'));
    let sentence = [], filter = 'principais', query = '', editMode = false;
    const all = () => Content.AAC.concat(store.custom.map(c => Object.assign({ cat: 'minhas' }, c)));
    const pk = App.profile && App.profile.avatar && App.profile.avatar.kid;
    const aacKid = pk && Char3D.KIDS.includes(pk) ? pk : 'teo';
    const pimg = (s) => { const m = window.PRANCHA_IMG; if (!m || s.cat === 'minhas') return null; const r = m[s.cat + '|' + String(s.label).replace(/\{([^|}]*)\|([^}]*)\}/g, '$1/$2')]; return r || null; };
    const sheetIcon = (r) => `<span class="aac-pimg" aria-hidden="true" style="background-image:url('assets/ilustracoes/folhas/${r[0]}');background-position:${(r[1] % 4) * 100 / 3}% ${Math.floor(r[1] / 4) * 100 / 3}%"></span>`;
    const symIcon = (s) => pimg(s) ? sheetIcon(pimg(s)) : s.emo && Char3D.has(s.emo) ? Char3D.html(aacKid, s.emo, { mode: 'head', static: true, sound: false, cls: 'aac-3d', label: s.label }) : s.img ? `<img class="aac-img" src="${s.img}" alt="">` : `<span class="e" aria-hidden="true">${s.e || '🔲'}</span>`;

    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Prancha de comunicação</h2>
      <p class="screen-sub">Toque nas figuras para montar o que você quer dizer e depois em “Falar”.</p>
      <div class="aac-strip" id="strip" aria-live="polite"></div>
      <div class="row" style="margin-bottom:14px">
        <button class="btn success" id="say">${Icons.get('sound')} Falar</button>
        <button class="btn secondary small" id="undo">⌫ Apagar última</button>
        <button class="btn secondary small" id="clear">🗑️ Limpar</button>
      </div>
      <div class="aac-tools">
        <input type="search" id="q" placeholder="🔎 Procurar figura…" aria-label="Procurar figura">
        <div class="seg" id="size" aria-label="Tamanho das figuras"><button data-v="p">P</button><button data-v="m">M</button><button data-v="g">G</button></div>
        <label class="row small" style="gap:6px"><span class="switch" style="transform:scale(.8)"><input type="checkbox" id="sot" ${store.speakOnTap ? 'checked' : ''} aria-label="Falar ao tocar"><span class="track"></span></span>Falar ao tocar</label>
      </div>
      <div class="tabs" id="cats"></div>
      <div class="aac-grid" id="board"></div></section>`;
    const strip = U.$('#strip', root), board = U.$('#board', root), cats = U.$('#cats', root);

    const drawStrip = () => {
      strip.innerHTML = sentence.length ? sentence.map(s => `<span class="chip">${s.emo || s.img || pimg(s) ? symIcon(s) : `<span class="e">${s.e}</span>`}${e(s.label)}</span>`).join('') : '<span class="placeholder">Sua frase aparece aqui…</span>';
    };
    const tapSymbol = (s) => {
      Audio.sfx('aac');
      const voiced = txt => AacVoice.play(p.id, s).then(ok => { if (!ok) Audio.speak(txt, true); });
      if (s.cat === 'frases') { sentence = [s]; drawStrip(); voiced(s.label); Engine.logAAC(p.id, s.label); return; }
      if (sentence.length < 10) sentence.push(s);
      drawStrip();
      if (store.speakOnTap) voiced(s.say || s.label);
      store.counts[s.label] = (store.counts[s.label] || 0) + 1; persist();
    };
    const listFor = () => {
      const syms = all();
      if (query) { const q = query.toLowerCase(); return syms.filter(s => s.label.toLowerCase().includes(q)); }
      if (filter === 'principais') {
        const core = Content.AAC_CORE.map(l => syms.find(s => s.label === l)).filter(Boolean);
        const frequent = Object.entries(store.counts).sort((a, b) => b[1] - a[1]).map(([l]) => syms.find(s => s.label === l)).filter(s => s && !core.includes(s)).slice(0, 8);
        return core.concat(frequent);
      }
      return syms.filter(s => s.cat === filter);
    };
    const drawBoard = () => {
      cats.innerHTML = '';
      Object.entries(Content.AAC_CATS).forEach(([k, l]) => {
        const t = U.el(`<button class="tab ${filter === k && !query ? 'active' : ''}">${e(l)}</button>`);
        t.onclick = () => { filter = k; query = ''; U.$('#q', root).value = ''; editMode = false; Audio.sfx('tap'); drawBoard(); };
        cats.appendChild(t);
      });
      U.$$('#size button', root).forEach(b => b.classList.toggle('active', b.dataset.v === store.size));
      board.className = 'aac-grid size-' + store.size;
      board.innerHTML = '';
      const list = listFor();
      if (!list.length && filter !== 'minhas') board.innerHTML = '<p class="muted">Nenhuma figura encontrada.</p>';
      list.forEach(s => {
        const b = U.el(`<button class="aac-btn" data-cat="${s.cat}">${symIcon(s)}${e(s.label)}${editMode && s.cat === 'minhas' ? '<span class="del" aria-label="Remover">✕</span>' : ''}</button>`);
        b.onclick = ev => {
          if (editMode && s.cat === 'minhas') { store.custom = store.custom.filter(c => c.id !== s.id); persist(); drawBoard(); return; }
          tapSymbol(s); if (s.emo && !pimg(s)) Char3D.play(b);
        };
        board.appendChild(b);
      });
      if (filter === 'minhas' && !query) {
        const add = U.el(`<button class="aac-btn aac-add"><span class="e">📷</span>Nova figura</button>`);
        add.onclick = addCustom; board.appendChild(add);
        if (store.custom.length) { const ed = U.el(`<button class="aac-btn aac-add"><span class="e">${editMode ? '✅' : '✏️'}</span>${editMode ? 'Concluir' : 'Remover figuras'}</button>`); ed.onclick = () => { editMode = !editMode; drawBoard(); }; board.appendChild(ed); }
      }
    };

    /* Figura própria: foto da câmera/galeria + palavra */
    async function addCustom() {
      const body = U.el(`<div>
        <div class="field"><label for="c-label">Palavra ou frase</label><input id="c-label" maxlength="40" placeholder="Ex.: Meu cachorro Thor"></div>
        <div class="field"><label>Foto (opcional)</label><input type="file" id="c-img" accept="image/*"><span class="hint">Pode tirar uma foto ou escolher da galeria.</span></div>
        <div class="field"><label for="c-emoji">Ou um símbolo (emoji)</label><input id="c-emoji" maxlength="4" placeholder="🐶"></div>
        <img id="c-prev" class="aac-img hidden" style="width:96px;height:96px" alt="Prévia"></div>`);
      let img = null;
      U.$('#c-img', body).onchange = async ev => {
        const f = ev.target.files[0]; if (!f) return;
        try { img = await resizeImage(f, 256); const pv = U.$('#c-prev', body); pv.src = img; pv.classList.remove('hidden'); }
        catch (err) { U.toast('Não foi possível ler a imagem.', 'err'); }
      };
      const res = await U.modal({
        title: 'Nova figura', body,
        buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, {
          label: 'Salvar', cls: 'success',
          validate: back => { const ok = U.$('#c-label', back).value.trim().length > 0; if (!ok) U.toast('Escreva a palavra da figura.'); return ok; },
          value: back => ({ label: U.$('#c-label', back).value.trim().slice(0, 40), e: U.$('#c-emoji', back).value.trim() || (img ? '' : '⭐') })
        }]
      });
      if (!res) return;
      store.custom.push({ id: 'c' + Date.now(), label: res.label, e: res.e, img });
      await persist(); U.toast('Figura adicionada!', 'ok'); drawBoard();
    }

    U.$('#say', root).onclick = () => {
      if (!sentence.length) { Audio.speak('Toque nas figuras para montar sua frase.', true); return; }
      const text = sentence.length === 1 ? (sentence[0].say || sentence[0].label) : sentence.map(s => s.label).join(' ');
      AacVoice.playAll(p.id, sentence).then(ok => { if (!ok) Audio.speak(text, true); });
      if (sentence[0].cat !== 'frases') Engine.logAAC(p.id, text);
      if (!Audio.hasSpeech()) U.toast(text);
    };
    U.$('#undo', root).onclick = () => { sentence.pop(); Audio.sfx('back'); drawStrip(); };
    U.$('#clear', root).onclick = () => { sentence = []; Audio.sfx('back'); drawStrip(); };
    U.$('#q', root).oninput = ev => { query = ev.target.value.trim(); drawBoard(); };
    U.$$('#size button', root).forEach(b => b.onclick = () => { store.size = b.dataset.v; persist(); drawBoard(); });
    U.$('#sot', root).onchange = ev => { store.speakOnTap = ev.target.checked; persist(); };
    drawStrip(); drawBoard();
    Narrator.say([Narrator.line('aac')]);
  }

  function resizeImage(file, max) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('tipo'));
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); resolve(cv.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
      im.src = url;
    });
  }

  /* ---------- Configurações de acessibilidade ---------- */
  function settings(root, params = {}) {
    const p = params.profile || App.profile;
    const prefs = Object.assign(App.defaultPrefs(p.level), p.prefs || {});
    const sw = (key, label, desc) => `<div class="setting"><div><div class="s-label">${label}</div>${desc ? `<div class="s-desc">${desc}</div>` : ''}</div>
      <label class="switch"><input type="checkbox" data-k="${key}" ${prefs[key] ? 'checked' : ''} aria-label="${label}"><span class="track"></span></label></div>`;
    const seg = (key, label, opts) => `<div class="setting"><div class="s-label">${label}</div><div class="seg" data-k="${key}">
      ${opts.map(([v, l]) => `<button data-v="${v}" class="${String(prefs[key]) === String(v) ? 'active' : ''}">${l}</button>`).join('')}</div></div>`;
    root.innerHTML = `<section class="screen" style="max-width:720px;margin:0 auto">
      <h2 class="screen-title">Configurações ${params.profile ? 'de ' + e(p.name) : ''}</h2>
      <p class="screen-sub">Ajuste sons, imagens e animações para ficar confortável.</p>
      <div class="card"><h3>Som</h3>
        <div class="setting"><div class="s-label">Volume geral</div><input type="range" min="0" max="1" step="0.1" value="${prefs.volume}" id="vol" aria-label="Volume geral"></div>
        ${sw('sfx', 'Efeitos sonoros', 'Sons suaves ao tocar, responder e ao ver as emoções')}
      </div>
      <div class="card" style="margin-top:16px"><h3>Música de fundo</h3>
        ${sw('music', 'Tocar música', 'Músicas calmas, criadas no próprio jogo')}
        ${seg('musicTrack', 'Escolha a música', Object.entries(Audio.TRACKS))}
        <div class="setting"><div class="s-label">Volume da música</div><input type="range" min="0" max="1" step="0.05" value="${prefs.musicVolume}" id="mvol" aria-label="Volume da música"></div>
      </div>
      <div class="card" style="margin-top:16px"><h3>Narração</h3>
        ${sw('narration', 'Narração por voz', 'Lê as perguntas e respostas em voz alta')}
        <p class="small" id="voice-status" style="margin:4px 0 8px"></p>
        <div class="setting"><div><div class="s-label">Voz</div><div class="s-desc">O jogo escolhe a voz mais natural do aparelho. Vozes com “Natural”, “Neural” ou “Melhorada” soam menos robóticas.</div></div>
          <select id="voice" aria-label="Voz" style="max-width:220px;min-height:48px;border-radius:12px;border:2px solid var(--border);padding:6px"></select></div>
        ${seg('speechRate', 'Velocidade da voz', [[0.8, 'Lenta'], [0.9, 'Normal'], [1.0, 'Mais rápida']])}
        ${seg('pitch', 'Tom da voz (voz do aparelho)', [[0.95, 'Grave'], [1.05, 'Suave'], [1.15, 'Agudo']])}
        <div class="setting"><div class="s-label">Testar a voz</div><button class="btn small secondary" id="test">▶️ Ouvir</button></div>
        <p class="small muted" style="margin:6px 0 0">Dica: no iPhone/iPad, baixe a voz “Luciana (Melhorada)” em Ajustes › Acessibilidade › Conteúdo Falado › Vozes. No Windows/Android, o navegador Edge oferece a voz “Francisca (Natural)”.</p>
      </div>
      <div class="card" style="margin-top:16px"><h3>Visual</h3>
        ${sw('lowStim', 'Poucos estímulos visuais', 'Cores suaves, sem sombras nem cenários coloridos')}
        ${sw('highContrast', 'Alto contraste', 'Fundo escuro com cores fortes')}
        ${seg('anim', 'Animações', [['normal', 'Normais'], ['slow', 'Lentas'], ['off', 'Desligadas']])}
        ${seg('fontSize', 'Tamanho do texto', [['normal', 'Normal'], ['lg', 'Grande'], ['xl', 'Muito grande']])}
      </div>
      ${params.profile ? `<div class="card" style="margin-top:16px"><h3>Controle do responsável</h3>${sw('lockSettings', 'Proteger configurações com PIN', 'O jogador precisará do PIN para abrir esta tela')}</div>` : ''}
      <div class="row" style="margin-top:16px"><span class="spacer"></span><button class="btn success" id="ok">Pronto ✓</button></div>
    </section>`;
    const persist = async () => {
      p.prefs = Object.assign({}, prefs);
      try { await DB.profiles.save(p); } catch (err) { U.toast('Não foi possível salvar as configurações.', 'err'); }
      if (App.profile && App.profile.id === p.id) { App.profile.prefs = p.prefs; App.applyPrefs(p.prefs); }
    };
    U.$$('input[type=checkbox][data-k]', root).forEach(i => i.onchange = () => { prefs[i.dataset.k] = i.checked; if (i.dataset.k === 'highContrast' && i.checked) prefs.lowStim = false; if (i.dataset.k === 'lowStim' && i.checked) prefs.highContrast = false; persist(); U.$$('input[data-k=lowStim],input[data-k=highContrast]', root).forEach(x => x.checked = prefs[x.dataset.k]); });
    U.$$('.seg', root).forEach(s => s.querySelectorAll('button').forEach(b => b.onclick = () => {
      const v = b.dataset.v; prefs[s.dataset.k] = isNaN(+v) ? v : +v;
      s.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); persist();
    }));
    U.$('#vol', root).oninput = ev => { prefs.volume = +ev.target.value; persist(); };
    U.$('#vol', root).onchange = () => Audio.sfx('tap');
    U.$('#test', root).onclick = () => { if (!Audio.hasSpeech()) return U.toast('Este navegador não oferece narração por voz.'); Voice.speak(Narrator.line('encourage', { band: Voice.bandForAge(p.age) }), { force: true, band: Voice.bandForAge(p.age) }); };
    U.$('#mvol', root).oninput = ev => { prefs.musicVolume = +ev.target.value; persist(); };
    const vsel = U.$('#voice', root);
    const fillVoices = () => {
      const vs = Audio.voices();
      const stars = v => ['★☆☆ básica', '★☆☆ básica', '★★☆ boa', '★★★ natural'][Voice.quality(v)];
      vsel.innerHTML = `<option value="">Automática (melhor disponível)</option>` + vs.map(v => `<option value="${e(v.name)}" ${prefs.voiceName === v.name ? 'selected' : ''}>${e(v.name)} — ${stars(v)}</option>`).join('');
      if (!vs.length) vsel.innerHTML = '<option value="">Nenhuma voz em português encontrada</option>';
    };
    fillVoices();
    if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', fillVoices, { once: true });
    vsel.onchange = () => { prefs.voiceName = vsel.value; persist(); Voice.speak('Esta é a voz escolhida. Olá! Vamos aprender juntos?', { force: true, band: Voice.bandForAge(p.age) }); };
    const vs0 = Audio.voices();
    const st = Voice.status();
    U.$('#voice-status', root).innerHTML = st === 'cloud' ? '✅ Voz neural online ativa (configurada pelo responsável). A voz do aparelho abaixo é usada só sem internet.'
      : st === 'fallback' ? '⚠️ A voz neural online não respondeu agora; usando a voz do aparelho.'
      : (vs0.length && Voice.quality(vs0[0]) >= 3 ? '✅ Usando a voz natural do aparelho.' : `ℹ️ A voz instalada neste aparelho é simples. Para uma voz mais suave e natural: ${e(Voice.upgradeTip())}`);
    U.$('#ok', root).onclick = () => App.back();
    Audio.setLast(Narrator.line('settings'));
  }

  return { characters, splash, profiles, newProfile: profileForm, editProfile: profileForm, avatar, module, activity, reward, achievements, aac, settings };
})();


/* Efeitos visuais de incentivo (respeitam poucos estímulos / animações desligadas) */
const FX = (() => {
  const calm = () => document.body.classList.contains('low-stim') || document.body.classList.contains('anim-off');
  const COLORS = ['#ff8fa8', '#5b7cfa', '#ffd95a', '#58c08a', '#a07ad9', '#ffb86b'];
  function confetti(n = 46) {
    if (calm()) return;
    const root = document.getElementById('fx-root');
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      p.style.cssText = `left:${Math.random() * 100}%;background:${COLORS[i % COLORS.length]};--dx:${(Math.random() - .5) * 160}px;--rot:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * .6}s;animation-duration:${2.2 + Math.random() * 1.4}s;border-radius:${i % 3 ? '2px' : '50%'}`;
      root.appendChild(p);
      setTimeout(() => p.remove(), 4500);
    }
  }
  function sparkle(el) {
    if (calm() || !el) return;
    const r = el.getBoundingClientRect(), root = document.getElementById('fx-root');
    for (let i = 0; i < 8; i++) {
      const p = document.createElement('i');
      const a = i / 8 * Math.PI * 2;
      p.className = 'sparkle';
      p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--tx:${Math.cos(a) * (r.width / 2 + 14)}px;--ty:${Math.sin(a) * (r.height / 2 + 14)}px;background:${COLORS[i % COLORS.length]}`;
      root.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }
  return { confetti, sparkle };
})();
