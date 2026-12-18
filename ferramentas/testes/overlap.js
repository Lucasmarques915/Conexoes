// Procura (1) sobreposições entre elementos irmãos, (2) caixas visíveis encostadas (menos de 6 px entre elas)
// e (3) estouro horizontal da página.
(() => {
  const out = [];
  const vis = el => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  const flowing = el => { const s = getComputedStyle(el); return s.position !== 'absolute' && s.position !== 'fixed' && s.position !== 'sticky'; };
  const boxed = el => { const s = getComputedStyle(el); return (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderBottomWidth) > 0; };
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28) + '"';
  const root = document.querySelector('#app') || document.body;
  root.querySelectorAll('*').forEach(par => {
    if (par.closest('svg, .char, .c3d, .scene, .avatar, .big-avatar, .vm-stage, .intro-art, .mascot, canvas, .chart, .bars')) return;
    if (/^(TR|THEAD|TBODY|TABLE|UL|OL)$/.test(par.tagName) || par.matches('.seg, .seg-ctl, .segmented')) return;   // tabelas, listas e controles segmentados são colados de propósito
    const kids = [...par.children].filter(k => vis(k) && flowing(k) && !k.matches('.setting'));
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2) out.push(`SOBREPÕE ${name(kids[i])} ⟷ ${name(kids[j])} (${Math.round(w)}×${Math.round(h)})`);
      else if (w > 20 && h > -6 && boxed(kids[i]) && boxed(kids[j]) && j === i + 1) out.push(`ENCOSTA ${name(kids[i])} ⟷ ${name(kids[j])} (vão ${Math.round(-h)} px)`);
      else if (h > 20 && w > -6 && boxed(kids[i]) && boxed(kids[j]) && j === i + 1) out.push(`ENCOSTA LADO ${name(kids[i])} ⟷ ${name(kids[j])} (vão ${Math.round(-w)} px)`);
    }
  });
  const de = document.documentElement;
  if (document.body.scrollWidth > de.clientWidth + 1) out.push(`ESTOURO HORIZONTAL (body): ${document.body.scrollWidth}px numa tela de ${de.clientWidth}px`);
  if (de.scrollWidth > de.clientWidth + 1) out.push(`ESTOURO HORIZONTAL: ${de.scrollWidth}px numa tela de ${de.clientWidth}px`);
  return out;
})()
