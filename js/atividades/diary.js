/* =========================================================
   diary.js — Diário de emoções (termômetro do dia)
   A criança escolhe como está, quanto (pouquinho, médio, muito)
   e, se quiser, o que aconteceu. Um registro por momento;
   fica em settings ('diary:<id>') — só no aparelho, entra no backup.
   ========================================================= */
'use strict';

const Diary = (() => {
  const e = s => U.esc(s);
  const key = pid => 'diary:' + pid;
  const BASIC = ['alegria', 'tristeza', 'raiva', 'medo', 'calma', 'surpresa'];
  const MORE = ['ansiedade', 'frustracao', 'orgulho', 'tedio', 'confusao', 'nojo'];
  const LEVELS = [{ id: 1, t: 'Um pouquinho' }, { id: 2, t: 'Médio' }, { id: 3, t: 'Muito' }];
  const WHY = [
    { id: 'escola', t: 'Escola', i: '🏫' }, { id: 'casa', t: 'Casa', i: '🏠' }, { id: 'amigos', t: 'Amigos', i: '🧒' },
    { id: 'familia', t: 'Família', i: '👨‍👩‍👧' }, { id: 'corpo', t: 'Meu corpo', i: '🤒' }, { id: 'jogo', t: 'Brincadeira', i: '🎮' },
    { id: 'outro', t: 'Outra coisa', i: '💭' }, { id: 'nao-sei', t: 'Não sei', i: '🤷' }
  ];
  const label = id => (Content.emo(id) || {}).label || id;
  /** Tela da criança pergunta "Como você está agora?" → estado concordando com o jogador (Feliz, Frustrada, Ansioso...). */
  const stateLabel = id => (typeof Gender !== 'undefined' && Gender.EMO_STATE[id] ? Gender.emoAnswer(id, 'estado', Gender.female()) : label(id));

  async function all(pid) { return ((await DB.settings.get(key(pid), [])) || []).slice(); }
  async function add(pid, entry) { const list = await all(pid); list.push(entry); await DB.settings.set(key(pid), list.slice(-400)); }
  async function today(pid) { const k = U.dayKey(); return (await all(pid)).filter(x => U.dayKey(new Date(x.ts)) === k); }

  /* ---------- Tela da criança ---------- */
  async function screen(root) {
    const p = App.profile;
    const kid = p.avatar && Char3D.KIDS.includes(p.avatar.kid) ? p.avatar.kid : 'teo';
    const emos = BASIC.concat(p.level >= 3 ? MORE : []).filter(id => Char3D.has(id));
    const st = { emo: null, lvl: null, why: null };
    const draw = () => {
      root.innerHTML = `<section class="screen diary">
        <h2 class="screen-title">Como você está agora?</h2>
        <p class="screen-sub">Toque na carinha que mostra o que você sente. Não existe resposta errada.</p>
        <div class="diary-emos">${emos.map(id => `<button class="diary-emo ${st.emo === id ? 'on' : ''}" data-e="${id}" aria-pressed="${st.emo === id}">
          <img src="${Char3D.src(kid, id)}" alt="" draggable="false"><span>${e(stateLabel(id))}</span></button>`).join('')}</div>
        ${st.emo ? `<h3 class="diary-q">Quanto?</h3>
          <div class="diary-therm">${LEVELS.map(l => `<button class="therm-btn lv${l.id} ${st.lvl === l.id ? 'on' : ''}" data-l="${l.id}" aria-pressed="${st.lvl === l.id}"><span class="therm-bar"><i></i></span>${e(l.t)}</button>`).join('')}</div>` : ''}
        ${st.lvl ? `<h3 class="diary-q">Tem a ver com o quê? <small>(se quiser)</small></h3>
          <div class="diary-why">${WHY.map(w => `<button class="why-btn ${st.why === w.id ? 'on' : ''}" data-w="${w.id}" aria-pressed="${st.why === w.id}"><span aria-hidden="true">${w.i}</span>${e(w.t)}</button>`).join('')}</div>
          <div class="row" style="justify-content:center;margin-top:18px"><button class="btn success" id="dsave">Guardar no meu diário</button></div>` : ''}
      </section>`;
      U.$$('.diary-emo', root).forEach(b => b.onclick = () => { st.emo = b.dataset.e; Audio.sfx('tap'); Audio.speak(stateLabel(st.emo)); draw(); const t = U.$('.diary-therm', root); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      U.$$('.therm-btn', root).forEach(b => b.onclick = () => { st.lvl = +b.dataset.l; Audio.sfx('tap'); Audio.speak(LEVELS[st.lvl - 1].t); draw(); const w = U.$('.diary-why', root); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      U.$$('.why-btn', root).forEach(b => b.onclick = () => { st.why = st.why === b.dataset.w ? null : b.dataset.w; Audio.sfx('tap'); draw(); });
      const sv = U.$('#dsave', root);
      if (sv) sv.onclick = async () => {
        await add(p.id, { ts: Date.now(), emo: st.emo, lvl: st.lvl, why: st.why });
        Audio.sfx('expected');
        const calmHint = ['raiva', 'medo', 'ansiedade', 'frustracao', 'tristeza'].includes(st.emo) && st.lvl >= 2;
        root.innerHTML = `<section class="screen diary card" style="max-width:560px;margin:0 auto;text-align:center">
          <img src="${Char3D.src(kid, st.emo)}" alt="" style="width:160px;height:160px;object-fit:contain">
          <h2>Que bom que você contou!</h2>
          <p>${calmHint ? 'Tudo bem sentir isso. Quer ir para o espaço de tranquilidade respirar um pouco?' : 'Seu sentimento foi guardado no diário.'}</p>
          <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap">
            ${calmHint ? '<button class="btn" id="dcalm">Ir para a tranquilidade</button>' : ''}
            <button class="btn ${calmHint ? 'secondary' : 'success'}" id="dhome">Voltar ao início</button></div></section>`;
        Audio.speak(calmHint ? 'Que bom que você contou. Tudo bem sentir isso. Quer respirar um pouco?' : 'Que bom que você contou!');
        const c = U.$('#dcalm', root); if (c) c.onclick = () => App.go('calm', {}, { replace: true });
        U.$('#dhome', root).onclick = () => App.go('menu', {}, { replace: true });
      };
    };
    draw();
    Audio.speak('Como você está agora? Toque na carinha.');
  }

  /* ---------- Resumo para os responsáveis ---------- */
  async function parentCard(p) {
    const list = (await all(p.id)).filter(x => x.ts > Date.now() - 14 * 864e5);
    if (!list.length) return `<div class="card" style="margin-top:16px"><h3>📔 Diário de emoções</h3><p class="small muted" style="margin:0">${e(p.name)} ainda não registrou emoções no diário. Ele fica no início do jogo, em "Explorar mais".</p></div>`;
    const cnt = {}; list.forEach(x => { cnt[x.emo] = (cnt[x.emo] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const LV = ['', 'pouquinho', 'médio', 'muito'];
    const whyT = id => (WHY.find(w => w.id === id) || {}).t || '';
    const recent = list.slice(-6).reverse();
    return `<div class="card" style="margin-top:16px"><h3>📔 Diário de emoções <small class="muted">(últimos 14 dias)</small></h3>
      <p style="margin:0 0 8px">${list.length} registro(s). Mais frequentes: ${top.map(([id, n]) => `<b>${e(label(id))}</b> (${n})`).join(', ')}.</p>
      <div class="table-wrap"><table class="data"><tr><th>Quando</th><th>Emoção</th><th>Quanto</th><th>Tem a ver com</th></tr>
      ${recent.map(x => `<tr><td>${U.fmtDateTime(x.ts)}</td><td>${e(label(x.emo))}</td><td>${LV[x.lvl] || ''}</td><td>${e(whyT(x.why))}</td></tr>`).join('')}</table></div>
      <p class="small muted" style="margin:8px 0 0">Registro feito pela própria criança. Serve para conversar sobre o que ela sentiu, não como avaliação.</p></div>`;
  }
  /** Linhas para a planilha */
  async function sheetRows(p, inPer) {
    const LV = ['', 'Um pouquinho', 'Médio', 'Muito'];
    const whyT = id => (WHY.find(w => w.id === id) || {}).t || '';
    return [['Data e hora', 'Emoção', 'Intensidade', 'Tem a ver com']].concat((await all(p.id)).filter(x => inPer(x.ts)).map(x => [new Date(x.ts), label(x.emo), LV[x.lvl] || '', whyT(x.why)]));
  }

  return { screen, all, today, parentCard, sheetRows };
})();
