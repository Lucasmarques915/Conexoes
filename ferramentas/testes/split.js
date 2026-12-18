// Procura (1) palavras divididas entre duas linhas, (2) texto que passa da borda do seu componente,
// (3) texto cortado com reticências.
(() => {
  const out = [];
  const textOver = el => { const box = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const L = box.left - 1, R = box.right + 1;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const pe = n.parentElement; if (!n.textContent.trim() || !pe || pe.closest('[aria-hidden="true"], .tbl-wrap') && !el.matches('td, th')) continue;
      const ps = getComputedStyle(pe); if (ps.position === 'absolute' || ps.display === 'none') continue;
      const r = document.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) if (q.width > .5 && (q.right > R || q.left < L)) return true; }
    return false; };
  const root = document.querySelector('#app') || document.body;
  const visible = el => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getClientRects().length; };
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; const seen = new Set();
  while ((n = tw.nextNode())) {
    const el = n.parentElement; if (!el || !visible(el) || el.closest('svg, script, style, [aria-hidden="true"], .sr-only')) continue;
    const t = n.textContent; const re = /[\p{L}\d][\p{L}\d\-]*[\p{L}\d]/gu; let m;
    while ((m = re.exec(t))) {
      if (m[0].length < 3) continue;
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const rects = [...r.getClientRects()].filter(x => x.width > 0.5);
      const tops = new Set(rects.map(x => Math.round(x.top / 4)));
      if (tops.size > 1) { const k = 'PALAVRA DIVIDIDA: "' + m[0] + '" em ' + el.tagName.toLowerCase() + '.' + (el.className || ''); if (!seen.has(k)) { seen.add(k); out.push(k); } }
    }
  }
  root.querySelectorAll('button, .btn, .tab, .pill, .option, h1, h2, h3, label, th, td, .card, .name, .stats').forEach(el => {
    if (!visible(el)) return; const s = getComputedStyle(el);
    if (s.overflowX === 'auto' || s.overflowX === 'scroll' || el.closest('.tbl-wrap') && el.tagName !== 'TABLE' && false) return;
    if (el.clientWidth > 0 && textOver(el)) out.push('TEXTO PASSA DA BORDA: ' + el.tagName.toLowerCase() + '.' + (el.className || '') + ' "' + el.textContent.trim().slice(0, 30) + '" (' + el.scrollWidth + '>' + el.clientWidth + ')');
    if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push('TEXTO CORTADO (…): "' + el.textContent.trim().slice(0, 30) + '"');
  });
  return out;
})()
