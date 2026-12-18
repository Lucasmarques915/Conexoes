/* =========================================================
   games.js — minijogos interativos usados pelos módulos
   memória, sequência, classificar/arrastar, padrões, diferente,
   contar, ligar pares, trajeto, quebra-cabeça, bolhas,
   sons, emoção pela voz, texturas e "toque em tudo que...".
   • Sem tempo limite e sem perder pontos.
   • Tudo que se arrasta também funciona tocando (controle alternativo).
   • A dificuldade (q.diff 1–3) muda o tamanho de cada jogo.
   ========================================================= */
'use strict';

const Games = (() => {
  const e = U.esc;
  let curApi = null, curGame = null;
  /** figura do minijogo: imagem nova (ICO-…) se já instalada, senão o emoji */
  const gi = (emoji, text) => (typeof GameIcons !== 'undefined' ? GameIcons.html(emoji, text, curGame) : emoji);
  const lvl = () => (App.profile ? App.profile.level : 2);
  const small = () => lvl() === 1;
  const byDiff = (d, a, b, c) => (d <= 1 ? a : d === 2 ? b : c);

  /* ---------- casca comum: progresso, enunciado, área do jogo, retorno ---------- */
  function render(root, q, ctx) {
    curGame = q.game;
    const r = Engine.getRound();
    const mod = Content.MODULES.find(m => m.id === r.moduleId);
    root.innerHTML = `<section class="screen activity game-screen">
      ${ActKit.head(mod ? mod.title : '', { index: r.index, total: r.questions.length })}
      ${ActKit.prompt(q.prompt, { label: 'Ouvir a instrução', whole: true })}
      <div class="game-area card" id="game"></div>
      <div id="fb"></div>
    </section>`;
    U.$('.speak', root).onclick = () => Narrator.say([q.prompt], { force: true });
    Audio.setLast(q.prompt);
    const area = U.$('#game', root), fb = U.$('#fb', root);
    let reported = false, firstOk = true;
    const api = {
      area, q,
      /** erro gentil: registra só a primeira vez e mostra uma dica, sem bloquear */
      miss(hint) {
        Audio.sfx('other');
        if (firstOk) { firstOk = false; Engine.answerResult({ expected: false, choice: 'Tentou de outro jeito' }); }
        if (hint) { U.toast(hint); Narrator.say([hint]); }
      },
      /** concluiu o jogo */
      async done(msg, choice) {
        if (reported) return; reported = true;
        await Engine.answerResult({ expected: true, choice: choice || 'Concluiu' });
        Audio.sfx('expected'); FX.sparkle(area);
        const title = U.pick(Content.MESSAGES_EXPECTED);
        fb.innerHTML = `<div class="feedback expected" role="status"><div class="f-icon"><img src="assets/ui/star.webp?v=2" alt="" style="width:52px"></div><div>
          <div class="f-title">${e(title)}</div><div>${e(msg || '')}</div>
          <div class="f-actions"><button class="btn success" id="next">Continuar ${Icons.get('arrow')}</button></div></div></div>`;
        Narrator.say([title, msg || '']);
        U.$('#next', root).onclick = ctx.next; U.$('#next', root).focus();
        fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };
    Narrator.say([q.prompt]);
    curApi = api;
    (G[q.game] || G.fallback)(api);
  }

  const svgIcon = (emoji, x, y, size, attrs) => (typeof GameIcons !== 'undefined' ? GameIcons.svg(emoji, curGame, x, y, size, attrs) : null);
  const tile = (t, i, cls = '', attrs = '') => `<button type="button" class="g-tile ${cls}" ${attrs} aria-label="${e(t)}"><span class="g-ic" aria-hidden="true">${gi(i, t)}</span><span class="g-t">${e(t)}</span></button>`;
  const shake = el => { el.classList.remove('g-shake'); void el.offsetWidth; el.classList.add('g-shake'); };

  /* ======================= JOGOS ======================= */
  const G = {
    fallback(api) { api.area.innerHTML = '<p>Atividade indisponível.</p>'; api.done(''); },

    /* ---- Sequência: tocar nas etapas na ordem certa ---- */
    sequence(api) {
      const q = api.q;
      const n = Math.min(q.steps.length, small() ? 3 : byDiff(q.diff, 3, 4, 6));
      const steps = q.steps.slice(0, n);
      let next = 0;
      api.area.innerHTML = `<div class="seq-slots">${steps.map((_, i) => `<div class="seq-slot" data-s="${i}"><span class="seq-n">${i + 1}</span></div>`).join('')}</div>
        <p class="g-hint">Toque nas figuras na ordem certa.</p><div class="g-tray">${U.shuffle(steps.map((s, i) => ({ s, i }))).map(x => tile(x.s.t, x.s.i, '', `data-i="${x.i}"`)).join('')}</div>`;
      U.$$('.g-tray .g-tile', api.area).forEach(b => b.onclick = () => {
        const i = +b.dataset.i;
        if (i !== next) { shake(b); api.miss(next === 0 ? 'Pense: o que vem primeiro?' : 'Quase! O que vem logo depois?'); return; }
        Audio.sfx('select');
        const slot = U.$(`.seq-slot[data-s="${next}"]`, api.area);
        slot.innerHTML = `<span class="seq-n">${next + 1}</span><span class="g-ic">${gi(steps[i].i, steps[i].t)}</span><span class="g-t">${e(steps[i].t)}</span>`;
        slot.classList.add('filled'); b.remove();
        Audio.speak(steps[i].t);
        next++;
        if (next === steps.length) api.done('Você colocou tudo na ordem certa!', steps.map(s => s.t).join(' → '));
      });
    },

    /* ---- Classificar / arrastar para a caixa (arrasta ou toca) ---- */
    sort(api) {
      const q = api.q;
      const n = Math.min(q.items.length, small() ? 3 : byDiff(q.diff, 4, 6, 8));
      const items = U.shuffle(q.items).slice(0, n);
      let left = items.length, picked = null;
      api.area.innerHTML = `<p class="g-hint">Arraste ou toque na figura e depois no lugar certo.</p>
        <div class="g-tray">${items.map((it, k) => tile(it.t, it.i, 'drag', `data-k="${k}"`)).join('')}</div>
        <div class="g-bins ${q.bins.length === 1 ? 'one' : ''}">${q.bins.map((bn, j) => `<button type="button" class="g-bin" data-b="${j}"><span class="g-ic">${gi(bn.i, bn.t)}</span><b>${e(bn.t)}</b><span class="g-in"></span></button>`).join('')}</div>`;
      const drop = (k, j, el) => {
        const it = items[k];
        if (it.bin !== j) { shake(el); api.miss(`Hum, ${it.t.toLowerCase()} vai em outro lugar.`); return; }
        Audio.sfx('select');
        U.$(`.g-bin[data-b="${j}"] .g-in`, api.area).insertAdjacentHTML('beforeend', `<span>${gi(it.i, it.t)}</span>`);
        el.remove(); picked = null; left--;
        if (!left) api.done(q.bins.length === 1 ? 'Tudo guardado!' : 'Tudo no lugar certo!');
      };
      U.$$('.g-tile.drag', api.area).forEach(el => {
        el.onclick = () => { U.$$('.g-tile.drag', api.area).forEach(x => x.classList.toggle('picked', x === el)); picked = el; Audio.sfx('tap'); };
        dragify(el, (x, y) => {
          const bin = document.elementsFromPoint(x, y).map(n => n.closest && n.closest('.g-bin')).find(Boolean);
          if (bin) drop(+el.dataset.k, +bin.dataset.b, el);
        });
      });
      U.$$('.g-bin', api.area).forEach(b => b.onclick = () => { if (picked) drop(+picked.dataset.k, +b.dataset.b, picked); else U.toast('Primeiro toque em uma figura.'); });
    },

    /* ---- Toque em tudo que... (mochila) ---- */
    pickmany(api) {
      const q = api.q;
      api.area.innerHTML = `<div class="g-grid">${q.items.map((it, k) => tile(it.t, it.i, 'pick', `data-k="${k}" aria-pressed="false"`)).join('')}</div><div class="g-actions"><button class="btn success" id="ready">Pronto ${Icons.get('check')}</button></div>`;
      U.$$('.pick', api.area).forEach(b => b.onclick = () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); Audio.sfx('toggle'); });
      U.$('#ready', api.area).onclick = () => {
        const sel = U.$$('.pick', api.area).map(b => b.classList.contains('on'));
        const missing = q.items.filter((it, k) => it.ok && !sel[k]), extra = q.items.filter((it, k) => !it.ok && sel[k]);
        if (!missing.length && !extra.length) return api.done('Mochila pronta! Você lembrou de tudo.', q.items.filter(i => i.ok).map(i => i.t).join(', '));
        api.miss(missing.length ? `Falta alguma coisa. Que tal ${missing[0].t.toLowerCase()}?` : `${extra[0].t} não precisa ir.`);
      };
    },

    /* ---- Memória ---- */
    memory(api) {
      const q = api.q;
      const pairs = small() ? 2 : byDiff(q.diff, 3, 4, 6);
      let faces;
      if (q.faces) faces = U.shuffle(Content.NPCS.flatMap(k => ['alegria', 'surpresa', 'calma'].map(em => `<img src="${Char3D.src(k, em)}" alt="">`))).slice(0, pairs);
      else faces = U.shuffle(q.items).slice(0, pairs).map(f => gi(f));
      const cards = U.shuffle(faces.flatMap((f, i) => [{ f, i }, { f, i }]));
      api.area.innerHTML = `<div class="mem-grid c${cards.length}">${cards.map((c, k) => `<button type="button" class="mem-card" data-k="${k}" aria-label="Carta ${k + 1}"><span class="mem-back"><img src="assets/ui/star.webp?v=2" alt=""></span><span class="mem-front">${c.f}</span></button>`).join('')}</div><p class="g-hint" id="moves">Toque em duas cartas.</p>`;
      let open = [], found = 0, moves = 0, lock = false;
      U.$$('.mem-card', api.area).forEach(b => b.onclick = () => {
        if (lock || b.classList.contains('up')) return;
        b.classList.add('up'); open.push(b); Audio.sfx('tap');
        if (open.length < 2) return;
        moves++; U.$('#moves', api.area).textContent = `Jogadas: ${moves}`;
        const [a, c] = open; open = [];
        if (cards[+a.dataset.k].i === cards[+c.dataset.k].i) {
          a.classList.add('ok'); c.classList.add('ok'); found++; Audio.sfx('select');
          if (found === pairs) api.done(`Você encontrou todos os pares em ${moves} jogadas!`, `${moves} jogadas`);
        } else { lock = true; setTimeout(() => { a.classList.remove('up'); c.classList.remove('up'); lock = false; }, 1000); }
      });
    },

    /* ---- Encontre o diferente ---- */
    odd(api) {
      const q = api.q;
      const n = small() ? 4 : byDiff(q.diff, 4, 9, 16);
      const pos = Math.floor(Math.random() * n);
      api.area.innerHTML = `<div class="odd-grid c${n}">${Array.from({ length: n }, (_, i) => `<button type="button" class="odd-cell" data-i="${i}" aria-label="Figura ${i + 1}">${i === pos ? gi(q.other) : gi(q.base)}</button>`).join('')}</div>`;
      U.$$('.odd-cell', api.area).forEach(b => b.onclick = () => {
        if (+b.dataset.i === pos) { b.classList.add('ok'); api.done('Você encontrou! Ótima atenção.'); }
        else { shake(b); api.miss('Olhe com calma, procure a cor ou o desenho diferente.'); }
      });
    },

    /* ---- Contar ---- */
    count(api) {
      const q = api.q;
      const [a, b] = small() ? [1, 3] : byDiff(q.diff, [2, 5], [3, 8], [5, 12]);
      const n = a + Math.floor(Math.random() * (b - a + 1));
      const opts = U.shuffle([n, n + 1, Math.max(1, n - 1) === n ? n + 2 : n - 1].filter((v, i, s) => s.indexOf(v) === i)).slice(0, small() ? 2 : 3);
      if (!opts.includes(n)) opts[0] = n;
      api.area.innerHTML = `<div class="count-box">${Array.from({ length: n }, () => `<span>${gi(q.icon)}</span>`).join('')}</div><div class="g-row">${U.shuffle(opts).map(v => `<button type="button" class="btn secondary big num" data-v="${v}">${v}</button>`).join('')}</div>`;
      U.$$('.num', api.area).forEach(b => b.onclick = () => { if (+b.dataset.v === n) api.done(`Isso! São ${n}.`, String(n)); else { shake(b); api.miss('Conte devagar, apontando cada uma.'); } });
    },

    /* ---- Ligar pares (toque à esquerda e depois à direita) ---- */
    match(api) {
      const q = api.q;
      const n = small() ? 2 : byDiff(q.diff, 3, 4, 5);
      const pairs = U.shuffle(q.pairs).slice(0, n);
      const right = U.shuffle(pairs.map((p, i) => ({ v: p[1], i })));
      let sel = null, done = 0;
      const rv = v => q.textRight ? `<span class="g-t big">${e(v)}</span>` : `<span class="g-ic">${gi(v)}</span>`;
      api.area.innerHTML = `<p class="g-hint">Toque em um item da esquerda e depois no par da direita.</p><div class="match-cols"><div>${pairs.map((p, i) => `<button type="button" class="g-tile m-l" data-i="${i}"><span class="g-ic">${q.textRight ? gi(p[0], p[1]) : gi(p[0])}</span></button>`).join('')}</div><div>${right.map(r => `<button type="button" class="g-tile m-r" data-i="${r.i}">${rv(r.v)}</button>`).join('')}</div></div>`;
      U.$$('.m-l', api.area).forEach(b => b.onclick = () => { if (b.classList.contains('ok')) return; sel = b; U.$$('.m-l', api.area).forEach(x => x.classList.toggle('picked', x === b)); Audio.sfx('tap'); });
      U.$$('.m-r', api.area).forEach(b => b.onclick = () => {
        if (b.classList.contains('ok')) return;
        if (!sel) return U.toast('Primeiro toque em um item da esquerda.');
        if (sel.dataset.i === b.dataset.i) {
          const c = `hsl(${(done * 67) % 360} 70% 88%)`;
          [sel, b].forEach(x => { x.classList.add('ok'); x.classList.remove('picked'); x.style.background = c; });
          sel = null; done++; Audio.sfx('select');
          if (done === pairs.length) api.done('Todos os pares ligados!');
        } else { shake(b); api.miss('Esse não combina. Tente outro.'); }
      });
    },

    /* ---- Padrões / completar sequência de cores ---- */
    pattern(api) {
      const q = api.q;
      const pal = q.colors ? ['🔴', '🔵', '🟡', '🟢', '🟣'] : U.pick([['⭐', '🌙', '☀️', '☁️'], ['🍎', '🍌', '🍇', '🍊'], ['🐶', '🐱', '🐰', '🐸']]);
      const set = U.shuffle(pal);
      const units = small() ? [[0, 1]] : byDiff(q.diff, [[0, 1]], [[0, 0, 1], [0, 1, 2]], [[0, 1, 1, 2], [0, 1, 2, 3], [0, 0, 1, 2]]);
      const unit = U.pick(units).map(i => set[i]);
      const len = unit.length * 2 + Math.floor(Math.random() * unit.length);
      const seq = Array.from({ length: len }, (_, i) => unit[i % unit.length]);
      const answer = unit[len % unit.length];
      const opts = U.shuffle([...new Set([answer, ...U.shuffle(set.slice(0, 4))])].slice(0, small() ? 2 : 3));
      if (!opts.includes(answer)) opts[0] = answer;
      api.area.innerHTML = `<div class="pat-row">${seq.map(s => `<span>${s}</span>`).join('')}<span class="pat-q">?</span></div><div class="g-row">${U.shuffle(opts).map(v => `<button type="button" class="g-tile pat-opt" data-v="${v}"><span class="g-ic">${v}</span></button>`).join('')}</div>`;
      U.$$('.pat-opt', api.area).forEach(b => b.onclick = () => {
        if (b.dataset.v === answer) { U.$('.pat-q', api.area).textContent = answer; U.$('.pat-q', api.area).classList.add('ok'); api.done('Você descobriu o padrão!', answer); }
        else { shake(b); api.miss('Olhe o que se repete: qual vem depois?'); }
      });
    },

    /* ---- Trajeto (arrastar pelo caminho ou tocar nos pontos) ---- */
    path(api) {
      const q = api.q;
      const W = 340, H = 240;
      const width = small() ? 64 : byDiff(q.diff, 60, 48, 38);
      const pts = q.maze ? [[30, 200], [110, 200], [110, 60], [230, 60], [230, 190], [310, 190]]
        : q.curvy ? [[28, 120], [80, 50], [150, 70], [190, 170], [260, 190], [312, 110]]
          : [[30, 180], [120, 150], [200, 110], [312, 60]];
      const dense = []; for (let i = 0; i < pts.length - 1; i++) for (let t = 0; t < 1; t += 0.05) dense.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]); dense.push(pts[pts.length - 1]);
      const d = 'M' + pts.map(p => p.join(' ')).join(' L');
      const rocks = q.maze ? [[60, 110], [170, 130], [290, 120], [170, 220]] : [];
      let tapMode = false, idx = 0;
      const draw = () => {
        const way = dense.filter((_, i) => i % 6 === 0 && i > 0).concat([dense[dense.length - 1]]);
        api.area.innerHTML = `<div class="path-box"><svg viewBox="0 0 ${W} ${H}" class="path-svg" role="img" aria-label="Caminho">
          <path d="${d}" stroke="#dfe6fb" stroke-width="${width + 10}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${d}" stroke="#fff" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${d}" stroke="#b7c6f5" stroke-width="3" stroke-dasharray="6 9" fill="none" stroke-linecap="round"/>
          ${rocks.map(r => `<text x="${r[0]}" y="${r[1]}" font-size="30" text-anchor="middle">🪨</text>`).join('')}
          ${svgIcon(q.to, pts[pts.length - 1][0], pts[pts.length - 1][1], 44) || `<text x="${pts[pts.length - 1][0]}" y="${pts[pts.length - 1][1] + 12}" font-size="36" text-anchor="middle">${q.to}</text>`}
          ${tapMode ? way.map((p, i) => `<g class="wp ${i < idx ? 'ok' : ''}" data-i="${i}"><circle cx="${p[0]}" cy="${p[1]}" r="17"/><text x="${p[0]}" y="${p[1] + 6}" text-anchor="middle">${i + 1}</text></g>`).join('') : ''}
          ${svgIcon(q.from, pts[0][0], pts[0][1], 44, 'id="token"') || `<text id="token" x="${pts[0][0]}" y="${pts[0][1] + 12}" font-size="36" text-anchor="middle">${q.from}</text>`}</svg></div>
          <div class="g-actions"><button class="btn secondary small" id="mode">${tapMode ? 'Prefiro arrastar' : 'Prefiro tocar nos pontos'}</button></div>`;
        U.$('#mode', api.area).onclick = () => { tapMode = !tapMode; idx = 0; draw(); };
        const svg = U.$('.path-svg', api.area), tok = U.$('#token', api.area);
        // o marcador pode ser a imagem (svg) ou o emoji (text)
        const setTok = (x, y) => { if (tok.tagName.toLowerCase() === 'svg') { tok.setAttribute('x', x - 22); tok.setAttribute('y', y - 22); } else { tok.setAttribute('x', x); tok.setAttribute('y', y + 12); } };
        const toSvg = (cx, cy) => { const r = svg.getBoundingClientRect(); return [(cx - r.left) * W / r.width, (cy - r.top) * H / r.height]; };
        if (tapMode) {
          U.$$('.wp', api.area).forEach(g => g.addEventListener('click', () => {
            const i = +g.dataset.i;
            if (i !== idx) { api.miss('Toque no próximo número.'); return; }
            g.classList.add('ok'); idx++; Audio.sfx('tap');
            const p = way[i]; setTok(p[0], p[1]);
            if (idx === way.length) api.done('Chegou! Caminho completo.');
          }));
          return;
        }
        let best = 0, dragging = false, warned = false;
        const move = ev => {
          if (!dragging) return;
          const [x, y] = toSvg(ev.clientX, ev.clientY);
          // procura o ponto do caminho mais próximo à frente
          let bi = -1, bd = 1e9;
          for (let i = Math.max(0, best - 3); i < Math.min(dense.length, best + 8); i++) { const dd = Math.hypot(dense[i][0] - x, dense[i][1] - y); if (dd < bd) { bd = dd; bi = i; } }
          if (bd > width * 0.75) { if (!warned) { warned = true; api.miss('Fique dentro do caminho branco. Pode continuar de onde parou!'); } return; }
          if (bi > best) best = bi;
          setTok(dense[best][0], dense[best][1]);
          if (best >= dense.length - 2) { dragging = false; api.done('Chegou! Você seguiu o caminho.'); }
        };
        svg.addEventListener('pointerdown', ev => { const [x, y] = toSvg(ev.clientX, ev.clientY); if (Math.hypot(dense[best][0] - x, dense[best][1] - y) < 50) { dragging = true; svg.setPointerCapture(ev.pointerId); } });
        svg.addEventListener('pointermove', move);
        svg.addEventListener('pointerup', () => { dragging = false; warned = false; });
      };
      draw();
    },

    /* ---- Quebra-cabeça (toque em duas peças para trocar) ---- */
    puzzle(api) {
      const q = api.q;
      const n = small() ? 2 : byDiff(q.diff, 2, 3, 3);
      const kid = U.pick(Content.NPCS), src = Char3D.src(kid, 'alegria');
      let order; do { order = U.shuffle([...Array(n * n).keys()]); } while (order.every((v, i) => v === i));
      let sel = null;
      const draw = () => {
        api.area.innerHTML = `<div class="puz-wrap"><div class="puz" style="--n:${n}">${order.map((v, i) => `<button type="button" class="puz-p ${sel === i ? 'picked' : ''} ${v === i ? 'ok' : ''}" data-i="${i}" aria-label="Peça ${i + 1}" style="background-image:url('${src}');background-size:${n * 100}% ${n * 100}%;background-position:${(v % n) * 100 / (n - 1)}% ${Math.floor(v / n) * 100 / (n - 1)}%"></button>`).join('')}</div>
          <div class="puz-ref"><img src="${src}" alt="Modelo"><span>Modelo</span></div></div>`;
        U.$$('.puz-p', api.area).forEach(b => b.onclick = () => {
          const i = +b.dataset.i;
          if (sel === null) { sel = i; Audio.sfx('tap'); return draw(); }
          if (sel !== i) { [order[sel], order[i]] = [order[i], order[sel]]; Audio.sfx('select'); }
          sel = null; draw();
          if (order.every((v, k) => v === k)) api.done(`Quebra-cabeça montado! É ${Char3D.names(kid)}.`);
        });
      };
      draw();
    },

    /* ---- Bolhas: tocar com calma (sem tempo) ---- */
    bubbles(api) {
      const q = api.q;
      const n = small() ? 4 : byDiff(q.diff, 5, 7, 9);
      let left = n;
      api.area.innerHTML = `<div class="bub-box">${Array.from({ length: n }, (_, i) => `<button type="button" class="bub" aria-label="Bolha ${i + 1}" style="left:${8 + Math.random() * 74}%;top:${8 + Math.random() * 68}%;--d:${6 + Math.random() * 5}s;--s:${byDiff(q.diff, 76, 62, 50)}px;--h:${Math.floor(Math.random() * 360)}"></button>`).join('')}</div><p class="g-hint" id="bl">Faltam ${n}</p>`;
      U.$$('.bub', api.area).forEach(b => b.onclick = () => {
        b.classList.add('pop'); b.disabled = true; Audio.tone('pop'); left--;
        U.$('#bl', api.area).textContent = left ? `Faltam ${left}` : 'Todas!';
        setTimeout(() => b.remove(), 300);
        if (!left) api.done('Você tocou em todas as bolhas!');
      });
    },

    /* ---- Identificar sons ---- */
    sound(api) {
      const q = api.q;
      const ch = U.shuffle(q.choices.filter(c => c[0] !== q.sound)).slice(0, small() ? 1 : byDiff(q.diff, 1, 2, 3)).concat([q.choices.find(c => c[0] === q.sound)]);
      api.area.innerHTML = `<div class="g-actions"><button class="btn big" id="play">${Icons.get('sound')} Ouvir o som</button></div><p class="g-hint">O som é suave. Ajuste o volume em Configurações.</p><div class="g-grid">${U.shuffle(ch).map(c => tile(c[1], c[2], 'snd', `data-v="${c[0]}"`)).join('')}</div>`;
      const play = () => Audio.tone(q.sound);
      U.$('#play', api.area).onclick = play; setTimeout(play, 700);
      U.$$('.snd', api.area).forEach(b => b.onclick = () => {
        if (b.dataset.v === q.sound) { b.classList.add('on'); api.done(`Isso! Era o som de ${b.textContent.trim().toLowerCase()}.`, b.textContent.trim()); }
        else { shake(b); api.miss('Ouça mais uma vez com atenção.'); play(); }
      });
    },

    /* ---- Emoção pela voz ---- */
    voice(api) {
      const q = api.q;
      const STYLE = { alegria: { pitch: 1.35, rate: 1.12 }, tristeza: { pitch: .78, rate: .76 }, raiva: { pitch: .9, rate: 1.22 }, medo: { pitch: 1.3, rate: 1.28 }, surpresa: { pitch: 1.5, rate: 1.02 }, calma: { pitch: .95, rate: .8 } };
      const pool = Content.EMOTIONS.filter(x => Char3D.has(x.id) && STYLE[x.id] && x.id !== q.emotion);
      const set = U.shuffle(U.shuffle(pool).slice(0, small() ? 1 : byDiff(q.diff, 1, 2, 3)).concat([Content.emo(q.emotion)]));
      const kid = U.pick(Content.NPCS);
      api.area.innerHTML = `<div class="voice-box"><button class="btn big" id="play">${Icons.get('sound')} Ouvir a voz</button><p class="voice-phrase">“${e(q.phrase)}”</p></div><div class="g-grid">${set.map(x => `<button type="button" class="g-tile vo" data-v="${x.id}">${Char3D.html(kid, x.id, { mode: 'head', static: true, sound: false })}<span class="g-t">${e(x.label)}</span></button>`).join('')}</div>`;
      const play = () => { if ('speechSynthesis' in window) Voice.speakStyled(q.phrase, STYLE[q.emotion]); else U.toast('Este aparelho não tem voz disponível. Leia a frase.'); };
      U.$('#play', api.area).onclick = play; setTimeout(play, 600);
      U.$$('.vo', api.area).forEach(b => b.onclick = () => {
        const em = Content.emo(q.emotion);
        if (b.dataset.v === q.emotion) { b.classList.add('on'); api.done(`Isso! A voz mostrava ${em.label.toLowerCase()}. ${em.desc}`, em.label); }
        else { shake(b); api.miss('Ouça de novo: a voz está rápida ou devagar? Alta ou baixa?'); }
      });
    },

    /* ---- Texturas (representação visual) ---- */
    texture(api) {
      const q = api.q;
      const T = {
        macio: { name: 'Macio', svg: '<rect width="100" height="100" fill="#fbe6f1"/>' + Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 37) % 100}" cy="${(i * 53) % 100}" r="16" fill="#fff" opacity=".85"/>`).join('') },
        aspero: { name: 'Áspero', svg: '<rect width="100" height="100" fill="#c9a26b"/>' + Array.from({ length: 160 }, (_, i) => `<circle cx="${(i * 71) % 100}" cy="${(i * 29 + i * i) % 100}" r="${1 + (i % 3) * .6}" fill="${i % 2 ? '#8a6638' : '#e8cf9e'}"/>`).join('') },
        liso: { name: 'Liso', svg: '<defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f4ff"/><stop offset="1" stop-color="#9fc7ef"/></linearGradient></defs><rect width="100" height="100" fill="url(#lg)"/><path d="M10 25 L40 10" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>' },
        espinhoso: { name: 'Espinhoso', svg: '<rect width="100" height="100" fill="#7cc576"/>' + Array.from({ length: 25 }, (_, i) => { const x = (i % 5) * 20 + 10, y = Math.floor(i / 5) * 20 + 12; return `<path d="M${x - 5} ${y + 5} L${x} ${y - 8} L${x + 5} ${y + 5}" fill="#2f6b2a"/>`; }).join('') }
      };
      const keys = U.shuffle(Object.keys(T).filter(k => k !== q.target)).slice(0, small() ? 1 : byDiff(q.diff, 1, 2, 3)).concat([q.target]);
      api.area.innerHTML = `<div class="g-grid tex">${U.shuffle(keys).map(k => `<button type="button" class="g-tile tx" data-v="${k}" aria-label="Textura ${T[k].name}"><svg viewBox="0 0 100 100" class="tex-svg">${T[k].svg}</svg><span class="g-t tx-l">${T[k].name}</span></button>`).join('')}</div>`;
      U.$$('.tx', api.area).forEach(b => b.onclick = () => {
        api.area.classList.add('show-labels');
        if (b.dataset.v === q.target) { b.classList.add('on'); api.done(`Isso! Parece ${T[q.target].name.toLowerCase()}.`, T[q.target].name); }
        else { shake(b); api.miss(`Essa parece ${T[b.dataset.v].name.toLowerCase()}. Tente outra.`); }
      });
    }
  };

  /** Arrastar com o dedo ou mouse (o toque simples continua funcionando). */
  function dragify(el, onDrop) {
    let sx, sy, moved = false, ghost = null;
    el.addEventListener('pointerdown', ev => { sx = ev.clientX; sy = ev.clientY; moved = false; el.setPointerCapture(ev.pointerId); });
    el.addEventListener('pointermove', ev => {
      if (sx == null) return;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 10) return;
      moved = true; el.classList.add('dragging');
      el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    });
    el.addEventListener('pointerup', ev => {
      if (sx == null) return; sx = null;
      if (!moved) return;
      el.classList.remove('dragging'); el.style.transform = '';
      el.style.pointerEvents = 'none'; const x = ev.clientX, y = ev.clientY;
      requestAnimationFrame(() => { el.style.pointerEvents = ''; onDrop(x, y); });
      ev.preventDefault();
      el.addEventListener('click', stop, { capture: true, once: true });
    });
    function stop(e2) { e2.stopPropagation(); e2.preventDefault(); }
  }

  return { render, handles: q => !!(q && q.game), current: () => curApi };
})();
