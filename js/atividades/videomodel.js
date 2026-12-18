/* =========================================================
   videomodel.js — Modelagem em vídeo ("Veja e faça")
   A criança assiste a um vídeo curto de um personagem fazendo
   a habilidade passo a passo, conta a ordem dos passos e o que
   o personagem fez, e é convidada a fazer na vida real.
   Só aparecem as lições cujos vídeos já foram instalados
   (js/videos-data.js, gerado por ferramentas/videos/).
   Respostas entram em DB.attempts (type 'question'), então
   contam para domínio, metas PEI e relatório semanal.
   Lições vistas: settings 'vm:<id>'.
   ========================================================= */
'use strict';

const VideoModel = (() => {
  const e = s => U.esc(s);
  const MOD = 15;
  const K = pid => 'vm:' + pid;
  const LESSONS = [
    { id: 'VM01', mod: 2, skill: 'Cumprimentar', title: 'Dizer oi', kid: 'teo', where: 'Na escola',
      steps: ['O Téo chega na sala e vê a professora.', 'Ele olha para ela e acena.', 'A professora acena de volta. Os dois sorriem.'],
      q: { p: 'O que o Téo fez quando viu a professora?', ok: ['Acenou para ela', '👋'], bad: [['Fingiu que não viu', '🙈'], ['Saiu correndo', '🏃']] },
      mission: 'r-cumprimentar', tip: 'Ao chegar a algum lugar, lembre: “Vamos dar oi igual ao Téo?”. Pode ser só o aceno.' },
    { id: 'VM02', mod: 2, skill: 'Esperar a vez', title: 'Esperar a vez', kid: 'bia', where: 'Na escola',
      steps: ['A Bia chega no bebedouro e tem um amigo bebendo água.', 'Ela fica parada atrás dele, esperando.', 'Chegou a vez dela! A Bia bebe água feliz.'],
      q: { p: 'O que a Bia fez quando o amigo estava bebendo água?', ok: ['Esperou a vez dela', '⏳'], bad: [['Empurrou o amigo', '🫸'], ['Foi embora chorando', '😢']] },
      mission: 'r-vez', tip: 'Diga em voz alta: “Agora é a vez dele, depois é a sua”. Comece com esperas bem curtas.' },
    { id: 'VM03', mod: 2, skill: 'Pedir ajuda', title: 'Pedir ajuda', kid: 'caio', where: 'Em casa',
      steps: ['O Lucas tenta abrir o pote, mas não consegue.', 'Ele leva o pote até um adulto e pede ajuda.', 'O adulto abre o pote e o Lucas fica contente.'],
      q: { p: 'O que o Lucas fez quando não conseguiu abrir o pote?', ok: ['Pediu ajuda a um adulto', '🙏'], bad: [['Jogou o pote no chão', '💥'], ['Desistiu e ficou bravo', '😠']] },
      mission: 'r-pedir-ajuda', tip: 'Espere alguns segundos antes de ajudar, para dar chance de pedir. Aceite palavras, gestos ou a prancha.' },
    { id: 'VM04', mod: 2, skill: 'Participar de brincadeiras', title: 'Chamar para brincar', kid: 'lia', where: 'No parque',
      steps: ['A Lia vê uma amiga sozinha no parque.', 'Ela chega perto e mostra a bola, chamando para brincar.', 'As duas brincam juntas de bola.'],
      q: { p: 'Como a Lia chamou a amiga para brincar?', ok: ['Chegou perto e mostrou a bola', '⚽'], bad: [['Gritou de longe', '📢'], ['Puxou o braço dela', '✋']] },
      mission: 'r-brincar', tip: 'Ensaie a frase em casa: “Quer brincar comigo?”, mostrando um brinquedo.' },
    { id: 'VM05', mod: 4, skill: 'Dividir', title: 'Emprestar', kid: 'jessye', where: 'Na escola',
      steps: ['A amiga da Jessye está sem lápis de cor.', 'A Jessye oferece um dos lápis dela.', 'As duas desenham juntas.'],
      q: { p: 'O que a Jessye fez quando a amiga ficou sem lápis?', ok: ['Emprestou um lápis', '🖍️'], bad: [['Escondeu os lápis', '🙈'], ['Riu da amiga', '😆']] },
      mission: null, tip: 'Brinque de emprestar em casa: “Me empresta o vermelho? Depois eu te devolvo”. Devolva sempre, para criar confiança.' },
    { id: 'VM06', mod: 1, skill: 'Regulação emocional', title: 'Respirar para se acalmar', kid: 'teo', where: 'Em casa',
      steps: ['A torre de blocos do Téo cai e ele fica bravo.', 'Ele para, põe a mão na barriga e respira fundo.', 'Já calmo, o Téo monta a torre de novo.'],
      q: { p: 'O que o Téo fez quando ficou bravo?', ok: ['Respirou fundo', '🌬️'], bad: [['Chutou os blocos', '🦶'], ['Gritou com todo mundo', '😡']] },
      mission: 'r-calma', tip: 'Treine a respiração quando a criança estiver calma, não durante a crise. Respire junto.' },
    { id: 'VM07', mod: 4, skill: 'Pedir desculpas', title: 'Pedir desculpas', kid: 'bia', where: 'Na escola',
      steps: ['A Bia esbarra sem querer e o desenho do amigo cai.', 'Ela pega o desenho do chão e pede desculpas.', 'O amigo sorri e os dois ficam bem.'],
      q: { p: 'O que a Bia fez depois de derrubar o desenho?', ok: ['Pegou e pediu desculpas', '🤝'], bad: [['Fingiu que não foi ela', '🙈'], ['Pisou no desenho', '🦶']] },
      mission: 'r-desculpa', tip: 'Não force o pedido de desculpas na hora da crise. Retome quando a criança estiver calma.' },
    { id: 'VM08', mod: 2, skill: 'Agradecer', title: 'Dizer obrigado', kid: 'caio', where: 'Em casa',
      steps: ['Um adulto entrega um lanche para o Lucas.', 'O Lucas sorri e diz obrigado.', 'O adulto sorri de volta.'],
      q: { p: 'O que o Lucas fez quando ganhou o lanche?', ok: ['Disse obrigado', '😊'], bad: [['Pegou sem olhar', '🫳'], ['Reclamou do lanche', '😒']] },
      mission: 'r-obrigado', tip: 'Seja modelo: agradeça a criança e as outras pessoas na frente dela.' },
    { id: 'VM09', mod: 6, skill: 'Lavar as mãos', title: 'Lavar as mãos', kid: 'lia', where: 'No banheiro',
      steps: ['A Lia abre a torneira e molha as mãos.', 'Ela passa sabonete e esfrega bem as mãos.', 'Ela enxágua e seca as mãos na toalha.'],
      q: { p: 'O que a Lia fez depois de molhar as mãos?', ok: ['Passou sabonete e esfregou', '🧼'], bad: [['Secou na roupa', '👕'], ['Foi brincar com a água', '💦']] },
      mission: null, tip: 'Cole as figuras dos passos perto da pia e diga cada passo em voz alta junto com a criança.' },
    { id: 'VM10', mod: 10, skill: 'Atravessar a rua', title: 'Atravessar a rua', kid: 'jessye', where: 'Na rua',
      steps: ['A Jessye para na calçada, de mãos dadas com um adulto.', 'Ela olha para um lado e para o outro.', 'Os dois atravessam juntos na faixa.'],
      q: { p: 'O que a Jessye fez antes de atravessar?', ok: ['Parou e olhou para os dois lados', '👀'], bad: [['Correu sem olhar', '🏃'], ['Soltou a mão do adulto', '✋']] },
      mission: 'r-rua', tip: 'Narre o que estão fazendo: “Paramos, olhamos, agora atravessamos”.' }
  ];
  const LIB = () => window.VIDEO_LIB || {};
  const FR = () => window.VIDEO_FRAMES || { atlas: null, idx: {} };
  const name = k => (typeof Char3D !== 'undefined' && Char3D.names(k)) || k;
  const art = k => (k === 'bia' || k === 'lia' || k === 'jessye') ? 'a' : 'o';
  const isTeen = p => typeof Char3D !== 'undefined' && Char3D.isTeen(p && p.age);
  /** vídeo da lição para este jogador (versão adolescente se houver; senão a infantil) */
  function media(L, p) { const v = LIB()[L.id]; if (!v) return null; const band = isTeen(p) && v.t ? 't' : 'k'; return v[band] ? Object.assign({ band }, v[band]) : v.k ? Object.assign({ band: 'k' }, v.k) : null; }
  const available = p => LESSONS.filter(L => { const m = media(L, p); return m && m.seg.length === L.steps.length; });
  const count = p => available(p).length;
  function thumb(L, band, step, cls = '') {
    const f = FR(), i = f.idx[`${L.id}-${band}-${step}`];
    if (!f.atlas || i === undefined) return `<span class="vm-thumb ${cls}" aria-hidden="true"></span>`;
    const c = f.atlas.cols, r = f.atlas.rows, x = i % c, y = Math.floor(i / c);
    return `<span class="vm-thumb ${cls}" aria-hidden="true" style="background-image:url('${f.atlas.f}');background-size:${c * 100}% ${r * 100}%;background-position:${c > 1 ? x / (c - 1) * 100 : 0}% ${r > 1 ? y / (r - 1) * 100 : 0}%"></span>`;
  }
  async function load(pid) { return Object.assign({ done: {} }, (await DB.settings.get(K(pid), {})) || {}); }
  async function markDone(pid, id) { const d = await load(pid); d.done[id] = Date.now(); await DB.settings.set(K(pid), d); }
  async function missionActive(pid, mid) { if (!mid) return false; try { const d = (await DB.settings.get('realm:' + pid, {})) || {}; return (d.active || []).includes(mid); } catch (err) { return false; } }

  /* ---------- Lista ---------- */
  async function screen(root, params = {}) {
    const p = App.profile; if (!p) return App.go('profiles');
    if (params.id) { const L = LESSONS.find(x => x.id === params.id); if (L && media(L, p)) return play(root, p, L); }
    const list = available(p), st = await load(p.id);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">🎬 Veja e faça</h2>
      <p class="screen-sub">Assista como os amigos fazem. Depois, é a sua vez!</p>
      <div class="vm-grid" id="vl"></div></section>`;
    const vl = U.$('#vl', root);
    if (!list.length) vl.innerHTML = '<div class="card"><p class="muted">Os vídeos ainda estão sendo preparados.</p></div>';
    list.forEach((L, i) => {
      const m = media(L, p), done = !!st.done[L.id];
      const b = U.el(`<button class="vm-card" style="--i:${i}" aria-label="${e(L.title)}. Com ${e(name(L.kid))}. ${e(L.where)}.${done ? ' Já assistido.' : ''}">
        ${thumb(L, m.band, 2)}<span class="vm-play" aria-hidden="true">▶</span>
        <span class="vm-cap"><b>${e(L.title)}</b><span class="small muted">${e(name(L.kid))} · ${e(L.where)}</span></span>${done ? '<span class="vm-done" aria-hidden="true">✅</span>' : ''}</button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('vmodel', { id: L.id }); };
      vl.appendChild(b);
    });
    Narrator.say(['Veja e faça. Escolha um vídeo.']);
  }

  /* ---------- Assistir ---------- */
  async function play(root, p, L) {
    const m = media(L, p), seg = m.seg, start = Date.now();
    const slowDefault = false;   // começa sempre na velocidade normal; o botão 🐢 deixa mais devagar
    root.innerHTML = `<section class="screen vm-player">
      <h2 class="screen-title">${e(L.title)}</h2>
      <div class="vm-stage" style="aspect-ratio:${m.w || 1} / ${m.h || 1};width:min(100%, calc(58vh * ${(m.w || 1) / (m.h || 1)}))"><video id="vv" playsinline preload="auto" aria-label="Vídeo: ${e(L.title)}"></video>
        <div class="vm-loading" id="vload">Carregando o vídeo…</div></div>
      <p class="vm-caption" id="vcap" aria-live="polite">Veja como ${art(L.kid)} ${e(name(L.kid))} faz.</p>
      <div class="vm-steps" id="vsteps">${L.steps.map((s, i) => `<button class="vm-step" data-s="${i}" aria-label="Ver o passo ${i + 1}: ${e(s)}">${thumb(L, m.band, i + 1)}<span>${i + 1}</span></button>`).join('')}</div>
      <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap;margin-top:12px">
        <button class="btn secondary" id="vagain">🔁 Ver de novo</button>
        <button class="btn secondary" id="vslow" aria-pressed="${slowDefault}">🐢 Devagar</button>
        <button class="btn success hidden" id="vnext">Agora é a sua vez ➜</button>
      </div></section>`;
    const v = U.$('#vv', root), cap = U.$('#vcap', root), nextB = U.$('#vnext', root);
    let slow = slowDefault, cur = -1, stopAt = null, watched = false, url = null;
    const rate = () => { v.playbackRate = slow ? 0.65 : 1; };
    const segOf = t => { for (let i = seg.length - 1; i >= 0; i--) if (t >= seg[i][0] - 0.05) return i; return 0; };
    const show = i => {   // só troca a legenda: o som é o do próprio vídeo
      cur = i; cap.textContent = `${i + 1} de ${seg.length}: ${L.steps[i]}`;
      U.$$('.vm-step', root).forEach((b, j) => b.classList.toggle('on', j === i));
    };
    const finishWatch = () => { watched = true; nextB.classList.remove('hidden'); cap.textContent = 'Muito bem! Agora é a sua vez.'; setTimeout(() => Audio.speak('Agora é a sua vez!'), 300); U.$$('.vm-step', root).forEach(b => b.classList.remove('on')); };
    v.addEventListener('timeupdate', () => {
      const t = v.currentTime, i = segOf(t);
      if (stopAt !== null && t >= stopAt - 0.08) { v.pause(); stopAt = null; return; }
      if (i !== cur) show(i);
    });
    v.addEventListener('ended', () => { if (stopAt === null) finishWatch(); });
    const go = (from, to = null) => { stopAt = to; v.currentTime = from + 0.01; cur = -1; rate(); v.play().catch(() => {}); };
    U.$('#vagain', root).onclick = () => { Audio.sfx('tap'); go(0); };
    U.$('#vslow', root).onclick = ev => { slow = !slow; ev.currentTarget.setAttribute('aria-pressed', slow); rate(); Audio.speak(slow ? 'Devagar.' : 'Velocidade normal.'); };
    U.$$('.vm-step', root).forEach(b => b.onclick = () => { const i = +b.dataset.s; Audio.sfx('tap'); go(seg[i][0], seg[i][1]); });
    nextB.onclick = () => { cleanup(); practice(root, p, L, m, start); };
    const cleanup = () => { try { v.pause(); } catch (err) { } if (url) URL.revokeObjectURL(url); url = null; Audio.resumeMusic(); };
    // som do vídeo no volume do jogo; a música de fundo para enquanto o vídeo está na tela
    const vol = (p.prefs && p.prefs.volume != null) ? p.prefs.volume : 0.6; v.volume = Math.max(0, Math.min(1, vol / 0.6));   // 60% no jogo (padrão) = volume cheio do vídeo
    Audio.stopSpeech(); Audio.stopMusic();
    App._vmCleanup = cleanup;
    // baixa o vídeo inteiro (fica guardado para usar sem internet e evita problemas de streaming no iPhone)
    try { const r = await fetch(m.f); if (!r.ok) throw new Error(r.status); url = URL.createObjectURL(await r.blob()); v.src = url; }
    catch (err) { v.src = m.f; }
    if (!root.contains(v)) return cleanup();
    v.addEventListener('playing', () => { const l = U.$('#vload', root); if (l) l.remove(); });
    v.addEventListener('error', () => { const l = U.$('#vload', root); if (l) l.textContent = 'Não foi possível abrir o vídeo. Verifique a internet e tente de novo.'; }, { once: true });
    // alguns celulares (iPhone) só tocam vídeo com som depois de um toque: aí aparece o botão ▶
    rate(); v.play().catch(() => {
      let l = U.$('#vload', root);
      if (!l) { l = U.el('<div class="vm-loading" id="vload"></div>'); U.$('.vm-stage', root).appendChild(l); }
      l.innerHTML = '<button class="btn big">▶ Assistir</button>'; l.style.background = 'rgba(255,255,255,.6)';
      l.querySelector('button').onclick = () => { l.remove(); go(0); };
    });
    load(p.id).then(st => { if (st.done[L.id] && !watched) nextB.classList.remove('hidden'); }).catch(() => {});
  }

  /* ---------- Praticar: ordem dos passos + o que o personagem fez ---------- */
  async function record(p, L, qid, prompt, choice, ok, attempt, t0) {
    try {
      await DB.attempts.add({ profileId: p.id, module: L.mod, activityId: 'video-' + L.id, questionId: L.id + '-' + qid, skill: L.skill, prompt, choice, expected: ok,
        attempt, firstTry: attempt === 1, durationMs: Date.now() - t0, ts: Date.now(), type: 'question', level: p.level });
    } catch (err) { console.error(err); }
  }
  function practice(root, p, L, m, start) {
    const n = L.steps.length, res = { order: false, q: false };
    let order = U.shuffle([...Array(n).keys()]);
    while (order.every((x, i) => x === i)) order = U.shuffle(order);
    let picked = [], tries = 0; const t0 = Date.now();
    const promptO = 'Toque nas cenas na ordem em que aconteceram.';
    const drawOrder = msg => {
      root.innerHTML = `<section class="screen vm-practice">
        <h2 class="screen-title">O que aconteceu primeiro?</h2>
        <p class="screen-sub">${e(promptO)}</p>
        <div class="vm-order">${order.map(s => { const k = picked.indexOf(s); return `<button class="vm-ord ${k >= 0 ? 'on' : ''}" data-s="${s}" aria-label="${e(L.steps[s])}${k >= 0 ? '. Escolhida como ' + (k + 1) : ''}">${thumb(L, m.band, s + 1)}${k >= 0 ? `<b class="vm-num">${k + 1}</b>` : ''}</button>`; }).join('')}</div>
        <p class="vm-msg" aria-live="polite">${msg ? e(msg) : ''}</p>
        <div class="row" style="justify-content:center;margin-top:10px">${picked.length ? '<button class="btn secondary small" id="vundo">↩ Desfazer</button>' : ''}</div></section>`;
      U.$$('.vm-ord', root).forEach(b => b.onclick = () => {
        const s = +b.dataset.s; if (picked.includes(s)) return;
        picked.push(s); Audio.sfx('tap'); Audio.speak(L.steps[s]);
        if (picked.length < n) return drawOrder();
        tries++;
        const ok = picked.every((x, i) => x === i);
        record(p, L, 'ordem', promptO, picked.map(x => x + 1).join('-'), ok, tries, t0);
        if (ok) { res.order = tries === 1; Audio.sfx('expected'); Audio.speak('Isso! Primeiro, depois, por último.'); drawOrderDone(); }
        else if (tries < 2) { Audio.sfx('other'); picked = []; drawOrder('Quase! Lembre do vídeo e tente de novo.'); Audio.speak('Quase! Lembre do vídeo e tente de novo.'); }
        else { picked = [...Array(n).keys()]; Audio.speak('Veja a ordem certa.'); drawOrderDone(true); }
      });
      const u = U.$('#vundo', root); if (u) u.onclick = () => { picked.pop(); drawOrder(); };
    };
    const drawOrderDone = shown => {
      root.innerHTML = `<section class="screen vm-practice">
        <h2 class="screen-title">${shown ? 'A ordem certa é esta' : 'Muito bem!'}</h2>
        <ol class="vm-seq">${L.steps.map((s, i) => `<li>${thumb(L, m.band, i + 1)}<span><b>${i + 1}.</b> ${e(s)}</span></li>`).join('')}</ol>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn success" id="vgo">Continuar ➜</button></div></section>`;
      U.$('#vgo', root).onclick = () => { Audio.sfx('tap'); ask(); };
    };
    const ask = () => {
      const opts = U.shuffle([{ t: L.q.ok[0], i: L.q.ok[1], ok: true }].concat(L.q.bad.map(([t, i]) => ({ t, i, ok: false }))));
      let qt = 0; const tq = Date.now();
      root.innerHTML = `<section class="screen vm-practice">
        <h2 class="screen-title">${e(L.q.p)}</h2>
        <div class="vm-opts">${opts.map((o, i) => `<button class="btn secondary vm-opt" data-i="${i}"><span aria-hidden="true">${o.i}</span> ${e(o.t)}</button>`).join('')}</div>
        <p class="vm-msg" aria-live="polite"></p></section>`;
      Audio.speak(L.q.p);
      U.$$('.vm-opt', root).forEach(b => b.onclick = async () => {
        const o = opts[+b.dataset.i]; qt++;
        record(p, L, 'acao', L.q.p, o.t, o.ok, qt, tq);
        if (!o.ok) { Audio.sfx('other'); b.disabled = true; b.classList.add('off'); const msg = 'Hum, não foi isso. O que aconteceu no vídeo?'; U.$('.vm-msg', root).textContent = msg; Audio.speak(msg); return; }
        res.q = qt === 1; Audio.sfx('expected'); b.classList.add('ok');
        U.$$('.vm-opt', root).forEach(x => x.disabled = true);
        setTimeout(() => end(), 700);
      });
    };
    const end = async () => {
      const act = await missionActive(p.id, L.mission);
      const say = `Agora tente fazer igual ${art(L.kid)} ${name(L.kid)}, de verdade! ${act ? 'Essa é uma das suas missões da semana.' : 'Conte para um adulto quando conseguir.'}`;
      root.innerHTML = `<section class="screen vm-practice card" style="max-width:560px;margin:0 auto;text-align:center">
        <img src="${Char3D.src(L.kid, 'orgulho', p.age)}" alt="" style="width:150px;height:150px;object-fit:contain">
        <h2>Agora é com você!</h2><p>${e(say)}</p>
        <div class="row" style="justify-content:center"><button class="btn success" id="vfin">Pegar minhas estrelas ⭐</button></div></section>`;
      Audio.speak(say);
      U.$('#vfin', root).onclick = async () => {
        await markDone(p.id, L.id);
        const first = (res.order ? 1 : 0) + (res.q ? 1 : 0);
        const r = await Engine.award(p, { moduleId: MOD, activityId: 'video-' + L.id, stars: first === 2 ? 3 : 2, xp: 12, start, questions: 2, firstTry: first });
        App.go('reward', { result: Object.assign({ rate: first / 2, answered: 2, adaptMsg: null, moduleId: MOD }, r), module: MOD, again: 'vmodel', againParams: { id: L.id } }, { replace: true });
      };
    };
    drawOrder();
    Audio.speak(promptO);
  }

  /* ---------- Área dos responsáveis ---------- */
  async function parentCard(p) {
    const list = available(p), st = await load(p.id);
    if (!list.length) return '';
    return `<div class="card"><h3>🎬 Veja e faça (modelagem em vídeo)</h3>
      <p class="small muted">Vídeos curtos dos personagens fazendo a habilidade, passo a passo. Depois de assistir, a criança põe as cenas em ordem e responde o que o personagem fez. As respostas entram no domínio por habilidade e nas metas.</p>
      <table class="data"><thead><tr><th>Vídeo</th><th>Habilidade</th><th>Visto</th><th>Dica para a vida real</th></tr></thead><tbody>
      ${list.map(L => `<tr><td>${e(L.title)}</td><td>${e(L.skill)}</td><td>${st.done[L.id] ? U.fmtDate(st.done[L.id]) : '—'}</td><td class="small">${e(L.tip)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  return { LESSONS, screen, count, available, parentCard, cleanup: () => { if (App._vmCleanup) { App._vmCleanup(); App._vmCleanup = null; } } };
})();
