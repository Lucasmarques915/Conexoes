/* =========================================================
   scenery.js — cenários ilustrados (SVG em camadas)
   Cada cenário tem fundo, plano médio, elementos decorativos
   e piso, dando profundidade atrás dos personagens.
   Uso: Scenery.svg('escola')  → string <svg>
   ========================================================= */
'use strict';

const Scenery = (() => {
  const W = 400, H = 260;
  const wrap = (inner, defs = '') => `<svg class="scenery" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3ff"/><stop offset="1" stop-color="#e3f6ff"/></linearGradient>
    <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a8"/><stop offset="1" stop-color="#fff3df"/></linearGradient>
    <radialGradient id="spot" cx="50%" cy="100%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6c2"/><stop offset=".6" stop-color="#ffd95a"/><stop offset="1" stop-color="#ffd95a" stop-opacity="0"/></radialGradient>
    ${defs}</defs>${inner}<rect width="${W}" height="${H}" fill="url(#spot)"/></svg>`;

  const cloud = (x, y, s = 1, o = .95) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><ellipse cx="0" cy="0" rx="26" ry="11"/><circle cx="-10" cy="-7" r="11"/><circle cx="6" cy="-10" r="13"/><circle cx="18" cy="-3" r="8"/></g>`;
  const tree = (x, y, s = 1, c1 = '#5fbf6b', c2 = '#3f9a58') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-6" width="10" height="40" rx="4" fill="#9a6a44"/><circle cx="0" cy="-26" r="28" fill="${c2}"/><circle cx="-14" cy="-18" r="18" fill="${c1}"/><circle cx="12" cy="-30" r="18" fill="${c1}"/><circle cx="4" cy="-10" r="14" fill="${c1}"/></g>`;
  const flower = (x, y, c) => `<g transform="translate(${x} ${y})"><rect x="-1" y="0" width="2" height="12" fill="#3f9a58"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${Math.cos(a * Math.PI / 180) * 4}" cy="${Math.sin(a * Math.PI / 180) * 4}" r="3" fill="${c}"/>`).join('')}<circle r="2.4" fill="#ffd95a"/></g>`;
  const windowR = (x, y, w, h, sky = '#bfe6ff') => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#fff"/><rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" rx="3" fill="${sky}"/><path d="M${x + w / 2} ${y + 4}v${h - 8}M${x + 4} ${y + h / 2}h${w - 8}" stroke="#fff" stroke-width="3"/><path d="M${x + 8} ${y + h - 10}q${w * .2} -${h * .3} ${w * .4} -4t${w * .4} -6v10z" fill="#9ad9a0" opacity=".9"/></g>`;
  const floor = (y, c1, c2) => `<rect x="0" y="${y}" width="${W}" height="${H - y}" fill="${c1}"/><ellipse cx="200" cy="${H + 6}" rx="230" ry="${(H - y) * .9}" fill="${c2}" opacity=".5"/>`;
  const bunting = (y, cols) => `<path d="M0 ${y}Q200 ${y + 34} 400 ${y}" fill="none" stroke="#b9a58c" stroke-width="1.5"/>${Array.from({ length: 13 }, (_, i) => { const x = 14 + i * 31, t = x / 400, yy = y + 34 * 2 * t * (1 - t) * 2 * .5 + 1; return `<path d="M${x - 9} ${yy}l18 0l-9 17z" fill="${cols[i % cols.length]}"/>`; }).join('')}`;
  const balloon = (x, y, c) => `<g><path d="M${x} ${y + 20}q6 20 -2 46" stroke="#b9a58c" fill="none" stroke-width="1.2"/><ellipse cx="${x}" cy="${y}" rx="15" ry="19" fill="${c}"/><ellipse cx="${x - 5}" cy="${y - 7}" rx="4" ry="6" fill="#fff" opacity=".45"/><path d="M${x - 3} ${y + 19}h6l-3 5z" fill="${c}"/></g>`;

  const S = {
    /* Estúdio colorido padrão (módulos sem lugar) */
    estudio: (c = '#cfe0ff') => wrap(`<rect width="${W}" height="${H}" fill="${c}"/>
      <circle cx="60" cy="50" r="70" fill="#fff" opacity=".28"/><circle cx="350" cy="30" r="50" fill="#fff" opacity=".25"/><circle cx="320" cy="150" r="90" fill="#fff" opacity=".16"/>
      ${[[40, 120], [100, 40], [300, 90], [360, 170], [200, 30]].map(([x, y], i) => `<path transform="translate(${x} ${y}) scale(${.5 + i * .12})" d="M0 -9l2.6 6.2 6.7.6-5 4.4 1.5 6.6L0 5.2l-5.8 3.6 1.5-6.6-5-4.4 6.7-.6z" fill="#fff" opacity=".7"/>`).join('')}
      <ellipse cx="200" cy="262" rx="260" ry="62" fill="#fff" opacity=".75"/>`),

    parque: () => wrap(`<rect width="${W}" height="${H}" fill="url(#sky)"/><circle cx="335" cy="48" r="46" fill="url(#sun)"/>
      ${cloud(80, 46, 1.1)}${cloud(230, 30, .8, .8)}${cloud(300, 96, .6, .7)}
      <path d="M0 170Q70 120 150 160T300 150T400 165V260H0z" fill="#a8e0a0"/>
      <path d="M0 190Q100 150 210 185T400 180V260H0z" fill="#7fcf82"/>
      ${tree(46, 150, 1.05)}${tree(356, 150, 1.15, '#6cc777', '#48a560')}${tree(300, 160, .6)}
      <g transform="translate(92 150)"><rect x="-2" y="0" width="4" height="52" fill="#d86a5c"/><rect x="60" y="0" width="4" height="52" fill="#d86a5c"/><rect x="-6" y="-4" width="74" height="6" rx="3" fill="#e9796a"/><path d="M14 2v30M40 2v30" stroke="#8a8f9c" stroke-width="1.5"/><rect x="8" y="32" width="12" height="4" rx="2" fill="#5b7cfa"/><rect x="34" y="32" width="12" height="4" rx="2" fill="#f2b84b"/></g>
      <path d="M0 212Q200 190 400 212V260H0z" fill="#63c06c"/>
      ${flower(30, 222, '#ff8fa8')}${flower(120, 232, '#fff')}${flower(290, 226, '#ffb86b')}${flower(372, 234, '#c9a2ff')}`),

    escola: () => wrap(`<rect width="${W}" height="${H}" fill="#fdebc8"/><rect y="0" width="${W}" height="18" fill="#f7d9a3"/>
      ${windowR(22, 34, 76, 70)}${windowR(302, 34, 76, 70)}
      <rect x="122" y="40" width="156" height="78" rx="6" fill="#8a6a4a"/><rect x="128" y="46" width="144" height="66" rx="3" fill="#3f7d63"/>
      <path d="M142 66h46M142 80h70M142 94h34" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/><text x="238" y="92" font-size="26" font-weight="900" fill="#fff" opacity=".9" font-family="sans-serif">A</text>
      ${bunting(14, ['#ff8fa8', '#5b7cfa', '#f2b84b', '#3fa57a'])}
      <rect x="0" y="150" width="${W}" height="14" fill="#e9c98e"/>
      <g transform="translate(16 166)"><rect width="92" height="44" rx="4" fill="#c48a58"/><rect y="18" width="92" height="4" fill="#a8703f"/>${['#ef7f6a', '#5b7cfa', '#f2b84b', '#3fa57a', '#a07ad9', '#ef7f6a', '#4a9fd8'].map((c, i) => `<rect x="${6 + i * 12}" y="${i % 2 ? 3 : 1}" width="9" height="${i % 2 ? 15 : 17}" rx="1.5" fill="${c}"/>`).join('')}<circle cx="24" cy="33" r="8" fill="#5b7cfa"/><path d="M16 33a8 8 0 0 1 16 0" fill="#3fa57a"/><rect x="50" y="26" width="34" height="14" rx="3" fill="#f2b84b"/></g>
      <g transform="translate(300 168)"><rect width="84" height="8" rx="3" fill="#d9a066"/><rect x="6" y="8" width="6" height="34" fill="#b97f48"/><rect x="72" y="8" width="6" height="34" fill="#b97f48"/><rect x="20" y="-16" width="30" height="16" rx="2" fill="#fff" stroke="#d0d6e2"/><path d="M52 -2l12 -14" stroke="#ef7f6a" stroke-width="3" stroke-linecap="round"/></g>
      ${floor(206, '#e7c08a', '#f4d9ae')}`),

    casa: () => wrap(`<rect width="${W}" height="${H}" fill="#ffe3c9"/>
      ${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 40 + 18}" y="0" width="4" height="170" fill="#ffd6b3"/>`).join('')}
      ${windowR(250, 30, 110, 84, '#cdeaff')}<path d="M244 26h122" stroke="#b97f48" stroke-width="5" stroke-linecap="round"/><path d="M250 30q14 40 0 84h18q10 -44 0 -84zM360 30q-14 40 0 84h-18q-10 -44 0 -84z" fill="#ff9f8a" opacity=".9"/>
      <g transform="translate(40 36)"><rect width="52" height="40" rx="4" fill="#fff" stroke="#d9a066" stroke-width="4"/><circle cx="18" cy="16" r="6" fill="#ffd95a"/><path d="M6 34l14 -14 10 10 8 -6 10 10z" fill="#7fcf82"/></g>
      <g transform="translate(112 44)"><rect width="34" height="28" rx="4" fill="#fff" stroke="#5b7cfa" stroke-width="4"/><path d="M17 20c-8-5-8-12-3-12 2 0 3 2 3 2s1-2 3-2c5 0 5 7-3 12z" fill="#ff8fa8"/></g>
      <rect x="0" y="160" width="${W}" height="10" fill="#f0c9a4"/>
      <g transform="translate(20 132)"><rect x="0" y="22" width="150" height="46" rx="14" fill="#5b8fd9"/><rect x="8" y="0" width="134" height="40" rx="14" fill="#6ea2ea"/><rect x="-8" y="16" width="26" height="50" rx="12" fill="#4f82cc"/><rect x="132" y="16" width="26" height="50" rx="12" fill="#4f82cc"/><rect x="34" y="14" width="34" height="26" rx="8" fill="#ffd95a"/><rect x="82" y="14" width="34" height="26" rx="8" fill="#ff9f8a"/></g>
      <g transform="translate(332 150)"><path d="M-12 50h24l4 -20h-32z" fill="#d9825a"/><path d="M0 30C-22 10 -18 -22 -2 -30 6 -10 2 10 0 30zM0 30C24 14 26 -10 16 -24 4 -8 2 10 0 30zM0 30C-6 6 4 -30 6 -38" fill="#58b368" stroke="#3f9a58"/></g>
      ${floor(206, '#d9a878', '#e8c29a')}<ellipse cx="200" cy="236" rx="150" ry="20" fill="#ff9f8a" opacity=".55"/><ellipse cx="200" cy="236" rx="120" ry="14" fill="#ffd0c2" opacity=".7"/>`),

    supermercado: () => wrap(`<rect width="${W}" height="${H}" fill="#fff6d8"/><rect width="${W}" height="26" fill="#ffd95a"/>
      ${[70, 200, 330].map(x => `<rect x="${x - 26}" y="26" width="52" height="8" rx="3" fill="#fff" opacity=".9"/>`).join('')}
      <g transform="translate(140 40)"><rect width="120" height="26" rx="8" fill="#ef7f6a"/><text x="60" y="19" text-anchor="middle" font-size="15" font-weight="900" fill="#fff" font-family="sans-serif">MERCADO</text></g>
      ${[0, 1].map(k => `<g transform="translate(${k ? 268 : 12} 76)"><rect width="120" height="128" rx="6" fill="#d9a066"/>${[0, 1, 2].map(r => `<rect x="4" y="${6 + r * 41}" width="112" height="36" rx="3" fill="#fbe9c9"/>${[0, 1, 2, 3, 4, 5].map(i => { const c = ['#ef7f6a', '#5b7cfa', '#3fa57a', '#f2b84b', '#a07ad9', '#4a9fd8'][(i + r + k) % 6]; return r === 1 ? `<circle cx="${14 + i * 18}" cy="${6 + r * 41 + 24}" r="8" fill="${c}"/>` : `<rect x="${7 + i * 18}" y="${6 + r * 41 + (i % 2 ? 8 : 4)}" width="13" height="${i % 2 ? 26 : 30}" rx="3" fill="${c}"/>`; }).join('')}`).join('')}</g>`).join('')}
      <g transform="translate(176 150)"><path d="M0 0h10l8 36h36l8 -26h-48" fill="none" stroke="#7d8799" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="24" cy="46" r="5" fill="#3a4560"/><circle cx="50" cy="46" r="5" fill="#3a4560"/><circle cx="30" cy="18" r="8" fill="#ef7f6a"/><circle cx="44" cy="20" r="7" fill="#f2b84b"/><rect x="34" y="4" width="8" height="18" rx="2" fill="#3fa57a"/></g>
      ${floor(204, '#e9eef7', '#fff')}${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 50 - 10} 260l${40 - i * 5 + 20} -56" stroke="#d5dceb" stroke-width="1.5"/>`).join('')}`),

    festa: () => wrap(`<rect width="${W}" height="${H}" fill="#ffe1ec"/>
      ${Array.from({ length: 26 }, (_, i) => `<rect x="${(i * 53) % 400}" y="${(i * 37) % 150 + 10}" width="6" height="10" rx="2" transform="rotate(${i * 40} ${(i * 53) % 400} ${(i * 37) % 150 + 10})" fill="${['#ff8fa8', '#5b7cfa', '#f2b84b', '#3fa57a', '#a07ad9'][i % 5]}" opacity=".75"/>`).join('')}
      ${bunting(10, ['#ff8fa8', '#5b7cfa', '#ffd95a', '#58c08a', '#a07ad9'])}
      ${balloon(40, 80, '#5b7cfa')}${balloon(70, 60, '#ffd95a')}${balloon(350, 70, '#ff8fa8')}${balloon(320, 96, '#58c08a')}${balloon(376, 110, '#a07ad9')}
      <g transform="translate(140 136)"><rect x="-30" y="56" width="180" height="12" rx="6" fill="#fff"/><path d="M-30 62h180l-14 30h-152z" fill="#ffc7d8"/><rect x="26" y="26" width="68" height="30" rx="6" fill="#ffd0a8"/><path d="M26 34q8 10 17 0t17 0 17 0 17 0v-8h-68z" fill="#fff"/><rect x="38" y="4" width="44" height="22" rx="6" fill="#ff9fb8"/><path d="M38 12q7 8 14 0t15 0 15 0v-8h-44z" fill="#fff"/>${[48, 60, 72].map(x => `<rect x="${x - 1.5}" y="-10" width="3" height="14" fill="#5b7cfa"/><ellipse cx="${x}" cy="-13" rx="3" ry="5" fill="#ffb84a"/>`).join('')}<path d="M-12 56l8 -22 10 22z" fill="#5b7cfa"/><path d="M118 56l8 -22 10 22z" fill="#58c08a"/></g>
      <g transform="translate(22 178)"><rect width="34" height="28" rx="3" fill="#5b7cfa"/><rect x="14" width="6" height="28" fill="#ffd95a"/><path d="M17 0c-10-12 -18 0 0 0c18 0 10 -12 0 0" fill="#ffd95a"/></g>
      ${floor(214, '#f7b9cd', '#ffd3e0')}`),

    restaurante: () => wrap(`<rect width="${W}" height="${H}" fill="#f3e6ff"/><rect width="${W}" height="150" fill="#ead7ff"/>
      ${Array.from({ length: 8 }, (_, i) => `<rect x="${i * 52 + 10}" y="0" width="26" height="150" fill="#e2caff" opacity=".6"/>`).join('')}
      ${[90, 200, 310].map(x => `<path d="M${x} 0v34" stroke="#7d6a94" stroke-width="2"/><path d="M${x - 20} 54q20 -34 40 0z" fill="#ffb84a"/><ellipse cx="${x}" cy="56" rx="9" ry="5" fill="#fff3c2"/><circle cx="${x}" cy="60" r="34" fill="#fff3c2" opacity=".22"/>`).join('')}
      ${windowR(20, 60, 60, 66, '#ffd9a8')}
      <g transform="translate(300 62)"><rect width="76" height="58" rx="6" fill="#4a3d5c"/><path d="M12 16h52M12 28h40M12 40h46" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/></g>
      <rect y="150" width="${W}" height="10" fill="#c9a8ee"/>
      ${[70, 330].map(x => `<g transform="translate(${x} 176)"><ellipse cx="0" cy="0" rx="52" ry="10" fill="#fff"/><path d="M-52 0q0 26 52 26t52 -26z" fill="#ff8fa8"/><rect x="-4" y="24" width="8" height="30" fill="#8a6a4a"/><ellipse cx="-18" cy="-3" rx="12" ry="3.5" fill="#e9eef7"/><ellipse cx="18" cy="-3" rx="12" ry="3.5" fill="#e9eef7"/><rect x="-3" y="-16" width="6" height="14" rx="3" fill="#58c08a"/></g>`).join('')}
      ${floor(210, '#b98a63', '#d2a57c')}`),

    consultorio: () => wrap(`<rect width="${W}" height="${H}" fill="#dff6f4"/>
      <rect y="110" width="${W}" height="60" fill="#c8eeea"/>
      ${windowR(26, 28, 84, 66)}
      <g transform="translate(150 26)"><rect width="100" height="70" rx="6" fill="#fff" stroke="#b8e0dc" stroke-width="3"/>${['#ef7f6a', '#f2b84b', '#3fa57a', '#5b7cfa'].map((c, i) => `<circle cx="${20 + i * 20}" cy="24" r="${8 - i}" fill="${c}"/>`).join('')}<path d="M14 48h72M14 58h50" stroke="#c5d3e0" stroke-width="4" stroke-linecap="round"/></g>
      <g transform="translate(292 34)"><rect width="84" height="60" rx="6" fill="#fff"/><path d="M42 14v32M26 30h32" stroke="#ef7f6a" stroke-width="10" stroke-linecap="round"/></g>
      <g transform="translate(20 150)"><rect width="140" height="16" rx="8" fill="#6fd0c6"/><rect x="100" y="-12" width="40" height="16" rx="8" fill="#fff"/><rect x="8" y="16" width="8" height="42" fill="#9aa7b8"/><rect x="124" y="16" width="8" height="42" fill="#9aa7b8"/><rect x="0" y="26" width="140" height="6" fill="#b9c4d2"/></g>
      <g transform="translate(300 140)"><rect width="76" height="66" rx="6" fill="#fff" stroke="#b8e0dc" stroke-width="3"/><rect x="8" y="10" width="60" height="20" rx="3" fill="#dff6f4"/><rect x="8" y="36" width="60" height="20" rx="3" fill="#dff6f4"/><circle cx="38" cy="20" r="3" fill="#6fd0c6"/><circle cx="38" cy="46" r="3" fill="#6fd0c6"/><g transform="translate(22 -22)"><rect width="30" height="22" rx="5" fill="#ffd95a"/><circle cx="10" cy="9" r="2" fill="#253046"/><circle cx="20" cy="9" r="2" fill="#253046"/><path d="M10 15q5 4 10 0" stroke="#253046" fill="none" stroke-width="1.5"/></g></g>
      ${floor(206, '#eef4f8', '#fff')}`),

    transporte: () => wrap(`<rect width="${W}" height="${H}" fill="url(#sky)"/>${cloud(70, 36)}${cloud(310, 26, .8)}
      <g fill="#b9c8de"><rect x="0" y="92" width="50" height="100"/><rect x="56" y="62" width="44" height="130"/><rect x="290" y="72" width="52" height="120"/><rect x="348" y="100" width="52" height="92"/></g>
      <g fill="#fff" opacity=".7">${Array.from({ length: 24 }, (_, i) => `<rect x="${[8, 28, 64, 82, 298, 320, 356, 378][i % 8]}" y="${104 + Math.floor(i / 8) * 24}" width="9" height="12" rx="1"/>`).join('')}</g>
      ${tree(22, 180, .7)}${tree(382, 180, .7)}
      <g transform="translate(96 96)"><rect width="208" height="96" rx="18" fill="#ffc83d"/><rect y="62" width="208" height="12" fill="#f2a92e"/><rect x="10" y="14" width="188" height="40" rx="8" fill="#253046"/>${[0, 1, 2, 3].map(i => `<rect x="${14 + i * 46}" y="18" width="40" height="32" rx="5" fill="#bfe6ff"/>`).join('')}<rect x="150" y="18" width="44" height="70" rx="5" fill="#bfe6ff" stroke="#f2a92e" stroke-width="3"/><circle cx="48" cy="98" r="17" fill="#253046"/><circle cx="48" cy="98" r="7" fill="#c5d3e0"/><circle cx="160" cy="98" r="17" fill="#253046"/><circle cx="160" cy="98" r="7" fill="#c5d3e0"/><rect x="196" y="70" width="12" height="8" rx="3" fill="#fff6c2"/></g>
      <g transform="translate(34 120)"><rect x="-2" y="0" width="4" height="74" fill="#7d8799"/><rect x="-16" y="-22" width="32" height="26" rx="6" fill="#5b7cfa"/><rect x="-9" y="-15" width="18" height="10" rx="3" fill="#fff"/></g>
      <rect y="194" width="${W}" height="12" fill="#c9d2e0"/><rect y="206" width="${W}" height="54" fill="#6b7689"/>
      ${Array.from({ length: 6 }, (_, i) => `<rect x="${i * 76 + 6}" y="230" width="42" height="6" rx="3" fill="#fff" opacity=".8"/>`).join('')}`),

    /* Paisagem da tela inicial e do menu */
    mundo: () => wrap(`<rect width="${W}" height="${H}" fill="url(#sky)"/><circle cx="330" cy="52" r="52" fill="url(#sun)"/>
      ${cloud(70, 50, 1.2)}${cloud(210, 30, .8, .8)}${cloud(280, 100, .6, .7)}
      <path d="M0 150Q80 96 170 140T330 120T400 140V260H0z" fill="#bfe9b0"/>
      <path d="M0 176Q110 130 220 172T400 160V260H0z" fill="#93d98e"/>
      ${tree(40, 166, .9)}${tree(362, 160, 1)}
      <g transform="translate(168 124)"><rect width="64" height="46" rx="4" fill="#fff3df"/><path d="M-8 4l40 -30 40 30z" fill="#ef7f6a"/><rect x="24" y="20" width="16" height="26" rx="3" fill="#5b7cfa"/><rect x="6" y="14" width="12" height="12" rx="2" fill="#bfe6ff"/><rect x="46" y="14" width="12" height="12" rx="2" fill="#bfe6ff"/></g>
      <path d="M0 208Q200 180 400 208V260H0z" fill="#6cc977"/>
      <path d="M200 208q-30 20 -60 52h120q-30 -32 -60 -52z" fill="#f4dfb0" opacity=".9"/>
      ${flower(36, 226, '#ff8fa8')}${flower(96, 236, '#fff')}${flower(310, 230, '#ffb86b')}${flower(366, 238, '#c9a2ff')}`)
  };

  const MODULE_TINT = { 1: '#ffe9b8', 2: '#c9efd9', 3: '#cfdcff', 4: '#e4d4fb', 5: '#cde8f8' };
  const cache = {};
  /** Cenário de um lugar. Com a biblioteca de cenários 3D (js/scenes.js), usa a imagem do ambiente
      que combina com o contexto (ctx: { text, setting }); sem cenário compatível, usa o desenho. */
  function svg(id, moduleId, ctx) {
    if (typeof Scenes !== 'undefined') {
      const sc = Scenes.pick(Object.assign({ place: id }, ctx || {}));
      if (sc) return Scenes.img(sc);
    }
    const key = S[id] ? id : 'estudio:' + (moduleId || 0);
    if (!cache[key]) cache[key] = S[id] ? S[id]() : S.estudio(MODULE_TINT[moduleId] || '#cfe0ff');
    return cache[key];
  }
  return { svg, has: id => !!S[id] };
})();
