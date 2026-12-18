/* =========================================================
   fittext.js — textos que cabem sem quebrar palavras
   Rede de segurança para toda a plataforma (dez/2026):
   1. tabelas ganham um contêiner próprio (rolam dentro do card,
      nunca empurram a página);
   2. se um texto ainda passa da borda do botão, card, aba ou
      título, a fonte diminui discretamente (no máximo ~20%,
      nunca abaixo de 11 px);
   3. palavras nunca são divididas no meio (CSS em theme.css).
   Roda sozinho a cada tela nova e ao girar/redimensionar.
   Para desligar num elemento: data-fit="off".
   ========================================================= */
'use strict';

const FitText = (() => {
  const SEL = 'button, .btn, .tab, .chip, .chip-btn, .pill, .option, h1, h2, h3, h4, label, th, td, .f-title, .m-title, .ak-title, .name, .stats, .level-opt b, .card-title, .menu-card b, .vm-title';
  /** O TEXTO (não enfeites decorativos) passa da área de conteúdo do elemento? */
  function over(el) {
    if (el.scrollWidth <= el.clientWidth) return false;
    const box = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const left = box.left + parseFloat(cs.borderLeftWidth) - 0.5, right = box.right - parseFloat(cs.borderRightWidth) + 0.5;   // texto fora da borda (tolerância de meio pixel)
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      const pe = n.parentElement;
      if (!n.textContent.trim() || !pe || pe.closest('[aria-hidden="true"]')) continue;
      const pcs = getComputedStyle(pe); if (pcs.position === 'absolute' || pcs.position === 'fixed') continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const q of r.getClientRects()) if (q.width > 0.5 && (q.right > right || q.left < left)) return true;
    }
    return false;
  }
  function wrapTables(root) {
    root.querySelectorAll('table').forEach(t => {
      const p = t.parentElement;
      if (!p || p.classList.contains('tbl-wrap') || t.closest('[data-fit="off"]')) return;
      const w = document.createElement('div'); w.className = 'tbl-wrap';
      p.insertBefore(w, t); w.appendChild(t);
    });
  }
  function shrink(el) {
    if (!el.isConnected || el.closest('[data-fit="off"]') || !el.clientWidth) return;
    if (el.dataset.fitBase) el.style.fontSize = '';      // reavalia do tamanho original
    if (!over(el)) return;
    const cs = getComputedStyle(el);
    if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') return;   // contêineres que rolam de propósito
    const base = parseFloat(cs.fontSize), min = Math.max(11, base * 0.8);
    let f = base;
    while (over(el) && f > min) { f -= 0.5; el.style.fontSize = f + 'px'; }
    el.dataset.fitBase = base;
  }
  /** Palavras com hífen (e-mail, guarda-chuva) não se partem no hífen. */
  const HY = /[\p{L}\d]+(?:-[\p{L}\d]+)+/gu;
  function keepHyphens(root) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    let n;
    while ((n = tw.nextNode())) {
      const pe = n.parentElement;
      if (!pe || pe.classList.contains('nw') || pe.closest('script, style, textarea, svg, option, [contenteditable]')) continue;
      HY.lastIndex = 0; if (HY.test(n.textContent)) list.push(n);
    }
    list.forEach(n => {
      const t = n.textContent, frag = document.createDocumentFragment();
      let last = 0; HY.lastIndex = 0; let m;
      while ((m = HY.exec(t))) {
        if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
        const sp = document.createElement('span'); sp.className = 'nw'; sp.textContent = m[0]; frag.appendChild(sp);
        last = m.index + m[0].length;
      }
      if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  }
  /** Tabela larga demais para a tela: vira lista de cartões, cada valor com o nome da coluna. */
  function stackTables(root) {
    root.querySelectorAll('.tbl-wrap > table').forEach(t => {
      const w = t.parentElement;
      t.classList.remove('stack');
      if (t.scrollWidth <= w.clientWidth + 1 && t.offsetWidth <= w.clientWidth + 1) return;
      const rows = [...t.rows]; if (rows.length < 2) return;
      const head = [...rows[0].cells];
      if (!head.length || !head.every(c => c.tagName === 'TH')) return;
      const names = head.map(c => c.textContent.trim());
      rows.slice(1).forEach(r => [...r.cells].forEach((c, i) => { if (!c.hasAttribute('data-l') && names[i]) c.setAttribute('data-l', names[i]); }));
      t.classList.add('stack');
    });
  }
  function run(root) {
    root = root || document.getElementById('app') || document.body;
    keepHyphens(root);
    wrapTables(root);
    stackTables(root);
    root.querySelectorAll(SEL).forEach(shrink);
  }
  let pending = false;
  const schedule = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; try { run(); } catch (err) { console.error(err); } }); };
  function init() {
    const app = document.getElementById('app') || document.body;
    new MutationObserver(schedule).observe(app, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { run };
})();
