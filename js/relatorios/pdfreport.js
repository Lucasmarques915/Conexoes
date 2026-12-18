/* =========================================================
   pdfreport.js — gera o relatório em PDF direto no aparelho
   (funciona no celular, sem a janela de impressão).
   Usa a biblioteca pdf-lib (licença MIT, js/vendor), carregada
   só na hora de gerar. Lê o HTML do relatório (reports.js) e
   desenha títulos, parágrafos, listas, tabelas e gráficos.
   ========================================================= */
const PdfReport = (() => {
  let libPromise = null;
  function loadLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (!libPromise) libPromise = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/pdf-lib.min.js';
      s.onload = () => (window.PDFLib ? res(window.PDFLib) : rej(new Error('pdf-lib')));
      s.onerror = () => { libPromise = null; rej(new Error('Não foi possível carregar o gerador de PDF.')); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  // a fonte padrão do PDF cobre o português (acentos, ç, ª, º, travessões); emojis e símbolos fora dela são retirados
  const EXTRA = '—–‘’“”•…€™‚„†‡ˆ‰Š‹ŒŽ˜šœžŸ';
  const clean = t => Array.from(String(t || '').replace(/\s+/g, ' ')).filter(c => {
    const n = c.codePointAt(0); return (n >= 32 && n <= 126) || (n >= 160 && n <= 255) || EXTRA.includes(c);
  }).join('');

  async function build(html) {
    const { PDFDocument, StandardFonts, rgb } = await loadLib();
    const doc = await PDFDocument.create();
    const F = await doc.embedFont(StandardFonts.Helvetica), FB = await doc.embedFont(StandardFonts.HelveticaBold);
    const W = 595.28, H = 841.89, M = 44, CW = W - 2 * M;
    const C = { text: rgb(.12, .15, .2), blue: rgb(.17, .24, .56), gray: rgb(.38, .4, .45), line: rgb(.87, .89, .93), head: rgb(.95, .965, .99), rule: rgb(.89, .92, 1) };
    let page, y, pageNo = 0;
    const newPage = () => {
      page = doc.addPage([W, H]); y = H - M; pageNo++;
      page.drawText(clean(`Conexões – Desenvolvendo Habilidades · página ${pageNo}`), { x: M, y: 22, size: 8, font: F, color: C.gray });
    };
    const need = h => { if (y - h < M) newPage(); };
    newPage();

    /* texto com trechos em negrito → linhas que cabem na largura */
    function runsOf(node, bold = false, out = []) {
      node.childNodes.forEach(n => {
        if (n.nodeType === 3) out.push({ t: n.textContent, b: bold });
        else if (n.nodeType === 1 && !/^(IMG|TABLE|UL|OL)$/.test(n.tagName)) runsOf(n, bold || /^(B|STRONG|TH)$/.test(n.tagName), out);
      });
      return out;
    }
    function wrap(runs, size, maxW) {
      const words = [];
      runs.forEach(r => clean(r.t).split(/(\s+)/).forEach(w => { if (w) words.push({ t: w, f: r.b ? FB : F }); }));
      const lines = []; let line = [], lw = 0;
      words.forEach(w => {
        const sp = /^\s+$/.test(w.t);
        if (sp && !line.length) return;
        const ww = w.f.widthOfTextAtSize(sp ? ' ' : w.t, size);
        if (!sp && lw + ww > maxW && line.length) {
          while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop();
          lines.push(line); line = []; lw = 0;
        }
        if (!sp && ww > maxW) {   // palavra maior que a linha: quebra em pedaços
          let chunk = '';
          for (const ch of w.t) { if (w.f.widthOfTextAtSize(chunk + ch, size) > maxW) { lines.push([{ t: chunk, f: w.f }]); chunk = ''; } chunk += ch; }
          line = [{ t: chunk, f: w.f }]; lw = w.f.widthOfTextAtSize(chunk, size); return;
        }
        line.push({ t: sp ? ' ' : w.t, f: w.f }); lw += ww;
      });
      if (line.length) lines.push(line);
      return lines.length ? lines : [[]];
    }
    function drawLine(line, x, yy, size, color) {
      let cx = x;
      line.forEach(p => { if (p.t) { page.drawText(p.t, { x: cx, y: yy, size, font: p.f, color }); cx += p.f.widthOfTextAtSize(p.t, size); } });
    }
    function para(runs, { size = 10, color = C.text, x = M, w = CW, before = 0, after = 6, lh = 1.38 } = {}) {
      const lines = wrap(runs, size, w); y -= before;
      lines.forEach(l => { need(size * lh); y -= size * lh; drawLine(l, x, y + size * .28, size, color); });
      y -= after;
    }

    function table(el) {
      const rows = Array.from(el.querySelectorAll('tr')).map(tr => Array.from(tr.children).map(c => ({ runs: runsOf(c, c.tagName === 'TH'), th: c.tagName === 'TH' })));
      if (!rows.length) return;
      const n = Math.max(...rows.map(r => r.length)), cw = CW / n, pad = 5, size = 8.6, lh = size * 1.32;
      y -= 4;
      rows.forEach(r => {
        const cells = r.map(c => ({ ...c, lines: wrap(c.runs, size, cw - 2 * pad) }));
        const rh = Math.max(...cells.map(c => c.lines.length)) * lh + 2 * pad - 2;
        need(rh);
        cells.forEach((c, i) => {
          const x = M + i * cw;
          page.drawRectangle({ x, y: y - rh, width: cw, height: rh, color: c.th ? C.head : undefined, borderColor: C.line, borderWidth: .7 });
          c.lines.forEach((l, k) => drawLine(l, x + pad, y - pad - (k + 1) * lh + size * .3, size, C.text));
        });
        y -= rh;
      });
      y -= 8;
    }

    async function image(el) {
      const src = el.getAttribute('src') || '';
      if (!src.startsWith('data:image/')) return;
      const img = src.startsWith('data:image/png') ? await doc.embedPng(src) : await doc.embedJpg(src);
      const s = Math.min(CW / img.width, 210 / img.height, 1.2);
      const w = img.width * s, h = img.height * s;
      need(h + 8); y -= 4;
      page.drawImage(img, { x: M, y: y - h, width: w, height: h });
      y -= h + 8;
    }

    async function walk(el) {
      for (const n of Array.from(el.children)) {
        const tag = n.tagName, cls = n.className || '';
        if (tag === 'H1') para(runsOf(n, true), { size: 15, color: C.blue, after: 2, lh: 1.3 });
        else if (tag === 'H2') {
          need(40); y -= 10;
          para(runsOf(n, true), { size: 11.5, color: C.blue, after: 3 });
          page.drawLine({ start: { x: M, y: y + 1 }, end: { x: M + CW, y: y + 1 }, thickness: 1.4, color: C.rule }); y -= 6;
        }
        else if (tag === 'H3') para(runsOf(n, true), { size: 10.5, color: C.blue, before: 4 });
        else if (tag === 'TABLE') table(n);
        else if (tag === 'IMG') await image(n);
        else if (tag === 'UL' || tag === 'OL') {
          Array.from(n.children).forEach((li, i) => {
            const mark = tag === 'OL' ? `${i + 1}.` : '•';
            need(14); const top = y;
            para(runsOf(li), { x: M + 14, w: CW - 14, after: 3 });
            page.drawText(mark, { x: M + 3, y: top - 10 * 1.38 + 2.8, size: 10, font: F, color: C.text });
          });
          y -= 3;
        }
        else if (/disclaimer/.test(cls)) {
          need(30); y -= 10;
          page.drawLine({ start: { x: M, y }, end: { x: M + CW, y }, thickness: .6, color: C.line }); y -= 4;
          para(runsOf(n), { size: 8, color: C.gray, lh: 1.35 });
        }
        else if (/r-meta/.test(cls)) para(runsOf(n), { size: 8.6, color: C.gray });
        else if (tag === 'P') para(runsOf(n));
        else if (n.children.length) await walk(n);
        else if (n.textContent.trim()) para(runsOf(n));
      }
    }

    const box = document.createElement('div'); box.innerHTML = html;
    const root = box.querySelector('.report') || box;
    doc.setTitle(clean((root.querySelector('h1') || {}).textContent || 'Relatório'));
    doc.setCreator('Conexões – Desenvolvendo Habilidades'); doc.setLanguage('pt-BR');
    await walk(root);
    return doc.save();
  }

  /** Gera o PDF e oferece salvar/compartilhar (celular) ou baixar (computador). */
  async function save(html, filename) {
    const fname = (filename || 'relatorio').replace(/[^\w.-]+/g, '_') + '.pdf';
    U.toast('Gerando o PDF…');
    let bytes;
    try { bytes = await build(html); }
    catch (e) { console.error(e); U.toast('Não foi possível gerar o PDF neste aparelho. Use "Baixar arquivo".', 'err'); return; }
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const kb = Math.max(1, Math.round(bytes.length / 1024));
    // salvar precisa de um toque direto da pessoa, por isso o PDF pronto aparece numa janelinha com o botão
    const body = U.el(`<div><p>O relatório em PDF está pronto (${kb} KB).</p>
      <p class="small muted">Toque em <b>Salvar PDF</b>. No celular, depois de confirmar, escolha onde guardar (Arquivos, Google Drive) ou envie por WhatsApp ou e-mail.</p>
      <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:10px"><button class="btn success" data-a="dl">📄 Salvar PDF</button></div></div>`);
    body.querySelector('[data-a="dl"]').onclick = async () => { if (await U.download(fname, blob, 'application/pdf')) U.toast('PDF salvo.', 'ok'); };
    await U.modal({ title: 'Relatório em PDF', body, buttons: [{ label: 'Fechar', value: true, cls: 'secondary' }] });
  }

  return { build, save };
})();
