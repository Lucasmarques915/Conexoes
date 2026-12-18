/* =========================================================
   chars.js — personagens ilustrados (imagens das expressões)
   ---------------------------------------------------------
   5 crianças × 7 expressões em assets/kids/<criança>-<emoção>.webp
   (cartões quadrados com fundo). As imagens são paradas, sem animação.
   Para trocar por imagens em maior resolução, substitua os
   arquivos mantendo os mesmos nomes (imagens quadradas).
   O nome global "Char3D" foi mantido por compatibilidade.
   ========================================================= */
'use strict';

const Char3D = (() => {
  const DIR = 'assets/kids/';
  const VERSION = 15;
  const DURATION = 1.2;   // tempo que a imagem fica em destaque antes da pergunta
  const EMOS = ['alegria', 'tristeza', 'medo', 'raiva', 'surpresa', 'calma', 'nojo', 'confusao', 'orgulho', 'ansiedade', 'frustracao', 'tedio', 'empatia'];
  /* expressões sem imagem própria usam a mais próxima (apenas em cenas, nunca nas perguntas de emoção) */
  const NEAR = { neutro: 'alegria', orgulho: 'alegria', empatia: 'alegria', frustracao: 'raiva', ansiedade: 'medo', confusao: 'surpresa', tedio: 'tristeza' };
  const OLD = { duda: 'lia', davi: 'teo' };   // personagens de versões anteriores
  const CHARS = {
    teo: { name: 'Téo', bio: 'É curioso e sabe tudo sobre dinossauros.' },
    bia: { name: 'Bia', female: true, bio: 'É animada e gosta de jogar bola.' },
    caio: { name: 'Lucas', bio: 'Adora música e montar quebra-cabeças.' },
    jessye: { name: 'Jessye', female: true, bio: 'Ama dançar e brincar de faz de conta.' },
    lia: { name: 'Lia', female: true, bio: 'Gosta de desenhar e de cuidar das plantas.' },
    adulto: { name: 'Professora Ana', female: true, bio: 'Ensina com paciência e carinho.', drawn: true, photo: 'assets/kids/adulto.webp?v=2' }   // imagem única (sorrindo)
  };
  const KIDS = Object.keys(CHARS).filter(k => !CHARS[k].drawn);
  const TEEN_BIO = { teo: 'Curte games, skate e está sempre com a mochila nas costas.', bia: 'Gosta de música, faz parte do grêmio e adora debater ideias.', caio: 'Não larga os fones de ouvido e produz batidas no computador.', jessye: 'Desenha mangás e gosta de bandas alternativas.', lia: 'Pratica dança, cuida das plantas e sonha em estudar biologia.' };
  const players = {}; let seq = 0;

  /* expressões extras que já têm imagem própria, por personagem (k = criança, t = adolescente) */
  const ALL6 = ['confusao', 'orgulho', 'ansiedade', 'frustracao', 'tedio', 'empatia'];
  const EXTRA = { caio: { k: ALL6, t: ALL6 }, jessye: { k: ALL6, t: ALL6 }, teo: { k: ALL6, t: ALL6 }, lia: { k: ALL6, t: ALL6 }, bia: { k: ALL6, t: ALL6 } };
  const has = emo => EMOS.includes(emo);
  /** a expressão tem imagem própria para este personagem nesta faixa? */
  const hasFor = (kid, emo, teen) => has(emo) || !!(EXTRA[kid] && EXTRA[kid][teen ? 't' : 'k'].includes(emo));
  const resolve = (emo, kid, teen) => (kid && hasFor(kid, emo, teen) ? emo : has(emo) ? emo : NEAR[emo] || 'alegria');
  /* ---- Biblioteca por faixa etária: 1–14 anos crianças, 15–17 anos adolescentes ---- */
  const TEEN_DIR = 'assets/personagens/adolescentes/', TEEN_VERSION = 10;
  const PT = { alegria: 'feliz', tristeza: 'triste', medo: 'medo', raiva: 'bravo', surpresa: 'surpresa', calma: 'calma', nojo: 'nojo', confusao: 'confusao', orgulho: 'orgulho', ansiedade: 'ansiedade', frustracao: 'frustracao', tedio: 'tedio', empatia: 'empatia' };
  const EN = Object.fromEntries(Object.entries(PT).map(([k, v]) => [v, k]));
  const TEEN_AGE = 15;
  /** idade usada para escolher a biblioteca (a do perfil em uso, salvo quando outra é informada) */
  const ageNow = age => (age != null ? age : (typeof App !== 'undefined' && App.profile ? (App.profile.visualAge || App.profile.age) : 0));
  const isTeen = age => ageNow(age) >= TEEN_AGE;
  const kidSrc = (kid, emo) => `${DIR}${kid}-${resolve(emo, kid, false)}.webp?v=${VERSION}`;
  const src = (kid, emo, age) => CHARS[kid] && CHARS[kid].photo ? CHARS[kid].photo : isTeen(age) && KIDS.includes(kid) ? `${TEEN_DIR}${kid}/${PT[resolve(emo, kid, true)]}.webp?v=${TEEN_VERSION}` : kidSrc(kid, emo);
  // se alguma imagem adolescente faltar, mostra a versão infantil do mesmo personagem
  document.addEventListener('error', ev => {
    const t = ev.target;
    if (!t || t.tagName !== 'IMG' || t.dataset.fb) return;
    const m = (t.getAttribute('src') || '').match(/adolescentes\/(\w+)\/(\w+)\.webp/);
    if (m) { t.dataset.fb = '1'; t.src = kidSrc(m[1], EN[m[2]] || 'alegria'); }
  }, true);
  /* Nos ambientes ilustrados (cenário com foto), o personagem aparece recortado, sem o cartão branco.
     As imagens recortadas ficam em assets/kids/recorte/ e assets/personagens/adolescentes/recorte/. */
  const CUT_V = 4;
  const toCut = u => u.replace(/assets\/kids\/(\w+(?:-\w+)?)\.webp(\?[^"]*)?$/, `assets/kids/recorte/$1.webp?c=${CUT_V}`)
    .replace(/assets\/personagens\/adolescentes\/(\w+)\/(\w+)\.webp(\?[^"]*)?$/, `assets/personagens/adolescentes/recorte/$1/$2.webp?c=${CUT_V}`);
  const SCENE_SEL = '.scene, .story-scene';
  function cutIn(root) {
    if (!root || !root.querySelectorAll) return;
    const imgs = root.matches && root.matches('img.kid-img') ? [root] : root.querySelectorAll('img.kid-img');
    imgs.forEach(img => {
      const box = img.closest(SCENE_SEL);
      if (!box || !box.querySelector(':scope > .scene-photo')) return;
      const u = img.getAttribute('src') || '';
      if (u.indexOf('/recorte/') >= 0) return;
      const c = toCut(u); if (c === u) return;
      img.dataset.full = u; img.classList.add('kid-cut'); img.src = c;
    });
  }
  // recorte indisponível: volta para a imagem com cartão
  document.addEventListener('error', ev => { const t = ev.target; if (t && t.classList && t.classList.contains('kid-cut') && t.dataset.full) { t.classList.remove('kid-cut'); t.src = t.dataset.full; t.removeAttribute('data-full'); } }, true);
  if (typeof MutationObserver !== 'undefined') {
    const start = () => { new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) cutIn(n.closest && n.closest(SCENE_SEL) ? n.closest(SCENE_SEL) : n); }))).observe(document.body, { childList: true, subtree: true }); cutIn(document.body); };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Desenho (SVG) para quem não tem imagem: professora e avatar desenhado do jogador */
  const SVG_EXPR = { alegria: 'alegria', calma: 'calma', surpresa: 'surpresa', neutro: 'neutro', tristeza: 'tristeza', medo: 'medo', raiva: 'raiva', frustracao: 'frustracao', orgulho: 'alegria', empatia: 'calma', nojo: 'frustracao', ansiedade: 'medo', confusao: 'surpresa', tedio: 'neutro' };
  function inner(key, emo) {
    const pl = players[key];
    if (pl) {
      const pk = OLD[pl.kid] || pl.kid;
      if (pk && CHARS[pk] && !CHARS[pk].drawn) return `<img class="kid-img" src="${src(pk, emo)}" alt="" draggable="false">`;
      if (false) return `<img class="kid-img" src="${src(pl.kid, emo)}" alt="" draggable="false">`;
      return `<div class="kid-svg">${Avatar.render(pl, { expression: SVG_EXPR[emo] || 'alegria', forceDrawing: true })}</div>`;
    }
    const c = CHARS[key];
    if (c && c.photo) return `<img class="kid-img" src="${c.photo}" alt="" draggable="false">`;
    if (!c || c.drawn) return `<div class="kid-svg">${Avatar.npc('adulto', SVG_EXPR[emo] || 'neutro')}</div>`;
    return `<img class="kid-img" src="${src(key, emo)}" alt="" draggable="false">`;
  }

  const ICON = {
    pause: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    replay: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M4 4.5v5h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /**
   * Marcação de um personagem.
   * who: chave ('jessye', 'teo'… 'guia') ou avatar do jogador (objeto de Avatar.to3D)
   * opts: { mode:'head', controls, static (sem animação inicial), mystery (silhueta), sound, cls, label }
   */
  function html(who, emo = 'neutro', opts = {}) {
    let key = who;
    if (who && typeof who === 'object') { key = 'p' + (++seq); players[key] = who; if (seq > 300) delete players['p' + (seq - 300)]; }
    if (OLD[key]) key = OLD[key];
    if (key === 'guia' || (!CHARS[key] && !players[key])) key = 'teo';
    const name = players[key] ? 'Seu personagem' : CHARS[key].name;
    const e = opts.mystery ? 'tristeza' : emo;
    const cls = ['c3d', 'kid', 'emo-' + resolve(emo), opts.mode === 'head' ? 'kid-head' : '', opts.static || opts.mystery ? '' : 'play', opts.mystery ? 'mystery' : '', opts.cls || ''].join(' ');
    return `<div class="${cls}" role="img" aria-label="${esc(opts.label || name)}" data-char="${key}" data-emo="${emo}" data-sound="${opts.sound === false ? 0 : 1}">
      <div class="kid-stage">${inner(key, e)}</div>${opts.mystery ? '<span class="kid-q" aria-hidden="true">?</span>' : ''}
      ${false ? `<div class="c3d-ctrl"><button type="button" class="c3d-btn" data-a="pause" aria-label="Pausar animação">${ICON.pause}</button><button type="button" class="c3d-btn" data-a="replay" aria-label="Ver a animação de novo">${ICON.replay}</button></div>` : ''}</div>`;
  }

  const find = el => !el ? null : (el.classList && el.classList.contains('c3d') ? el : el.querySelector && el.querySelector('.c3d'));

  /** Toca a animação (opcionalmente trocando a emoção, com transição suave). */
  function play(target, emo) {
    const el = find(target); if (!el) return;
    const stage = el.querySelector('.kid-stage');
    const key = el.dataset.char;
    const newEmo = emo || el.dataset.emo;
    const wasMystery = el.classList.contains('mystery');
    if (wasMystery && !emo) return;                 // a resposta só é revelada pela atividade
    if (wasMystery || newEmo !== el.dataset.emo) {
      stage.innerHTML = inner(key, newEmo);
      EMOS.concat('neutro').forEach(x => el.classList.remove('emo-' + x));
      el.classList.add('emo-' + resolve(newEmo));
      el.dataset.emo = newEmo;
      el.classList.remove('mystery');
      const q = el.querySelector('.kid-q'); if (q) q.remove();
    }
    el.classList.add('play');
    done(el);
    if (el.dataset.sound !== '0' && typeof Audio !== 'undefined' && Audio.emotion) Audio.emotion(resolve(newEmo));
  }
  /* avisa que a imagem já foi vista (usado para sincronizar com a narração) */
  function done(el) { clearTimeout(el._t); el._t = setTimeout(() => el.dispatchEvent(new CustomEvent('c3d-end', { bubbles: true })), DURATION * 1000); }
  function setPauseIcon(el) {
    const b = el.querySelector('[data-a=pause]'); if (!b) return;
    const p = el.classList.contains('paused');
    b.innerHTML = p ? ICON.play : ICON.pause; b.setAttribute('aria-label', p ? 'Continuar animação' : 'Pausar animação');
  }

  document.addEventListener('click', ev => {
    const btn = ev.target.closest && ev.target.closest('.c3d-ctrl button');
    if (btn) {
      ev.stopPropagation();
      const el = btn.closest('.c3d');
      if (btn.dataset.a === 'replay') play(el);
      else { el.classList.toggle('paused'); setPauseIcon(el); }
      return;
    }
    const el = ev.target.closest && ev.target.closest('.c3d');
    if (el && !el.closest('button')) play(el);          // tocar no personagem repete a animação
  });
  // som da emoção quando um personagem principal aparece já animando
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      const el = n.matches && n.matches('.c3d.play[data-sound="1"]') ? n : n.querySelector && n.querySelector('.c3d.play[data-sound="1"]');
      if (el) { done(el); if (typeof Audio !== 'undefined' && Audio.emotion) setTimeout(() => Audio.emotion(resolve(el.dataset.emo)), 60); return; }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  /** Pré-carrega as expressões de uma criança (troca de emoção sem atraso). */
  function preload(kid) { if (CHARS[kid] && !CHARS[kid].drawn) EMOS.forEach(e => { const i = new Image(); i.src = src(kid, e); }); }

  return {
    html, play, has, hasFor, preload, src, KIDS, EMOS, DURATION, CHARS,
    names: k => (CHARS[k === 'guia' ? 'teo' : (OLD[k] || k)] || {}).name, bio: k => (isTeen() && TEEN_BIO[k]) || (CHARS[k] || {}).bio,
    isFemale: k => !!(CHARS[k] || {}).female, isKnown: k => !!CHARS[k], isTeen, TEEN_AGE, viewOf: find, supported: () => true
  };
})();
