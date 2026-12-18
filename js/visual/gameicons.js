/* =========================================================
   gameicons.js — imagens dos minijogos no lugar dos emojis
   • O catálogo (ICO-001…) e as posições nas folhas vêm de
     js/gameicons-data.js, gerado por ferramentas/icones/empacotar-icones.py.
   • Cada item é achado pelo texto; sem texto, pelo emoji + tipo de jogo.
   • Enquanto a imagem de um item não chegou, continua o emoji.
   ========================================================= */
'use strict';

const GameIcons = (() => {
  const COLS = 8, CELL = 256;
  const CAT = window.GAME_ICON_CAT || [], IMG = window.GAME_ICON_IMG || {};
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const strip = s => String(s || '').replace(/️/g, '');
  const byText = {};
  CAT.forEach(c => { const k = norm(c.t); if (!byText[k]) byText[k] = c; });

  /** Item do catálogo para (emoji, texto, jogo). */
  function find(emoji, text, game) {
    if (text) { const c = byText[norm(text)]; if (c) return c; }
    const em = strip(emoji);
    if (!em) return null;
    const same = CAT.filter(c => strip(c.e) === em);
    if (!same.length) return null;
    const inGame = game ? same.filter(c => c.g.includes(game)) : [];
    const pool = inGame.length ? inGame : same;
    return pool.find(c => IMG[c.c]) || pool[0];
  }
  const pos = (k, rows) => {
    const col = k % COLS, row = Math.floor(k / COLS);
    return `${(col / (COLS - 1)) * 100}% ${rows > 1 ? (row / (rows - 1)) * 100 : 0}%`;
  };

  /** HTML da figura: imagem se já instalada, senão o emoji de sempre. */
  function html(emoji, text, game, cls = '') {
    const c = find(emoji, text, game);
    const im = c && IMG[c.c];
    if (!im) return emoji == null ? '' : String(emoji);
    const [file, k, rows] = im;
    return `<span class="gi ${cls}" role="img" aria-label="${U.esc(text || c.t)}" style="background-image:url(assets/icones/${file});background-size:${COLS * 100}% ${rows * 100}%;background-position:${pos(k, rows)}"></span>`;
  }

  /** Para dentro de um SVG (trajeto): figura recortada da folha, centrada em (x, y). */
  function svg(emoji, game, x, y, size, attrs = '') {
    const c = find(emoji, '', game);
    const im = c && IMG[c.c];
    if (!im) return null;
    const [file, k, rows] = im;
    const col = k % COLS, row = Math.floor(k / COLS);
    return `<svg ${attrs} x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="${col * CELL} ${row * CELL} ${CELL} ${CELL}"><image href="assets/icones/${file}" width="${COLS * CELL}" height="${rows * CELL}"/></svg>`;
  }

  const installed = () => Object.keys(IMG).length;
  return { find, html, svg, installed, total: CAT.length };
})();
