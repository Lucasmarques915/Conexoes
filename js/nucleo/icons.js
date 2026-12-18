/* =========================================================
   icons.js — conjunto de ícones próprio do jogo (SVG)
   Estilo único: formas arredondadas em duas cores
   (--i1 cor principal, --i2 cor de destaque, --i3 claro).
   Uso: Icons.get('home')  ou  Icons.badge('emocoes', '#f2b84b')
   ========================================================= */
'use strict';

const Icons = (() => {
  const P = {
    back: '<path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="var(--i1)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    sound: '<path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="var(--i1)"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="var(--i2)" stroke-width="2.2" stroke-linecap="round"/>',
    settings: '<circle cx="12" cy="12" r="8.2" fill="var(--i1)"/><g stroke="var(--i1)" stroke-width="3.4" stroke-linecap="round"><path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M5.1 18.9l1.7-1.7M17.2 6.8l1.7-1.7"/></g><circle cx="12" cy="12" r="3.4" fill="var(--i3)"/>',
    play: '<circle cx="12" cy="12" r="10" fill="var(--i3)"/><path d="M10 7.6v8.8l7-4.4z" fill="var(--i1)"/>',
    home: '<path d="M3.5 11.5 12 4l8.5 7.5" fill="none" stroke="var(--i2)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 11v8.5h12V11l-6-5z" fill="var(--i1)"/><rect x="10" y="14" width="4" height="5.5" rx="1" fill="var(--i3)"/>',
    replay: '<path d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="var(--i1)" stroke-width="2.8" stroke-linecap="round"/><path d="M4 4.2v5.3h5.3" fill="none" stroke="var(--i1)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    lock: '<path d="M8 10V8a4 4 0 0 1 8 0v2" fill="none" stroke="var(--i2)" stroke-width="2.6" stroke-linecap="round"/><rect x="5" y="10" width="14" height="10.5" rx="3" fill="var(--i1)"/><circle cx="12" cy="15" r="1.8" fill="var(--i3)"/>',
    star: '<path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="var(--i2)" stroke="var(--i1)" stroke-width="1.2" stroke-linejoin="round"/><path d="M9.2 9.4l1.6-3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>',
    medal: '<path d="M8 2.5h3l1 5h-3zM16 2.5h-3l-1 5h3z" fill="var(--i1)"/><circle cx="12" cy="14.5" r="7" fill="var(--i2)" stroke="var(--i1)" stroke-width="1.2"/><path d="M12 10.6l1.2 2.5 2.7.3-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.3z" fill="#fff" opacity=".9"/>',
    check: '<circle cx="12" cy="12" r="10" fill="var(--i1)"/><path d="M7.5 12.4l3 3 6-6.4" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    bulb: '<path d="M12 2.8a6.6 6.6 0 0 0-3.8 12v2.2h7.6v-2.2a6.6 6.6 0 0 0-3.8-12z" fill="var(--i2)"/><rect x="8.8" y="18" width="6.4" height="3.2" rx="1.4" fill="var(--i1)"/><path d="M10 12l2 2 2-2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    arrow: '<path d="M5 12h13M12.5 6.5 18 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    gift: '<rect x="3.5" y="9" width="17" height="11.5" rx="2.5" fill="var(--i1)"/><rect x="2.5" y="6.5" width="19" height="4.5" rx="1.8" fill="var(--i2)"/><rect x="10.4" y="6.5" width="3.2" height="14" fill="var(--i3)"/><path d="M12 6.5C9 2 5.5 4.5 8 6.5zM12 6.5c3-4.5 6.500-2 4 0z" fill="var(--i2)"/>',
    rocket: '<path d="M12 2.5c4 2.5 5 7.500 3.500 12h-7C7 10 8 5 12 2.500z" fill="var(--i1)"/><circle cx="12" cy="9" r="2" fill="var(--i3)"/><path d="M8.500 12.500 5 16l3.500.500zM15.500 12.500 19 16l-3.500.500z" fill="var(--i2)"/><path d="M10.500 16.500h3l-1.500 5z" fill="var(--i2)"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z" fill="var(--i1)"/><path d="M5 19c3-4 6-7 10-10" fill="none" stroke="var(--i3)" stroke-width="1.8" stroke-linecap="round"/>',
    /* módulos */
    emocoes: '<circle cx="12" cy="12" r="9.5" fill="var(--i2)"/><circle cx="8.6" cy="10" r="1.5" fill="var(--i1)"/><circle cx="15.4" cy="10" r="1.5" fill="var(--i1)"/><path d="M7.500 14a5 5 0 0 0 9 0z" fill="var(--i1)"/>',
    situacoes: '<circle cx="8" cy="7.500" r="3.200" fill="var(--i2)"/><circle cx="16" cy="7.500" r="3.200" fill="var(--i1)"/><path d="M2.500 19c0-4 2.500-6 5.500-6s3 1.500 4 1.500S13 13 16 13s5.500 2 5.500 6z" fill="var(--i1)"/><path d="M2.500 19c0-4 2.500-6 5.500-6 2 0 3.200.800 4 1.500V19z" fill="var(--i2)"/>',
    comunicacao: '<path d="M3 5.500A2.500 2.500 0 0 1 5.500 3h9A2.500 2.500 0 0 1 17 5.500v5a2.500 2.500 0 0 1-2.500 2.500H9l-3.500 3v-3A2.500 2.500 0 0 1 3 10.500z" fill="var(--i1)"/><path d="M11 15.500h6l2.500 2.500v-2.700a2.300 2.300 0 0 0 1.500-2.100V9.500A2.300 2.300 0 0 0 19 7.300" fill="none" stroke="var(--i2)" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="8" r="1.100" fill="#fff"/><circle cx="10" cy="8" r="1.100" fill="#fff"/><circle cx="13" cy="8" r="1.100" fill="#fff"/>',
    historias: '<path d="M12 6c-2-1.600-5-2-8.500-1.500v13C7 17 10 17.500 12 19z" fill="var(--i1)"/><path d="M12 6c2-1.600 5-2 8.500-1.500v13C17 17 14 17.500 12 19z" fill="var(--i2)"/><path d="M6 8.500c1.500 0 3 .300 4 .800M6 11.500c1.500 0 3 .300 4 .800" stroke="#fff" stroke-width="1.300" stroke-linecap="round" fill="none"/>',
    lugares: '<path d="M3 6.500 9 4l6 2.500L21 4v13.500L15 20l-6-2.500L3 20z" fill="var(--i3)" stroke="var(--i1)" stroke-width="1.500" stroke-linejoin="round"/><path d="M9 4v13.500M15 6.500V20" stroke="var(--i1)" stroke-width="1.500"/><path d="M12 6.500a3.200 3.200 0 0 1 3.200 3.200c0 2.300-3.200 5.300-3.200 5.300s-3.200-3-3.200-5.300A3.200 3.200 0 0 1 12 6.500z" fill="var(--i2)"/><circle cx="12" cy="9.700" r="1.200" fill="#fff"/>',
    prancha: '<rect x="3" y="3" width="8" height="8" rx="2.200" fill="var(--i1)"/><rect x="13" y="3" width="8" height="8" rx="2.200" fill="var(--i2)"/><rect x="3" y="13" width="8" height="8" rx="2.200" fill="var(--i2)"/><rect x="13" y="13" width="8" height="8" rx="2.200" fill="var(--i1)"/><circle cx="7" cy="7" r="1.800" fill="#fff"/><path d="M15.500 8.500l1.500-3 1.500 3z" fill="#fff"/><path d="M5 17h4M15 17h4M17 15v4" stroke="#fff" stroke-width="1.500" stroke-linecap="round"/>',
    personagens: '<circle cx="12" cy="8" r="4.200" fill="var(--i2)"/><path d="M4 20.500c0-4.500 3.500-7 8-7s8 2.500 8 7z" fill="var(--i1)"/><path d="M8.300 6.500c1-2.500 6.400-2.500 7.400 0-1.500-.700-5.900-.700-7.400 0z" fill="var(--i1)"/>',
    avatar: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2-.600-1.300.200-2.500 1.700-2.500H17a4 4 0 0 0 4-4C21 7 17 3 12 3z" fill="var(--i1)"/><circle cx="7.500" cy="11" r="1.500" fill="#ff8fa8"/><circle cx="10" cy="7" r="1.500" fill="#ffd95a"/><circle cx="14.500" cy="7" r="1.500" fill="#7fe0a0"/><circle cx="17" cy="10.500" r="1.500" fill="#fff"/>',
    pais: '<circle cx="8.500" cy="7" r="3.300" fill="var(--i1)"/><path d="M2.500 19c0-4 2.700-6.300 6-6.300s6 2.300 6 6.300z" fill="var(--i1)"/><circle cx="17" cy="10.500" r="2.400" fill="var(--i2)"/><path d="M13 19.500c0-3 1.800-4.800 4-4.800s4 1.800 4 4.800z" fill="var(--i2)"/>'
  };
  // normaliza números como ".500" gerados acima
  function get(name, cls = '') { if (name === 'star') return `<img class="ic ic-img ${cls}" src="assets/ui/star.webp?v=2" alt="" aria-hidden="true">`; return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || P.star}</svg>`; }
  /** Ícone dentro de um selo colorido (cards de módulos e menus). */
  function badge(name, color) { return `<span class="ic-badge" style="--bc:${color}">${get(name)}</span>`; }
  const MODULE = { 1: 'emocoes', 2: 'situacoes', 3: 'comunicacao', 4: 'historias', 5: 'lugares' };
  return { get, badge, MODULE, has: n => !!P[n] };
})();
