/* =========================================================
   utils.js — funções utilitárias compartilhadas
   ========================================================= */
'use strict';

const U = (() => {
  /** Escapa texto para inserção segura em HTML. */
  function esc(str) {
    return (typeof Gender !== 'undefined' ? Gender.t(String(str ?? '')) : String(str ?? '')).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /** Cria um elemento a partir de uma string HTML. */
  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function $(sel, root = document) { return root.querySelector(sel); }
  function $$(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }

  /** Mensagem rápida não bloqueante. type: '', 'ok', 'err' */
  function toast(msg, type = '', ms = 3200) {
    const root = document.getElementById('toast-root');
    const t = el(`<div class="toast ${type}" role="status">${esc(msg)}</div>`);
    root.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  /**
   * Abre um modal. Retorna Promise resolvida com o valor do botão clicado.
   * buttons: [{label, value, cls}]
   */
  function modal({ title = '', body = '', buttons = [{ label: 'OK', value: true }], onOpen } = {}) {
    if (typeof Gender !== 'undefined' && typeof body === 'string') body = Gender.t(body);
    return new Promise(resolve => {
      const root = document.getElementById('modal-root');
      const back = el(`<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal">
          ${title ? `<h2>${esc(title)}</h2>` : ''}
          <div class="modal-body"></div>
          <div class="actions"></div>
        </div></div>`);
      const bodyEl = $('.modal-body', back);
      if (typeof body === 'string') bodyEl.innerHTML = body; else bodyEl.appendChild(body);
      const actions = $('.actions', back);
      const close = v => { back.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      buttons.forEach(b => {
        const btn = el(`<button class="btn small ${b.cls || ''}">${esc(b.label)}</button>`);
        btn.addEventListener('click', async () => {
          if (b.validate) { const ok = await b.validate(back); if (!ok) return; }
          close(typeof b.value === 'function' ? b.value(back) : b.value);
        });
        actions.appendChild(btn);
      });
      const onKey = e => { if (e.key === 'Escape') close(null); };
      document.addEventListener('keydown', onKey);
      root.appendChild(back);
      if (onOpen) onOpen(back);
      const first = back.querySelector('input, button');
      if (first) first.focus();
    });
  }

  function confirm(title, text, okLabel = 'Confirmar', cls = '') {
    return modal({ title, body: `<p>${esc(text)}</p>`, buttons: [{ label: 'Cancelar', value: false, cls: 'secondary' }, { label: okLabel, value: true, cls }] });
  }

  /* ---------- Datas ---------- */
  const pad = n => String(n).padStart(2, '0');
  /** Meia-noite (hora local) do dia de ts, em milissegundos. */
  function dayStart(ts) { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function dayKey(ts = Date.now()) { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function monthKey(ts = Date.now()) { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function monthLabel(mk) { const [y, m] = mk.split('-').map(Number); return `${MONTHS[m - 1]} de ${y}`; }
  function prevMonthKey(mk) { const [y, m] = mk.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`; }
  function monthRange(mk) { const [y, m] = mk.split('-').map(Number); return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime()]; }
  function fmtDate(ts) { return new Date(ts).toLocaleDateString('pt-BR'); }
  function fmtDateTime(ts) { return new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); }
  function fmtDuration(ms) {
    const s = Math.round((ms || 0) / 1000);
    if (s < 60) return `${s} s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} min ${s % 60 ? (s % 60) + ' s' : ''}`.trim();
    return `${Math.floor(m / 60)} h ${m % 60} min`;
  }
  function pct(n, d) { return d ? Math.round((n / d) * 100) : 0; }

  /* ---------- Aleatoriedade ---------- */
  function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /** Hash SHA-256 (com alternativa simples se crypto.subtle não existir). */
  async function hash(text) {
    const salted = 'amigos-do-mundo::' + text;
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* segue para alternativa */ }
    let h = 5381; for (let i = 0; i < salted.length; i++) h = ((h << 5) + h + salted.charCodeAt(i)) >>> 0;
    return 'djb2-' + h.toString(16);
  }

  /* Salvar arquivos: dentro do app do Claude, o download comum é bloqueado; lá usamos o salvamento
     do próprio app (pede confirmação e, no iPhone, abre o menu de compartilhar). Fora dele, download normal. */
  let hostDl;
  function hostDownloads() {
    if (hostDl === undefined) hostDl = (window.claude && typeof window.claude.use === 'function')
      ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
    return hostDl;
  }
  function browserDownload(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }
  /** Salva um arquivo. Devolve true se foi entregue, false se a pessoa cancelou ou não deu. */
  async function download(filename, content, mime = 'application/json') {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    const dl = await hostDownloads();
    if (dl) {
      try { await dl.save({ filename, data: blob }); return true; }
      catch (e) {
        const c = e && e.code;
        if (c === 'declined') return false;
        if (c === 'rate_limited') { toast('Aguarde um instante e tente de novo.'); return false; }
        if (c === 'too_large') { toast('O arquivo ficou grande demais para salvar aqui.', 'err'); return false; }
        if (c !== 'unavailable' && c !== 'not_granted' && c !== 'capability_disabled' && c !== 'capability_removed') { toast('Não foi possível salvar o arquivo.', 'err'); return false; }
      }
    }
    browserDownload(filename, blob);
    return true;
  }

  return { esc, el, $, $$, toast, modal, confirm, dayKey, dayStart, monthKey, monthLabel, prevMonthKey, monthRange, fmtDate, fmtDateTime, fmtDuration, pct, shuffle, pick, hash, download, MONTHS };
})();
