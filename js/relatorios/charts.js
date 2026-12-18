/* =========================================================
   charts.js — gráficos leves em <canvas> (sem dependências,
   funcionam offline). API: Charts.bar(), Charts.line()
   ========================================================= */
'use strict';

const Charts = (() => {
  const css = name => getComputedStyle(document.body).getPropertyValue(name).trim() || '#333';

  function setup(canvas, forPrint) {
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 260;
    const dpr = forPrint ? 2 : (window.devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function colors(forPrint) {
    return forPrint
      ? { text: '#333', grid: '#e3e7ef', muted: '#666' }
      : { text: css('--text'), grid: css('--border'), muted: css('--muted') };
  }

  function wrapLabel(ctx, text, maxW) {
    const words = String(text).split(' '); const lines = []; let line = '';
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    return lines.slice(0, 2);
  }

  /** corta o texto com reticências para caber na largura */
  function fit(ctx, text, maxW) {
    text = String(text);
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  /** os nomes cabem embaixo de cada barra? (cada palavra precisa caber na largura da coluna) */
  function labelsFit(canvas, opts) {
    const labels = opts.labels || []; if (!labels.length) return true;
    if (labels.every(l => String(l).length <= 3)) return true;   // números curtos (dias): ficam em pé, mostrando um sim, outro não se faltar espaço
    const w = canvas.clientWidth || 640, slot = (w - 52) / labels.length;
    const ctx = canvas.getContext('2d'); ctx.font = '11px system-ui, sans-serif';
    return labels.every(l => String(l).split(' ').every(word => ctx.measureText(word).width <= slot - 6));
  }

  /**
   * Barras. opts: { labels, values, max, unit, colors[], forPrint, emptyText, horizontal }
   * Quando os nomes não cabem embaixo das barras (muitos itens ou tela estreita),
   * o gráfico vira barras deitadas, com cada nome à esquerda da sua barra.
   */
  function bar(canvas, opts) {
    const vals0 = opts.values || [];
    const horiz = opts.horizontal != null ? opts.horizontal : (vals0.some(v => v != null) && !labelsFit(canvas, opts));
    if (horiz) return hbar(canvas, opts);
    if (canvas.dataset.autoH) { canvas.style.height = ''; if (canvas.parentElement) canvas.parentElement.style.height = ''; delete canvas.dataset.autoH; }
    const { ctx, w, h } = setup(canvas, opts.forPrint);
    const c = colors(opts.forPrint);
    const vals = opts.values || [];
    if (!vals.length || vals.every(v => v == null)) return empty(ctx, w, h, c, opts.emptyText);
    const max = opts.max || Math.max(1, ...vals.map(v => v || 0)) * 1.15;
    const pad = { l: 40, r: 12, t: 22, b: 46 };
    const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
    ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + ch - (ch * i / 4);
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillStyle = c.muted; ctx.textAlign = 'right'; ctx.fillText(Math.round(max * i / 4) + (opts.unit || ''), pad.l - 6, y);
    }
    const slot = cw / vals.length, bw = Math.min(56, slot * 0.6);
    ctx.font = '11px system-ui, sans-serif';
    const widest = Math.max(...(opts.labels || []).map(l => ctx.measureText(String(l)).width));
    const every = Math.max(1, Math.ceil((widest + 6) / slot));   // pula rótulos se eles fossem encostar uns nos outros
    vals.forEach((v, i) => {
      const x = pad.l + slot * i + (slot - bw) / 2;
      const bh = v == null ? 0 : ch * (v / max);
      const y = pad.t + ch - bh;
      ctx.fillStyle = (opts.colors && opts.colors[i]) || '#5b7cfa';
      roundRect(ctx, x, y, bw, bh, 6); ctx.fill();
      ctx.fillStyle = c.text; ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui, sans-serif';
      if (!(opts.hideZero && !v)) ctx.fillText(v == null ? '—' : Math.round(v) + (opts.unit || ''), x + bw / 2, y - 10);
      ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = c.muted;
      if (i % every === 0) wrapLabel(ctx, opts.labels[i], slot - 4).forEach((ln, k) => ctx.fillText(every > 1 ? ln : fit(ctx, ln, slot - 4), x + bw / 2, pad.t + ch + 14 + k * 13));
    });
  }

  /** Barras deitadas: um nome por linha, sem sobreposição. A altura cresce com o número de itens. */
  function hbar(canvas, opts) {
    const vals = opts.values || [], n = vals.length;
    const rowH = 30, pad = { t: 8, b: 26, r: 46 };
    const H = pad.t + n * rowH + pad.b;
    canvas.style.height = H + 'px'; canvas.dataset.autoH = '1';
    if (canvas.parentElement && canvas.parentElement.classList.contains('chart-box')) canvas.parentElement.style.height = 'auto';
    const { ctx, w, h } = setup(canvas, opts.forPrint);
    const c = colors(opts.forPrint);
    const max = opts.max || Math.max(1, ...vals.map(v => v || 0)) * 1.15;
    ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
    const labW = Math.min(w * 0.4, Math.max(...opts.labels.map(l => ctx.measureText(String(l)).width)) + 4);
    const x0 = labW + 10, cw = w - x0 - pad.r, ch = n * rowH;
    for (let i = 0; i <= 4; i++) {
      const x = x0 + cw * i / 4;
      ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ch); ctx.stroke();
      ctx.fillStyle = c.muted; ctx.textAlign = 'center'; ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(Math.round(max * i / 4) + (opts.unit || ''), x, pad.t + ch + 14);
    }
    vals.forEach((v, i) => {
      const yc = pad.t + rowH * i + rowH / 2;
      ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = c.text; ctx.textAlign = 'right';
      ctx.fillText(fit(ctx, opts.labels[i], labW), labW, yc);
      const bw = v == null ? 0 : cw * Math.min(1, v / max);
      ctx.fillStyle = (opts.colors && opts.colors[i]) || '#5b7cfa';
      if (bw > 0) { roundRect(ctx, x0, yc - 9, bw, 18, 6); ctx.fill(); }
      if (!(opts.hideZero && !v)) {
        ctx.fillStyle = v == null ? c.muted : c.text; ctx.textAlign = 'left'; ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.fillText(v == null ? 'sem dados' : Math.round(v) + (opts.unit || ''), x0 + bw + 6, yc);
      }
    });
  }

  /**
   * Linhas. opts: { labels, series:[{name, values, color}], unit, max, forPrint }
   */
  function line(canvas, opts) {
    const { ctx, w, h } = setup(canvas, opts.forPrint);
    const c = colors(opts.forPrint);
    const all = opts.series.flatMap(s => s.values).filter(v => v != null);
    if (!all.length) return empty(ctx, w, h, c, opts.emptyText);
    const max = opts.max || Math.max(1, ...all) * 1.15;
    const pad = { l: 40, r: 14, t: opts.series.length > 1 ? 30 : 16, b: 34 };
    const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
    ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + ch - (ch * i / 4);
      ctx.strokeStyle = c.grid; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillStyle = c.muted; ctx.textAlign = 'right'; ctx.fillText(Math.round(max * i / 4) + (opts.unit || ''), pad.l - 6, y);
    }
    const n = opts.labels.length;
    const xAt = i => pad.l + (n === 1 ? cw / 2 : cw * i / (n - 1));
    const step = Math.ceil(n / Math.max(1, Math.floor(cw / 60)));
    ctx.textAlign = 'center'; ctx.fillStyle = c.muted; ctx.font = '11px system-ui, sans-serif';
    opts.labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) ctx.fillText(l, xAt(i), h - pad.b + 18); });
    opts.series.forEach((s, si) => {
      ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath(); let started = false;
      s.values.forEach((v, i) => {
        if (v == null) { started = false; return; }
        const x = xAt(i), y = pad.t + ch - ch * (v / max);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      });
      ctx.stroke();
      s.values.forEach((v, i) => { if (v == null) return; ctx.beginPath(); ctx.arc(xAt(i), pad.t + ch - ch * (v / max), 4, 0, Math.PI * 2); ctx.fill(); });
      if (opts.series.length > 1) {
        const lx = pad.l + si * 150; ctx.fillRect(lx, 8, 14, 10);
        ctx.fillStyle = c.text; ctx.textAlign = 'left'; ctx.fillText(s.name, lx + 20, 13);
      }
    });
  }

  function empty(ctx, w, h, c, text) {
    ctx.fillStyle = c.muted; ctx.textAlign = 'center'; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(text || 'Ainda não há dados registrados para este gráfico.', w / 2, h / 2);
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /** Gera imagem PNG de um gráfico fora da tela (para relatórios). */
  function toImage(kind, opts, width = 640, height = 260) {
    const cv = document.createElement('canvas');
    cv.style.cssText = `position:fixed;left:-9999px;top:0;width:${width}px;height:${height}px`;
    document.body.appendChild(cv);
    (kind === 'bar' ? bar : line)(cv, Object.assign({ forPrint: true }, opts));
    const url = cv.toDataURL('image/png');
    cv.remove();
    return url;
  }

  return { bar, line, toImage };
})();
