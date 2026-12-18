/* =========================================================
   calm.js — MEU ESPAÇO DE TRANQUILIDADE
   Abre de qualquer tela (botão de folha no cabeçalho).
   Ambientes calmos, sons opcionais com volume próprio,
   respiração opcional, objetos para tocar, cor e luz,
   "como estou me sentindo" e botões de pausa e ajuda.
   Nada é obrigatório e não há pontuação.
   ========================================================= */
'use strict';

const Calm = (() => {
  const e = U.esc;
  const ENVS = {
    ceu: { name: 'Céu de estrelas', bg: ['#1f2a5a', '#3b3f8f'], item: '⭐', sound: 'vento' },
    mar: { name: 'Praia calma', bg: ['#7fc8f2', '#f3e2b8'], item: '🐚', sound: 'mar' },
    floresta: { name: 'Floresta', bg: ['#a8dba8', '#5c9e6f'], item: '🍃', sound: 'vento' },
    quarto: { name: 'Cantinho aconchegante', bg: ['#f6d9c4', '#d9b8e8'], item: '🫧', sound: 'chuva' }
  };
  const FEEL = [['alegria', 'Bem'], ['calma', '{Calmo|Calma}'], ['tristeza', 'Triste'], ['raiva', '{Bravo|Brava}'], ['medo', 'Com medo'], ['surpresa', '{Confuso|Confusa}']];
  let state = { env: 'mar', sound: 'silencio', vol: .4, hue: 0, light: 1, breathing: false };

  function screen(root) {
    const p = App.profile;
    try { Object.assign(state, JSON.parse(localStorage.getItem('calm-' + (p ? p.id : 0)) || '{}')); } catch (err) { /* segue */ }
    const save = () => { try { localStorage.setItem('calm-' + (p ? p.id : 0), JSON.stringify(state)); } catch (err) { /* segue */ } };
    Audio.stopSpeech();
    if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'visita', skill: 'Espaço de tranquilidade', type: 'calm', choice: 'Visitou' });
    const kid = p && p.avatar && Char3D.KIDS.includes(p.avatar.kid) ? p.avatar.kid : 'jessye';
    root.innerHTML = `<section class="screen calm-screen">
      <div class="calm-stage" id="stage"><div class="calm-float" id="float"></div>
        <div class="breath ${state.breathing ? '' : 'hidden'}" id="breath"><span id="btxt">Inspire</span></div></div>
      <div class="calm-panel card">
        <h2 class="screen-title" style="margin-top:0">Meu espaço de tranquilidade</h2>
        <p class="screen-sub">Fique o tempo que quiser. Tudo aqui é opcional.</p>
        <div class="calm-row"><b>Ambiente</b><div class="chips" id="envs">${Object.entries(ENVS).map(([k, v]) => `<button class="chip-btn ${k === state.env ? 'active' : ''}" data-k="${k}">${e(v.name)}</button>`).join('')}</div></div>
        <div class="calm-row"><b>Som</b><div class="chips" id="snds">${[['silencio', 'Silêncio'], ['chuva', 'Chuva'], ['mar', 'Mar'], ['vento', 'Vento']].map(([k, l]) => `<button class="chip-btn ${k === state.sound ? 'active' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
          <label class="calm-slider">Volume <input type="range" min="0" max="1" step=".05" value="${state.vol}" id="vol" aria-label="Volume do som"></label></div>
        <div class="calm-row"><b>Cor e luz</b><label class="calm-slider">Cor <input type="range" min="0" max="360" value="${state.hue}" id="hue" aria-label="Cor"></label><label class="calm-slider">Luz <input type="range" min=".55" max="1.1" step=".05" value="${state.light}" id="light" aria-label="Luz"></label></div>
        <div class="calm-row"><button class="btn secondary" id="breathe">${state.breathing ? 'Parar respiração' : 'Respirar juntos'}</button></div>
        <div class="calm-row"><b>Como estou me sentindo?</b><div class="feel-grid">${FEEL.map(([k, l]) => `<button class="feel" data-k="${k}">${Char3D.html(kid, k, { mode: 'head', static: true, sound: false })}<span>${U.esc(l)}</span></button>`).join('')}</div></div>
        <div class="calm-actions"><button class="btn" id="pause">⏸️ Preciso de uma pausa</button><button class="btn accent" id="help">🆘 Preciso de ajuda</button></div>
      </div></section>`;
    const stage = U.$('#stage', root), fl = U.$('#float', root);
    const paint = () => {
      const env = ENVS[state.env];
      stage.style.background = `linear-gradient(180deg, ${env.bg[0]}, ${env.bg[1]})`;
      stage.style.filter = `hue-rotate(${state.hue}deg) brightness(${state.light})`;
      const n = document.body.classList.contains('low-stim') ? 5 : 9;
      fl.innerHTML = Array.from({ length: n }, (_, i) => `<button class="calm-obj" aria-label="Objeto para tocar" style="left:${6 + (i * 37) % 86}%;top:${10 + (i * 23) % 60}%;--d:${9 + (i % 4) * 2}s">${env.item}</button>`).join('');
      U.$$('.calm-obj', fl).forEach(b => b.onclick = () => { b.classList.add('glow'); Audio.tone(state.env === 'ceu' ? 'sino' : 'pop'); setTimeout(() => b.classList.remove('glow'), 1500); });
    };
    paint();
    const pick = (sel, key, after) => U.$$(sel + ' .chip-btn', root).forEach(b => b.onclick = () => { state[key] = b.dataset.k; U.$$(sel + ' .chip-btn', root).forEach(x => x.classList.toggle('active', x === b)); save(); after(); });
    pick('#envs', 'env', paint);
    pick('#snds', 'sound', () => Audio.ambient(state.sound, state.vol));
    U.$('#vol', root).oninput = ev => { state.vol = +ev.target.value; Audio.ambientVolume(state.vol); save(); };
    U.$('#hue', root).oninput = ev => { state.hue = +ev.target.value; paint(); save(); };
    U.$('#light', root).oninput = ev => { state.light = +ev.target.value; paint(); save(); };
    if (state.sound !== 'silencio') Audio.ambient(state.sound, state.vol);
    // respiração: 4 s inspirar, 4 s soltar
    let timer = null;
    const breath = U.$('#breath', root), btxt = U.$('#btxt', root);
    const runBreath = () => {
      clearInterval(timer);
      if (!state.breathing) { breath.classList.add('hidden'); return; }
      breath.classList.remove('hidden');
      let inhale = true; btxt.textContent = 'Inspire'; breath.classList.add('in');
      timer = setInterval(() => { if (!breath.isConnected) return clearInterval(timer); inhale = !inhale; btxt.textContent = inhale ? 'Inspire' : 'Solte o ar'; breath.classList.toggle('in', inhale); }, 4000);
    };
    runBreath();
    U.$('#breathe', root).onclick = ev => { state.breathing = !state.breathing; ev.target.textContent = state.breathing ? 'Parar respiração' : 'Respirar juntos'; save(); runBreath(); if (state.breathing) Audio.speak('Vamos respirar juntos. Inspire quando o círculo crescer e solte o ar quando ele diminuir.'); };
    U.$$('.feel', root).forEach(b => b.onclick = () => {
      U.$$('.feel', root).forEach(x => x.classList.toggle('on', x === b));
      const label = Gender.t(FEEL.find(f => f[0] === b.dataset.k)[1]);
      if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'sentimento', skill: 'Identificação de sentimentos', type: 'calm', choice: label });
      Audio.speak(`Você está se sentindo ${label.toLowerCase()}. Que bom que você contou.`);
    });
    U.$('#pause', root).onclick = () => {
      Audio.stopSpeech(); U.toast('Pausa. Fique aqui o tempo que precisar.', 'ok');
      if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'pausa', skill: 'Pedido de pausa', type: 'help', choice: 'Pediu pausa' });
    };
    U.$('#help', root).onclick = async () => {
      if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'ajuda', skill: 'Pedido de ajuda', type: 'help', choice: 'Pediu ajuda' });
      Audio.speak('Eu preciso de ajuda, por favor.', true);
      await U.modal({ title: 'Preciso de ajuda', body: '<p style="font-size:1.6rem;font-weight:700;text-align:center">🆘 Eu preciso de ajuda, por favor.</p><p class="muted" style="text-align:center">Mostre esta tela para um adulto.</p>', buttons: [{ label: 'Ok', value: true }] });
    };
    // ao sair da tela, o som some devagar
    const obs = new MutationObserver(() => { if (!stage.isConnected) { Audio.stopAmbient(); clearInterval(timer); obs.disconnect(); } });
    obs.observe(U.$('#app'), { childList: true });
  }

  return { screen };
})();
