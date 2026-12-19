/* ===== js/nucleo/utils.js ===== */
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

;
/* ===== js/nucleo/gender.js ===== */
/* =========================================================
   gender.js — CONCORDÂNCIA DE GÊNERO (mecanismo central)
   Os textos marcam as palavras que mudam com o gênero assim:
     "Você está {preparado|preparada}?"   →  masculino | feminino
   O gênero vem do personagem escolhido pelo jogador
   (Téo e Lucas: masculino · Bia, Jessye e Lia: feminino), ou do
   ajuste "Concordância das frases" na área dos responsáveis.
   A troca acontece sozinha em todo texto que passa por
   U.esc (telas), U.toast, U.modal, Audio.speak (narração) e no
   registro das respostas. Atividades novas só precisam usar a
   marcação {masculino|feminino} — nada mais.
   Frases neutras continuam neutras: sem marcação, nada muda.

   PERSONAGENS DA CENA (dez/2026)
   • O gênero de cada personagem vem do cadastro dele (chars.js,
     campo "female"), nunca do nome: Gender.ofChar('jessye') → 'f'.
   • {@masculino|feminino} concorda com o personagem principal da
     pergunta (resolvido em Engine.prepare / Gender.charText).
   • Emoções: a forma depende da pergunta (Gender.formOf):
       "Qual emoção...?" / "O que ... sente?"  → nome da emoção (Frustração)
       "Como ... está se sentindo?" / "Como ... pode se sentir?"
                                               → estado (Frustrado / Frustrada)
     Os estados ficam em Gender.EMO_STATE; palavras invariáveis
     (Feliz, Triste, Com nojo...) continuam iguais.
   ========================================================= */
'use strict';

const Gender = (() => {
  const RX = /\{([^{}|<>]*)\|([^{}|<>]*)\}/g;
  const MODES = { auto: 'Automática (pelo personagem)', m: 'Masculino', f: 'Feminino' };
  /** 'm' ou 'f' para um perfil (padrão: jogador atual) */
  function of(p) {
    if (p === undefined) p = typeof App !== 'undefined' ? App.profile : null;
    if (!p) return 'm';
    if (p.gender === 'm' || p.gender === 'f') return p.gender;
    const k = p.avatar && p.avatar.kid;
    if (k && typeof Char3D !== 'undefined' && Char3D.isFemale) return Char3D.isFemale(k) ? 'f' : 'm';
    return 'm';
  }
  const female = p => of(p) === 'f';
  /** Resolve as marcações {masc|fem}. p: perfil, booleano (true = feminino) ou nada (jogador atual). */
  function t(s, p) {
    if (s == null) return s;
    s = String(s);
    if (s.indexOf('|') < 0 || s.indexOf('{') < 0) return s;
    const f = typeof p === 'boolean' ? p : female(p);
    // {@m|f} sem personagem resolvido: usa o gênero do jogador (nunca mostra a marcação)
    return s.replace(RX, (m, a, b) => (a.charAt(0) === '@' ? (f ? b : a.slice(1)) : (f ? b : a)));
  }

  /* ---------- Personagens ---------- */
  /** 'm' ou 'f' pelo cadastro do personagem; null se não for um personagem conhecido. */
  function ofChar(k) {
    if (!k || typeof Char3D === 'undefined' || !Char3D.isFemale) return null;
    if (Char3D.isKnown && !Char3D.isKnown(k)) return null;
    return Char3D.isFemale(k) ? 'f' : 'm';
  }
  const charFemale = k => ofChar(k) === 'f';
  /** Personagem principal de uma pergunta (o que aparece primeiro na cena). */
  function mainChar(q) {
    if (!q || !q.visual) return null;
    if (q.visual.char) return q.visual.char;
    const c = (q.visual.chars || [])[0];
    return c ? c.npc : null;
  }
  /** Resolve {@m|f} pelo personagem (k ou booleano) e depois {m|f} pelo jogador. */
  function charText(s, who) {
    if (s == null || typeof s !== 'string' || s.indexOf('{@') < 0) return s;
    const f = typeof who === 'boolean' ? who : charFemale(who);
    return s.replace(/\{@([^{}|<>]*)\|([^{}|<>]*)\}/g, (m, a, b) => (f ? b : a));
  }

  /* ---------- Emoções: nome × estado ---------- */
  const EMO_STATE = {
    alegria: ['feliz', 'feliz'], tristeza: ['triste', 'triste'], raiva: ['irritado', 'irritada'], medo: ['assustado', 'assustada'],
    surpresa: ['surpreso', 'surpresa'], calma: ['calmo', 'calma'], frustracao: ['frustrado', 'frustrada'], nojo: ['com nojo', 'com nojo'],
    confusao: ['confuso', 'confusa'], orgulho: ['orgulhoso', 'orgulhosa'], ansiedade: ['ansioso', 'ansiosa'], tedio: ['entediado', 'entediada'],
    empatia: ['com vontade de ajudar', 'com vontade de ajudar'], empolgacao: ['empolgado', 'empolgada'], cansaco: ['cansado', 'cansada']
  };
  const cap = x => x ? x.charAt(0).toUpperCase() + x.slice(1) : x;
  /** Estado emocional concordando com o gênero (f: booleano). */
  function emoState(id, f, capital) { const a = EMO_STATE[id]; if (!a) return ''; const w = a[f ? 1 : 0]; return capital ? cap(w) : w; }
  const invariable = id => !!EMO_STATE[id] && EMO_STATE[id][0] === EMO_STATE[id][1];
  /** Forma da resposta pela construção da pergunta: 'estado' ou 'emocao'. */
  function formOf(q) {
    if (q && q.answerForm) return q.answerForm;
    const pr = String((q && q.prompt) || q || '');
    if (/qual (é a )?emo[cç]|que emo[cç]|nome da emo|o que .{0,40}(est[áa] )?sent(e|indo)\b|quem est[áa] sentindo|quem demonstra/i.test(pr)) return 'emocao';
    if (/como .{0,60}(se sent|est[áa]\??$|est[áa] agora|fic(ou|aria|a)\b)/i.test(pr)) return 'estado';
    return 'emocao';
  }
  /** Texto da alternativa de emoção na forma certa. */
  function emoAnswer(id, form, f) {
    if (form === 'estado' && EMO_STATE[id]) return emoState(id, f, true);
    const e = typeof Content !== 'undefined' && Content.emo ? Content.emo(id) : null;
    return e ? e.label : id;
  }
  /** Escolhe entre duas palavras */
  const word = (masc, fem, p) => (female(p) ? fem : masc);
  /** Resolve os textos de um registro antes de salvar (relatórios ficam sem marcações) */
  function rec(o) {
    if (!o || typeof o !== 'object') return o;
    ['prompt', 'choice', 'skill', 'text'].forEach(k => { if (typeof o[k] === 'string') o[k] = t(o[k]); });
    return o;
  }
  return { t, of, female, word, rec, MODES, RX, ofChar, charFemale, mainChar, charText, EMO_STATE, emoState, invariable, formOf, emoAnswer };
})();

;
/* ===== js/nucleo/fittext.js ===== */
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

;
/* ===== js/dados/db.js ===== */
/* =========================================================
   db.js — banco de dados local (IndexedDB)
   Stores:
     profiles  { id, name, age, level, avatar, startDate, prefs, xp, stars, medals[], unlocked[], adapt{}, lastActive }
     attempts  { id, profileId, module, activityId, questionId, skill, choice, expected, attempt, firstTry, durationMs, ts, type }
     sessions  { id, profileId, module, activityId, start, end, durationMs, questions, firstTryExpected, starsEarned }
     settings  { key, value }   (PIN do responsável, etc.)
   ========================================================= */
'use strict';

const DB = (() => {
  const NAME = 'amigos-do-mundo' + (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.dbSuffix ? window.CONEXOES_ENV.dbSuffix : '');   // sem env.js: nome original (produção)
  const VERSION = 1;
  const STORES = ['profiles', 'attempts', 'sessions', 'settings'];
  let db = null;
  let memoryMode = false;               // usado só se IndexedDB não estiver disponível
  const mem = { profiles: [], attempts: [], sessions: [], settings: [] };
  const memIds = { profiles: 0, attempts: 0, sessions: 0 };

  function open() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) { memoryMode = true; return resolve(false); }
      let req;
      try { req = indexedDB.open(NAME, VERSION); } catch (e) { memoryMode = true; return resolve(false); }
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('profiles')) d.createObjectStore('profiles', { keyPath: 'id', autoIncrement: true });
        if (!d.objectStoreNames.contains('attempts')) {
          const s = d.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true });
          s.createIndex('profileId', 'profileId'); s.createIndex('ts', 'ts');
        }
        if (!d.objectStoreNames.contains('sessions')) {
          const s = d.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
          s.createIndex('profileId', 'profileId');
        }
        if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings', { keyPath: 'key' });
      };
      req.onsuccess = () => { db = req.result; db.onversionchange = () => db.close(); resolve(true); };
      req.onerror = () => { console.error('IndexedDB erro', req.error); memoryMode = true; resolve(false); };
      req.onblocked = () => console.warn('IndexedDB bloqueado por outra aba');
    });
  }

  /** Solicita armazenamento persistente (o navegador pode negar). */
  async function requestPersistence() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        const already = await navigator.storage.persisted();
        return already || await navigator.storage.persist();
      }
    } catch (e) { /* ignora */ }
    return false;
  }

  function tx(store, mode = 'readonly') { return db.transaction(store, mode).objectStore(store); }
  function wrap(req) { return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); }); }
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Avisos de mudança ----------
     Ponto único por onde passa toda gravação local. A sincronização (Etapa 7)
     vai ouvir estes avisos para montar a fila de envio. Hoje ninguém ouve. */
  const listeners = [];
  function onChange(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
  function emit(ev) { for (const fn of listeners.slice()) { try { fn(ev); } catch (e) { console.error(e); } } }
  
  async function put(store, obj) {
    const key = await putRaw(store, obj); emit({ store, op: 'put', key, ts: Date.now() }); return key;
  }
  async function putRaw(store, obj) {
    if (memoryMode) {
      const o = clone(obj);
      if (store !== 'settings' && o.id == null) o.id = ++memIds[store];
      const key = store === 'settings' ? 'key' : 'id';
      const i = mem[store].findIndex(x => x[key] === o[key]);
      if (i >= 0) mem[store][i] = o; else mem[store].push(o);
      return o[key];
    }
    return wrap(tx(store, 'readwrite').put(obj));
  }
  /** Identificador universal: o mesmo registro nunca duplica na nuvem, venha de que aparelho vier. */
  function novoUid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  async function add(store, obj) {
    if ((store === 'attempts' || store === 'sessions') && obj && !obj.uid) obj = Object.assign({}, obj, { uid: novoUid() });
    const key = memoryMode ? await putRaw(store, obj) : await wrap(tx(store, 'readwrite').add(obj));
    emit({ store, op: 'add', key, ts: Date.now() }); return key;
  }
  async function get(store, key) {
    if (memoryMode) { const k = store === 'settings' ? 'key' : 'id'; const f = mem[store].find(x => x[k] === key); return f ? clone(f) : undefined; }
    return wrap(tx(store).get(key));
  }
  async function getAll(store) {
    if (memoryMode) return clone(mem[store]);
    return wrap(tx(store).getAll());
  }
  async function del(store, key) {
    if (memoryMode) { const k = store === 'settings' ? 'key' : 'id'; mem[store] = mem[store].filter(x => x[k] !== key); }
    else await wrap(tx(store, 'readwrite').delete(key));
    emit({ store, op: 'del', key, ts: Date.now() });
  }
  async function byProfile(store, profileId) {
    if (memoryMode) return clone(mem[store].filter(x => x.profileId === profileId));
    return wrap(tx(store).index('profileId').getAll(profileId));
  }
  async function clear(store) {
    if (memoryMode) mem[store] = [];
    else await wrap(tx(store, 'readwrite').clear());
    emit({ store, op: 'clear', key: null, ts: Date.now() });
  }

  /* ---------- API de alto nível ---------- */
  const profiles = {
    all: () => getAll('profiles'),
    get: id => get('profiles', id),
    save: p => put('profiles', p),
    async remove(id) {
      const atts = await byProfile('attempts', id);
      const sess = await byProfile('sessions', id);
      for (const a of atts) await del('attempts', a.id);
      for (const s of sess) await del('sessions', s.id);
      await del('profiles', id);
    }
  };
  const attempts = { add: a => add('attempts', typeof Gender !== 'undefined' ? Gender.rec(a) : a), byProfile: id => byProfile('attempts', id) };
  const sessions = { add: s => add('sessions', s), byProfile: id => byProfile('sessions', id) };
  /* Gravações da própria sincronização: não geram aviso de mudança (senão ela se chamaria sem parar). */
  const silencioso = {
    put: (store, obj) => putRaw(store, obj),
    add: (store, obj) => memoryMode ? putRaw(store, obj) : wrap(tx(store, 'readwrite').add(obj)),
    del: async (store, key) => { if (memoryMode) { const k = store === 'settings' ? 'key' : 'id'; mem[store] = mem[store].filter(x => x[k] !== key); } else await wrap(tx(store, 'readwrite').delete(key)); }
  };
  const settings = {
    async get(key, def = null) { const r = await get('settings', key); return r ? r.value : def; },
    set: (key, value) => put('settings', { key, value }),
    del: key => del('settings', key)
  };

  /* ---------- Backup ---------- */
  async function exportAll() {
    const data = { app: 'amigos-do-mundo', version: VERSION, exportedAt: new Date().toISOString() };
    for (const s of STORES) data[s] = await getAll(s);
    // chaves de serviços de voz e a sessão da conta na nuvem não vão para o arquivo de backup
    const FORA = ['voiceConfig', 'nuvemSessao', 'assinaturaCache', 'dispositivoId', 'nuvemCursor'];
    data.settings = data.settings.filter(x => !FORA.includes(x.key));
    // preferências do espaço de tranquilidade (ficam fora do banco)
    data.local = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('calm-')) data.local[k] = localStorage.getItem(k); } } catch (e) { /* segue */ }
    return data;
  }

  /** Valida a estrutura do arquivo de backup antes de importar. */
  function validateBackup(data) {
    if (!data || typeof data !== 'object') return 'Arquivo inválido.';
    if (data.app !== 'amigos-do-mundo') return 'Este arquivo não é um backup do jogo Conexões.';
    for (const s of STORES) if (!Array.isArray(data[s])) return `Backup incompleto (faltando "${s}").`;
    for (const p of data.profiles) {
      if (typeof p.id !== 'number' || typeof p.name !== 'string') return 'Perfil com dados inválidos no backup.';
    }
    for (const a of data.attempts) {
      if (typeof a.profileId !== 'number' || typeof a.ts !== 'number') return 'Registro de atividade inválido no backup.';
    }
    return null;
  }

  async function importAll(data) {
    const err = validateBackup(data);
    if (err) throw new Error(err);
    // mantém as credenciais deste aparelho (voz e conta na nuvem); nunca vêm de um arquivo
    const manter = [];
    for (const k of ['voiceConfig', 'nuvemSessao', 'assinaturaCache', 'dispositivoId', 'nuvemCursor']) { const v = await get('settings', k); if (v) manter.push(v); }
    for (const s of STORES) await clear(s);
    for (const s of STORES) for (const row of data[s]) if (!(s === 'settings' && row && ['voiceConfig', 'nuvemSessao', 'assinaturaCache', 'dispositivoId', 'nuvemCursor'].includes(row.key))) await put(s, row);
    for (const v of manter) await put('settings', v);
    if (data.local && typeof data.local === 'object') {
      try { Object.entries(data.local).forEach(([k, v]) => { if (k.startsWith('calm-') && typeof v === 'string') localStorage.setItem(k, v); }); } catch (e) { /* segue */ }
    }
  }

  return { open, requestPersistence, onChange, profiles, attempts, sessions, settings, silencioso, novoUid, exportAll, importAll, validateBackup, isMemoryMode: () => memoryMode };
})();

;
/* ===== js/dados/esquema.js ===== */
/* =========================================================
   esquema.js — MAPA DE TODOS OS DADOS GUARDADOS PELO JOGO
   Para cada dado: onde fica, categoria, finalidade, por quanto
   tempo é guardado e se poderá ir para a nuvem.
   Usado para:
   • excluir um perfil por completo (nada fica para trás);
   • a futura sincronização (só sincroniza o que está marcado);
   • exportação e transparência (LGPD).
   Regra: toda chave nova de DB.settings ou localStorage
   precisa ser registrada aqui (o teste esquema.py confere).
   ========================================================= */
'use strict';

const Esquema = (() => {
  /* sincronizar: 'nuvem' = poderá ser sincronizado com a conta
                  'aparelho' = fica só no aparelho (decisão de privacidade)
                  'nunca' = segredo ou cache, nunca sai do aparelho */
  const STORES = {
    profiles: { categoria: 'identificação e desenvolvimento', finalidade: 'Perfil do jogador: nome, idade, gênero, avatar, nível, estrelas, medalhas, roupas, metas PEI, níveis por habilidade e avaliações.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', tabela: 'criancas' },
    attempts: { categoria: 'desenvolvimento', finalidade: 'Cada resposta nas atividades, para adaptar a dificuldade e gerar relatórios.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', tabela: 'tentativas' },
    sessions: { categoria: 'desenvolvimento', finalidade: 'Cada rodada jogada (início, fim, estrelas), para frequência e evolução.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', tabela: 'sessoes' }
  };

  /** Chaves gerais de DB.settings (uma por aparelho). */
  const GLOBAIS = {
    pinHash: { categoria: 'segurança', finalidade: 'Trava da Área dos responsáveis neste aparelho (só o hash do PIN).', retencao: 'Até ser trocado.', sincronizar: 'nunca' },
    lastBackup: { categoria: 'técnico', finalidade: 'Data do último backup, para lembrar de fazer outro.', retencao: 'Substituído a cada backup.', sincronizar: 'nunca' },
    unlockAll: { categoria: 'preferência', finalidade: 'Libera todos os prêmios da loja.', retencao: 'Até ser desligado.', sincronizar: 'aparelho' },
    assinaturaCache: { categoria: 'conta', finalidade: 'Última confirmação da assinatura (vale 7 dias sem internet). Fica fora do backup.', retencao: 'Até sair da conta.', sincronizar: 'nunca' },
    nuvemSessao: { categoria: 'credencial', finalidade: 'Sessão da conta na nuvem neste aparelho (tokens de acesso). Fica fora do backup.', retencao: 'Até sair da conta ou a sessão expirar.', sincronizar: 'nunca' },
    dispositivoId: { categoria: 'técnico', finalidade: 'Identificador aleatório deste aparelho, para saber de onde veio cada registro na nuvem. Fica fora do backup.', retencao: 'Enquanto o jogo estiver instalado.', sincronizar: 'nunca' },
    nuvemCursor: { categoria: 'técnico', finalidade: 'Até onde este aparelho já recebeu respostas e rodadas da nuvem. Fica fora do backup.', retencao: 'Até sair da conta.', sincronizar: 'nunca' },
    nuvemIgnorar: { categoria: 'preferência', finalidade: 'Crianças da nuvem que foram apagadas só deste aparelho e não devem voltar sozinhas.', retencao: 'Até serem baixadas de novo.', sincronizar: 'nunca' },
    voiceConfig: { categoria: 'credencial', finalidade: 'Serviço de voz escolhido e chaves de API digitadas pelo usuário.', retencao: 'Até ser apagado.', sincronizar: 'nunca' }
  };

  /** Chaves de DB.settings por perfil: '<prefixo>:<id do perfil>'. */
  const POR_PERFIL = {
    'aac': { categoria: 'comunicação', finalidade: 'Prancha de comunicação alternativa: figuras próprias e uso.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', semMidia: 'As fotos das figuras próprias (custom[].img) ficam no aparelho; só nome e emoji sobem.' },
    'aacvoice': { categoria: 'mídia sensível', finalidade: 'Voz gravada pelos responsáveis para a prancha.', retencao: 'Enquanto o perfil existir.', sincronizar: 'aparelho' },
    'agenda': { categoria: 'rotina', finalidade: 'Agenda visual com horários.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'agendaDone': { categoria: 'rotina', finalidade: 'Itens da agenda concluídos por dia.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'diary': { categoria: 'emocional', finalidade: 'Diário de emoções (até 400 registros).', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'hints': { categoria: 'desenvolvimento', finalidade: 'Dicas já mostradas, para graduar a ajuda.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'nuvemBase': { categoria: 'técnico', finalidade: 'Cópia do perfil como estava na última sincronização, para juntar as mudanças de dois aparelhos.', retencao: 'Enquanto o perfil estiver ligado à nuvem.', sincronizar: 'nunca' },
    'pro': { categoria: 'profissional', finalidade: 'Dados do atendimento informados pelo profissional.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', dono: 'profissional', tabela: 'anotacoes_profissionais' },
    'pro-sessoes': { categoria: 'profissional', finalidade: 'Registros de sessão e observações do profissional.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', dono: 'profissional', tabela: 'anotacoes_profissionais' },
    'realm': { categoria: 'rotina', finalidade: 'Missões para casa e escola (até 500 registros).', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'usetest': { categoria: 'técnico', finalidade: 'Registros do modo de teste de uso.', retencao: 'Até o teste ser limpo.', sincronizar: 'aparelho' },
    'vm': { categoria: 'desenvolvimento', finalidade: 'Vídeos de modelagem já vistos.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'photoConsent': { categoria: 'consentimento', finalidade: 'Consentimento para histórias com fotos.', retencao: 'Até ser retirado.', sincronizar: 'aparelho' }
  };

  /** Chaves de localStorage por perfil: '<prefixo>-<id do perfil>'. */
  const LOCAL_POR_PERFIL = {
    'calm': { categoria: 'preferência', finalidade: 'Ambiente, som e cores do Espaço de tranquilidade.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' }
  };

  /** Bancos separados. */
  const BANCOS = {
    'dh-historias': { categoria: 'mídia sensível', finalidade: 'Histórias com fotos e gravações da criança.', retencao: 'Até a história ou o perfil ser excluído.', sincronizar: 'aparelho' },
    'desenvolvendo-habilidades-voz': { categoria: 'técnico', finalidade: 'Cache dos áudios gerados pelos serviços de voz.', retencao: 'Pode ser apagado a qualquer momento.', sincronizar: 'nunca' }
  };

  const chavesDoPerfil = pid => Object.keys(POR_PERFIL).map(p => p + ':' + pid);

  /** Apaga TODOS os dados de um perfil neste aparelho (banco principal, chaves extras e localStorage). */
  async function excluirPerfil(pid) {
    await DB.profiles.remove(pid);
    await limparChaves(pid);
  }
  /** Exclusão completa, igual à da Área dos responsáveis: histórias, teste de uso, atendimento e chaves. */
  async function excluirPerfilCompleto(pid) {
    await DB.profiles.remove(pid);
    if (typeof MyStories !== 'undefined') await MyStories.removeProfile(pid);
    if (typeof UseTest !== 'undefined') await UseTest.clear(pid);
    if (typeof Pro !== 'undefined') await Pro.removeProfile(pid);
    await limparChaves(pid);
  }
  /** Apaga as chaves extras do perfil (settings e localStorage). Chamar por último na exclusão. */
  async function limparChaves(pid) {
    for (const k of chavesDoPerfil(pid)) { try { await DB.settings.del(k); } catch (e) { /* segue */ } }
    for (const p of Object.keys(LOCAL_POR_PERFIL)) { try { localStorage.removeItem(p + '-' + pid); } catch (e) { /* segue */ } }
  }

  /** Prefixo registrado para uma chave de settings (ou null). */
  function registro(key) {
    if (GLOBAIS[key]) return GLOBAIS[key];
    const i = String(key).lastIndexOf(':');
    return i > 0 ? POR_PERFIL[key.slice(0, i)] || null : null;
  }

  return { STORES, GLOBAIS, POR_PERFIL, LOCAL_POR_PERFIL, BANCOS, chavesDoPerfil, excluirPerfil, excluirPerfilCompleto, limparChaves, registro };
})();

;
/* ===== js/plataforma/config.js ===== */
/* =========================================================
   config.js — ENDEREÇOS DO BACKEND (Supabase) POR AMBIENTE
   • testes   → projeto "Conexões Desenvolvimento" (versão com env.js)
   • producao → projeto "Conexões Produção" (versão oficial)
   Aqui só entram a URL do projeto e a chave PUBLICÁVEL
   (sb_publishable_… ou a antiga "anon"). A chave secreta
   (sb_secret_… / service_role) NUNCA entra no app: config()
   recusa qualquer chave desse tipo.
   Enquanto url e chavePublica estiverem vazias, nada muda no
   jogo: configurada() devolve false e ninguém chama a nuvem.
   ========================================================= */
'use strict';

const Plataforma = (() => {
  const AMBIENTES = {
    testes: { projeto: 'Conexões Desenvolvimento', url: 'https://nkaiviyhsbrtmibxecsa.supabase.co', chavePublica: 'sb_publishable_CkowLUGUVcwxQwNwiDFOpA_uD75anXM',
      // nomes com que as funções foram criadas no painel do Supabase
      funcoes: { checkout: 'smart-service', webhook: 'smooth-task', cancelar: 'clever-handler' } },
    producao: { projeto: 'Conexões Produção', url: '', chavePublica: '' }
  };

  const ambiente = (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.nome === 'testes') ? 'testes' : 'producao';

  /** true se a chave for secreta (nunca pode ser usada no app). */
  function chaveSecreta(k) {
    k = String(k || '');
    if (/^sb_secret_/i.test(k)) return true;
    const partes = k.split('.');
    if (partes.length === 3) {
      try {
        const corpo = JSON.parse(atob(partes[1].replace(/-/g, '+').replace(/_/g, '/')));
        return corpo.role !== 'anon';
      } catch (e) { return true; }
    }
    return false;
  }

  function urlValida(u) { return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(u || '')); }

  /** Configuração do ambiente atual, ou null se ainda não preenchida ou inválida. */
  function config() {
    const c = AMBIENTES[ambiente];
    if (!c.url || !c.chavePublica) return null;
    if (!urlValida(c.url) || chaveSecreta(c.chavePublica)) {
      console.error('[Plataforma] Configuração recusada: URL inválida ou chave secreta no app.');
      return null;
    }
    const funcoes = Object.assign({ checkout: 'assinatura-checkout', webhook: 'asaas-webhook', cancelar: 'assinatura-cancelar' }, c.funcoes || {});
    return { ambiente, projeto: c.projeto, url: c.url.replace(/\/$/, ''), chavePublica: c.chavePublica, funcoes };
  }

  const configurada = () => !!config();

  return { ambiente, config, configurada, chaveSecreta, urlValida };
})();

;
/* ===== js/plataforma/auth.js ===== */
/* =========================================================
   auth.js — CONTA NA NUVEM (Supabase Auth + API de dados)
   Cliente pequeno, sem biblioteca externa: chama os endereços
   /auth/v1 e /rest/v1 do projeto configurado em Plataforma.
   • A sessão (tokens) fica só neste aparelho, na chave
     'nuvemSessao' (Esquema: sincronizar 'nunca').
   • Entrar ou sair da conta NUNCA apaga os dados locais.
   • Sem Plataforma.configurada(), nada aqui é chamado.
   ========================================================= */
'use strict';

const Nuvem = (() => {
  const CHAVE = 'nuvemSessao';
  // Versão dos textos de aceite. Tem que ser igual a private.versao_textos no banco (migração 5).
  // Ao publicar o texto revisado pelo advogado: trocar aqui e no banco (ex.: 'v1.0-2026-12').
  const VERSAO_CONSENTIMENTO = 'rascunho-2026-12b';
  let sessao = null, carregada = false;
  const ouvintes = new Set();

  const ativa = () => typeof Plataforma !== 'undefined' && Plataforma.configurada();
  const cfg = () => Plataforma.config();
  const avisar = () => ouvintes.forEach(fn => { try { fn(sessao ? sessao.user : null); } catch (e) { } });
  const aoMudar = fn => { ouvintes.add(fn); return () => ouvintes.delete(fn); };

  /* ---------- Mensagens de erro em português ---------- */
  const MSG = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    invalid_grant: 'E-mail ou senha incorretos.',
    email_not_confirmed: 'Confirme o seu e-mail pelo link que enviamos antes de entrar.',
    user_already_exists: 'Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci a senha”.',
    email_exists: 'Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci a senha”.',
    weak_password: 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.',
    over_email_send_rate_limit: 'Muitos e-mails enviados. Aguarde alguns minutos e tente de novo.',
    over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
    email_address_invalid: 'Este e-mail não parece válido.',
    validation_failed: 'Confira os dados digitados.',
    same_password: 'A nova senha precisa ser diferente da anterior.',
    session_not_found: 'Sua sessão terminou. Entre de novo.',
    refresh_token_not_found: 'Sua sessão terminou. Entre de novo.',
    signup_disabled: 'Novos cadastros estão desativados no momento.'
  };
  class ErroNuvem extends Error { constructor(msg, codigo, status) { super(msg); this.codigo = codigo; this.status = status; } }
  function traduzir(status, corpo) {
    // mensagens escritas por nós nas funções do banco (raise exception) já vêm em português
    if (corpo && corpo.code === 'P0001' && corpo.message) return new ErroNuvem(corpo.message, 'banco', status);
    const cod = corpo && (corpo.error_code || corpo.code || corpo.error);
    if (cod && MSG[cod]) return new ErroNuvem(MSG[cod], cod, status);
    const txt = corpo && (corpo.msg || corpo.message || corpo.error_description) || '';
    if (/invalid login/i.test(txt)) return new ErroNuvem(MSG.invalid_credentials, 'invalid_credentials', status);
    if (/already registered/i.test(txt)) return new ErroNuvem(MSG.user_already_exists, 'user_already_exists', status);
    if (/password/i.test(txt) && /(at least|characters|weak)/i.test(txt)) return new ErroNuvem(MSG.weak_password, 'weak_password', status);
    if (status === 401 || status === 403) return new ErroNuvem('Sem permissão para esta ação.', cod || 'sem_permissao', status);
    if (status === 429) return new ErroNuvem(MSG.over_request_rate_limit, 'rate', status);
    return new ErroNuvem('Não foi possível concluir agora. Tente de novo.', cod || 'erro', status);
  }

  /* ---------- HTTP ---------- */
  async function http(caminho, { method = 'GET', body, token, headers = {} } = {}) {
    const c = cfg(); if (!c) throw new ErroNuvem('A conta na nuvem não está disponível nesta versão.', 'sem_config', 0);
    const h = Object.assign({ apikey: c.chavePublica, 'Content-Type': 'application/json' }, headers);
    h.Authorization = 'Bearer ' + (token || c.chavePublica);
    let r;
    try { r = await fetch(c.url + caminho, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch (e) { throw new ErroNuvem('Sem conexão com a internet. Tente de novo quando estiver conectado.', 'offline', 0); }
    const texto = await r.text();
    let dados = null; try { dados = texto ? JSON.parse(texto) : null; } catch (e) { dados = texto; }
    if (!r.ok) throw traduzir(r.status, dados);
    return dados;
  }

  /* ---------- Sessão ---------- */
  async function carregar() {
    if (carregada) return sessao;
    carregada = true;
    try { sessao = await DB.settings.get(CHAVE, null); } catch (e) { sessao = null; }
    return sessao;
  }
  async function guardar(s) {
    if (s && s.access_token) {
      sessao = { access_token: s.access_token, refresh_token: s.refresh_token,
        expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user || (sessao && sessao.user) || null };
    } else sessao = null;
    try { if (sessao) await DB.settings.set(CHAVE, sessao); else await DB.settings.del(CHAVE); } catch (e) { }
    avisar();
    return sessao;
  }
  /** Token válido (renova se faltar menos de 1 minuto). null se não houver sessão. */
  let renovando = null;   // uma renovação por vez: o refresh token só pode ser usado uma vez
  async function token() {
    await carregar();
    if (!sessao) return null;
    if (sessao.expires_at - 60 > Date.now() / 1000) return sessao.access_token;
    if (!renovando) renovando = (async () => {
      try {
        const s = await http('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: sessao.refresh_token } });
        await guardar(s); return sessao.access_token;
      } catch (e) {
        if (e.codigo === 'offline') throw e;       // sem internet: mantém a sessão para tentar depois
        await guardar(null); throw new ErroNuvem(MSG.session_not_found, 'sessao', e.status);
      } finally { renovando = null; }
    })();
    return renovando;
  }
  async function usuario() { await carregar(); return sessao ? sessao.user : null; }

  const voltarPara = () => location.origin + location.pathname;

  /* ---------- Conta ---------- */
  async function cadastrar({ nome, email, senha, papel }) {
    nome = String(nome || '').trim().slice(0, 80); email = String(email || '').trim().toLowerCase();
    if (!nome) throw new ErroNuvem('Informe o seu nome.', 'validacao', 0);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroNuvem(MSG.email_address_invalid, 'validacao', 0);
    if (String(senha || '').length < 8) throw new ErroNuvem(MSG.weak_password, 'validacao', 0);
    if (!['responsavel', 'profissional'].includes(papel)) throw new ErroNuvem('Escolha responsável ou profissional.', 'validacao', 0);
    const r = await http('/auth/v1/signup?redirect_to=' + encodeURIComponent(voltarPara()), { method: 'POST', body: { email, password: senha, data: { nome, papel } } });
    if (r && r.access_token) { await guardar(r); return { conectado: true }; }
    return { conectado: false, confirmarEmail: true };
  }
  async function entrar(email, senha) {
    const s = await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: String(email || '').trim().toLowerCase(), password: senha } });
    await guardar(s); return s.user;
  }
  async function sair() {
    await carregar();
    const t = sessao && sessao.access_token;
    if (t) { try { await http('/auth/v1/logout', { method: 'POST', token: t }); } catch (e) { /* sai do aparelho mesmo sem internet */ } }
    await guardar(null);   // só a sessão: os dados do jogo ficam
  }
  async function recuperarSenha(email) {
    email = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroNuvem(MSG.email_address_invalid, 'validacao', 0);
    await http('/auth/v1/recover?redirect_to=' + encodeURIComponent(voltarPara()), { method: 'POST', body: { email } });
  }
  async function trocarSenha(nova) {
    if (String(nova || '').length < 8) throw new ErroNuvem(MSG.weak_password, 'validacao', 0);
    const u = await http('/auth/v1/user', { method: 'PUT', token: await token(), body: { password: nova } });
    if (sessao) { sessao.user = u; await guardar(sessao); }
  }

  /** Trata a volta do link do e-mail (#access_token=…&type=signup|recovery). Devolve o tipo ou null. */
  async function retornoDoEmail() {
    if (!ativa()) return null;
    const h = location.hash || '';
    if (!/access_token=|error_description=/.test(h)) return null;
    const p = new URLSearchParams(h.slice(1));
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    if (p.get('error_description')) return { tipo: 'erro', mensagem: /expired|invalid/i.test(p.get('error_description')) ? 'O link expirou ou já foi usado. Peça um novo.' : 'Não foi possível confirmar pelo link.' };
    const s = { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600, expires_at: +p.get('expires_at') || 0 };
    try { s.user = await http('/auth/v1/user', { token: s.access_token }); } catch (e) { return { tipo: 'erro', mensagem: e.message }; }
    await guardar(s);
    return { tipo: p.get('type') === 'recovery' ? 'recuperacao' : 'confirmado' };
  }

  /* ---------- Dados da conta (API de dados) ---------- */
  async function rest(caminho, opts = {}) {
    const t = await token(); if (!t) throw new ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    return http('/rest/v1/' + caminho, Object.assign({}, opts, { token: t }));
  }
  /** Chama uma função do banco (supabase.rpc). */
  async function rpc(nome, args = {}) {
    const t = await token(); if (!t) throw new ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    return http('/rest/v1/rpc/' + nome, { method: 'POST', body: args, token: t });
  }
  async function minhaConta() {
    const u = await usuario(); if (!u) return null;
    const r = await rest('contas?select=id,nome,papel,registro_profissional&id=eq.' + encodeURIComponent(u.id));
    return r && r[0] || null;
  }
  async function salvarConta(campos) {
    const u = await usuario(); const permitido = {};
    ['nome', 'papel', 'registro_profissional'].forEach(k => { if (k in campos) permitido[k] = campos[k]; });
    await rest('contas?id=eq.' + encodeURIComponent(u.id), { method: 'PATCH', body: permitido, headers: { Prefer: 'return=minimal' } });
  }
  async function consentimentos() {
    return (await rest('consentimentos?select=id,tipo,versao_documento,aceito_em,revogado_em&revogado_em=is.null&order=aceito_em.desc')) || [];
  }
  async function aceitar(tipos) {
    const linhas = tipos.map(tipo => ({ tipo, versao_documento: VERSAO_CONSENTIMENTO }));
    await rest('consentimentos', { method: 'POST', body: linhas, headers: { Prefer: 'return=minimal' } });
  }
  /** Situação dos aceites na versão atual. papel: 'responsavel' | 'profissional'. */
  function aceitesEmDia(aceitos, papel) {
    const ok = t => (aceitos || []).some(c => c.tipo === t && !c.revogado_em && c.versao_documento === VERSAO_CONSENTIMENTO);
    const obrigatorios = ok('termos_de_uso') && ok('politica_de_privacidade') && ok('maioridade');
    const nuvem = obrigatorios && ok('dados_de_criancas_na_nuvem') && (papel !== 'profissional' || ok('autorizacao_familia'));
    const antigos = (aceitos || []).some(c => c.versao_documento !== VERSAO_CONSENTIMENTO);
    return { obrigatorios, nuvem, antigos, ok };
  }
  async function revogar(id) {
    await rest('consentimentos?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: { revogado_em: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } });
  }

  return { ativa, aoMudar, carregar, usuario, token, cadastrar, entrar, sair, recuperarSenha, trocarSenha, retornoDoEmail,
    rest, rpc, minhaConta, salvarConta, consentimentos, aceitar, revogar, aceitesEmDia, VERSAO_CONSENTIMENTO, ErroNuvem };
})();

;
/* ===== js/plataforma/mesclar.js ===== */
/* =========================================================
   mesclar.js — JUNTAR DUAS VERSÕES DO MESMO DADO (Etapa 7)
   Regra aprovada em 19/12/2026 ("juntar por item"):
   • base = como o dado estava na última sincronização;
   • o que só um lado mudou, vale a mudança desse lado;
   • contadores que só crescem (estrelas, XP, estrelas gastas)
     somam o que cada lado ganhou desde a base;
   • listas (medalhas, roupas, diário, histórias feitas…)
     juntam os itens dos dois lados; um item apagado num lado
     sai das duas;
   • nome, idade e configurações mudados nos dois lados:
     vale a mudança mais recente.
   Funções puras: não leem nem gravam nada.
   ========================================================= */
'use strict';

const Mesclar = (() => {
  const CONTADORES = new Set(['stars', 'xp', 'starsSpent']);

  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const objeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const chaveItem = x => (objeto(x) && (x.id != null || x.key != null)) ? 'id:' + String(x.id != null ? x.id : x.key) : 'v:' + JSON.stringify(x);

  function listas(base, local, remoto) {
    const b = new Set((Array.isArray(base) ? base : []).map(chaveItem));
    const naLocal = new Map(local.map(x => [chaveItem(x), x]));
    const noRemoto = new Map(remoto.map(x => [chaveItem(x), x]));
    const fora = new Set([...b].filter(k => !naLocal.has(k) || !noRemoto.has(k)));   // apagado num dos lados
    const saida = [], vistos = new Set();
    for (const x of local) {
      const k = chaveItem(x); if (vistos.has(k) || fora.has(k)) continue; vistos.add(k);
      // mesmo item (mesmo id) mudado nos dois lados: junta o conteúdo
      saida.push(noRemoto.has(k) && !igual(x, noRemoto.get(k)) && objeto(x)
        ? tres(baseDoItem(base, k), x, noRemoto.get(k)) : x);
    }
    for (const x of remoto) {
      const k = chaveItem(x); if (vistos.has(k) || fora.has(k)) continue; vistos.add(k); saida.push(x);
    }
    return saida;
  }
  function baseDoItem(base, k) { return (Array.isArray(base) ? base : []).find(x => chaveItem(x) === k); }

  /**
   * Junta local e remoto a partir da base.
   * localMaisNovo: em conflito de valor simples, quem ganha (true = local).
   */
  function tres(base, local, remoto, localMaisNovo = true, nome = '') {
    if (igual(local, remoto)) return local;
    if (local === undefined) return igual(remoto, base) ? undefined : remoto;
    if (remoto === undefined) return igual(local, base) ? undefined : local;
    if (igual(local, base)) return remoto;
    if (igual(remoto, base)) return local;
    if (CONTADORES.has(nome) && typeof local === 'number' && typeof remoto === 'number') {
      const b = typeof base === 'number' ? base : 0;
      return Math.max(0, local + remoto - b);
    }
    if (Array.isArray(local) && Array.isArray(remoto)) return listas(base, local, remoto);
    if (objeto(local) && objeto(remoto)) {
      const b = objeto(base) ? base : {}, saida = {};
      for (const k of new Set([...Object.keys(local), ...Object.keys(remoto)])) {
        const v = tres(b[k], local[k], remoto[k], localMaisNovo, k);
        if (v !== undefined) saida[k] = v;
      }
      return saida;
    }
    return localMaisNovo ? local : remoto;
  }

  /** Cópia sem fotos e áudios embutidos (data: e base64), que nunca vão para a nuvem. */
  function semMidia(v) {
    if (typeof v === 'string') return /^data:|;base64,/.test(v) ? null : v;
    if (Array.isArray(v)) return v.map(semMidia);
    if (objeto(v)) { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = semMidia(x); return o; }
    return v;
  }

  /** Devolve as fotos do aparelho que a versão da nuvem não tem (ficam só aqui). */
  function devolverMidia(juntado, local) {
    if (typeof local === 'string' && /^data:|;base64,/.test(local) && (juntado === null || juntado === undefined)) return local;
    if (Array.isArray(juntado) && Array.isArray(local)) {
      const porChave = new Map(local.map(x => [chaveItem(semMidia(x)), x]));
      return juntado.map(x => porChave.has(chaveItem(x)) ? devolverMidia(x, porChave.get(chaveItem(x))) : x);
    }
    if (objeto(juntado) && objeto(local)) {
      const o = Object.assign({}, juntado);
      for (const [k, x] of Object.entries(local)) if (k in o || (typeof x === 'string' && /^data:|;base64,/.test(x))) o[k] = devolverMidia(o[k], x);
      return o;
    }
    return juntado;
  }

  return { tres, semMidia, devolverMidia, igual };
})();

;
/* ===== js/plataforma/perfis-nuvem.js ===== */
/* =========================================================
   perfis-nuvem.js — PERFIS DAS CRIANÇAS NA NUVEM E PERMISSÕES
   • Envia um perfil do aparelho para a tabela "criancas"
     (UUID gerado aqui; o banco cria o vínculo de dono).
   • Lista as crianças que a conta pode ver e quem tem acesso.
   • Permissoes espelha as regras do banco (private.pode_*),
     só para mostrar na tela: quem decide é sempre o banco.
   Nesta etapa o envio é manual (botão). A sincronização
   automática chega na Etapa 7. Nada local é apagado aqui.
   ========================================================= */
'use strict';

const Permissoes = (() => {
  /** O que um vínculo permite (mesma regra das funções do banco). */
  function de(v) {
    if (!v) return { ver: false, verProgresso: false, registrar: false, editar: false, administrar: false, excluir: false };
    const adm = !!v.principal || v.papel === 'responsavel';
    return {
      ver: true,
      verProgresso: adm || !!v.pode_ver_progresso,
      registrar: adm || !!v.pode_registrar,
      editar: adm || !!v.pode_editar,
      administrar: adm,               // convidar, ajustar permissões, ver histórico de acesso
      excluir: !!v.principal          // apagar o cadastro da nuvem
    };
  }
  const PAPEL = { responsavel: 'Responsável legal', convidado: 'Familiar ou cuidador', profissional: 'Profissional' };
  /** Frases curtas para a tela. */
  function descrever(v) {
    const p = de(v), itens = [];
    if (v.principal) itens.push('dono do cadastro');
    if (p.verProgresso) itens.push('vê o progresso');
    if (p.registrar) itens.push('joga e registra respostas');
    if (p.editar) itens.push('muda configurações');
    if (p.administrar) itens.push('convida e gerencia acessos');
    if (!p.verProgresso && !p.registrar && !p.editar) itens.push('vê só o nome');
    return itens;
  }
  return { de, descrever, PAPEL };
})();

const PerfisNuvem = (() => {
  const LIMITE = 250 * 1024;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  /** Cópia do perfil para a nuvem: sem id local, sem a marca de nuvem e sem imagens/áudios embutidos. */
  function preparar(p) {
    let removidos = 0;
    const limpar = v => {
      if (typeof v === 'string') { if (/^data:|;base64,/.test(v)) { removidos++; return null; } return v; }
      if (Array.isArray(v)) return v.map(limpar);
      if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = limpar(x); return o; }
      return v;
    };
    const copia = Object.assign({}, p); delete copia.id; delete copia.nuvem;
    const dados = limpar(copia);
    const tamanho = new Blob([JSON.stringify(dados)]).size;
    return { dados, removidos, tamanho };
  }

  /** Situação de um perfil local em relação à conta conectada. */
  function situacao(p, u) {
    if (!p.nuvem || !p.nuvem.id) return 'local';
    if (!u || p.nuvem.conta !== u.id) return 'outra-conta';
    return 'nuvem';
  }

  async function temAutorizacao() {
    const [c, conta] = await Promise.all([Nuvem.consentimentos(), Nuvem.minhaConta().catch(() => null)]);
    return Nuvem.aceitesEmDia(c, (conta && conta.papel) || 'responsavel').nuvem;
  }

  /** Envia (ou atualiza) a cópia do perfil na nuvem. Devolve o perfil local atualizado. */
  async function enviar(pid) {
    const u = await Nuvem.usuario(); if (!u) throw new Nuvem.ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    const p = await DB.profiles.get(pid); if (!p) throw new Nuvem.ErroNuvem('Perfil não encontrado.', 'perfil', 0);
    const sit = situacao(p, u);
    if (sit === 'outra-conta') throw new Nuvem.ErroNuvem('Este perfil foi enviado por outra conta. Entre com ela para atualizar.', 'outra_conta', 0);
    if (sit === 'local' && typeof Assinatura !== 'undefined') {
      const c = await Assinatura.atualizar().catch(() => Assinatura.cache);
      const d = c && c.dados;
      if (d && !d.acesso) throw new Nuvem.ErroNuvem('Para enviar crianças para a nuvem, é preciso uma assinatura ativa.', 'sem_plano', 0);
      if (d && d.limite_criancas && d.criancas_no_cadastro >= d.limite_criancas) throw new Nuvem.ErroNuvem(`O plano ${d.nome_plano} permite até ${d.limite_criancas} crianças no seu cadastro.`, 'limite', 0);
    }
    if (!(await temAutorizacao())) throw new Nuvem.ErroNuvem('Para enviar, aceite os textos atuais e autorize “Dados das crianças na nuvem” na aba Conta.', 'sem_consentimento', 0);
    const { dados, tamanho } = preparar(p);
    if (tamanho > LIMITE) throw new Nuvem.ErroNuvem('Este perfil ficou grande demais para enviar.', 'grande', 0);
    const agora = new Date().toISOString();
    if (sit === 'nuvem') {
      // já está na nuvem: a sincronização junta as mudanças dos dois lados (nunca sobrescreve)
      if (typeof Sinc !== 'undefined') await Sinc.agora();
      return (await DB.profiles.get(pid)) || p;
    }
    const id = uuid();
    await Nuvem.rest('criancas', { method: 'POST', body: { id, dados, alterado_no_aparelho_em: agora }, headers: { Prefer: 'return=minimal' } });
    p.nuvem = { id, conta: u.id, enviadoEm: Date.now() };
    await DB.silencioso.put('profiles', p);
    // ponto de partida da junção: o que acabou de ir para a nuvem
    await DB.silencioso.put('settings', { key: 'nuvemBase:' + p.id, value: { perfil: dados, chaves: {} } });
    // a partir daqui é automático: chaves extras, respostas e rodadas vão na sincronização
    if (typeof Sinc !== 'undefined') Sinc.agendar(300);
    return p;
  }

  /** Crianças que a conta vê na nuvem, com o vínculo da conta em cada uma. */
  async function listar() {
    const u = await Nuvem.usuario(); if (!u) return [];
    const [criancas, meus] = await Promise.all([
      Nuvem.rest('criancas?select=id,dados->>name,atualizado_em&excluido_em=is.null&order=criado_em'),
      Nuvem.rest('vinculos?select=crianca_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar&usuario_id=eq.' + u.id)
    ]);
    const porId = {}; (meus || []).forEach(v => { porId[v.crianca_id] = v; });
    return (criancas || []).map(c => ({ id: c.id, nome: c.name || 'Sem nome', atualizadoEm: c.atualizado_em, vinculo: porId[c.id] || null }));
  }

  /** Quem tem acesso a uma criança: nome, papel e permissões. */
  async function acessos(criancaId) {
    const u = await Nuvem.usuario();
    const vs = (await Nuvem.rest('vinculos?select=usuario_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar,criado_em&crianca_id=eq.' + criancaId + '&order=criado_em')) || [];
    const ids = [...new Set(vs.map(v => v.usuario_id))];
    const contas = ids.length ? ((await Nuvem.rest('contas?select=id,nome&id=in.(' + ids.join(',') + ')')) || []) : [];
    const nome = {}; contas.forEach(c => { nome[c.id] = c.nome; });
    return vs.map(v => Object.assign({}, v, { nome: nome[v.usuario_id] || 'Sem nome', voce: !!u && v.usuario_id === u.id }));
  }

  /** Apaga a cópia da nuvem (só o dono do cadastro). O perfil do aparelho continua. */
  async function apagarDaNuvem(pid) {
    const p = await DB.profiles.get(pid); if (!p || !p.nuvem) return p;
    const r = await Nuvem.rest('criancas?id=eq.' + p.nuvem.id + '&select=id', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (!r || !r.length) throw new Nuvem.ErroNuvem('Só quem tem o cadastro pode apagar a cópia da nuvem.', 'sem_permissao', 403);
    delete p.nuvem; await DB.profiles.save(p);
    return p;
  }

  /** Item 5: apaga da nuvem as crianças em que esta conta é dona do cadastro. O aparelho fica com tudo. */
  async function apagarMinhasDaNuvem() {
    const u = await Nuvem.usuario(); if (!u) return 0;
    const minhas = (await listar()).filter(c => c.vinculo && c.vinculo.principal);
    const locais = await DB.profiles.all();
    let n = 0;
    for (const c of minhas) {
      const r = await Nuvem.rest('criancas?id=eq.' + c.id + '&select=id', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      if (r && r.length) n++;
      const p = locais.find(x => x.nuvem && x.nuvem.id === c.id);
      if (p) { delete p.nuvem; await DB.silencioso.put('profiles', p); await DB.silencioso.del('settings', 'nuvemBase:' + p.id); }
    }
    return n;
  }
  return { uuid, preparar, situacao, temAutorizacao, enviar, listar, acessos, apagarDaNuvem, apagarMinhasDaNuvem };
})();

;
/* ===== js/plataforma/sincronizacao.js ===== */
/* =========================================================
   sincronizacao.js — SINCRONIZAÇÃO AUTOMÁTICA (Etapa 7)
   Regras aprovadas em 19/12/2026:
   • automática: ao abrir o jogo, depois de cada mudança
     (fim de rodada, perfil, diário…) e quando a internet volta;
     sem internet, nada se perde: vai na próxima vez;
   • junta por item (ver mesclar.js);
   • quem só pode ver o progresso não envia rodadas; o banco
     confere de novo cada permissão (RLS);
   • o primeiro envio de cada criança continua sendo um toque
     em "Enviar" (escolha do responsável e limite do plano);
   • fotos e gravações nunca saem do aparelho;
   • nada local é apagado porque a conta se conectou. Um perfil
     só some do aparelho quando o dono do cadastro o apaga
     "em todos os aparelhos".
   ========================================================= */
'use strict';

const Sinc = (() => {
  // Chaves extras do perfil que vão para a tabela dados_crianca.
  const CHAVES = ['aac', 'agenda', 'agendaDone', 'diary', 'hints', 'realm', 'vm'];
  const LOCAIS = ['calm'];                 // ficam no localStorage: 'calm-<id do perfil>'
  const LOTE = 200;
  const ESPERA = 4000;                     // junta mudanças seguidas num envio só

  let rodando = null, pedidoDepois = false, timer = null, ligado = false;
  const estado = { ultima: null, erro: null, enviados: 0, recebidos: 0 };
  const ouvintes = [];

  const ativa = () => typeof Nuvem !== 'undefined' && Nuvem.ativa();
  const avisar = () => ouvintes.slice().forEach(fn => { try { fn(Object.assign({}, estado)); } catch (e) { /* segue */ } });

  async function dispositivo() {
    let id = await DB.settings.get('dispositivoId');
    if (!id) { id = DB.novoUid(); await DB.silencioso.put('settings', { key: 'dispositivoId', value: id }); }
    return id;
  }
  const lerBase = async pid => (await DB.settings.get('nuvemBase:' + pid)) || { perfil: undefined, chaves: {} };
  const gravarBase = (pid, b) => DB.silencioso.put('settings', { key: 'nuvemBase:' + pid, value: b });

  function lerLocal(nome, pid) { try { const v = localStorage.getItem(nome + '-' + pid); return v == null ? undefined : JSON.parse(v); } catch (e) { return undefined; } }
  function gravarLocal(nome, pid, v) { try { if (v === undefined) localStorage.removeItem(nome + '-' + pid); else localStorage.setItem(nome + '-' + pid, JSON.stringify(v)); } catch (e) { /* segue */ } }

  const dadosDoPerfil = p => { const c = Object.assign({}, p); delete c.id; delete c.nuvem; return c; };
  const inList = ids => 'in.(' + ids.join(',') + ')';

  /* ---------- Perfis e chaves extras ---------- */
  async function juntarPerfil(p, remoto, perm, base, ctx) {
    const localLimpo = Mesclar.semMidia(dadosDoPerfil(p));
    const localMaisNovo = (p.lastActive || 0) >= Date.parse(remoto.alterado_no_aparelho_em || remoto.atualizado_em || 0);
    const juntado = Mesclar.tres(base.perfil, localLimpo, remoto.dados || {}, localMaisNovo);
    let gravadoNaNuvem = remoto.dados || {};
    if (!Mesclar.igual(juntado, remoto.dados || {}) && perm.editar && ctx.podeEnviarPara(perm)) {
      const r = await Nuvem.rest('criancas?id=eq.' + remoto.id + '&versao=eq.' + remoto.versao + '&select=id,versao',
        { method: 'PATCH', body: { dados: juntado, alterado_no_aparelho_em: new Date(p.lastActive || Date.now()).toISOString() }, headers: { Prefer: 'return=representation' } });
      if (r && r.length) { gravadoNaNuvem = juntado; estado.enviados++; }
      else ctx.repetir = true;            // outro aparelho gravou antes: junta de novo na próxima rodada
    }
    if (!Mesclar.igual(juntado, localLimpo)) {
      const novo = Object.assign(Mesclar.devolverMidia(juntado, dadosDoPerfil(p)), { id: p.id, nuvem: p.nuvem });
      await DB.silencioso.put('profiles', novo);
      ctx.mudouPerfil.add(p.id); estado.recebidos++;
    }
    base.perfil = gravadoNaNuvem;
  }

  async function juntarChaves(p, cid, remotos, perm, base, ctx) {
    const podeGravar = (perm.editar || perm.registrar) && ctx.podeEnviarPara(perm);
    for (const nome of CHAVES.concat(LOCAIS)) {
      const ehLocal = LOCAIS.includes(nome);
      const original = ehLocal ? lerLocal(nome, p.id) : await DB.settings.get(nome + ':' + p.id, undefined);
      const local = original === null ? undefined : Mesclar.semMidia(original);
      const r = remotos.find(x => x.chave === nome);
      const remoto = r ? r.valor : undefined;
      const b = base.chaves[nome];
      const juntado = Mesclar.tres(b, local, remoto);
      let naNuvem = remoto;
      if (juntado !== undefined && !Mesclar.igual(juntado, remoto) && podeGravar) {
        const resp = r
          ? await Nuvem.rest('dados_crianca?crianca_id=eq.' + cid + '&chave=eq.' + nome + '&versao=eq.' + r.versao + '&select=chave',
              { method: 'PATCH', body: { valor: juntado, dispositivo_id: ctx.disp, alterado_no_aparelho_em: new Date().toISOString() }, headers: { Prefer: 'return=representation' } })
          : await Nuvem.rest('dados_crianca?on_conflict=crianca_id,chave&select=chave',
              { method: 'POST', body: { crianca_id: cid, chave: nome, valor: juntado, dispositivo_id: ctx.disp, alterado_no_aparelho_em: new Date().toISOString() }, headers: { Prefer: 'return=representation,resolution=ignore-duplicates' } });
        if (resp && resp.length) { naNuvem = juntado; estado.enviados++; } else ctx.repetir = true;
      }
      if (!Mesclar.igual(juntado, local)) {
        const valor = Mesclar.devolverMidia(juntado, original);
        if (ehLocal) gravarLocal(nome, p.id, valor);
        else if (valor === undefined) await DB.silencioso.del('settings', nome + ':' + p.id);
        else await DB.silencioso.put('settings', { key: nome + ':' + p.id, value: valor });
        ctx.mudouPerfil.add(p.id); estado.recebidos++;
      }
      if (naNuvem === undefined) delete base.chaves[nome]; else base.chaves[nome] = naNuvem;
    }
  }

  /* ---------- Anotações do profissional ----------
     Pertencem a quem escreveu (decisão da Etapa 3): cada conta envia e recebe só as
     próprias anotações, em linhas com autor_id = a conta. Outras pessoas da criança
     não as veem (a opção de compartilhar fica para depois). */
  const ANOT = { pro: 'atendimento', 'pro-sessoes': 'sessao' };
  async function juntarAnotacoes(p, cid, minhas, perm, base, ctx) {
    base.anot = base.anot || {};
    for (const [chave, tipo] of Object.entries(ANOT)) {
      const original = await DB.settings.get(chave + ':' + p.id, undefined);
      const local = original === null ? undefined : Mesclar.semMidia(original);
      const r = minhas.filter(x => x.crianca_id === cid && x.tipo === tipo).sort((a, b) => b.versao - a.versao)[0];
      const remoto = r ? (r.dados || {}).valor : undefined;
      const juntado = Mesclar.tres(base.anot[tipo], local, remoto);
      let naNuvem = remoto;
      const vazio = v => v === undefined || v === null || (Array.isArray(v) && !v.length);
      if (!vazio(juntado) && !Mesclar.igual(juntado, remoto) && ctx.podeEnviarPara(perm)) {
        const corpo = { dados: { valor: juntado }, alterado_no_aparelho_em: new Date().toISOString() };
        const resp = r
          ? await Nuvem.rest('anotacoes_profissionais?id=eq.' + r.id + '&versao=eq.' + r.versao + '&select=id', { method: 'PATCH', body: corpo, headers: { Prefer: 'return=representation' } })
          : await Nuvem.rest('anotacoes_profissionais?select=id', { method: 'POST', body: Object.assign({ id: DB.novoUid(), crianca_id: cid, tipo }, corpo), headers: { Prefer: 'return=representation' } });
        if (resp && resp.length) { naNuvem = juntado; estado.enviados++; } else ctx.repetir = true;
      }
      if (!Mesclar.igual(juntado, local)) {
        const valor = Mesclar.devolverMidia(juntado, original);
        if (valor === undefined) await DB.silencioso.del('settings', chave + ':' + p.id);
        else await DB.silencioso.put('settings', { key: chave + ':' + p.id, value: valor });
        ctx.mudouPerfil.add(p.id); estado.recebidos++;
      }
      if (naNuvem === undefined) delete base.anot[tipo]; else base.anot[tipo] = naNuvem;
    }
  }

  /* ---------- Respostas e rodadas ---------- */
  function paraNuvem(reg, cid, disp, tipo) {
    const dados = Mesclar.semMidia(Object.assign({}, reg)); delete dados.id; delete dados.profileId; delete dados.uid; delete dados.nuvemEm;
    const quando = new Date(reg.ts || reg.start || reg.startedAt || reg.date || Date.now()).toISOString();
    return tipo === 'tentativas'
      ? { id: reg.uid, crianca_id: cid, ocorreu_em: quando, dados, dispositivo_id: disp }
      : { id: reg.uid, crianca_id: cid, iniciada_em: quando, dados, dispositivo_id: disp };
  }

  async function enviarRegistros(store, tabela, p, cid, ctx) {
    const todos = await (store === 'attempts' ? DB.attempts : DB.sessions).byProfile(p.id);
    const faltam = todos.filter(x => !x.nuvemEm);
    for (const x of faltam) if (!x.uid) x.uid = DB.novoUid();
    for (let i = 0; i < faltam.length; i += LOTE) {
      const lote = faltam.slice(i, i + LOTE);
      await Nuvem.rest(tabela, { method: 'POST', body: lote.map(x => paraNuvem(x, cid, ctx.disp, tabela)), headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' } });
      const agora = Date.now();
      for (const x of lote) { x.nuvemEm = agora; await DB.silencioso.put(store, x); }
      estado.enviados += lote.length;
    }
  }

  async function receberRegistros(store, tabela, p, cid, ctx) {
    const cursor = ctx.cursor[cid] || {};
    const campo = tabela === 'tentativas' ? 'recebido_em' : 'atualizado_em';
    const desde = cursor[tabela];
    const conhecidos = new Set((await (store === 'attempts' ? DB.attempts : DB.sessions).byProfile(p.id)).map(x => x.uid).filter(Boolean));
    let ultimo = desde;
    for (let volta = 0; volta < 50; volta++) {
      const filtro = 'crianca_id=eq.' + cid + (ultimo ? '&' + campo + '=gte.' + encodeURIComponent(ultimo) : '');
      const linhas = (await Nuvem.rest(tabela + '?select=id,dados,' + campo + '&' + filtro + '&excluido_em=is.null&order=' + campo + '&limit=1000')) || [];
      let novos = 0;
      for (const l of linhas) {
        if (conhecidos.has(l.id)) continue;
        conhecidos.add(l.id);
        const reg = Object.assign({}, l.dados, { profileId: p.id, uid: l.id, nuvemEm: Date.now() });
        delete reg.id;
        await DB.silencioso.add(store, reg);
        novos++; estado.recebidos++;
      }
      if (novos) ctx.mudouPerfil.add(p.id);
      if (linhas.length) ultimo = linhas[linhas.length - 1][campo];
      if (linhas.length < 1000 || !novos) break;
    }
    if (ultimo) { ctx.cursor[cid] = Object.assign({}, cursor, { [tabela]: ultimo }); }
  }

  /* ---------- Crianças novas, apagadas ou sem acesso ---------- */
  async function baixarNova(remoto, u, ctx) {
    const p = Object.assign({}, remoto.dados || {}, { nuvem: { id: remoto.id, conta: u.id, enviadoEm: Date.now() } });
    delete p.id;
    if (!p.name) p.name = 'Sem nome';
    delete ctx.cursor[remoto.id];          // recebe todo o histórico desde o começo
    const pid = await DB.silencioso.add('profiles', p);
    p.id = pid;
    await gravarBase(pid, { perfil: remoto.dados || {}, chaves: {} });
    ctx.novas.push(p.name);
    return p;
  }

  async function tratarSumidas(sumidas, ctx) {
    if (!sumidas.length) return;
    const apagadas = new Set(((await Nuvem.rpc('criancas_apagadas', { p_ids: sumidas.map(p => p.nuvem.id) })) || []).map(x => typeof x === 'string' ? x : x.criancas_apagadas));
    for (const p of sumidas) {
      if (apagadas.has(p.nuvem.id)) {
        // o dono apagou "em todos os aparelhos": sai daqui também.
        // Decisão de 19/12/2026: a profissional guarda as próprias anotações (prontuário).
        const notas = {};
        for (const k of Object.keys(ANOT)) {
          const v = await DB.settings.get(k + ':' + p.id, null);
          if (v && (Array.isArray(v) ? v.length : Object.values(v).some(x => x))) notas[k] = v;
        }
        await Esquema.excluirPerfilCompleto(p.id);
        if (Object.keys(notas).length) {
          const pid = await DB.silencioso.add('profiles', { name: p.name, age: p.age, gender: p.gender, avatar: {}, arquivado: true, arquivadoEm: Date.now(), stars: 0, xp: 0, medals: [] });
          for (const [k, v] of Object.entries(notas)) await DB.silencioso.put('settings', { key: k + ':' + pid, value: v });
          ctx.arquivadas.push(p.name);
        } else ctx.apagadas.push(p.name);
      } else {
        // perdeu o acesso: o perfil continua neste aparelho, desligado da nuvem
        delete p.nuvem; await DB.silencioso.put('profiles', p);
        await DB.silencioso.del('settings', 'nuvemBase:' + p.id);
        ctx.semAcesso.push(p.name);
      }
      ctx.mudouPerfil.add(p.id);
    }
  }

  /* ---------- Uma rodada completa ---------- */
  async function rodada() {
    const u = await Nuvem.usuario(); if (!u) return;
    const ctx = { disp: await dispositivo(), mudouPerfil: new Set(), novas: [], apagadas: [], arquivadas: [], semAcesso: [], repetir: false,
      cursor: (await DB.settings.get('nuvemCursor')) || {}, podeEnviarPara: () => false };
    const [consent, conta, criancas, vinculos] = await Promise.all([
      Nuvem.consentimentos(),
      Nuvem.minhaConta().catch(() => null),
      Nuvem.rest('criancas?select=id,dados,versao,alterado_no_aparelho_em,atualizado_em&excluido_em=is.null'),
      Nuvem.rest('vinculos?select=crianca_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar&usuario_id=eq.' + u.id)
    ]);
    // Quem tem o cadastro precisa ter autorizado "dados das crianças na nuvem".
    // Convidados enviam com a autorização de quem tem o cadastro (e só o que o convite permite).
    // Aceites na versão atual dos textos (reaceite obrigatório quando mudam) e, item 13 do documento
    // de 19/12/2026, só envia o que é do próprio cadastro com a assinatura ativa.
    const aceites = Nuvem.aceitesEmDia(consent, (conta && conta.papel) || 'responsavel');
    let cacheAss = null;
    if (typeof Assinatura !== 'undefined') { try { await Assinatura.carregar(); const c = Assinatura.cache; if (c && conta && c.conta === conta.id) cacheAss = c.dados; } catch (e) { } }
    const planoAtivo = !cacheAss || !!cacheAss.acesso;   // sem informação, quem decide é o servidor
    ctx.podeEnviarPara = pr => aceites.obrigatorios && (pr.excluir ? (aceites.nuvem && planoAtivo) : true);
    const podeEnviar = ctx.podeEnviarPara;
    const perm = {}; (vinculos || []).forEach(v => { perm[v.crianca_id] = Permissoes.de(v); });
    const remotas = (criancas || []).filter(c => perm[c.id]);
    const ignorar = new Set((await DB.settings.get('nuvemIgnorar')) || []);
    const locais = (await DB.profiles.all()).filter(p => p.nuvem && p.nuvem.id && p.nuvem.conta === u.id);
    const porId = new Map(locais.map(p => [p.nuvem.id, p]));

    // crianças da conta que ainda não estão neste aparelho
    for (const r of remotas) if (!porId.has(r.id) && !ignorar.has(r.id)) porId.set(r.id, await baixarNova(r, u, ctx));
    // ligadas aqui mas fora da lista da nuvem
    await tratarSumidas(locais.filter(p => !remotas.some(r => r.id === p.nuvem.id)), ctx);

    const minhas = (await Nuvem.rest('anotacoes_profissionais?select=id,crianca_id,tipo,dados,versao&autor_id=eq.' + u.id + '&excluido_em=is.null')) || [];
    const extras = remotas.length ? ((await Nuvem.rest('dados_crianca?select=crianca_id,chave,valor,versao&crianca_id=' + inList(remotas.map(r => r.id)))) || []) : [];
    for (const r of remotas) {
      const p = porId.get(r.id); if (!p) continue;
      const pr = perm[r.id];
      const base = await lerBase(p.id);
      await juntarPerfil(p, r, pr, base, ctx);
      await juntarChaves(p, r.id, extras.filter(x => x.crianca_id === r.id), pr, base, ctx);
      await juntarAnotacoes(p, r.id, minhas, pr, base, ctx);
      await gravarBase(p.id, base);
      if (pr.registrar && podeEnviar(pr)) { await enviarRegistros('attempts', 'tentativas', p, r.id, ctx); await enviarRegistros('sessions', 'sessoes', p, r.id, ctx); }
      if (pr.verProgresso) { await receberRegistros('attempts', 'tentativas', p, r.id, ctx); await receberRegistros('sessions', 'sessoes', p, r.id, ctx); }
    }
    await DB.silencioso.put('settings', { key: 'nuvemCursor', value: ctx.cursor });
    return ctx;
  }

  async function agora() {
    if (!ativa() || !navigator.onLine) return null;
    if (rodando) { pedidoDepois = true; return rodando; }
    rodando = (async () => {
      let ctx = null;
      try {
        ctx = await rodada();
        estado.ultima = Date.now(); estado.erro = null;
      } catch (e) {
        estado.erro = (e && e.message) || 'Falha ao sincronizar.';
        if (e && (e.codigo === 'sessao' || e.status === 401)) { /* sem sessão: espera o login */ }
        else console.warn('sincronização', e);
      } finally { rodando = null; }
      if (ctx) await depois(ctx);
      avisar();
      if (pedidoDepois || (ctx && ctx.repetir)) { pedidoDepois = false; agendar(1500); }
      return ctx;
    })();
    return rodando;
  }

  async function depois(ctx) {
    if (ctx.mudouPerfil.size && typeof App !== 'undefined' && App.profile && ctx.mudouPerfil.has(App.profile.id)) {
      const p = await DB.profiles.get(App.profile.id);
      if (p) { try { await App.setProfile(p); } catch (e) { /* segue */ } }
      else if (App.clearProfile) App.clearProfile();
    }
    if (typeof U === 'undefined') return;
    if (ctx.novas.length) U.toast(`Chegou da nuvem: ${ctx.novas.join(', ')}.`, 'ok', 5000);
    if (ctx.apagadas.length) U.toast(`Apagado em todos os aparelhos pelo responsável: ${ctx.apagadas.join(', ')}.`, 'info', 6000);
    if (ctx.arquivadas.length) U.toast(`O responsável apagou ${ctx.arquivadas.join(', ')} de todos os aparelhos. Suas anotações foram guardadas neste aparelho, na Área do profissional.`, 'info', 8000);
    if (ctx.semAcesso.length) U.toast(`Você não tem mais acesso na nuvem a: ${ctx.semAcesso.join(', ')}. A cópia deste aparelho foi mantida.`, 'info', 7000);
  }

  function agendar(ms = ESPERA) { clearTimeout(timer); timer = setTimeout(() => { agora(); }, ms); }

  /** Liga a sincronização automática (chamado uma vez no início do jogo). */
  function ligar() {
    if (ligado || !ativa()) return;
    ligado = true;
    DB.onChange(ev => {
      if (ev.store === 'attempts' || ev.store === 'sessions' || ev.store === 'profiles') return agendar();
      if (ev.store === 'settings' && typeof ev.key === 'string' && (CHAVES.includes(ev.key.split(':')[0]) || ANOT[ev.key.split(':')[0]])) agendar();
    });
    window.addEventListener('online', () => agendar(500));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') agendar(1000); });
    setInterval(() => { if (document.visibilityState === 'visible') agora(); }, 5 * 60 * 1000);
    agendar(1500);
  }

  /** Apagar um perfil ligado à nuvem: só neste aparelho, ou em todos (dono do cadastro). */
  async function apagarPerfil(p, emTodos) {
    if (p.nuvem && p.nuvem.id) {
      if (emTodos) {
        await Nuvem.rpc('apagar_crianca_em_todos', { p_crianca: p.nuvem.id });
      } else {
        const lista = (await DB.settings.get('nuvemIgnorar')) || [];
        if (!lista.includes(p.nuvem.id)) { lista.push(p.nuvem.id); await DB.silencioso.put('settings', { key: 'nuvemIgnorar', value: lista }); }
      }
    }
    await Esquema.excluirPerfilCompleto(p.id);
  }

  /** Traz de volta para este aparelho uma criança apagada só daqui. */
  async function baixarDeNovo(criancaId) {
    const lista = ((await DB.settings.get('nuvemIgnorar')) || []).filter(x => x !== criancaId);
    await DB.silencioso.put('settings', { key: 'nuvemIgnorar', value: lista });
    return agora();
  }

  return { ligar, agora, agendar, apagarPerfil, baixarDeNovo, estado: () => Object.assign({}, estado), ouvir: fn => { ouvintes.push(fn); }, CHAVES };
})();

;
/* ===== js/plataforma/convites.js ===== */
/* =========================================================
   convites.js — COMPARTILHAMENTO POR CONVITE E GESTÃO DE ACESSOS
   Tudo passa pelas funções do banco (criar_convite,
   aceitar_convite, revogar_convite, alterar_permissoes,
   encerrar_vinculo, transferir_cadastro, historico_de_acesso),
   que conferem a permissão de quem chama. A tela só esconde
   o que a pessoa não pode fazer.
   ========================================================= */
'use strict';

const Convites = (() => {
  const criar = (crianca, papel, perm = {}, dias = 7) => Nuvem.rpc('criar_convite', {
    p_crianca: crianca, p_papel: papel, p_ver: perm.ver !== false, p_registrar: !!perm.registrar, p_editar: !!perm.editar, p_dias: dias });
  const abertos = crianca => Nuvem.rest('convites?select=id,papel,pode_ver_progresso,pode_registrar,pode_editar,criado_em,expira_em&crianca_id=eq.' + crianca +
    '&usado_em=is.null&revogado_em=is.null&expira_em=gt.' + encodeURIComponent(new Date().toISOString()) + '&order=criado_em.desc');
  const revogar = id => Nuvem.rpc('revogar_convite', { p_convite: id });
  /** Devolve o id da criança, ou null se o código for inválido ou vencido. */
  async function aceitar(codigo) {
    const limpo = String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (limpo.length !== 10) throw new Nuvem.ErroNuvem('O código tem 10 letras e números (por exemplo, K7M2P-QX9RB).', 'validacao', 0);
    return Nuvem.rpc('aceitar_convite', { p_codigo: limpo });
  }
  const alterar = (crianca, usuario, p) => Nuvem.rpc('alterar_permissoes', { p_crianca: crianca, p_usuario: usuario, p_ver: !!p.ver, p_registrar: !!p.registrar, p_editar: !!p.editar });
  const encerrar = (crianca, usuario) => Nuvem.rpc('encerrar_vinculo', { p_crianca: crianca, p_usuario: usuario });
  const transferir = (crianca, novo) => Nuvem.rpc('transferir_cadastro', { p_crianca: crianca, p_novo: novo });
  const historico = crianca => Nuvem.rpc('historico_de_acesso', { p_crianca: crianca });
  return { criar, abertos, revogar, aceitar, alterar, encerrar, transferir, historico };
})();

const ConvitesTela = (() => {
  const e = U.esc;
  const data = ts => new Date(ts).toLocaleDateString('pt-BR');
  const dataHora = ts => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ACOES = {
    crianca_cadastrada: 'cadastrou a criança na nuvem', convite_criado: 'criou um convite', convite_aceito: 'entrou por convite',
    convite_revogado: 'cancelou um convite', vinculo_encerrado: 'encerrou um acesso', permissoes_alteradas: 'mudou permissões',
    cadastro_transferido: 'transferiu o cadastro', cadastro_transferido_por_exclusao_de_conta: 'cadastro transferido (conta apagada)', crianca_excluida: 'apagou a criança da nuvem'
  };
  const PAPEL = { responsavel: 'responsável legal', convidado: 'familiar ou cuidador', profissional: 'profissional' };
  const erro = err => U.toast(err && err.message ? err.message : 'Não foi possível concluir agora.', 'err', 5000);

  /** Janela "Quem tem acesso": pessoas, permissões, convites, histórico. onMudar é chamado ao fechar se algo mudou. */
  async function gerenciar(criancaId, nome, onMudar) {
    let mudou = false, caixa = null;
    const marcar = () => { mudou = true; };

    async function desenhar(msg) {
      caixa.innerHTML = '<p>Carregando…</p>';
      let pessoas, abertos = [];
      try { pessoas = await PerfisNuvem.acessos(criancaId); } catch (err) { caixa.innerHTML = `<p role="alert">${e(err.message)}</p>`; return; }
      const eu = pessoas.find(p => p.voce), perm = Permissoes.de(eu);
      if (!eu) { caixa.innerHTML = '<p>Você não tem mais acesso a esta criança.</p>'; return; }
      if (perm.administrar) { try { abertos = (await Convites.abertos(criancaId)) || []; } catch (err) { /* segue sem a lista */ } }
      const responsaveis = pessoas.filter(p => p.papel === 'responsavel' && !p.principal);

      const linhaPessoa = p => {
        const editavel = perm.administrar && (p.papel === 'profissional' || p.papel === 'convidado') && !p.principal && !p.voce;
        const chk = (k, l) => `<label class="row" style="gap:6px;align-items:center;min-height:40px"><input type="checkbox" data-perm="${k}" ${p['pode_' + k] ? 'checked' : ''}> ${l}</label>`;
        return `<li data-u="${e(p.usuario_id)}" style="padding:10px 0;border-bottom:1px solid var(--border)">
          <b>${e(p.nome)}</b>${p.voce ? ' <span class="pill info">você</span>' : ''}${p.principal ? ' <span class="pill ok">dono do cadastro</span>' : ''}
          <div class="small">${e(Permissoes.PAPEL[p.papel] || p.papel)}</div>
          ${editavel ? `<div class="small" style="margin-top:4px">${chk('ver_progresso', 'Vê o progresso')}${chk('registrar', 'Joga e registra respostas')}${chk('editar', 'Muda configurações')}</div>
            <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" data-salvar>Salvar permissões</button><button class="btn small danger" data-tirar>Remover acesso</button></div>`
          : `<div class="small muted">${e(Permissoes.descrever(p).join(' · '))}</div>
            ${!p.principal && !p.voce && perm.administrar ? '<button class="btn small danger" data-tirar style="margin-top:6px">Remover acesso</button>' : ''}
            ${p.voce && !p.principal ? '<button class="btn small secondary" data-sair style="margin-top:6px">Sair do acesso a esta criança</button>' : ''}`}
        </li>`;
      };

      const listaConvites = abertos.length ? `<h4 style="margin:16px 0 4px">Convites em aberto</h4><ul class="list-clean">${abertos.map(c => `<li class="row" style="gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:6px 0">
          <span class="small">Para ${e(PAPEL[c.papel])} · criado em ${e(data(c.criado_em))} · vale até ${e(data(c.expira_em))}</span>
          <button class="btn small secondary" data-cancelar="${e(c.id)}">Cancelar</button></li>`).join('')}</ul>` : '';

      caixa.innerHTML = `${msg || ''}<ul class="list-clean">${pessoas.map(linhaPessoa).join('')}</ul>
        ${perm.administrar ? `<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn small" id="cv-novo">Convidar alguém</button><button class="btn small secondary" id="cv-hist">Histórico de acesso</button></div>${listaConvites}` : ''}
        ${perm.excluir && responsaveis.length ? `<details style="margin-top:16px"><summary class="small">Transferir o cadastro</summary>
          <p class="small muted">Passa a posição de dono do cadastro para outro responsável. Você continua com acesso de responsável.</p>
          <div class="row" style="gap:8px;flex-wrap:wrap"><select id="cv-novo-dono" aria-label="Novo dono">${responsaveis.map(p => `<option value="${e(p.usuario_id)}">${e(p.nome)}</option>`).join('')}</select>
          <button class="btn small secondary" id="cv-transferir">Transferir</button></div></details>` : ''}
        <div id="cv-area"></div>`;

      U.$$('li[data-u]', caixa).forEach(li => {
        const uid = li.dataset.u, pessoa = pessoas.find(p => p.usuario_id === uid);
        const salvar = U.$('[data-salvar]', li);
        if (salvar) salvar.onclick = async () => {
          const v = k => U.$(`[data-perm="${k}"]`, li).checked;
          try { await Convites.alterar(criancaId, uid, { ver: v('ver_progresso'), registrar: v('registrar'), editar: v('editar') }); marcar(); U.toast('Permissões salvas.', 'ok'); desenhar(); } catch (err) { erro(err); }
        };
        const tirar = U.$('[data-tirar]', li);
        if (tirar) tirar.onclick = async () => {
          if (!(await U.confirm('Remover acesso', `${pessoa.nome} deixará de ver ${nome}. Anotações que essa pessoa escreveu continuam com ela.`, 'Remover', 'danger'))) return;
          try { await Convites.encerrar(criancaId, uid); marcar(); U.toast('Acesso removido.', 'ok'); desenhar(); } catch (err) { erro(err); }
        };
        const sair = U.$('[data-sair]', li);
        if (sair) sair.onclick = async () => {
          if (!(await U.confirm('Sair do acesso', `Você deixará de ver ${nome} na nuvem. Para voltar, será preciso um novo convite.`, 'Sair', 'danger'))) return;
          try { await Convites.encerrar(criancaId, uid); marcar(); U.toast('Você saiu do acesso a esta criança.', 'ok'); desenhar(); } catch (err) { erro(err); }
        };
      });
      U.$$('[data-cancelar]', caixa).forEach(b => b.onclick = async () => {
        try { await Convites.revogar(b.dataset.cancelar); marcar(); U.toast('Convite cancelado.', 'ok'); desenhar(); } catch (err) { erro(err); }
      });
      const tr = U.$('#cv-transferir', caixa);
      if (tr) tr.onclick = async () => {
        const sel = U.$('#cv-novo-dono', caixa), quem = sel.options[sel.selectedIndex].text;
        if (!(await U.confirm('Transferir o cadastro', `${quem} passa a ser dono do cadastro de ${nome}. Só essa pessoa poderá apagar a criança da nuvem.`, 'Transferir'))) return;
        try { await Convites.transferir(criancaId, sel.value); marcar(); U.toast('Cadastro transferido.', 'ok'); desenhar(); } catch (err) { erro(err); }
      };
      const nv = U.$('#cv-novo', caixa); if (nv) nv.onclick = () => formConvite();
      const hs = U.$('#cv-hist', caixa); if (hs) hs.onclick = () => verHistorico(pessoas);
    }

    function formConvite() {
      const area = U.$('#cv-area', caixa);
      area.innerHTML = `<div class="card" style="margin-top:12px"><h4>Novo convite</h4>
        <fieldset style="border:0;padding:0"><legend class="small">A pessoa entra como</legend>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="cv-papel" value="profissional" checked> Profissional</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="cv-papel" value="convidado"> Familiar ou cuidador (avós, babá…)</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="cv-papel" value="responsavel"> Outro responsável legal (acesso completo)</label></fieldset>
        <p class="small muted" style="margin:4px 0">Só um responsável legal pode receber o cadastro da criança se a sua conta for apagada.</p>
        <div id="cv-perms"><p class="small" style="margin:6px 0 0">A pessoa pode:</p>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="cv-ver" checked> Ver o progresso e os relatórios</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="cv-reg"> Jogar com a criança e registrar respostas</label>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="cv-edit"> Mudar configurações do perfil</label></div>
        <div class="field"><label for="cv-dias">Validade do código</label><select id="cv-dias"><option value="1">1 dia</option><option value="7" selected>7 dias</option><option value="15">15 dias</option><option value="30">30 dias</option></select></div>
        <button class="btn small" id="cv-criar">Criar código</button></div>`;
      const perms = U.$('#cv-perms', area);
      U.$$('input[name=cv-papel]', area).forEach(r => r.onchange = () => { perms.hidden = U.$('input[name=cv-papel]:checked', area).value === 'responsavel'; });
      U.$('#cv-criar', area).onclick = async ev => {
        const papel = U.$('input[name=cv-papel]:checked', area).value, dias = +U.$('#cv-dias', area).value;
        const b = ev.currentTarget; b.disabled = true;
        try {
          const cod = await Convites.criar(criancaId, papel, { ver: U.$('#cv-ver', area).checked, registrar: U.$('#cv-reg', area).checked, editar: U.$('#cv-edit', area).checked }, dias);
          marcar();
          const vence = new Date(Date.now() + dias * 864e5);
          area.innerHTML = `<div class="card" style="margin-top:12px;border-left:4px solid #3aa76d"><h4>Código do convite</h4>
            <p style="font:700 1.6em/1.2 ui-monospace,monospace;letter-spacing:.08em;margin:8px 0" id="cv-cod">${e(cod)}</p>
            <p class="small">Este código aparece <b>só agora</b>. Envie para a pessoa por mensagem. Ela entra na conta dela, abre ☁️ Conta e digita o código. Vale para uma pessoa até ${e(vence.toLocaleDateString('pt-BR'))}.</p>
            <button class="btn small" id="cv-copiar">Copiar código</button></div>`;
          U.$('#cv-copiar', area).onclick = async () => {
            try { await navigator.clipboard.writeText(cod); U.toast('Código copiado.', 'ok'); } catch (err) { U.toast('Não foi possível copiar. Anote o código.', 'err'); }
          };
        } catch (err) { b.disabled = false; erro(err); }
      };
    }

    async function verHistorico(pessoas) {
      const area = U.$('#cv-area', caixa);
      area.innerHTML = '<p>Carregando o histórico…</p>';
      let linhas;
      try { linhas = (await Convites.historico(criancaId)) || []; } catch (err) { area.innerHTML = `<p role="alert">${e(err.message)}</p>`; return; }
      const nomeDe = id => { const p = pessoas.find(x => x.usuario_id === id); return p ? (p.voce ? 'Você' : p.nome) : 'Pessoa sem acesso atual'; };
      area.innerHTML = `<div class="card" style="margin-top:12px"><h4>Histórico de acesso</h4>${linhas.length ? `<ul class="list-clean">${linhas.map(l => `<li class="small" style="padding:4px 0">
          <span class="muted">${e(dataHora(l.ocorreu_em))}</span> · <b>${e(nomeDe(l.usuario_id))}</b> ${e(ACOES[l.acao] || l.acao)}${l.alvo_usuario_id && l.alvo_usuario_id !== l.usuario_id ? ` (${e(nomeDe(l.alvo_usuario_id))})` : ''}</li>`).join('')}</ul>` : '<p class="small">Nenhum registro.</p>'}</div>`;
    }

    await U.modal({ title: 'Quem tem acesso a ' + nome, body: '<div id="cv-caixa"></div>', buttons: [{ label: 'Fechar', value: true }],
      onOpen: back => { caixa = U.$('#cv-caixa', back); desenhar(); } });
    if (mudou && onMudar) onMudar();
  }

  /** Quadro "Tenho um código de convite". */
  function quadroAceitar(box, aoEntrar) {
    box.innerHTML = `<div class="card" style="margin-top:16px"><h3>Tenho um código de convite</h3>
      <p class="small muted">Recebeu um código de um responsável ou profissional? Digite aqui para ter acesso à criança.</p>
      <form id="cv-aceitar" class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end" novalidate>
        <div class="field" style="flex:1;min-width:180px;margin:0"><label for="cv-codigo">Código</label><input id="cv-codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="K7M2P-QX9RB"></div>
        <button class="btn" type="submit">Entrar com o código</button></form></div>`;
    U.$('#cv-aceitar', box).onsubmit = async ev => {
      ev.preventDefault();
      const b = U.$('button[type=submit]', box), campo = U.$('#cv-codigo', box);
      b.disabled = true;
      try {
        const id = await Convites.aceitar(campo.value);
        if (!id) { U.toast('Código inválido, já usado ou vencido. Confira com quem enviou.', 'err', 5000); return; }
        campo.value = ''; U.toast('Pronto! A criança aparece em “Só na nuvem”.', 'ok', 5000); aoEntrar();
      } catch (err) { erro(err); }
      finally { b.disabled = false; }
    };
  }

  return { gerenciar, quadroAceitar };
})();

;
/* ===== js/plataforma/assinatura.js ===== */
/* =========================================================
   assinatura.js — ASSINATURA, ACESSO AO JOGO E TELA DE PLANOS
   Regras (decididas em 18/12/2026):
   • Sem versão gratuita: para jogar é preciso conta e um plano
     (teste de 5 dias, pago ou cortesia) ou ser convidado — e o
     convidado joga só com as crianças compartilhadas com ele.
   • Sem internet: vale a última confirmação por até 7 dias.
   • A Área dos responsáveis (backup e relatórios) nunca é bloqueada.
   • O pagamento acontece na página do Asaas; o app só abre o link.
   Só vale onde há backend configurado (Plataforma.configurada()):
   a versão sem conta continua como está.
   ========================================================= */
'use strict';

const Assinatura = (() => {
  const CHAVE = 'assinaturaCache';
  const VALIDADE_OFFLINE = 7 * 864e5;
  let cache = null;          // { dados, compartilhadas: [ids na nuvem], verificadoEm }
  let carregado = false;

  async function carregar() {
    if (carregado) return cache;
    carregado = true;
    try { cache = await DB.settings.get(CHAVE, null); } catch (e) { cache = null; }
    return cache;
  }
  async function guardar(c) { cache = c; try { if (c) await DB.settings.set(CHAVE, c); else await DB.settings.del(CHAVE); } catch (e) { } }

  /** Consulta a nuvem (se der) e atualiza o cache. Devolve o cache. */
  async function atualizar() {
    await carregar();
    const u = await Nuvem.usuario();
    if (!u) { await guardar(null); return null; }
    try {
      const [linhas, vincs] = await Promise.all([
        Nuvem.rpc('minha_assinatura'),
        Nuvem.rest('vinculos?select=crianca_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar&usuario_id=eq.' + u.id)
      ]);
      const dados = (linhas && linhas[0]) || { status: 'sem_assinatura', acesso: false, convidado_em: 0 };
      const compartilhadas = (vincs || []).filter(v => !v.principal && Permissoes.de(v).registrar).map(v => v.crianca_id);
      await guardar({ conta: u.id, dados, compartilhadas, verificadoEm: Date.now() });
    } catch (err) {
      if (err.codigo !== 'offline') throw err;   // sem internet: fica com o que já sabia
    }
    return cache;
  }

  /**
   * Pode jogar? { ok, modo: 'livre'|'plano'|'convidado', motivo }
   * motivo: 'sem_conta' | 'sem_plano' | 'confirmar_online'
   */
  async function situacao() {
    if (!Nuvem.ativa()) return { ok: true, modo: 'livre' };
    await carregar();
    const u = await Nuvem.usuario();
    if (!u) return { ok: false, motivo: 'sem_conta' };
    let c = cache;
    try { c = await atualizar(); } catch (e) { /* usa o cache */ }
    if (!c || c.conta !== u.id) return { ok: false, motivo: 'confirmar_online' };
    if (Date.now() - c.verificadoEm > VALIDADE_OFFLINE) return { ok: false, motivo: 'confirmar_online' };
    if (c.dados.acesso) return { ok: true, modo: 'plano', dados: c.dados };
    if (c.compartilhadas.length) return { ok: true, modo: 'convidado', dados: c.dados, compartilhadas: c.compartilhadas };
    return { ok: false, motivo: 'sem_plano', dados: c.dados };
  }

  /** Versão rápida (sem rede) para a navegação: usa só o cache. */
  function permitidoAgora(perfil, opts = {}) {
    if (!Nuvem.ativa()) return true;
    const c = cache;
    if (!c || Date.now() - c.verificadoEm > VALIDADE_OFFLINE) return false;
    if (c.dados.acesso) return true;
    if (opts.criar) return false;                 // convidado não cria perfis novos
    if (!perfil) return c.compartilhadas.length > 0;
    return !!(perfil.nuvem && c.compartilhadas.includes(perfil.nuvem.id));
  }

  async function chamarFuncao(nome, corpo) {
    const c = Plataforma.config(), t = await Nuvem.token();
    if (!t) throw new Nuvem.ErroNuvem('Entre na sua conta primeiro.', 'sem_sessao', 401);
    let r;
    try {
      r = await fetch(c.url + '/functions/v1/' + nome, { method: 'POST', headers: { apikey: c.chavePublica, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) });
    } catch (e) { throw new Nuvem.ErroNuvem('Sem conexão com a internet. Tente de novo quando estiver conectado.', 'offline', 0); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Nuvem.ErroNuvem(d.erro || 'Não foi possível concluir agora. Tente de novo.', 'funcao', r.status);
    return d;
  }

  /** Abre a página de pagamento do Asaas. */
  async function assinar(plano, ciclo) {
    const d = await chamarFuncao(Plataforma.config().funcoes.checkout, { plano, ciclo });
    if (!/^https:\/\/(sandbox\.)?asaas\.com\//.test(d.url || '')) throw new Nuvem.ErroNuvem('Endereço de pagamento inesperado.', 'url', 0);
    location.href = d.url;
    return d;
  }
  async function cancelar() { const d = await chamarFuncao(Plataforma.config().funcoes.cancelar, {}); await atualizar().catch(() => { }); return d; }

  return { carregar, atualizar, situacao, permitidoAgora, assinar, cancelar, get cache() { return cache; } };
})();

const AssinaturaTela = (() => {
  const e = U.esc;
  const real = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const data = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : '';
  const STATUS = { teste: 'Teste grátis', ativa: 'Ativa', atrasada: 'Pagamento atrasado', cancelada: 'Cancelada', encerrada: 'Encerrada', cortesia: 'Cortesia', aguardando: 'Aguardando pagamento', sem_assinatura: 'Sem assinatura' };
  let ciclo = 'mensal';

  async function listaPlanos() {
    const c = Plataforma.config();
    const r = await fetch(c.url + '/rest/v1/planos?select=codigo,nome,preco_mensal,preco_anual,limite_criancas,disponivel&order=ordem', { headers: { apikey: c.chavePublica, Authorization: 'Bearer ' + c.chavePublica } });
    if (!r.ok) throw new Error('planos');
    return r.json();
  }
  const DESCR = {
    familia: ['Para pais e cuidadores', 'Até 2 crianças', 'Relatórios, metas e avaliação', 'Convide terapeutas e outros responsáveis'],
    profissional: ['Para terapeutas, psicólogos e professores', 'Até 20 crianças', 'Área do profissional completa', 'Convide as famílias sem custo para elas'],
    clinica: ['Para equipes', 'Até 150 crianças e 3 profissionais']
  };

  /** Tela de acesso (rota "acesso"): conta, planos, convite e saída para a Área dos responsáveis. */
  async function screen(root) {
    root.innerHTML = '<div class="screen" style="max-width:760px;margin:0 auto"><div class="card"><p>Conferindo o seu acesso…</p></div></div>';
    const s = await Assinatura.situacao();
    if (s.ok && s.modo !== 'convidado') { App.go('profiles', {}, { reset: true }); return; }
    const box = U.$('.screen', root);
    const rodape = `<div class="card" style="margin-top:16px"><p class="small">Precisa ver relatórios ou fazer o backup dos dados deste aparelho?</p>
      <button class="btn secondary small" id="ac-pais">Área dos responsáveis</button></div>`;

    if (s.motivo === 'sem_conta') {
      box.innerHTML = `<div class="card"><h2>Bem-vindo ao Conexões</h2><p>Para jogar, entre na sua conta ou crie uma. Quem cria a conta ganha <b>5 dias grátis</b> para experimentar.</p></div>
        <div id="ac-conta"></div>${rodape}`;
      await ContaTela.tab(U.$('#ac-conta', box), () => screen(root));
    } else if (s.motivo === 'confirmar_online') {
      box.innerHTML = `<div class="card"><h2>Conecte-se à internet</h2><p>Faz mais de 7 dias que o jogo não confirma a sua assinatura. Conecte o aparelho à internet e toque em “Tentar de novo”.</p>
        <button class="btn" id="ac-de-novo">Tentar de novo</button></div>${rodape}`;
      U.$('#ac-de-novo', box).onclick = () => screen(root);
    } else {
      // antes dos planos, os aceites obrigatórios (termos e privacidade)
      const aceitos = await Nuvem.consentimentos().catch(() => null);
      if (aceitos && !Nuvem.aceitesEmDia(aceitos).obrigatorios) {   // aceites da versão atual (reaceite quando os textos mudam)
        box.innerHTML = `<div id="ac-conta"></div>${rodape}`;
        await ContaTela.tab(U.$('#ac-conta', box), () => screen(root));
        const pais0 = U.$('#ac-pais', box); if (pais0) pais0.onclick = () => App.go('parent');
        return;
      }
      const d = s.dados || {};
      const u = await Nuvem.usuario();
      let planos = [];
      try { planos = await listaPlanos(); } catch (err) { }
      const aguardando = d.status === 'aguardando';
      const aviso = s.ok && s.modo === 'convidado' ? `<div class="card" role="status" style="border-left:4px solid #4b8bf2"><p>Sua conta é de convidado: você joga só com as crianças compartilhadas com você (${s.compartilhadas.length}). Para jogar com outras crianças ou criar perfis, escolha um plano.</p><button class="btn small secondary" id="ac-perfis">Voltar aos perfis</button></div>`
        : aguardando ? `<div class="card" role="status" style="border-left:4px solid #f2b84b"><p>Se você acabou de informar o cartão, a confirmação pode levar alguns minutos.</p><button class="btn small" id="ac-conferir">Conferir de novo</button></div>`
        : d.status === 'atrasada' ? '<div class="card" role="alert" style="border-left:4px solid #e5534b"><p>O pagamento da sua assinatura não foi aprovado. Atualize o cartão para voltar a jogar.</p></div>'
        : ['cancelada', 'encerrada'].includes(d.status) ? '<div class="card"><p>Sua assinatura terminou. Os dados continuam guardados: assine de novo para voltar a jogar.</p></div>' : '';
      const teste = !d.teste_usado;
      const cards = planos.map(p => {
        const preco = ciclo === 'anual' ? p.preco_anual : p.preco_mensal;
        const itens = (DESCR[p.codigo] || []).map(t => `<li>${e(t)}</li>`).join('');
        return `<div class="card" style="display:flex;flex-direction:column;gap:6px">
          <h3 style="margin:0">${e(p.nome)}</h3>
          <p style="font-size:1.6em;font-weight:700;margin:0">${e(real(preco))}<span class="small muted" style="font-weight:400">/${ciclo === 'anual' ? 'ano' : 'mês'}</span></p>
          ${ciclo === 'anual' ? `<p class="small muted" style="margin:0">equivale a ${e(real(preco / 12))}/mês</p>` : ''}
          <ul class="small" style="margin:4px 0 8px;padding-left:18px">${itens}</ul>
          ${p.disponivel ? `<button class="btn" data-plano="${e(p.codigo)}">${teste ? 'Começar 5 dias grátis' : 'Assinar'}</button>` : '<p class="small muted" style="margin:0">Em breve.</p>'}
        </div>`;
      }).join('');
      box.innerHTML = `${aviso}<div class="card"><h2>Escolha um plano</h2>
          <p class="small">Conta: <b>${e(u && u.email || '')}</b></p>
          ${teste ? '<p>Experimente <b>5 dias grátis</b>. O cartão é informado na página segura do Asaas; a primeira cobrança acontece só no 6º dia, e você pode cancelar antes sem pagar nada.</p>' : '<p>O seu teste grátis já foi usado. A cobrança acontece no dia da assinatura.</p>'}
          <div class="tabs" role="tablist" style="margin:8px 0"><button class="tab ${ciclo === 'mensal' ? 'active' : ''}" data-ciclo="mensal">Mensal</button><button class="tab ${ciclo === 'anual' ? 'active' : ''}" data-ciclo="anual">Anual (2 meses grátis)</button></div>
          ${planos.length ? '' : '<p role="alert">Não foi possível carregar os planos. Verifique a internet.</p>'}
        </div>
        <div class="grid grid-2" style="margin-top:12px">${cards}</div>
        <div id="ac-convite"></div>
        <div class="card" style="margin-top:16px"><button class="btn secondary small" id="ac-sair">Entrar com outra conta</button></div>${rodape}`;
      U.$$('[data-ciclo]', box).forEach(b => b.onclick = () => { ciclo = b.dataset.ciclo; screen(root); });
      U.$$('[data-plano]', box).forEach(b => b.onclick = async () => {
        const p = planos.find(x => x.codigo === b.dataset.plano), preco = ciclo === 'anual' ? p.preco_anual : p.preco_mensal;
        const quando = teste ? `A primeira cobrança de ${real(preco)} será em ${data(Date.now() + 5 * 864e5)}, se você não cancelar antes.` : `A cobrança de ${real(preco)} acontece hoje.`;
        // Item 9: valor, data da 1ª cobrança, renovação automática e cancelamento em destaque, antes do cartão.
        const per = ciclo === 'anual' ? 'ano' : 'mês';
        const ok = await U.modal({ title: `Plano ${p.nome} — ${ciclo}`, body: `<ul style="padding-left:18px;line-height:1.6">
            <li>Valor: <b>${real(preco)} por ${per}</b>.</li>
            <li>${teste ? `Primeira cobrança: <b>${data(Date.now() + 5 * 864e5)}</b> (6º dia). Cancelando antes, nada é cobrado.` : '<b>Cobrança hoje</b> (o teste grátis já foi usado).'}</li>
            <li><b>Renovação automática</b> a cada ${per}, até você cancelar.</li>
            <li>Cancelamento a qualquer momento na aba <b>☁️ Conta</b>. Em até 7 dias da primeira cobrança, o valor é devolvido.</li></ul>
          <p class="small muted">O cartão é informado na página segura do Asaas; o Conexões não recebe os dados do cartão. <a href="termos.html#termos" target="_blank" rel="noopener">Termos de Uso</a></p>`,
          buttons: [{ label: 'Voltar', value: false, cls: 'secondary' }, { label: 'Ir para o pagamento', value: true }] });
        if (!ok) return;
        b.disabled = true; b.textContent = 'Abrindo o pagamento…';
        try { await Assinatura.assinar(p.codigo, ciclo); } catch (err) { b.disabled = false; b.textContent = teste ? 'Começar 5 dias grátis' : 'Assinar'; U.toast(err.message, 'err', 5000); }
      });
      const conf = U.$('#ac-conferir', box); if (conf) conf.onclick = () => screen(root);
      const vp = U.$('#ac-perfis', box); if (vp) vp.onclick = () => { App.profile = null; App.go('profiles', {}, { reset: true }); };
      U.$('#ac-sair', box).onclick = async () => { await Nuvem.sair(); await Assinatura.atualizar().catch(() => { }); screen(root); };
      ConvitesTela.quadroAceitar(U.$('#ac-convite', box), () => screen(root));
    }
    const pais = U.$('#ac-pais', box); if (pais) pais.onclick = () => App.go('parent');
  }

  /** Quadro "Assinatura" na aba ☁️ Conta. */
  async function quadro(box, redraw) {
    let c;
    try { c = await Assinatura.atualizar(); } catch (err) { box.innerHTML = ''; return; }
    if (!c) { box.innerHTML = ''; return; }
    const d = c.dados;
    const linhas = [];
    if (d.plano) linhas.push(`Plano: <b>${e(d.nome_plano || d.plano)}</b> (${e(d.ciclo || '')})`);
    linhas.push(`Situação: <b>${e(STATUS[d.status] || d.status)}</b>`);
    if (d.status === 'teste' && d.teste_ate) linhas.push(`Primeira cobrança em ${e(data(d.teste_ate))}. Cancele antes para não pagar nada.`);
    if (['ativa', 'atrasada'].includes(d.status) && d.periodo_fim) linhas.push(`Período pago até ${e(data(d.periodo_fim))}.`);
    if (d.status === 'cancelada' && d.periodo_fim) linhas.push(`Acesso até ${e(data(d.periodo_fim))}.`);
    if (d.limite_criancas) linhas.push(`Crianças no seu cadastro: ${d.criancas_no_cadastro} de ${d.limite_criancas}.`);
    if (d.convidado_em) linhas.push(`Crianças compartilhadas com você: ${d.convidado_em}.`);
    const podeCancelar = ['teste', 'ativa', 'atrasada'].includes(d.status);
    box.innerHTML = `<div class="card" style="margin-top:16px"><h3>Assinatura</h3>${linhas.map(l => `<p class="small" style="margin:4px 0">${l}</p>`).join('')}
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">${podeCancelar ? '<button class="btn secondary small" id="as-cancelar">Cancelar assinatura</button>' : ''}
      ${!d.acesso ? '<button class="btn small" id="as-planos">Ver planos</button>' : ''}</div></div>`;
    const pl = U.$('#as-planos', box); if (pl) pl.onclick = () => App.go('acesso');
    const cb = U.$('#as-cancelar', box);
    if (cb) cb.onclick = async () => {
      const texto = d.status === 'teste' ? `Você está no teste grátis: cancelando agora, nada será cobrado e você continua usando até ${data(d.teste_ate)}.`
        : 'As próximas cobranças serão canceladas. Se a primeira cobrança foi há menos de 7 dias, o valor é devolvido e o acesso termina hoje; senão, o acesso continua até o fim do período pago.';
      if (!(await U.confirm('Cancelar assinatura', texto + ' Os dados das crianças não são apagados.', 'Cancelar assinatura', 'danger'))) return;
      cb.disabled = true;
      try {
        const r = await Assinatura.cancelar();
        U.toast(r.reembolsada ? 'Assinatura cancelada e valor devolvido.' : 'Assinatura cancelada.', 'ok', 5000); redraw();
      } catch (err) { cb.disabled = false; U.toast(err.message, 'err', 5000); }
    };
  }

  /** Volta da página de pagamento (?assinatura=ok|cancelada|expirada). */
  function aoAbrir() {
    const q = new URLSearchParams(location.search), v = q.get('assinatura');
    if (!v) return null;
    try { history.replaceState(history.state, '', location.pathname); } catch (err) { }
    if (v === 'ok') U.toast('Cartão informado! A confirmação do Asaas pode levar alguns minutos.', 'ok', 6000);
    else if (v === 'cancelada') U.toast('Pagamento não concluído. Você pode tentar de novo quando quiser.', 'info', 5000);
    else if (v === 'expirada') U.toast('A página de pagamento expirou. Tente de novo.', 'info', 5000);
    return v;
  }

  return { screen, quadro, aoAbrir };
})();

;
/* ===== js/plataforma/conta-tela.js ===== */
/* =========================================================
   conta-tela.js — ABA "CONTA" NA ÁREA DOS RESPONSÁVEIS
   Cadastro, login, consentimento, troca de senha e saída.
   Só aparece quando Plataforma.configurada() (versão de testes
   por enquanto). Sair da conta não apaga nada do aparelho.
   ========================================================= */
'use strict';

const ContaTela = (() => {
  const e = U.esc;
  let modo = 'entrar';            // 'entrar' | 'criar' | 'esqueci'
  let avisoEmail = '';            // mensagem depois do cadastro ou recuperação

  const PAPEL = { responsavel: 'Responsável (mãe, pai ou cuidador)', profissional: 'Profissional (terapeuta, psicólogo, professor)' };

  // Textos curtos da Seção 1 do documento ajustado (19/12/2026). Íntegra em termos.html.
  const TEXTOS = {
    termos_de_uso: { titulo: 'Termos de Uso', obrigatorio: true, link: 'termos.html#termos',
      texto: 'O Conexões é uma ferramenta de apoio ao desenvolvimento de habilidades sociais para crianças e adolescentes. Ele não realiza diagnóstico, não constitui tratamento e não substitui avaliação nem acompanhamento profissional. A conta é pessoal, destinada a maiores de 18 anos, e cada usuário é responsável pela própria conta e pelo sigilo da senha.' },
    politica_de_privacidade: { titulo: 'Política de Privacidade', obrigatorio: true, link: 'termos.html#privacidade',
      texto: 'Coletamos seus dados cadastrais (nome, e-mail e tipo de conta), registros de acesso e informações de assinatura para viabilizar o login, a segurança e o funcionamento do serviço. Os dados na nuvem são armazenados no Supabase, na região de São Paulo. Fotos, gravações de voz e histórias com fotos permanecem exclusivamente no seu aparelho. Não existe busca pública de crianças: apenas pessoas convidadas têm acesso. Você pode exercer seus direitos de acesso, correção, portabilidade ou exclusão a qualquer momento.' },
    maioridade: { titulo: 'Maioridade', obrigatorio: true, rotulo: 'Confirmo que tenho 18 anos ou mais',
      texto: 'A conta do Conexões é pessoal e só pode ser criada por maiores de 18 anos.' },
    dados_de_criancas_na_nuvem: { titulo: 'Dados das crianças na nuvem', obrigatorio: false, link: 'termos.html#privacidade',
      texto: 'Como responsável legal (ou profissional com autorização comprovada da família), autorizo o armazenamento na nuvem do perfil, do progresso e das atividades das crianças que eu cadastrar, para acesso em outros aparelhos e compartilhamento com pessoas que eu convidar. Posso retirar esta autorização quando quiser; sem ela, os dados permanecem apenas no aparelho.' },
    autorizacao_familia: { titulo: 'Autorização da família', obrigatorio: false, so: 'profissional', rotulo: 'Declaro que tenho autorização expressa e documentada',
      texto: 'Como profissional, declaro que tenho autorização expressa e documentada do responsável legal de cada criança que eu enviar para a nuvem.' }
  };
  const OBRIGATORIOS = ['termos_de_uso', 'politica_de_privacidade', 'maioridade'];
  const linkIntegra = d => d.link ? ` <a href="${d.link}" target="_blank" rel="noopener">Ler a íntegra</a>` : '';


  function erro(err) { U.toast(err && err.message ? err.message : 'Não foi possível concluir agora.', 'err', 5000); }
  async function ocupado(btn, fn) {
    const t = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…';
    try { return await fn(); } finally { btn.disabled = false; btn.textContent = t; }
  }

  async function tab(body, redraw) {
    if (!Nuvem.ativa()) { body.innerHTML = '<div class="card"><p>A conta na nuvem não está disponível nesta versão.</p></div>'; return; }
    const u = await Nuvem.usuario();
    if (!u) return formulario(body, redraw);
    return painel(body, redraw, u);
  }

  /* ---------- Sem conta conectada ---------- */
  function formulario(body, redraw) {
    const aviso = avisoEmail ? `<div class="card" role="status" style="border-left:4px solid #3aa76d"><p>${e(avisoEmail)}</p></div>` : '';
    const abas = `<div class="tabs" style="margin-bottom:12px"><button class="tab ${modo === 'entrar' ? 'active' : ''}" data-m="entrar">Entrar</button><button class="tab ${modo === 'criar' ? 'active' : ''}" data-m="criar">Criar conta</button></div>`;
    let form = '';
    if (modo === 'entrar') form = `<form id="f-entrar" novalidate>
        <div class="field"><label for="c-email">E-mail</label><input id="c-email" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="field"><label for="c-senha">Senha</label><input id="c-senha" type="password" autocomplete="current-password" required></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Entrar</button><button class="btn secondary small" type="button" id="c-esqueci">Esqueci a senha</button></div></form>`;
    else if (modo === 'criar') form = `<form id="f-criar" novalidate>
        <div class="field"><label for="c-nome">Seu nome</label><input id="c-nome" autocomplete="name" maxlength="80" required></div>
        <div class="field"><label for="c-email">E-mail</label><input id="c-email" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="field"><label for="c-senha">Senha (mínimo 8 caracteres)</label><input id="c-senha" type="password" autocomplete="new-password" minlength="8" required></div>
        <fieldset class="field" style="border:0;padding:0"><legend class="s-label">Você vai usar como</legend>
          ${Object.entries(PAPEL).map(([k, l], i) => `<label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="radio" name="c-papel" value="${k}" ${i === 0 ? 'checked' : ''}> ${e(l)}</label>`).join('')}</fieldset>
        <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="c-maior"> Confirmo que tenho 18 anos ou mais</label>
        <p class="small muted">Ao criar a conta, você vai ler e aceitar os <a href="termos.html#termos" target="_blank" rel="noopener">Termos de Uso</a> e a <a href="termos.html#privacidade" target="_blank" rel="noopener">Política de Privacidade</a>.</p>
        <button class="btn" type="submit">Criar conta</button></form>`;
    else form = `<form id="f-esqueci" novalidate><p class="small">Informe o e-mail da conta. Enviaremos um link para criar uma nova senha.</p>
        <div class="field"><label for="c-email">E-mail</label><input id="c-email" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Enviar link</button><button class="btn secondary small" type="button" id="c-voltar">Voltar</button></div></form>`;

    body.innerHTML = `${aviso}<div class="card" style="max-width:560px">
      <h3>☁️ Conta na nuvem <span class="pill info">em teste</span></h3>
      <p class="small muted">A conta é opcional. Sem ela, o jogo funciona como sempre, com os dados só neste aparelho. Entrar ou sair da conta não apaga nada daqui.</p>
      ${modo === 'esqueci' ? '' : abas}${form}</div>`;

    U.$$('.tab[data-m]', body).forEach(b => b.onclick = () => { modo = b.dataset.m; avisoEmail = ''; formulario(body, redraw); });
    const esq = U.$('#c-esqueci', body); if (esq) esq.onclick = () => { modo = 'esqueci'; avisoEmail = ''; formulario(body, redraw); };
    const volt = U.$('#c-voltar', body); if (volt) volt.onclick = () => { modo = 'entrar'; formulario(body, redraw); };
    const f = U.$('form', body);
    f.onsubmit = async ev => {
      ev.preventDefault();
      const btn = U.$('button[type=submit]', f);
      const email = U.$('#c-email', f).value;
      try {
        if (modo === 'entrar') {
          await ocupado(btn, () => Nuvem.entrar(email, U.$('#c-senha', f).value));
          if (typeof Sinc !== 'undefined') Sinc.agendar(800);
          avisoEmail = ''; U.toast('Você entrou na sua conta.', 'ok'); redraw();
        } else if (modo === 'criar') {
          if (!U.$('#c-maior', f).checked) return U.toast('A conta é só para maiores de 18 anos. Confirme a sua idade para continuar.', 'err', 5000);
          const papel = (U.$('input[name=c-papel]:checked', f) || {}).value;
          const r = await ocupado(btn, () => Nuvem.cadastrar({ nome: U.$('#c-nome', f).value, email, senha: U.$('#c-senha', f).value, papel }));
          if (r.conectado) { avisoEmail = ''; U.toast('Conta criada.', 'ok'); }
          else { modo = 'entrar'; avisoEmail = `Conta criada. Enviamos um link de confirmação para ${email.trim()}. Abra o e-mail neste aparelho e toque no link; depois volte aqui.`; }
          redraw();
        } else {
          await ocupado(btn, () => Nuvem.recuperarSenha(email));
          modo = 'entrar'; avisoEmail = `Se existir uma conta com ${email.trim()}, enviamos um link para criar uma nova senha.`; redraw();
        }
      } catch (err) { erro(err); }
    };
  }

  /* ---------- Conta conectada ---------- */
  async function painel(body, redraw, u) {
    body.innerHTML = '<div class="card"><p>Carregando a sua conta…</p></div>';
    let conta = null, aceitos = [], falha = null;
    try { [conta, aceitos] = await Promise.all([Nuvem.minhaConta(), Nuvem.consentimentos()]); }
    catch (err) { falha = err; }
    if (falha && falha.codigo === 'sessao') { avisoEmail = falha.message; return redraw(); }

    const papel = (conta && conta.papel) || 'responsavel';
    const sit = Nuvem.aceitesEmDia(aceitos, papel);
    const tem = t => sit.ok(t);
    const relevante = t => !TEXTOS[t].so || TEXTOS[t].so === papel;
    const faltam = OBRIGATORIOS.filter(t => !tem(t));
    const caixa = (t, d) => `<div style="margin:12px 0"><b>${e(d.titulo)}</b><p class="small">${e(d.texto)}${linkIntegra(d)}</p>
          <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" data-c="${t}"> ${e(d.rotulo || (d.obrigatorio ? 'Li e aceito' : 'Autorizo (opcional)'))}</label></div>`;
    const consentHtml = faltam.length ? `<div class="card" style="border-left:4px solid #f2b84b">
        <h3>${sit.antigos ? 'Os textos foram atualizados' : 'Antes de continuar'}</h3>
        <p class="small muted">${sit.antigos ? 'Leia e aceite a nova versão para continuar. Até lá, nenhum dado das crianças vai para a nuvem.' : 'Rascunho para testes: o texto final será revisado antes da versão oficial.'}</p>
        ${Object.entries(TEXTOS).filter(([t]) => relevante(t) && !tem(t)).map(([t, d]) => caixa(t, d)).join('')}
        <button class="btn" id="c-aceitar">Continuar</button></div>` : '';

    // Um aceite por documento (o mais recente). O histórico continua guardado no banco.
    const porTipo = {};
    aceitos.forEach(c => { (porTipo[c.tipo] = porTipo[c.tipo] || []).push(c); });
    const unicos = Object.values(porTipo).map(l => l.reduce((a, b) => (a.aceito_em >= b.aceito_em ? a : b)));
    const lista = unicos.length ? `<ul class="list-clean">${unicos.map(c => `<li class="row" style="gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">
        <span>${tem(c.tipo) ? '✅' : '⚠️'} ${e((TEXTOS[c.tipo] || {}).titulo || c.tipo)} <span class="small muted">· ${new Date(c.aceito_em).toLocaleDateString('pt-BR')}${tem(c.tipo) ? '' : ' · versão anterior'}</span></span>
        ${TEXTOS[c.tipo] && !TEXTOS[c.tipo].obrigatorio ? `<button class="btn secondary small" data-rev="${e(c.tipo)}">Retirar</button>` : ''}</li>`).join('')}</ul>
        <p class="small"><a href="termos.html" target="_blank" rel="noopener">Ler os Termos de Uso e a Política de Privacidade completos</a></p>` : '<p class="small muted">Nenhum aceite registrado.</p>';
    const opcionalFaltando = !faltam.length && !sit.nuvem;

    body.innerHTML = `${falha ? `<div class="card" role="alert"><p>${e(falha.message)}</p></div>` : ''}${consentHtml}
      <div class="grid grid-2">
      <div class="card"><h3>☁️ Sua conta <span class="pill info">em teste</span></h3>
        <form id="c-dados" novalidate>
          <p class="small">E-mail: <b>${e(u.email || '')}</b></p>
          <div class="field"><label for="c-nome">Nome</label><input id="c-nome" maxlength="80" value="${e(conta ? conta.nome : '')}"></div>
          <div class="field"><label for="c-papel">Tipo de conta</label><select id="c-papel">${Object.entries(PAPEL).map(([k, l]) => `<option value="${k}" ${conta && conta.papel === k ? 'selected' : ''}>${e(l)}</option>`).join('')}</select></div>
          <div class="field" id="c-reg-campo" ${conta && conta.papel === 'profissional' ? '' : 'hidden'}><label for="c-reg">Registro profissional (opcional)</label><input id="c-reg" maxlength="40" value="${e(conta && conta.registro_profissional || '')}"></div>
          <button class="btn small" type="submit" ${conta ? '' : 'disabled'}>Salvar</button></form>
        <p class="small muted" style="margin-top:12px">Os perfis só vão para a nuvem quando você toca em “Enviar”. A atualização automática chega numa próxima etapa.</p></div>
      <div class="card"><h3>Aceites</h3>${lista}
        ${opcionalFaltando ? '<button class="btn secondary small" id="c-opcional">Autorizar dados das crianças na nuvem</button>' : ''}
        <h3 style="margin-top:16px">Segurança</h3>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn secondary small" id="c-trocar">Trocar senha</button><button class="btn secondary small" id="c-sair">Sair desta conta</button></div>
        <h3 style="margin-top:16px">Seus dados</h3>
        <p class="small muted">Baixe uma cópia de tudo o que a sua conta guarda na nuvem: conta, aceites, assinatura, crianças (perfil, progresso, diário e demais atividades) e as suas anotações de atendimento.</p>
        <button class="btn secondary small" id="c-exportar">Exportar meus dados</button></div>
      </div><div id="c-assinatura"></div><div id="c-criancas"></div><div id="c-convite"></div>`;
    if (!faltam.length && !falha) {
      AssinaturaTela.quadro(U.$('#c-assinatura', body), redraw);
      secaoCriancas(U.$('#c-criancas', body), u, redraw, sit.nuvem);
      ConvitesTela.quadroAceitar(U.$('#c-convite', body), redraw);
    }

    const papelSel = U.$('#c-papel', body);
    papelSel.onchange = () => { U.$('#c-reg-campo', body).hidden = papelSel.value !== 'profissional'; };
    U.$('#c-dados', body).onsubmit = async ev => {
      ev.preventDefault();
      const btn = U.$('button[type=submit]', ev.target);
      try {
        await ocupado(btn, () => Nuvem.salvarConta({ nome: U.$('#c-nome', body).value.trim().slice(0, 80), papel: papelSel.value,
          registro_profissional: papelSel.value === 'profissional' ? (U.$('#c-reg', body).value.trim() || null) : null }));
        U.toast('Dados salvos.', 'ok');
      } catch (err) { erro(err); }
    };
    const ac = U.$('#c-aceitar', body);
    if (ac) ac.onclick = async () => {
      const marcados = U.$$('input[data-c]:checked', body).map(i => i.dataset.c);
      if (faltam.some(t => !marcados.includes(t))) return U.toast('Para usar a conta, aceite os Termos de Uso, a Política de Privacidade e confirme que tem 18 anos ou mais.', 'err', 6000);
      if (papel === 'profissional' && marcados.includes('dados_de_criancas_na_nuvem') && !marcados.includes('autorizacao_familia') && !tem('autorizacao_familia'))
        return U.toast('Profissionais: para enviar crianças para a nuvem, marque também a declaração de autorização da família.', 'err', 6000);
      try { await ocupado(ac, () => Nuvem.aceitar(marcados)); U.toast('Aceite registrado.', 'ok'); if (typeof Sinc !== 'undefined') Sinc.agendar(800); redraw(); } catch (err) { erro(err); }
    };
    const op = U.$('#c-opcional', body);
    if (op) op.onclick = async () => {
      const itens = ['dados_de_criancas_na_nuvem'].concat(papel === 'profissional' ? ['autorizacao_familia'] : []).filter(t => !tem(t));
      const marcados = await U.modal({ title: TEXTOS.dados_de_criancas_na_nuvem.titulo,
        body: itens.map(t => caixa(t, Object.assign({}, TEXTOS[t], { rotulo: TEXTOS[t].rotulo || 'Autorizo' }))).join(''),
        buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Confirmar', value: b => U.$$('input[data-c]:checked', b).map(i => i.dataset.c),
          validate: b => { const ok = itens.every(t => U.$('input[data-c="' + t + '"]', b).checked); if (!ok) U.toast(itens.length > 1 ? 'Marque as duas opções para continuar.' : 'Marque a autorização para continuar.', 'err'); return ok; } }] });
      if (!marcados) return;
      try { await Nuvem.aceitar(marcados); U.toast('Autorização registrada.', 'ok'); if (typeof Sinc !== 'undefined') Sinc.agendar(800); redraw(); } catch (err) { erro(err); }
    };
    U.$$('[data-rev]', body).forEach(b => b.onclick = async () => {
      // Item 5: retirar a autorização apaga da nuvem as crianças cadastradas por esta conta; o aparelho continua com tudo.
      const ok = await U.confirm('Retirar autorização', 'As crianças que você cadastrou serão apagadas da nuvem e deixarão de aparecer para quem você convidou e nos seus outros aparelhos. As cópias deste aparelho continuam aqui, com todo o progresso. Você pode enviar de novo quando quiser.', 'Retirar e apagar da nuvem', 'danger');
      if (!ok) return;
      try {
        await ocupado(b, async () => {
          const apagadas = await PerfisNuvem.apagarMinhasDaNuvem();
          for (const c of porTipo[b.dataset.rev] || []) await Nuvem.revogar(c.id);   // inclusive aceites repetidos
          U.toast(apagadas ? `Autorização retirada. ${apagadas} criança(s) apagada(s) da nuvem; as cópias deste aparelho continuam aqui.` : 'Autorização retirada.', 'ok', 6000);
        });
        redraw();
      } catch (err) { erro(err); }
    });
    U.$('#c-trocar', body).onclick = () => novaSenha();
    const bx = U.$('#c-exportar', body);
    if (bx) bx.onclick = async () => {
      try {
        const dados = await ocupado(bx, () => exportarMeusDados(u));
        const ok = await U.download(`conexoes-meus-dados-${U.dayKey()}.json`, JSON.stringify(dados, null, 1));
        if (ok !== false) U.toast(`Exportação pronta: ${dados.criancas.length} criança(s) e ${dados.minhas_anotacoes.length} anotação(ões).`, 'ok', 5000);
      } catch (err) { erro(err); }
    };
    U.$('#c-sair', body).onclick = async () => {
      const ok = await U.confirm('Sair da conta', 'Você sai da conta neste aparelho. Os perfis e o progresso do jogo continuam aqui.', 'Sair');
      if (!ok) return;
      await Nuvem.sair(); modo = 'entrar'; avisoEmail = ''; U.toast('Você saiu da conta.', 'ok'); redraw();
    };
  }

  /* ---------- Crianças na nuvem ---------- */
  const fmt = ts => ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

  function textoSinc() {
    const est = typeof Sinc !== 'undefined' ? Sinc.estado() : {};
    if (!navigator.onLine) return 'Sem internet: as mudanças ficam guardadas e vão quando a conexão voltar.';
    if (est.erro) return 'Última tentativa de sincronizar falhou. O jogo tenta de novo sozinho.';
    if (est.ultima) return 'Sincronização automática · última às ' + new Date(est.ultima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.';
    return 'Sincronização automática ligada.';
  }
  async function secaoCriancas(box, u, redraw, autorizado) {
    box.innerHTML = '<div class="card" style="margin-top:16px"><p>Carregando as crianças…</p></div>';
    let locais = [], nuvem = [], falha = null;
    try { [locais, nuvem] = await Promise.all([DB.profiles.all(), PerfisNuvem.listar()]); } catch (err) { falha = err; }
    if (falha) { box.innerHTML = `<div class="card" style="margin-top:16px" role="alert"><p>${e(falha.message)}</p></div>`; return; }
    const porId = {}; nuvem.forEach(c => { porId[c.id] = c; });
    const ligados = new Set();
    const linhaLocal = p => {
      const sit = PerfisNuvem.situacao(p, u), c = sit === 'nuvem' ? porId[p.nuvem.id] : null;
      if (c) ligados.add(c.id);
      const perm = c ? Permissoes.de(c.vinculo) : null;
      let estado, botoes = '';
      if (sit === 'local') {
        estado = '<span class="pill">Só neste aparelho</span>';
        botoes = `<button class="btn small" data-env="${p.id}">Enviar para a nuvem</button>`;
      } else if (sit === 'outra-conta') {
        const oc = porId[p.nuvem.id];
        estado = '<span class="pill">Enviado por outra conta</span>';
        if (oc) {
          ligados.add(oc.id);
          estado += `<div class="small muted" style="width:100%">Você: ${e(Permissoes.descrever(oc.vinculo || {}).join(' · '))}</div>`;
          botoes = `<button class="btn small secondary" data-ac="${e(oc.id)}" data-nome="${e(p.name)}">${Permissoes.de(oc.vinculo).administrar ? 'Acessos e convites' : 'Quem tem acesso'}</button>`;
        }
      } else if (!c) {
        estado = '<span class="pill">Cópia na nuvem não encontrada</span>';
        botoes = `<button class="btn small secondary" data-env="${p.id}">Enviar de novo</button>`;
      } else {
        estado = `<span class="pill ok">Na nuvem</span> <span class="small muted">${perm.editar || perm.registrar ? 'sincroniza sozinho' : 'só recebe (você não pode alterar)'}</span>`;
        botoes = `<button class="btn small secondary" data-ac="${e(c.id)}" data-nome="${e(p.name)}">${perm.administrar ? 'Acessos e convites' : 'Quem tem acesso'}</button>${perm.excluir ? `<button class="btn small danger" data-apg="${p.id}">Apagar da nuvem</button>` : ''}`;
      }
      return `<li style="padding:10px 0;border-bottom:1px solid var(--border)"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>${e(p.name)}</b> ${estado}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">${botoes}</div></li>`;
    };
    const htmlLocais = locais.map(linhaLocal).join('');
    const soNuvem = nuvem.filter(c => !ligados.has(c.id));
    const htmlNuvem = soNuvem.map(c => `<li style="padding:10px 0;border-bottom:1px solid var(--border)"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>${e(c.nome)}</b> <span class="pill info">Na nuvem, não neste aparelho</span></div>
        <p class="small muted" style="margin:4px 0">${e(Permissoes.descrever(c.vinculo || {}).join(' · '))}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" data-baixar="${e(c.id)}">Baixar neste aparelho</button><button class="btn small secondary" data-ac="${e(c.id)}" data-nome="${e(c.nome)}">${Permissoes.de(c.vinculo).administrar ? 'Acessos e convites' : 'Quem tem acesso'}</button></div></li>`).join('');

    box.innerHTML = `<div class="card" style="margin-top:16px"><h3>Crianças na nuvem <span class="pill info">em teste</span></h3>
      <p class="small muted">Use só perfis fictícios neste ambiente. Fotos e gravações nunca são enviadas.</p>
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0"><span class="small" id="c-sinc-estado">${e(textoSinc())}</span><button class="btn small secondary" id="c-sinc">Sincronizar agora</button></div>
      ${autorizado ? '' : '<p class="note">Para enviar um perfil, autorize antes “Dados das crianças na nuvem” no quadro Aceites.</p>'}
      ${locais.length ? `<h4 style="margin:12px 0 0">Neste aparelho</h4><ul class="list-clean">${htmlLocais}</ul>` : '<p class="small">Nenhum perfil neste aparelho.</p>'}
      ${soNuvem.length ? `<h4 style="margin:16px 0 0">Só na nuvem</h4><p class="small muted">Foram apagadas só deste aparelho. Toque em “Baixar” para trazer de volta.</p><ul class="list-clean">${htmlNuvem}</ul>` : ''}</div>`;

    U.$$('[data-env]', box).forEach(b => b.onclick = async () => {
      const pid = +b.dataset.env;
      try { await ocupado(b, () => PerfisNuvem.enviar(pid)); U.toast('Perfil enviado para a nuvem.', 'ok'); redraw(); }
      catch (err) {
        if (err.codigo === 'nao_encontrada') {
          const ok = await U.confirm('Cópia não encontrada', 'A cópia deste perfil não existe mais na nuvem ou você perdeu o acesso. Enviar como uma cópia nova?', 'Enviar cópia nova');
          if (!ok) return;
          const p = await DB.profiles.get(pid); delete p.nuvem; await DB.profiles.save(p);
          try { await PerfisNuvem.enviar(pid); U.toast('Perfil enviado para a nuvem.', 'ok'); redraw(); } catch (e2) { erro(e2); }
        } else erro(err);
      }
    });
    U.$$('[data-ac]', box).forEach(b => b.onclick = () => ConvitesTela.gerenciar(b.dataset.ac, b.dataset.nome, redraw));
    U.$$('[data-baixar]', box).forEach(b => b.onclick = async () => {
      try { await ocupado(b, () => Sinc.baixarDeNovo(b.dataset.baixar)); U.toast('Criança trazida para este aparelho.', 'ok'); redraw(); } catch (err) { erro(err); }
    });
    const bs = U.$('#c-sinc', box);
    if (bs) bs.onclick = async () => {
      if (!navigator.onLine) return U.toast('Sem internet agora. A sincronização acontece sozinha quando a conexão voltar.', 'info', 5000);
      await ocupado(bs, () => Sinc.agora());
      const est = Sinc.estado();
      if (est.erro) U.toast('Não foi possível sincronizar agora: ' + est.erro, 'err', 6000); else { U.toast('Tudo sincronizado.', 'ok'); redraw(); }
    };
    U.$$('[data-apg]', box).forEach(b => b.onclick = async () => {
      const ok = await U.confirm('Apagar da nuvem', 'A cópia na nuvem e todos os acessos de outras pessoas a esta criança serão apagados. O perfil e o progresso neste aparelho continuam aqui.', 'Apagar da nuvem', 'danger');
      if (!ok) return;
      try { await PerfisNuvem.apagarDaNuvem(+b.dataset.apg); U.toast('Cópia da nuvem apagada. O perfil continua neste aparelho.', 'ok'); redraw(); } catch (err) { erro(err); }
    });
  }

  /** Janela para criar uma nova senha (troca normal ou volta do link de recuperação). */
  async function novaSenha() {
    const v = await U.modal({ title: 'Nova senha',
      body: '<div class="field"><label for="ns-1">Nova senha (mínimo 8 caracteres)</label><input id="ns-1" type="password" autocomplete="new-password"></div><div class="field"><label for="ns-2">Repita a nova senha</label><input id="ns-2" type="password" autocomplete="new-password"></div>',
      buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Salvar senha', value: b => U.$('#ns-1', b).value,
        validate: async b => {
          const a = U.$('#ns-1', b).value, c = U.$('#ns-2', b).value;
          if (a.length < 8) { U.toast('Use pelo menos 8 caracteres.', 'err'); return false; }
          if (a !== c) { U.toast('As senhas não são iguais.', 'err'); return false; }
          return true;
        } }] });
    if (!v) return false;
    try { await Nuvem.trocarSenha(v); U.toast('Senha alterada.', 'ok'); return true; } catch (err) { erro(err); return false; }
  }

  /** Chamado na abertura do jogo: trata a volta do link do e-mail. */
  async function aoAbrir() {
    let r = null;
    try { r = await Nuvem.retornoDoEmail(); } catch (err) { return; }
    if (!r) return;
    if (r.tipo === 'erro') U.toast(r.mensagem, 'err', 6000);
    else if (r.tipo === 'confirmado') U.toast('E-mail confirmado. Sua conta está conectada neste aparelho.', 'ok', 5000);
    else if (r.tipo === 'recuperacao') setTimeout(() => novaSenha(), 600);
  }

  /** Item 7 (portabilidade): tudo o que a conta guarda na nuvem, num arquivo legível. */
  async function exportarMeusDados(u) {
    const todas = async (caminho) => {     // lê em páginas de 1000
      const out = [];
      for (let ini = 0; ini < 200000; ini += 1000) {
        const pg = (await Nuvem.rest(caminho + (caminho.includes('?') ? '&' : '?') + 'limit=1000&offset=' + ini)) || [];
        out.push(...pg); if (pg.length < 1000) break;
      }
      return out;
    };
    const [conta, aceites, assin, criancas, vinculos, anotacoes] = await Promise.all([
      Nuvem.minhaConta().catch(() => null),
      Nuvem.rest('consentimentos?select=tipo,versao_documento,aceito_em,revogado_em&order=aceito_em'),
      Nuvem.rpc('minha_assinatura').catch(() => null),
      Nuvem.rest('criancas?select=id,dados,criado_em,atualizado_em&excluido_em=is.null'),
      Nuvem.rest('vinculos?select=crianca_id,papel,principal,pode_ver_progresso,pode_registrar,pode_editar,criado_em&usuario_id=eq.' + u.id),
      todas('anotacoes_profissionais?select=id,crianca_id,tipo,dados,criado_em,atualizado_em&autor_id=eq.' + u.id + '&order=criado_em')
    ]);
    const porId = {}; (vinculos || []).forEach(v => { porId[v.crianca_id] = v; });
    const lista = [];
    for (const c of (criancas || [])) {
      const v = porId[c.id]; if (!v) continue;
      const pr = Permissoes.de(v);
      const item = { id: c.id, seu_acesso: v, perfil: c.dados, criado_em: c.criado_em, atualizado_em: c.atualizado_em, atividades: {}, respostas: [], rodadas: [] };
      ((await Nuvem.rest('dados_crianca?select=chave,valor,atualizado_em&crianca_id=eq.' + c.id)) || []).forEach(d => { item.atividades[d.chave] = d.valor; });
      if (pr.verProgresso) {
        item.respostas = await todas('tentativas?select=ocorreu_em,dados&crianca_id=eq.' + c.id + '&excluido_em=is.null&order=ocorreu_em');
        item.rodadas = await todas('sessoes?select=iniciada_em,dados&crianca_id=eq.' + c.id + '&excluido_em=is.null&order=iniciada_em');
      }
      lista.push(item);
    }
    return { app: 'conexoes', tipo: 'exportacao-de-dados-pessoais', exportado_em: new Date().toISOString(),
      aviso: 'Fotos, gravações de voz e histórias com fotos nunca vão para a nuvem; elas estão só no aparelho (use o backup da Área dos responsáveis).',
      conta: Object.assign({ email: u.email }, conta || {}), aceites: aceites || [], assinatura: Array.isArray(assin) ? assin[0] : assin,
      criancas: lista, minhas_anotacoes: anotacoes };
  }

  /** Item 2: ao abrir o jogo com a conta conectada, se os textos mudaram desde o último aceite,
      pede o novo aceite numa janela. Até aceitar, nada novo das crianças vai para a nuvem (Sinc confere). */
  let conferindo = false;
  async function conferirAceites() {
    if (conferindo || !Nuvem.ativa() || !navigator.onLine) return;
    conferindo = true;
    try {
      const u = await Nuvem.usuario(); if (!u) return;
      const [aceitos, conta] = await Promise.all([Nuvem.consentimentos(), Nuvem.minhaConta().catch(() => null)]);
      const papel = (conta && conta.papel) || 'responsavel';
      const sit = Nuvem.aceitesEmDia(aceitos, papel);
      if (sit.obrigatorios || !sit.antigos) return;     // em dia, ou conta nova (o painel cuida do primeiro aceite)
      const tinhaNuvem = aceitos.some(c => c.tipo === 'dados_de_criancas_na_nuvem');
      const itens = OBRIGATORIOS.concat(tinhaNuvem ? ['dados_de_criancas_na_nuvem'].concat(papel === 'profissional' ? ['autorizacao_familia'] : []) : []).filter(t => !sit.ok(t));
      const caixa = t => { const d = TEXTOS[t]; return `<div style="margin:10px 0"><b>${e(d.titulo)}</b><p class="small">${e(d.texto)}${linkIntegra(d)}</p>
        <label class="row" style="gap:8px;align-items:center;min-height:44px"><input type="checkbox" data-c="${t}"> ${e(d.rotulo || (d.obrigatorio ? 'Li e aceito' : 'Autorizo (opcional)'))}</label></div>`; };
      const marcados = await U.modal({ title: 'Os textos foram atualizados',
        body: `<p class="small">Os Termos de Uso e a Política de Privacidade mudaram. Para continuar enviando dados para a nuvem, leia e aceite a nova versão. Os dados deste aparelho não mudam.</p>${itens.map(caixa).join('')}`,
        buttons: [{ label: 'Agora não', value: null, cls: 'secondary' }, { label: 'Aceitar', value: b => U.$$('input[data-c]:checked', b).map(i => i.dataset.c),
          validate: b => { const ok = OBRIGATORIOS.filter(t => !sit.ok(t)).every(t => U.$('input[data-c="' + t + '"]', b).checked);
            if (!ok) U.toast('Marque os Termos, a Política e a confirmação de idade.', 'err'); return ok; } }] });
      if (!marcados) { U.toast('Sem o novo aceite, os dados das crianças ficam só neste aparelho.', 'info', 5000); return; }
      await Nuvem.aceitar(marcados);
      U.toast('Aceite registrado.', 'ok');
      if (typeof Sinc !== 'undefined') Sinc.agendar(500);
    } catch (err) { /* sem rede ou sessão: tenta na próxima abertura */ }
    finally { conferindo = false; }
  }

  return { tab, aoAbrir, conferirAceites, TEXTOS };
})();

;
/* ===== js/midia/audio.js ===== */
/* =========================================================
   audio.js — narração, efeitos sonoros e músicas de fundo
   Tudo é gerado no próprio navegador (funciona offline):
   - Narração: escolhe automaticamente a voz feminina mais
     natural disponível em português (vozes "Natural",
     "Neural", "Melhorada"...), fala em frases curtas, com
     velocidade e tom suaves, e abaixa a música enquanto fala.
   - Efeitos: sons curtos e suaves, com leve reverberação.
   - Músicas: 4 trilhas calmas sintetizadas em tempo real.
   ========================================================= */
'use strict';

const Audio = (() => {
  let prefs = { volume: 0.6, sfx: true, music: true, musicTrack: 'piano', musicVolume: 0.35, narration: true, speechRate: 0.9, pitch: 1.05, voiceName: '' };
  let ctx = null, master, sfxBus, musicBus, reverb, reverbSend, noiseBuf;
  let speaking = false;

  /* ================= Contexto de áudio ================= */
  function ensureCtx() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = prefs.volume;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = prefs.musicVolume; musicBus.connect(master);
    // reverberação gerada (sala pequena e macia)
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    reverb.buffer = ir;
    reverbSend = ctx.createGain(); reverbSend.gain.value = 0.28;
    reverbSend.connect(reverb); reverb.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /**
   * Nota genérica. o: { type, gain, attack, release, bus, filter, glide, vibrato, wet }
   */
  function note(freq, t, dur, o = {}) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + dur);
    if (o.vibrato) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vibrato; lg.gain.value = freq * 0.03; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + .1); }
    const peak = o.gain ?? 0.15, a = o.attack ?? 0.01, r = o.release ?? dur;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + r);
    let node = osc;
    if (o.filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.filter; osc.connect(f); node = f; }
    node.connect(g);
    g.connect(o.bus || sfxBus);
    if (o.wet !== 0) { const w = ctx.createGain(); w.gain.value = o.wet ?? 1; g.connect(w); w.connect(reverbSend); }
    osc.start(t); osc.stop(t + a + r + 0.1);
  }
  /** Timbre de piano suave (duas camadas). */
  function piano(freq, t, dur, gain = 0.1, bus) {
    note(freq, t, dur, { type: 'triangle', gain, attack: 0.008, release: dur, bus, filter: 2400 });
    note(freq * 2, t, dur * 0.6, { type: 'sine', gain: gain * 0.25, attack: 0.008, release: dur * 0.6, bus });
  }
  /** Timbre de sino / caixinha de música. */
  function bell(freq, t, dur = 1.2, gain = 0.08, bus) {
    note(freq, t, dur, { type: 'sine', gain, attack: 0.004, release: dur, bus });
    note(freq * 2.76, t, dur * 0.4, { type: 'sine', gain: gain * 0.25, attack: 0.004, release: dur * 0.4, bus });
    note(freq * 5.4, t, dur * 0.2, { type: 'sine', gain: gain * 0.1, attack: 0.002, release: dur * 0.2, bus });
  }
  function noise(t, dur, o = {}) {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.ftype || 'bandpass'; f.frequency.setValueAtTime(o.from || 800, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain ?? 0.08, t + (o.attack ?? dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    s.start(t); s.stop(t + dur + 0.05);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

  /* ================= Efeitos sonoros ================= */
  const SFX = {
    tap: t => note(880, t, .07, { gain: .06, wet: .3 }),
    select: t => { note(660, t, .09, { gain: .07 }); note(990, t + .04, .1, { gain: .05 }); },
    back: t => note(520, t, .1, { gain: .06, glide: 390 }),
    whoosh: t => noise(t, .35, { from: 400, to: 2400, gain: .05, q: .8 }),
    toggle: t => note(740, t, .06, { gain: .06, type: 'triangle' }),
    expected: t => [72, 76, 79, 84].forEach((m, i) => bell(N(m), t + i * .09, 1, .07)),
    other: t => { piano(N(69), t, .5, .07); piano(N(71), t + .18, .6, .06); },
    star: t => [88, 91, 96].forEach((m, i) => bell(N(m), t + i * .07, .6, .045)),
    reward: t => { [60, 64, 67, 72].forEach((m, i) => piano(N(m), t + i * .13, .8, .09)); [76, 79, 84].forEach((m, i) => bell(N(m), t + .55 + i * .08, 1.2, .06)); },
    unlock: t => { for (let i = 0; i < 8; i++) bell(N(84 + [0, 4, 7, 12, 7, 12, 16, 19][i]), t + i * .05, .7, .04); },
    medal: t => { bell(N(79), t, 1.6, .08); bell(N(84), t + .25, 1.8, .07); bell(N(88), t + .5, 2, .06); },
    aac: t => { note(N(76), t, .12, { type: 'triangle', gain: .07, filter: 2000 }); },
    speak: t => note(N(84), t, .08, { gain: .03 })
  };
  function sfx(name) {
    if (!prefs.sfx || prefs.volume <= 0 || !ensureCtx()) return;
    try { (SFX[name] || SFX.tap)(ctx.currentTime + 0.01); } catch (e) { /* opcional */ }
  }

  /* Sons que acompanham a animação de cada emoção (suaves) */
  const EMO = {
    alegria: t => { [72, 76, 79, 84, 88].forEach((m, i) => bell(N(m), t + i * .1, .9, .05)); },
    tristeza: t => { [69, 67, 64].forEach((m, i) => piano(N(m), t + i * .5, 1.4, .07)); },
    raiva: t => { note(90, t, .9, { type: 'sawtooth', gain: .05, filter: 260, attack: .15, wet: .2 }); note(95, t + .9, .8, { type: 'sawtooth', gain: .04, filter: 240, attack: .1, wet: .2 }); },
    medo: t => { note(N(81), t, 1.6, { gain: .035, vibrato: 9, attack: .2 }); note(N(76), t + .4, 1.4, { gain: .03, vibrato: 11, attack: .2 }); },
    surpresa: t => { note(300, t, .45, { glide: 950, gain: .07, attack: .03 }); bell(N(88), t + .45, .8, .05); },
    nojo: t => { note(420, t, .6, { glide: 190, gain: .06, vibrato: 7, type: 'triangle', filter: 1200 }); },
    confusao: t => { note(N(67), t, .35, { gain: .06, type: 'triangle' }); note(N(71), t + .4, .5, { gain: .06, type: 'triangle', glide: N(74) }); },
    orgulho: t => { [67, 72, 76, 79].forEach((m, i) => piano(N(m), t + i * .12, i === 3 ? 1.4 : .5, .08)); },
    ansiedade: t => { for (let i = 0; i < 4; i++) { note(62, t + i * .55, .15, { gain: .14, wet: .1 }); note(58, t + i * .55 + .17, .15, { gain: .1, wet: .1 }); } },
    cansaco: t => note(520, t, 1.6, { glide: 200, gain: .05, attack: .4, type: 'triangle', filter: 900 }),
    tedio: t => { note(N(62), t, 1.2, { gain: .05, glide: N(57), attack: .2 }); note(N(57), t + 1.4, 1.2, { gain: .04, glide: N(55), attack: .2 }); },
    calma: t => { noise(t, 2.6, { ftype: 'lowpass', from: 500, to: 900, gain: .035, attack: 1.2 }); [60, 64, 67, 71].forEach(m => note(N(m), t + .3, 3, { gain: .025, attack: 1 })); },
    empatia: t => { [65, 69, 72, 76].forEach((m, i) => note(N(m), t + i * .06, 2.2, { gain: .035, attack: .3, type: 'triangle', filter: 1800 })); },
    neutro: () => { }
  };
  function emotion(emo) {
    if (!prefs.sfx || prefs.volume <= 0 || !ensureCtx()) return;
    try { (EMO[emo] || EMO.neutro)(ctx.currentTime + 0.02); } catch (e) { }
  }

  /* ================= Músicas de fundo ================= */
  const TRACKS = {
    piano: {
      name: 'Piano calmo', stepDur: 60 / 68 / 2,
      chords: [[48, 60, 64, 67, 72], [45, 57, 60, 64, 69], [41, 53, 57, 60, 65], [43, 55, 59, 62, 67]],
      step(i, t) {
        const bar = Math.floor(i / 16) % 4, s = i % 16, c = this.chords[bar];
        if (s === 0) note(N(c[0]), t, 6, { gain: .06, attack: .05, bus: musicBus, filter: 600 });
        const pat = [1, 2, 3, 4, 3, 2, 1, 2, 1, 2, 3, 4, 3, 2, 3, 2];
        piano(N(c[pat[s]]), t, 1.6, s % 4 === 0 ? .05 : .035, musicBus);
        if (s === 8 && Math.random() < .5) bell(N(c[4] + 12), t, 1.5, .02, musicBus);
      }
    },
    caixinha: {
      name: 'Caixinha de música', stepDur: 60 / 92 / 2,
      melody: [76, 79, 81, 79, 76, 74, 72, 74, 76, 76, 74, 72, 74, -1, 72, -1, 72, 76, 79, 84, 81, 79, 76, 74, 72, 74, 76, 79, 76, -1, -1, -1],
      bass: [48, 55, 53, 55],
      step(i, t) {
        const m = this.melody[i % 32];
        if (m > 0) bell(N(m + 12), t, 1.3, .035, musicBus);
        if (i % 8 === 0) note(N(this.bass[Math.floor(i / 8) % 4] + 12), t, 2.2, { gain: .035, attack: .03, bus: musicBus, type: 'triangle', filter: 900 });
      }
    },
    natureza: {
      name: 'Natureza tranquila', stepDur: 0.5,
      start() {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
        const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency);
        const g = ctx.createGain(); g.gain.value = .05;
        s.connect(f); f.connect(g); g.connect(musicBus); s.start(); lfo.start();
        this.nodes = [s, lfo];
      },
      stop() { (this.nodes || []).forEach(n => { try { n.stop(); } catch (e) { } }); this.nodes = []; },
      pads: [[60, 64, 67, 71], [53, 57, 60, 64], [55, 59, 62, 66], [57, 60, 64, 67]],
      step(i, t) {
        if (i % 16 === 0) this.pads[Math.floor(i / 16) % 4].forEach(m => note(N(m), t, 9, { gain: .018, attack: 2.5, bus: musicBus, type: 'triangle', filter: 900 }));
        if (Math.random() < .06) { const f0 = 2600 + Math.random() * 1400; for (let k = 0; k < 3; k++) note(f0, t + k * .11, .08, { glide: f0 * 1.25, gain: .012, bus: musicBus, wet: .6 }); }
        if (i % 4 === 2 && Math.random() < .15) bell(N([84, 86, 88, 91][Math.floor(Math.random() * 4)]), t, 2, .012, musicBus);
      }
    },
    lofi: {
      name: 'Lo-fi para estudar', stepDur: 60 / 76 / 2,
      chords: [[50, 62, 65, 69, 72], [43, 59, 62, 65, 69], [48, 60, 64, 67, 71], [45, 60, 64, 67, 69]],
      step(i, t) {
        const bar = Math.floor(i / 8) % 4, s = i % 8, c = this.chords[bar];
        if (s === 0) { c.slice(1).forEach(m => note(N(m), t, 3.2, { type: 'triangle', gain: .022, attack: .05, bus: musicBus, filter: 1100 })); note(N(c[0]), t, 1.4, { gain: .07, bus: musicBus, filter: 300, wet: 0 }); }
        if (s === 4) note(N(c[0] + 7), t, .8, { gain: .05, bus: musicBus, filter: 300, wet: 0 });
        if (s === 0 || s === 5) note(110, t, .25, { glide: 45, gain: .09, bus: musicBus, wet: 0 });
        if (s % 2 === 1) noise(t, .05, { ftype: 'highpass', from: 7000, gain: .012, attack: .005, bus: musicBus, q: .5 });
        if (s === 6 && Math.random() < .4) piano(N(c[3] + 12), t, 1, .025, musicBus);
      }
    }
  };
  let music = { timer: null, track: null, step: 0, next: 0 };
  function startMusic() {
    if (!prefs.music || !ensureCtx()) return;
    const tr = TRACKS[prefs.musicTrack] || TRACKS.piano;
    if (music.timer && music.track === tr) return;
    stopMusic();
    music.track = tr; music.step = 0; music.next = ctx.currentTime + 0.15;
    if (tr.start) tr.start();
    music.timer = setInterval(() => {
      if (!ctx) return;
      while (music.next < ctx.currentTime + 0.6) { try { tr.step(music.step, music.next); } catch (e) { } music.step++; music.next += tr.stepDur; }
    }, 120);
  }
  function stopMusic() {
    if (music.timer) clearInterval(music.timer);
    if (music.track && music.track.stop) music.track.stop();
    music = { timer: null, track: null, step: 0, next: 0 };
  }
  function duck(on) {
    if (!musicBus || !ctx) return;
    const v = prefs.musicVolume * (on ? 0.35 : 1);
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(v, ctx.currentTime, 0.25);
  }

  /* ================= Narração =================
     A fala humanizada fica em voice.js (vozes neurais + aparelho).
     Aqui só repassamos, mantendo a mesma API usada pelo jogo. */
  function speak(text, force = false) { if (typeof Voice !== 'undefined') return Voice.speak(text, { force }); }
  function repeat() { if (typeof Voice !== 'undefined') return Voice.repeat(); }
  function stopSpeech() { if (typeof Voice !== 'undefined') Voice.stop(); }
  function hasSpeech() { return 'speechSynthesis' in window || (typeof Voice !== 'undefined' && Voice.status() !== 'device'); }
  const voices = () => (typeof Voice !== 'undefined' ? Voice.deviceVoices() : []);
  const currentVoice = () => (typeof Voice !== 'undefined' ? Voice.deviceVoice() : null);
  document.addEventListener('DOMContentLoaded', () => { if (typeof Voice !== 'undefined') Voice.onSpeaking(on => { speaking = on; duck(on); }); });

  /* ================= Sons do módulo sensorial (suaves, sem picos) ================= */
  const TONES = {
    chuva: t => { noise(t, 2.6, { ftype: 'lowpass', from: 1800, gain: .05, attack: .6, q: .3 }); for (let i = 0; i < 14; i++) note(1800 + Math.random() * 1600, t + .2 + Math.random() * 2.2, .05, { gain: .012, type: 'sine' }); },
    sino: t => { bell(N(76), t, 2.2, .07); bell(N(83), t + .7, 2.2, .05); },
    tambor: t => { [0, .45, .9, 1.15].forEach(d => note(110, t + d, .35, { gain: .14, glide: 55, type: 'sine', attack: .005, release: .3 })); },
    passaro: t => { [0, .3, .55, 1.1, 1.35].forEach(d => note(2600 + Math.random() * 600, t + d, .12, { gain: .04, glide: 3400, type: 'sine', attack: .01 })); },
    coracao: t => { [0, .8, 1.6].forEach(d => { note(62, t + d, .16, { gain: .2, type: 'sine', attack: .01, release: .14 }); note(56, t + d + .22, .14, { gain: .14, type: 'sine', attack: .01, release: .12 }); }); },
    vento: t => noise(t, 2.6, { ftype: 'bandpass', from: 300, to: 1200, gain: .06, attack: 1, q: .7 }),
    campainha: t => { bell(N(79), t, 1.4, .07); bell(N(74), t + .55, 1.6, .07); },
    pop: t => note(N(84), t, .08, { gain: .05, glide: N(91), type: 'sine' })
  };
  function tone(name) { ensureCtx(); if (!ctx || !TONES[name]) return; TONES[name](ctx.currentTime + .05); }

  /* Ambiente contínuo do Espaço de Tranquilidade (chuva, mar, vento, silêncio) */
  let amb = null;
  function ambient(type, vol = 0.5) {
    ensureCtx(); stopAmbient(); if (!ctx || !type || type === 'silencio') return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); const g = ctx.createGain(); g.gain.value = 0.0001;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    if (type === 'chuva') { f.type = 'lowpass'; f.frequency.value = 1400; lfo.frequency.value = .2; lg.gain.value = 200; }
    else if (type === 'mar') { f.type = 'lowpass'; f.frequency.value = 600; lfo.frequency.value = .09; lg.gain.value = 420; }
    else { f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .6; lfo.frequency.value = .06; lg.gain.value = 260; }
    lfo.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); g.connect(master);
    const target = 0.02 + vol * 0.1;
    g.gain.exponentialRampToValueAtTime(target, ctx.currentTime + 2.5);   // entra devagar, sem susto
    s.start(); lfo.start();
    amb = { s, lfo, g, setVol: v => g.gain.setTargetAtTime(0.02 + v * 0.1, ctx.currentTime, .4) };
  }
  function stopAmbient() {
    if (!amb || !ctx) return; const a = amb; amb = null;
    a.g.gain.setTargetAtTime(0.0001, ctx.currentTime, .5);
    setTimeout(() => { try { a.s.stop(); a.lfo.stop(); } catch (e) { } }, 1800);
  }

  /* ================= Preferências ================= */
  function setPrefs(p) {
    const old = prefs;
    prefs = Object.assign({}, prefs, p || {});
    if (ctx) { master.gain.value = prefs.volume; duck(speaking); }
    if (!prefs.music) stopMusic();
    else if (ctx && (old.musicTrack !== prefs.musicTrack || !music.timer)) { stopMusic(); startMusic(); }
    if (typeof Voice !== 'undefined') Voice.setPrefs(prefs);
  }

  // Navegadores só liberam o som após o primeiro toque
  document.addEventListener('pointerdown', () => { ensureCtx(); startMusic(); }, { once: true });

  return {
    setPrefs, stopMusic, resumeMusic: () => setPrefs({}), sfx, emotion, tone, ambient, stopAmbient, ambientVolume: v => amb && amb.setVol(v), speak, repeat, stopSpeech, hasSpeech, voices, currentVoice,
    setLast: t => { if (typeof Voice !== 'undefined') Voice.setLast(t); }, TRACKS: Object.fromEntries(Object.entries(TRACKS).map(([k, v]) => [k, v.name])),
    previewTrack(k) { prefs.musicTrack = k; prefs.music = true; stopMusic(); startMusic(); }
  };
})();

;
/* ===== js/midia/voice.js ===== */
/* =========================================================
   voice.js — motor de narração humanizada
   ---------------------------------------------------------
   1) Vozes NEURAIS online (quando há internet e o responsável
      configurou um serviço): Azure, Google Cloud, OpenAI ou
      ElevenLabs. Cada frase sintetizada fica guardada em cache
      no aparelho → repetições e uso offline sem custo.
   2) Alternativa OFFLINE: a melhor voz do aparelho, escolhida
      por avaliação de qualidade (Natural/Neural/Melhorada).
   • Fala frase a frase, com pausas para a criança processar.
   • Ritmo, tom e estilo mudam conforme a faixa etária.
   • speak() devolve uma Promise → sincroniza com animações.
   ========================================================= */
'use strict';

const Voice = (() => {
  /* ---------- Estilo por faixa etária ---------- */
  const BANDS = {
    bebe: { label: '1 a 4 anos', rate: 0.86, pitch: 1.0, pause: 280, cloudRate: -14, cloudPitch: 4, stability: 0.55, style: 0.35,
      instr: 'Fale em português do Brasil, como uma educadora de educação infantil muito carinhosa. Voz suave, acolhedora e sorridente. Fale devagar, com frases curtas, pausas tranquilas e entonação delicada, sem exageros.' },
    crianca: { label: '5 a 8 anos', rate: 0.9, pitch: 1.0, pause: 220, cloudRate: -6, cloudPitch: 3, stability: 0.45, style: 0.45,
      instr: 'Fale em português do Brasil, como uma educadora alegre contando uma história para crianças. Voz animada, calorosa e divertida, com entonação estimulante nas perguntas, ritmo moderado e pausas naturais.' },
    pre: { label: '9 a 12 anos', rate: 0.93, pitch: 1.0, pause: 180, cloudRate: -3, cloudPitch: 1, stability: 0.5, style: 0.25,
      instr: 'Fale em português do Brasil de forma natural e descontraída, como uma professora próxima dos alunos. Tom amigável e claro, sem infantilizar, ritmo moderado.' },
    teen: { label: '13 a 17 anos', rate: 0.95, pitch: 0.98, pause: 160, cloudRate: 0, cloudPitch: 0, stability: 0.6, style: 0.15,
      instr: 'Fale em português do Brasil com voz madura, calma e respeitosa, como uma mentora conversando com um adolescente. Natural, sem infantilizar e sem exageros.' }
  };
  const bandForAge = age => age <= 4 ? 'bebe' : age <= 8 ? 'crianca' : age <= 12 ? 'pre' : 'teen';

  /* ---------- Serviços neurais ---------- */
  const PROVIDERS = {
    device: { name: 'Voz do aparelho (offline)' },
    azure: {
      name: 'Microsoft Azure — vozes neurais', voices: ['pt-BR-FranciscaNeural', 'pt-BR-ThalitaMultilingualNeural', 'pt-BR-BrendaNeural', 'pt-BR-LeticiaNeural', 'pt-BR-ManuelaNeural', 'pt-BR-AntonioNeural'],
      fields: [['key', 'Chave (Speech key)'], ['region', 'Região (ex.: brazilsouth)']]
    },
    google: {
      name: 'Google Cloud — Neural2/WaveNet', voices: ['pt-BR-Neural2-C', 'pt-BR-Neural2-A', 'pt-BR-Wavenet-C', 'pt-BR-Neural2-B'],
      fields: [['key', 'Chave de API']]
    },
    openai: {
      name: 'OpenAI — gpt-4o-mini-tts (estilo por idade)', voices: ['coral', 'nova', 'shimmer', 'sage', 'ballad', 'alloy'],
      fields: [['key', 'Chave de API']]
    },
    elevenlabs: {
      name: 'ElevenLabs — Multilingual v2', voices: ['EXAVITQu4vr4xnSDxMaL'],
      fields: [['key', 'Chave de API'], ['voiceId', 'ID da voz (opcional)']]
    }
  };

  let cfg = { provider: 'device', azure: {}, google: {}, openai: {}, elevenlabs: {}, voice: '', protectName: true };
  let prefs = { narration: true, volume: 0.6, speechRate: 0.9, pitch: 1.05, voiceName: '' };
  let band = 'crianca';
  let token = 0, current = null, lastText = '', cloudFailedAt = 0, status = 'device';
  const listeners = new Set();

  /* ---------- Cache de áudio (banco separado, não altera o banco do jogo) ---------- */
  const Cache = (() => {
    let dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(res => {
        try {
          const r = indexedDB.open('desenvolvendo-habilidades-voz' + (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.dbSuffix ? window.CONEXOES_ENV.dbSuffix : ''), 1);
          r.onupgradeneeded = () => r.result.createObjectStore('clips');
          r.onsuccess = () => res(r.result); r.onerror = () => res(null);
        } catch (e) { res(null); }
      });
      return dbp;
    }
    async function get(k) { const d = await open(); if (!d) return null; return new Promise(res => { const q = d.transaction('clips').objectStore('clips').get(k); q.onsuccess = () => res(q.result ? q.result.blob : null); q.onerror = () => res(null); }); }
    async function put(k, blob) { const d = await open(); if (!d) return; try { d.transaction('clips', 'readwrite').objectStore('clips').put({ blob, ts: Date.now() }, k); } catch (e) { } }
    async function clear() { const d = await open(); if (!d) return; return new Promise(res => { const q = d.transaction('clips', 'readwrite').objectStore('clips').clear(); q.onsuccess = q.onerror = () => res(); }); }
    async function count() { const d = await open(); if (!d) return 0; return new Promise(res => { const q = d.transaction('clips').objectStore('clips').count(); q.onsuccess = () => res(q.result); q.onerror = () => res(0); }); }
    return { get, put, clear, count };
  })();
  function hashKey(s) { let h1 = 0x811c9dc5, h2 = 0; for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0; h2 = (h2 * 31 + s.charCodeAt(i)) >>> 0; } return h1.toString(36) + h2.toString(36) + s.length; }

  /* ---------- Texto ---------- */
  /* Lê símbolos como uma pessoa leria */
  const ORD = { 1: 'primeira', 2: 'segunda', 3: 'terceira', 4: 'quarta', 5: 'quinta', 6: 'sexta', 7: 'sétima', 8: 'oitava', 9: 'nona', 10: 'décima' };
  const ORDM = { 1: 'primeiro', 2: 'segundo', 3: 'terceiro', 4: 'quarto', 5: 'quinto', 6: 'sexto', 7: 'sétimo', 8: 'oitavo', 9: 'nono', 10: 'décimo' };
  function humanize(t) {
    return t
      .replace(/R\$\s?(\d+),(\d{2})/g, (m, r, c) => `${r} ${r === '1' ? 'real' : 'reais'} e ${+c} centavos`)
      .replace(/R\$\s?(\d+)/g, (m, r) => `${r} ${r === '1' ? 'real' : 'reais'}`)
      .replace(/(\d+)\s?%/g, '$1 por cento')
      .replace(/\b(\d{1,2})ª/g, (m, n) => ORD[n] || m).replace(/\b(\d{1,2})º/g, (m, n) => ORDM[n] || m)
      .replace(/(\d+)\s?km\/h/gi, '$1 quilômetros por hora')
      .replace(/\bnº\s?/gi, 'número ').replace(/\bvs\.?\s/gi, 'ou ')
      .replace(/\.{3}|…/g, ', ').replace(/([!?])\1+/g, '$1').replace(/\s+[–—-]\s+/g, ', ')
      .replace(/(\p{L})\s*\/\s*(\p{L})/gu, '$1 ou $2');
  }
  function clean(text) {
    return humanize(String(text))
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '')
      .replace(/\((a|as|os|o)\)/g, '').replace(/["“”«»]/g, '').replace(/\s*[➜→]\s*/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  /** Voz do aparelho: junta frases em trechos maiores (até ~220 letras) para a entonação fluir
      como numa fala de verdade, em vez de recomeçar a cada frase. */
  function chunks(text) {
    const out = []; let cur = '';
    sentences(text).forEach(sn => { if (cur && (cur + ' ' + sn).length > 220) { out.push(cur); cur = sn; } else cur = cur ? cur + ' ' + sn : sn; });
    if (cur) out.push(cur);
    return out;
  }
  function sentences(text) {
    const parts = clean(text).split(/(?<=[.!?…])\s+/).filter(s => /[\p{L}\p{N}]/u.test(s));
    const out = [];
    parts.forEach(p => { if (p.length > 180) out.push(...p.split(/(?<=[,;:])\s+/)); else out.push(p); });
    return out;
  }
  const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ---------- Avaliação das vozes do aparelho ---------- */
  const FEMALE = /francisca|thalita|luciana|fernanda|raquel|vit[oó]ria|camila|maria|leila|joana|yara|brenda|giovanna|elza|manuela|let[ií]cia|helena|female|feminin/i;
  function quality(v) {
    const n = (v && v.name) || '';
    if (/natural|neural/i.test(n)) return 3;
    if (/enhanced|melhorad|premium|aprimorad|siri/i.test(n)) return 3;
    if (/x-[a-z]{3}-network/i.test(n)) return 3;                       // vozes de rede do Google no Android
    if (/google|online|wavenet|luciana|felipe|x-[a-z]{3}-local/i.test(n)) return 2;
    if (/compact|espeak|eloquence|mbrola|desktop/i.test(n)) return 0;
    return 1;
  }
  function score(v) {
    if (!/^pt/i.test(v.lang)) return -100;
    return quality(v) * 20 + (/pt[-_]BR/i.test(v.lang) ? 15 : 0) + (FEMALE.test(v.name) ? 5 : 0) + (v.localService ? 1 : 0);
  }
  function deviceVoices() {
    if (!('speechSynthesis' in window)) return [];
    return speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang)).sort((a, b) => score(b) - score(a));
  }
  function deviceVoice() { const vs = deviceVoices(); return (prefs.voiceName && vs.find(v => v.name === prefs.voiceName)) || vs[0] || null; }
  if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices()); }

  /* ---------- Síntese neural ---------- */
  const userRate = () => (prefs.speechRate || 0.9) / 0.9;          // 0.89 lenta · 1 normal · 1.11 rápida
  const userPitch = () => (prefs.pitch || 1.05) - 1.05;
  function cloudReady() {
    const p = cfg.provider, c = cfg[p] || {};
    if (p === 'device' || !c.key) return false;
    if (p === 'azure' && !c.region) return false;
    if (!navigator.onLine) return false;
    return true;
  }
  function voiceId() { const p = PROVIDERS[cfg.provider]; return (cfg.provider === 'elevenlabs' && cfg.elevenlabs.voiceId) || cfg.voice || (p.voices && p.voices[0]); }

  async function synth(text, b) {
    const p = cfg.provider, c = cfg[p], st = BANDS[b], v = voiceId();
    const rate = Math.round(st.cloudRate + (userRate() - 1) * 60), pitch = st.cloudPitch + Math.round(userPitch() * 40);
    const key = hashKey([p, v, b, rate, pitch, text].join('|'));
    const hit = await Cache.get(key);
    if (hit) return hit;
    let blob;
    if (p === 'azure') {
      const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR"><voice name="${v}"><prosody rate="${rate}%" pitch="${pitch >= 0 ? '+' : ''}${pitch}%">${xml(text)}</prosody></voice></speak>`;
      const r = await fetch(`https://${encodeURIComponent(c.region.trim())}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': c.key.trim(), 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3' }, body: ssml
      });
      if (!r.ok) throw new Error('Azure ' + r.status);
      blob = await r.blob();
    } else if (p === 'google') {
      const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(c.key.trim())}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: { text }, voice: { languageCode: 'pt-BR', name: v }, audioConfig: { audioEncoding: 'MP3', speakingRate: Math.max(0.5, 1 + rate / 100), pitch: pitch * 0.25 } })
      });
      if (!r.ok) throw new Error('Google ' + r.status);
      const j = await r.json();
      const bin = atob(j.audioContent); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      blob = new Blob([u8], { type: 'audio/mpeg' });
    } else if (p === 'openai') {
      const r = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST', headers: { Authorization: 'Bearer ' + c.key.trim(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: v, input: text, response_format: 'mp3', instructions: st.instr + (userRate() < 0.95 ? ' Fale um pouco mais devagar.' : userRate() > 1.05 ? ' Fale um pouco mais rápido.' : '') })
      });
      if (!r.ok) throw new Error('OpenAI ' + r.status);
      blob = await r.blob();
    } else if (p === 'elevenlabs') {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(v)}?output_format=mp3_44100_128`, {
        method: 'POST', headers: { 'xi-api-key': c.key.trim(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', language_code: 'pt', voice_settings: { stability: st.stability, similarity_boost: 0.8, style: st.style, use_speaker_boost: true, speed: Math.max(0.7, Math.min(1.2, (1 + st.cloudRate / 100) * userRate())) } })
      });
      if (!r.ok) throw new Error('ElevenLabs ' + r.status);
      blob = await r.blob();
    }
    if (!blob || !blob.size) throw new Error('áudio vazio');
    Cache.put(key, blob);
    return blob;
  }

  /* ---------- Reprodução ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function playBlob(blob, tk) {
    return new Promise(resolve => {
      const url = URL.createObjectURL(blob);
      const a = new window.Audio(url);
      a.volume = Math.min(1, 0.45 + prefs.volume * 0.55);
      current = { stop: () => { try { a.pause(); } catch (e) { } URL.revokeObjectURL(url); resolve(); } };
      a.onended = a.onerror = () => { URL.revokeObjectURL(url); resolve(); };
      a.play().catch(() => resolve());
    });
  }
  function speakDevice(text, b, tk) {
    return new Promise(resolve => {
      if (!('speechSynthesis' in window)) return resolve();
      const u = new SpeechSynthesisUtterance(text), v = deviceVoice(), st = BANDS[b];
      u.lang = v ? v.lang : 'pt-BR'; if (v) u.voice = v;
      u.rate = Math.max(0.5, Math.min(1.4, st.rate * userRate() * (quality(v || {}) >= 3 ? 1 : 0.96)));
      u.pitch = Math.max(0.6, Math.min(1.6, st.pitch + userPitch()));
      u.volume = Math.min(1, 0.55 + prefs.volume * 0.45);
      let done = false; const fin = () => { if (!done) { done = true; resolve(); } };
      u.onend = u.onerror = fin;
      // segurança: alguns navegadores não disparam onend
      setTimeout(fin, 1500 + text.length * 110 / u.rate);
      current = { stop: () => { try { speechSynthesis.cancel(); } catch (e) { } fin(); } };
      speechSynthesis.speak(u);
    });
  }

  /**
   * Fala um texto (frase a frase, com pausas). Devolve Promise resolvida ao terminar.
   * opts: { force (mesmo com narração desligada), band, pauseScale }
   */
  async function speak(text, opts = {}) {
    if (!text) return;
    if (typeof Gender !== 'undefined') text = Gender.t(text);
    lastText = text;
    stop();
    if ((!prefs.narration && !opts.force) || prefs.volume <= 0) return;
    const tk = ++token, b = opts.band || band;
    const useCloud = cloudReady() && Date.now() - cloudFailedAt > 60000;
    const list = useCloud ? sentences(text) : chunks(text);
    if (!list.length) return;
    emit(true);
    // pré-busca das frases em paralelo (voz neural)
    const jobs = useCloud ? list.map(s => synth(s, b).catch(err => { console.warn('Voz neural indisponível:', err.message); cloudFailedAt = Date.now(); status = 'fallback'; return null; })) : [];
    status = useCloud ? 'cloud' : 'device';
    try {
      for (let i = 0; i < list.length; i++) {
        if (tk !== token) return;
        const blob = useCloud ? await jobs[i] : null;
        if (tk !== token) return;
        if (blob) await playBlob(blob, tk); else await speakDevice(list[i], b, tk);
        if (tk !== token) return;
        if (i < list.length - 1) await sleep(BANDS[b].pause * (opts.pauseScale || 1) / Math.max(0.8, userRate()));
      }
    } finally { if (tk === token) { current = null; emit(false); } }
  }
  /** Fala com entonação definida (atividade "emoção pela voz"). Usa a voz do aparelho. */
  function speakStyled(text, o = {}) {
    stop();
    return new Promise(resolve => {
      if (!('speechSynthesis' in window) || prefs.volume <= 0) return resolve(false);
      const u = new SpeechSynthesisUtterance(text), v = deviceVoice();
      u.lang = v ? v.lang : 'pt-BR'; if (v) u.voice = v;
      u.rate = Math.max(0.5, Math.min(1.6, o.rate || 1)); u.pitch = Math.max(0.3, Math.min(2, o.pitch || 1));
      u.volume = Math.min(1, 0.55 + prefs.volume * 0.45);
      let done = false; const fin = () => { if (!done) { done = true; emit(false); resolve(true); } };
      u.onend = u.onerror = fin; setTimeout(fin, 2000 + text.length * 120);
      current = { stop: () => { try { speechSynthesis.cancel(); } catch (e) { } fin(); } };
      emit(true); speechSynthesis.speak(u);
    });
  }
  function stop() { token++; if (current) { const c = current; current = null; c.stop(); } try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { } emit(false); }
  function repeat() { return speak(lastText, { force: true }); }
  function emit(on) { listeners.forEach(f => { try { f(on); } catch (e) { } }); }

  /* ---------- Configuração ---------- */
  async function loadConfig() {
    try { const c = await DB.settings.get('voiceConfig'); if (c) cfg = Object.assign(cfg, c); } catch (e) { }
  }
  async function saveConfig(c) { cfg = Object.assign(cfg, c); try { await DB.settings.set('voiceConfig', cfg); } catch (e) { U.toast('Não foi possível salvar a configuração de voz.', 'err'); } }

  /** Testa o serviço neural configurado (sem usar cache). */
  async function test(c) {
    const old = cfg; cfg = Object.assign({}, cfg, c);
    try {
      if (!cloudReady()) throw new Error(navigator.onLine ? 'Preencha a chave (e a região, no Azure).' : 'Sem conexão com a internet.');
      const blob = await synth('Olá! Que bom ter você aqui. Vamos aprender juntos?' + ' ', band);
      await playBlob(blob, ++token);
      return { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
    finally { cfg = old; }
  }

  /** Dica de como conseguir uma voz mais natural neste aparelho */
  function upgradeTip() {
    const ua = navigator.userAgent || '';
    if (/android/i.test(ua)) return 'No Android: Configurações › Acessibilidade › Saída de texto para fala › Mecanismo do Google › Instalar dados de voz › Português (Brasil) › escolha uma voz e baixe. Depois reabra o jogo.';
    if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && 'ontouchend' in document)) return 'No iPhone/iPad: Ajustes › Acessibilidade › Conteúdo Falado › Vozes › Português (Brasil) › baixe a Luciana (Melhorada) ou (Premium). Depois escolha essa voz aqui.';
    if (/mac os/i.test(ua)) return 'No Mac: Ajustes do Sistema › Acessibilidade › Conteúdo Falado › Voz do Sistema › Gerenciar Vozes › Português (Brasil) › baixe a Luciana (Melhorada).';
    if (/windows/i.test(ua) && !/edg\//i.test(ua)) return 'No Windows: abra o jogo no navegador Microsoft Edge, que traz as vozes naturais Francisca e Antônio de graça.';
    return 'O responsável também pode ativar uma voz neural online na Área dos responsáveis › Voz.';
  }

  return { speakStyled, upgradeTip,
    speak, stop, repeat, BANDS, PROVIDERS, bandForAge, deviceVoices, deviceVoice, quality,
    setPrefs(p) { prefs = Object.assign({}, prefs, p || {}); if (!prefs.narration) stop(); },
    setBand(b) { if (BANDS[b]) band = b; }, band: () => band,
    config: () => JSON.parse(JSON.stringify(cfg)), loadConfig, saveConfig, test,
    clearCache: () => Cache.clear(), cacheCount: () => Cache.count(),
    status: () => (cloudReady() ? (Date.now() - cloudFailedAt > 60000 ? 'cloud' : 'fallback') : 'device'),
    canSayName: () => !(cfg.protectName && cloudReady()),
    onSpeaking: f => listeners.add(f), setLast: t => { lastText = t; }
  };
})();

;
/* ===== js/nucleo/icons.js ===== */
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

;
/* ===== js/visual/scenes.js ===== */
/* =========================================================
   scenes.js — BIBLIOTECA DE CENÁRIOS 3D
   Cada cenário fica em assets/scenarios/<pasta>/<pasta>.webp
   (1672 × 941, 16:9) e <pasta>-960.webp (versão leve).
   Scenes.pick() escolhe o cenário de cada atividade, história
   ou situação pelo CONTEXTO (lugar informado + o que a frase
   descreve). Quando nenhum cenário combina, o jogo continua
   usando o desenho neutro de sempre — nunca um cenário errado.

   ATIVIDADES NOVAS podem informar diretamente:
     { setting: 'classroom', place: 'escola', prompt: '…',
       char: 'teo', chars: ['bia'], options: [...], ... }
   NOVOS CENÁRIOS: Scenes.register({ id, name, folder, ready: true, ... })
   ========================================================= */
'use strict';

const Scenes = (() => {
  const DIR = 'assets/scenarios/';
  const V = 10;  // 10: quarto (bedroom) também com o novo quarto gamer (dez/2026)
  /* id: pasta · name · ready (imagem oficial disponível) · focus (ponto da imagem que fica visível em telas estreitas) */
  const LIB = {
    classroom: { name: 'Escola e sala de aula', ready: true, focus: '50% 60%' },
    home: { name: 'Casa e ambiente familiar', ready: true, focus: '45% 60%' },
    playground: { name: 'Parquinho e recreação', ready: true, focus: '50% 60%' },
    supermarket: { name: 'Supermercado e lojas', ready: true, focus: '40% 55%' },
    street: { name: 'Rua e trânsito', ready: true, focus: '55% 55%' },
    park: { name: 'Parque e natureza', ready: true, focus: '50% 55%' },
    restaurant: { name: 'Restaurante e lanchonete', ready: true, focus: '55% 55%' },
    clinic: { name: 'Consultório e saúde', ready: true, focus: '40% 55%' },
    'public-transport': { name: 'Transporte público', ready: true, focus: '45% 55%' },
    sports: { name: 'Esportes e atividades coletivas', ready: true, focus: '55% 55%' },
    party: { name: 'Festa de aniversário', ready: true, focus: '55% 60%' },
    bedroom: { name: 'Quarto', ready: true, focus: '45% 60%' },
    workplace: { name: 'Trabalho e estágio', ready: true, focus: '50% 60%' },
    'digital-world': { name: 'Ambiente digital e internet', ready: true, focus: '40% 50%' },
    'emotional-regulation': { name: 'Espaço de regulação emocional', ready: true, focus: '50% 55%' }
  };

  /* Lugares que o jogo já usa → cenário */
  const PLACE = { casa: 'home', escola: 'classroom', parque: 'playground', supermercado: 'supermarket', restaurante: 'restaurant', consultorio: 'clinic', transporte: 'public-transport', festa: 'party' };
  // 'estudio' é o fundo padrão: entrevista e trabalho são reconhecidos pelo texto (cenário 'workplace')

  /* Palavras inteiras, inclusive com acento (ônibus, amanhã) */
  const W = (...words) => new RegExp(`(?<![\\p{L}\\d])(?:${words.join('|')})(?![\\p{L}\\d])`, 'iu');
  /* Contexto forte: quando a situação descreve claramente outro ambiente, ele vence o lugar informado */
  const STRONG = [
    ['street', W('atravess\\p{L}*', 'sem[aá]foro', 'sinal de pedestre', 'faixa de pedestre', 'cal[cç]ada', 'tr[aâ]nsito', 'na rua', 'a rua')],
    ['digital-world', W('internet', 'online', 'link', 'senha', 'redes? sociais', 'grupo de mensagens', 'grupo da turma', 'mensage(?:m|ns)', 'pix', 'minhas fotos', 'endere[cç]o e fotos', 'tablet', 'celular', 'computador', 'cyberbullying')],
    ['public-transport', W('[oô]nibus', 'metr[oô]', 'ponto de [oô]nibus', 'assento preferencial', 'transporte p[uú]blico', 'em qual ponto descer')],
    ['playground', W('escorregador', 'balan[cç]o', 'gira-gira', 'amarelinha', 'parquinho', 'castelo de areia')],
    ['park', W('piquenique', 'lago', 'trilha', 'patos', 'ciclovia', 'no parque')],
    ['clinic', W('m[eé]dic[oa]s?', 'consulta', 'dentista', 'vacina', 'estetosc[oó]pio', 'ambul[aâ]ncia', 'emerg[eê]ncia m[eé]dica', 'dod[oó]i', 'joelho est[aá] doendo', 'se machucou')],
    ['restaurant', W('restaurante', 'lanchonete', 'gar[cç]om', 'card[aá]pio', 'lanche de R\\$', 'lanche custa')],
    ['supermarket', W('supermercado', 'mercado', 'fila do caixa', 'corredor', 'comprar leite', 'frutas que vamos comprar', 'dinheiro contado')],
    ['workplace', W('est[aá]gio', 'entrevista', 'emprego', 'chefe', 'escrit[oó]rio', 'colegas? de trabalho', 'no trabalho(?! em grupo)', 'ambiente de trabalho', 'supervisor[a]?', 'expediente', 'curr[ií]culo')],
    ['bedroom', W('quarto', 'hora de dormir', 'na cama', 'dormir', 'acordar', 'pijama', 'pesadelo')],
    ['sports', W('jogando bola', 'jogar bola', 'futebol', 'basquete', 'v[oô]lei', 'corrida', 'treino d[eo]', 'quadra', 'campeonato')]
  ];
  /* Contexto de autorregulação (pausa, barulho, conforto sensorial) */
  const CALM = W('pausa', 'barulh\\p{L}*', 'respir\\p{L}*', 'se acalmar', 'confort[aá]vel', '[aà] vontade', 'macia', '[aá]spera', 'lisa');
  /* Contexto fraco: só decide quando nenhum lugar foi informado */
  const WEAK = [
    ['home', W('chegou da escola', 'antes da escola', 'em casa', 'depois do caf[eé]', 'caf[eé] da manh[aã]', 'banho', 'escovar', 'arrumar o quarto', 'sandu[ií]che', 'se vestir', 'vaso', 'pote de biscoitos', 'ao telefone', 'roupa preferida', 'jantar', 'prova amanh[aã]', 'arrumar o quarto')],
    ['classroom', W('professora?', 'aula', 'colegas?', 'turma', 'recreio', 'escola', 'caderno', 'l[aá]pis', 'trabalho em grupo', 'matem[aá]tica')]
  ];

  const bandOfAge = a => (a <= 3 ? 'a' : a <= 6 ? 'b' : a <= 11 ? 'c' : 'd');
  const curBand = () => { const p = typeof App !== 'undefined' ? App.profile : null; return bandOfAge(p ? (p.visualAge || p.age || 6) : 6); };
  const ok = id => (id && LIB[id] && LIB[id].ready ? id : null);

  /** Escolhe o cenário. ctx: { setting, place, text, band } → id do cenário ou null (desenho neutro) */
  function pick(ctx = {}) {
    const band = ctx.band || curBand();
    if (ctx.setting) return ok(ctx.setting);
    const text = String(ctx.text || '').replace(/\{([^{}|]*)\|[^{}|]*\}/g, '$1');
    for (const [id, rx] of STRONG) if (rx.test(text)) return ok(id);
    if (ctx.place && PLACE[ctx.place]) return ok(ctx.place === 'parque' && band === 'd' ? 'park' : PLACE[ctx.place]);
    if (ctx.place && !PLACE[ctx.place] && ctx.place !== 'estudio') return null;   // festa e outros lugares com desenho próprio
    if (CALM.test(text)) return ok('emotional-regulation');
    for (const [id, rx] of WEAK) if (rx.test(text)) return ok(id);
    return null;
  }

  const file = (id, small) => `${DIR}${id}/${id}${small ? '-960' : ''}.webp?v=${V}`;
  /** Imagem do cenário (ocupa todo o quadro, sem distorcer) */
  function img(id, opts = {}) {
    const s = LIB[id]; if (!s || !s.ready) return '';
    const band = opts.band || curBand();
    return `<img class="scenery scene-photo sc-${band}" src="${file(id, true)}" srcset="${file(id, true)} 960w, ${file(id)} 1672w" sizes="(min-width: 1000px) 640px, 100vw" alt="" decoding="async" draggable="false" style="object-position:${s.focus}" data-scene="${id}">`;
  }
  /** Cadastra um cenário novo sem mexer nas telas */
  function register(def) { LIB[def.id] = Object.assign({ name: def.id, ready: true, focus: '50% 55%' }, def); if (def.place) PLACE[def.place] = def.id; return LIB[def.id]; }

  return { LIB, PLACE, pick, img, file, register, bandOfAge, list: () => Object.entries(LIB).map(([id, s]) => Object.assign({ id }, s)) };
})();

;
/* ===== js/visual/scenery.js ===== */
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

;
/* ===== js/visual/chars.js ===== */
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

;
/* ===== js/visual/avatar.js ===== */
/* =========================================================
   avatar.js — personagens em SVG (avatar do jogador e
   personagens das atividades) com expressões faciais.
   ========================================================= */
'use strict';

const Avatar = (() => {
  /* ---------- Catálogo de opções ---------- */
  const SKIN = [
    { id: 's1', label: 'Tom 1', value: '#fde0c8' }, { id: 's2', label: 'Tom 2', value: '#f1c39f' },
    { id: 's3', label: 'Tom 3', value: '#d9a07a' }, { id: 's4', label: 'Tom 4', value: '#b97a52' },
    { id: 's5', label: 'Tom 5', value: '#8d5634' }, { id: 's6', label: 'Tom 6', value: '#5e3820' }
  ];
  const HAIR_STYLE = [
    { id: 'curto', label: 'Curto' }, { id: 'longo', label: 'Longo' }, { id: 'cacheado', label: 'Cacheado' },
    { id: 'crespo', label: 'Crespo volumoso' }, { id: 'coque', label: 'Coque' }, { id: 'rabo', label: 'Rabo de cavalo' },
    { id: 'trancas', label: 'Tranças' }, { id: 'raspado', label: 'Raspado' }
  ];
  const HAIR_COLOR = [
    { id: 'preto', label: 'Preto', value: '#2a221d' }, { id: 'castanho-esc', label: 'Castanho escuro', value: '#4b3021' },
    { id: 'castanho', label: 'Castanho', value: '#7a4a2a' }, { id: 'loiro', label: 'Loiro', value: '#e2b65c' },
    { id: 'ruivo', label: 'Ruivo', value: '#c4572c' }, { id: 'grisalho', label: 'Grisalho', value: '#a9a9a9' },
    { id: 'azul', label: 'Azul', value: '#4b7bd6', unlockAt: 4 }, { id: 'roxo', label: 'Roxo', value: '#8b5cc4', unlockAt: 8 }
  ];
  const EYES = [{ id: 'redondo', label: 'Redondos' }, { id: 'amendoado', label: 'Amendoados' }, { id: 'grande', label: 'Grandes' }];
  const EYE_COLOR = [
    { id: 'castanho', label: 'Castanhos', value: '#6b4226' }, { id: 'preto', label: 'Pretos', value: '#2b2018' },
    { id: 'verde', label: 'Verdes', value: '#4f8a4b' }, { id: 'azul', label: 'Azuis', value: '#4b86c9' }, { id: 'mel', label: 'Mel', value: '#b07d2b' }
  ];
  const CLOTHES = [
    { id: 'camiseta', label: 'Camiseta' }, { id: 'moletom', label: 'Moletom' }, { id: 'listrada', label: 'Listrada' },
    { id: 'vestido', label: 'Vestido' }, { id: 'jaqueta', label: 'Jaqueta', unlockAt: 6 }
  ];
  const CLOTHES_COLOR = [
    { id: 'azul', label: 'Azul', value: '#5b7cfa' }, { id: 'verde', label: 'Verde', value: '#3fa57a' },
    { id: 'amarelo', label: 'Amarelo', value: '#f2b84b' }, { id: 'coral', label: 'Coral', value: '#ef7f6a' },
    { id: 'lilas', label: 'Lilás', value: '#a07ad9' }, { id: 'cinza', label: 'Cinza', value: '#7d8799' }, { id: 'marinho', label: 'Marinho', value: '#2f3e6b' }
  ];
  const ACCESSORY = [
    { id: 'nenhum', label: 'Nenhum' }, { id: 'oculos', label: 'Óculos' }, { id: 'fones', label: 'Fones' },
    { id: 'bone', label: 'Boné' }, { id: 'laco', label: 'Laço' }, { id: 'tiara', label: 'Tiara' },
    { id: 'cachecol', label: 'Cachecol', unlockAt: 3 }, { id: 'coroa', label: 'Coroa', unlockAt: 5 }, { id: 'estrela', label: 'Presilha estrela', unlockAt: 10 }
  ];
  const EXPRESSIONS = [
    { id: 'alegria', label: 'Alegria' }, { id: 'calma', label: 'Calma' }, { id: 'surpresa', label: 'Surpresa' },
    { id: 'neutro', label: 'Neutro' }, { id: 'tristeza', label: 'Tristeza' }, { id: 'medo', label: 'Medo' },
    { id: 'raiva', label: 'Raiva' }, { id: 'frustracao', label: 'Frustração' }
  ];

  const CATEGORIES = [
    { key: 'skin', label: 'Pele', items: SKIN, kind: 'color' },
    { key: 'hairStyle', label: 'Cabelo', items: HAIR_STYLE, kind: 'preview' },
    { key: 'hairColor', label: 'Cor do cabelo', items: HAIR_COLOR, kind: 'color' },
    { key: 'eyes', label: 'Olhos', items: EYES, kind: 'preview' },
    { key: 'eyeColor', label: 'Cor dos olhos', items: EYE_COLOR, kind: 'color' },
    { key: 'clothes', label: 'Roupa', items: CLOTHES, kind: 'preview' },
    { key: 'clothesColor', label: 'Cor da roupa', items: CLOTHES_COLOR, kind: 'color' },
    { key: 'accessory', label: 'Acessórios', items: ACCESSORY, kind: 'preview' },
    { key: 'expression', label: 'Expressão', items: EXPRESSIONS, kind: 'preview' }
  ];

  const DEFAULT = { skin: 's2', hairStyle: 'curto', hairColor: 'castanho-esc', eyes: 'redondo', eyeColor: 'castanho', clothes: 'camiseta', clothesColor: 'azul', accessory: 'nenhum', expression: 'alegria', photo: 'desenho' };

  /** Personagens das atividades (diversos, sem estereótipos). */
  const NPC = {
    lia: { skin: 's5', hairStyle: 'crespo', hairColor: 'preto', eyes: 'grande', eyeColor: 'castanho', clothes: 'camiseta', clothesColor: 'amarelo', accessory: 'nenhum' },
    teo: { skin: 's2', hairStyle: 'curto', hairColor: 'loiro', eyes: 'redondo', eyeColor: 'azul', clothes: 'moletom', clothesColor: 'verde', accessory: 'nenhum' },
    jessye: { skin: 's3', hairStyle: 'rabo', hairColor: 'castanho', eyes: 'amendoado', eyeColor: 'mel', clothes: 'listrada', clothesColor: 'coral', accessory: 'nenhum' },
    davi: { skin: 's4', hairStyle: 'cacheado', hairColor: 'castanho-esc', eyes: 'redondo', eyeColor: 'preto', clothes: 'camiseta', clothesColor: 'azul', accessory: 'oculos' },
    duda: { skin: 's1', hairStyle: 'longo', hairColor: 'preto', eyes: 'amendoado', eyeColor: 'castanho', clothes: 'vestido', clothesColor: 'lilas', accessory: 'nenhum' },
    caio: { skin: 's6', hairStyle: 'raspado', hairColor: 'preto', eyes: 'grande', eyeColor: 'castanho', clothes: 'moletom', clothesColor: 'cinza', accessory: 'fones' },
    bia: { skin: 's2', hairStyle: 'trancas', hairColor: 'ruivo', eyes: 'redondo', eyeColor: 'verde', clothes: 'camiseta', clothesColor: 'verde', accessory: 'laco' },
    adulto: { skin: 's3', hairStyle: 'coque', hairColor: 'grisalho', eyes: 'amendoado', eyeColor: 'castanho', clothes: 'jaqueta', clothesColor: 'marinho', accessory: 'oculos' }
  };
  const NPC_NAMES = { guia: 'Téo', lia: 'Lia', teo: 'Téo', jessye: 'Jessye', davi: 'Davi', duda: 'Duda', caio: 'Lucas', bia: 'Bia', adulto: 'Professora Ana' };

  const val = (list, id, fallbackIdx = 0) => (list.find(x => x.id === id) || list[fallbackIdx]).value;
  let uid = 0;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }

  /* ---------- Partes do desenho ---------- */
  function hairBack(style, c) {
    switch (style) {
      case 'longo': return `<path d="M44 92 Q40 36 100 34 Q160 36 156 92 L162 168 Q100 180 38 168Z" fill="${c}"/>`;
      case 'crespo': return `<circle cx="100" cy="80" r="70" fill="${c}"/>`;
      case 'cacheado': return [[50, 110], [150, 110], [46, 130], [154, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14" fill="${c}"/>`).join('');
      case 'coque': return `<circle cx="100" cy="32" r="20" fill="${c}"/>`;
      case 'rabo': return `<path d="M140 60 Q178 70 170 130 Q166 150 156 158 Q160 120 146 90Z" fill="${c}"/>`;
      case 'trancas': return `<path d="M50 96 Q40 130 46 168 L58 168 Q56 130 62 100Z M150 96 Q160 130 154 168 L142 168 Q144 130 138 100Z" fill="${c}"/>
        <circle cx="52" cy="170" r="6" fill="#ef7f6a"/><circle cx="148" cy="170" r="6" fill="#ef7f6a"/>`;
      default: return '';
    }
  }
  function hairFront(style, c) {
    const cap = `<path d="M47 94 Q44 38 100 37 Q156 38 153 94 Q146 64 112 58 Q118 66 116 70 Q96 58 70 64 Q54 72 47 94Z" fill="${c}"/>`;
    switch (style) {
      case 'raspado': return `<path d="M50 86 Q50 44 100 42 Q150 44 150 86 Q142 60 100 56 Q58 60 50 86Z" fill="${c}" opacity=".85"/>`;
      case 'cacheado': {
        let s = '';
        for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; s += `<circle cx="${100 + Math.cos(a) * 50}" cy="${88 + Math.sin(a) * 48}" r="15" fill="${c}"/>`; }
        return s;
      }
      case 'crespo': return `<path d="M52 84 Q60 54 100 52 Q140 54 148 84 Q130 66 100 66 Q70 66 52 84Z" fill="${c}"/>`;
      case 'longo': return `<path d="M47 100 Q42 38 100 37 Q158 38 153 100 Q148 66 104 60 Q78 76 52 78 Q48 88 47 100Z" fill="${c}"/>`;
      default: return cap;
    }
  }

  function eyes(shape, irisColor, expr) {
    if (expr === 'calma') {
      return `<path d="M71 93 Q80 99 89 93 M111 93 Q120 99 129 93" stroke="#3a2a22" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    }
    let rx = 9, ry = shape === 'amendoado' ? 6.5 : shape === 'grande' ? 10 : 8.5;
    let ir = shape === 'grande' ? 6.5 : 5.5;
    if (expr === 'surpresa' || expr === 'medo') { ry += 2; rx += 1; ir -= 1; }
    if (expr === 'alegria') ry -= 1;
    const one = cx => `<ellipse cx="${cx}" cy="93" rx="${rx}" ry="${ry}" fill="#fff" stroke="#3a2a22" stroke-width="1.5"/>
      <circle cx="${cx}" cy="94" r="${ir}" fill="${irisColor}"/><circle cx="${cx}" cy="94" r="${ir * .5}" fill="#1b1410"/>
      <circle cx="${cx + 2}" cy="91.5" r="1.8" fill="#fff"/>`;
    let s = one(80) + one(120);
    if (expr === 'raiva' || expr === 'frustracao') {
      // pálpebra superior levemente abaixada
      s += `<path d="M70 88 L90 92 L90 84 L70 84Z M130 88 L110 92 L110 84 L130 84Z" fill="var(--lid)"/>`;
    }
    return s;
  }

  function brows(expr, c) {
    const P = {
      neutro: 'M70 77 Q80 73 90 77 M110 77 Q120 73 130 77',
      alegria: 'M70 74 Q80 69 90 74 M110 74 Q120 69 130 74',
      calma: 'M70 78 Q80 75 90 78 M110 78 Q120 75 130 78',
      tristeza: 'M70 79 Q80 76 90 72 M110 72 Q120 76 130 79',
      raiva: 'M70 73 Q80 76 91 81 M109 81 Q120 76 130 73',
      medo: 'M70 74 Q80 70 90 67 M110 67 Q120 70 130 74',
      surpresa: 'M70 70 Q80 62 90 70 M110 70 Q120 62 130 70',
      frustracao: 'M70 75 Q80 77 90 80 M110 80 Q120 77 130 75'
    };
    return `<path d="${P[expr] || P.neutro}" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  }

  function mouth(expr) {
    const st = 'stroke="#7a3b2e" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"';
    switch (expr) {
      case 'alegria': return `<path d="M80 114 Q100 142 120 114 Q100 122 80 114Z" fill="#9c3d36"/><path d="M88 128 Q100 134 112 128 Q100 124 88 128Z" fill="#f28b8b"/>`;
      case 'calma': return `<path d="M88 119 Q100 127 112 119" ${st}/>`;
      case 'tristeza': return `<path d="M85 129 Q100 115 115 129" ${st}/>`;
      case 'raiva': return `<path d="M84 124 Q100 116 116 124 Q100 130 84 124Z" fill="#9c3d36"/><path d="M88 122.5 L112 122.5" stroke="#fff" stroke-width="2.5"/>`;
      case 'medo': return `<path d="M84 125 Q92 117 100 125 Q108 133 116 125" ${st}/>`;
      case 'surpresa': return `<ellipse cx="100" cy="125" rx="8" ry="11" fill="#9c3d36"/>`;
      case 'frustracao': return `<path d="M82 125 L90 120 L98 126 L106 120 L114 126 L119 122" ${st}/>`;
      default: return `<path d="M88 122 L112 122" ${st}/>`;
    }
  }

  function extras(expr) {
    let s = '';
    if (expr === 'alegria' || expr === 'calma') s += `<ellipse cx="68" cy="110" rx="9" ry="5" fill="#f4978e" opacity=".45"/><ellipse cx="132" cy="110" rx="9" ry="5" fill="#f4978e" opacity=".45"/>`;
    if (expr === 'tristeza') s += `<path d="M118 104 Q114 112 118 116 Q122 112 118 104Z" fill="#7cc0f0"/>`;
    if (expr === 'raiva') s += `<ellipse cx="68" cy="110" rx="10" ry="5" fill="#e0574a" opacity=".35"/><ellipse cx="132" cy="110" rx="10" ry="5" fill="#e0574a" opacity=".35"/>`;
    if (expr === 'medo') s += `<path d="M146 66 Q142 74 146 78 Q150 74 146 66Z" fill="#7cc0f0"/>`;
    if (expr === 'frustracao') s += `<path d="M150 62 l6 -6 M154 70 l8 -2 M144 56 l2 -8" stroke="#7d8799" stroke-width="3" stroke-linecap="round"/>`;
    return s;
  }

  function body(style, c, skin) {
    const dark = shade(c, -35);
    let s = `<rect x="89" y="138" width="22" height="22" rx="6" fill="${skin}"/>`;
    const torso = 'M36 202 Q38 162 100 156 Q162 162 164 202Z';
    if (style === 'vestido') {
      s += `<path d="M30 202 Q40 160 100 156 Q160 160 170 202Z" fill="${c}"/><path d="M84 158 Q100 172 116 158" stroke="${dark}" stroke-width="4" fill="none"/>`;
    } else if (style === 'listrada') {
      const id = 'clip' + (++uid);
      s += `<clipPath id="${id}"><path d="${torso}"/></clipPath><path d="${torso}" fill="${c}"/>
        <g clip-path="url(#${id})" fill="#fff" opacity=".55"><rect x="30" y="168" width="140" height="7"/><rect x="30" y="182" width="140" height="7"/><rect x="30" y="196" width="140" height="7"/></g>
        <path d="M86 158 Q100 168 114 158" stroke="${dark}" stroke-width="4" fill="none"/>`;
    } else if (style === 'moletom') {
      s += `<path d="M62 166 Q100 140 138 166" fill="${dark}"/><path d="${torso}" fill="${c}"/>
        <path d="M92 162 L90 182 M108 162 L110 182" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="76" y="186" width="48" height="14" rx="6" fill="${dark}" opacity=".5"/>`;
    } else if (style === 'jaqueta') {
      s += `<path d="${torso}" fill="${c}"/><path d="M100 158 L100 202" stroke="#e8e8e8" stroke-width="3"/>
        <path d="M84 158 L100 182 L80 200 Z M116 158 L100 182 L120 200Z" fill="${dark}"/>`;
    } else {
      s += `<path d="${torso}" fill="${c}"/><path d="M86 158 Q100 170 114 158" stroke="${dark}" stroke-width="4" fill="none"/>`;
    }
    return s;
  }

  function accessory(id, hairStyle) {
    switch (id) {
      case 'oculos': return `<g stroke="#2b3446" stroke-width="3" fill="rgba(255,255,255,.15)"><circle cx="80" cy="93" r="14"/><circle cx="120" cy="93" r="14"/><path d="M94 92 Q100 88 106 92" fill="none"/><path d="M66 90 L52 86 M134 90 L148 86" fill="none"/></g>`;
      case 'fones': return `<path d="M44 96 Q44 30 100 30 Q156 30 156 96" stroke="#3a4560" stroke-width="7" fill="none"/>
        <rect x="34" y="84" width="20" height="32" rx="9" fill="#5b7cfa"/><rect x="146" y="84" width="20" height="32" rx="9" fill="#5b7cfa"/>`;
      case 'bone': return `<path d="M50 72 Q52 34 100 33 Q148 34 150 72Z" fill="#ef7f6a"/><path d="M100 64 Q140 60 172 72 Q140 76 100 72Z" fill="#d1604c"/><circle cx="100" cy="36" r="4" fill="#d1604c"/>`;
      case 'laco': return `<g transform="translate(138 52) rotate(20)"><path d="M0 0 L-18 -12 L-18 12Z M0 0 L18 -12 L18 12Z" fill="#ef7f6a"/><circle r="5" fill="#d1604c"/></g>`;
      case 'tiara': return `<path d="M54 70 Q100 30 146 70" stroke="#a07ad9" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      case 'cachecol': return `<path d="M72 152 Q100 166 128 152 L130 164 Q100 178 70 164Z" fill="#ef7f6a"/><path d="M114 162 L120 194 L108 194 L104 166Z" fill="#d1604c"/>`;
      case 'coroa': return `<path d="M66 50 L72 22 L86 40 L100 16 L114 40 L128 22 L134 50Z" fill="#f2c14e" stroke="#c99a2c" stroke-width="2"/><circle cx="100" cy="36" r="4" fill="#ef7f6a"/>`;
      case 'estrela': return `<path d="M138 52 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z" fill="#f2c14e" stroke="#c99a2c" stroke-width="1.5"/>`;
      default: return '';
    }
  }

  /**
   * Gera o SVG do personagem.
   * @param {object} a dados do avatar
   * @param {object} opt { expression, title, headOnly }
   */
  function render(a, opt = {}) {
    const kid = a && a.kid;                       // perfis antigos (sem escolha) continuam com o desenho
    a = Object.assign({}, DEFAULT, a || {});
    const k2 = ({ duda: 'lia', davi: 'teo' })[kid] || kid;
    if (k2 && k2 !== 'desenho' && !opt.forceDrawing && Char3D.KIDS.includes(k2)) {
      const ex = Char3D.has(opt.expression || a.expression) ? (opt.expression || a.expression) : 'alegria';
      return `<span class="kid-thumb" role="img" aria-label="${U.esc(opt.title || 'Personagem')}"><img src="${Char3D.src(k2, ex, opt.age)}" alt="" draggable="false"></span>`;
    }
    const expr = opt.expression || a.expression || 'neutro';
    const skin = val(SKIN, a.skin, 1), hair = val(HAIR_COLOR, a.hairColor, 1), iris = val(EYE_COLOR, a.eyeColor);
    const cloth = val(CLOTHES_COLOR, a.clothesColor);
    const view = opt.headOnly ? '30 20 140 140' : '0 0 200 200';
    const title = opt.title ? `<title>${U.esc(opt.title)}</title>` : '';
    return `<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${U.esc(opt.title || 'Personagem')}" style="--lid:${skin}">${title}
      ${hairBack(a.hairStyle, hair)}
      ${body(a.clothes, cloth, skin)}
      ${a.accessory === 'cachecol' ? accessory('cachecol') : ''}
      <circle cx="49" cy="100" r="9" fill="${skin}"/><circle cx="151" cy="100" r="9" fill="${skin}"/>
      <ellipse cx="100" cy="96" rx="52" ry="54" fill="${skin}"/>
      ${eyes(a.eyes, iris, expr)}
      ${brows(expr, shade(hair, -10))}
      <path d="M97 104 Q100 110 103 104" stroke="${shade(skin, -40)}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      ${mouth(expr)}
      ${extras(expr)}
      ${hairFront(a.hairStyle, hair)}
      ${a.accessory !== 'cachecol' ? accessory(a.accessory, a.hairStyle) : ''}
    </svg>`;
  }

  function npc(key, expression, title) {
    return render(NPC[key] || NPC.lia, { expression, title: title || NPC_NAMES[key] });
  }

  /** Verifica se um item está liberado para o total de estrelas. */
  function isUnlocked(item, stars, unlockAll) { return unlockAll || !item.unlockAt || stars >= item.unlockAt; }

  /** Dados do personagem do jogador para exibição (criança ilustrada escolhida ou o desenho). */
  function to3D(a) {
    const kid = a && a.kid && a.kid !== 'desenho' ? a.kid : '';
    return Object.assign({}, DEFAULT, a || {}, { kid });
  }
  return { to3D, CATEGORIES, DEFAULT, NPC, NPC_NAMES, EXPRESSIONS, render, npc, isUnlocked, shade };
})();

;
/* ===== js/conteudo/content.js ===== */
/* =========================================================
   content.js — conteúdo pedagógico dos módulos
   ---------------------------------------------------------
   Para adicionar atividades, inclua novos objetos nos
   arrays abaixo seguindo o mesmo formato:
   {
     id: 'único', levels: [1,2,3,4], skill: 'Habilidade',
     scene: 'escola' (opcional), visual: { chars:[{npc,expr}], emoji, props },
     prompt: 'Pergunta', options: [{ text, icon | face:{npc,expr}, expected:true|false, feedback }]
   }
   "expected" marca a resposta esperada; as demais recebem
   explicação acolhedora (nunca punição).
   ========================================================= */
'use strict';

const Content = (() => {
  const LEVELS = [
    { id: 1, name: 'Primeiros estímulos', ages: '1 a 3 anos', desc: 'Imagens grandes, duas opções, narração.', minAge: 1, maxAge: 3 },
    { id: 2, name: 'Aprendizado inicial', ages: '4 a 7 anos', desc: 'Situações simples do dia a dia.', minAge: 4, maxAge: 7 },
    { id: 3, name: 'Desenvolvimento social', ages: '8 a 12 anos', desc: 'Mais opções e histórias curtas.', minAge: 8, maxAge: 12 },
    { id: 4, name: 'Interação e autonomia', ages: '13 a 17 anos', desc: 'Situações de escola, grupos e autonomia.', minAge: 13, maxAge: 17 }
  ];
  const levelForAge = age => (LEVELS.find(l => age >= l.minAge && age <= l.maxAge) || LEVELS[1]).id;

  const EMOTIONS = [
    { id: 'alegria', label: 'Alegria', emoji: '😊', levels: [1, 2, 3, 4], desc: 'Quando algo bom acontece, sentimos alegria. O rosto costuma sorrir.' },
    { id: 'tristeza', label: 'Tristeza', emoji: '😢', levels: [1, 2, 3, 4], desc: 'Quando perdemos algo ou algo não sai como queríamos, podemos sentir tristeza. A boca fica para baixo.' },
    { id: 'raiva', label: 'Raiva', emoji: '😠', levels: [1, 2, 3, 4], desc: 'Quando algo parece injusto, podemos sentir raiva. As sobrancelhas descem e o rosto fica tenso.' },
    { id: 'medo', label: 'Medo', emoji: '😨', levels: [1, 2, 3, 4], desc: 'Quando algo parece perigoso ou novo demais, sentimos medo. Os olhos ficam bem abertos.' },
    { id: 'surpresa', label: 'Surpresa', emoji: '😮', levels: [2, 3, 4], desc: 'Quando algo inesperado acontece, sentimos surpresa. A boca e os olhos se abrem.' },
    { id: 'calma', label: 'Calma', emoji: '😌', levels: [2, 3, 4], desc: 'Quando estamos tranquilos e seguros, sentimos calma. O rosto fica relaxado.' },
    { id: 'frustracao', label: 'Frustração', emoji: '😣', levels: [3, 4], desc: 'Quando tentamos algo e não conseguimos ainda, podemos sentir frustração. É normal e passa.' },
    { id: 'nojo', label: 'Nojo', emoji: '🤢', levels: [2, 3, 4], desc: 'Quando algo tem cheiro, gosto ou aparência muito ruim, podemos sentir nojo. O nariz franze e o rosto se afasta.' },
    { id: 'confusao', label: 'Confusão', emoji: '😕', levels: [3, 4], desc: 'Quando não entendemos algo, sentimos confusão. Podemos coçar a cabeça ou franzir a testa. Perguntar ajuda!' },
    { id: 'orgulho', label: 'Orgulho', emoji: '🏅', levels: [3, 4], desc: 'Quando conseguimos algo com esforço, sentimos orgulho e satisfação. O rosto sorri e o corpo fica mais firme.' },
    { id: 'ansiedade', label: 'Ansiedade', emoji: '😟', levels: [3, 4], desc: 'Quando nos preocupamos com algo que vai acontecer, podemos sentir ansiedade. O coração acelera e podemos ficar inquietos.' },
    { id: 'tedio', label: 'Tédio', emoji: '🥱', levels: [3, 4], desc: 'Quando não há nada interessante para fazer, sentimos tédio. O rosto fica sem energia e apoiamos a cabeça nas mãos.' },
    { id: 'empatia', label: 'Empatia', emoji: '🤗', levels: [3, 4], desc: 'Quando percebemos o que o outro sente e queremos ajudar ou consolar, sentimos empatia. Um abraço ou uma palavra gentil mostram isso.' }
  ];
  /* Pares parecidos não aparecem juntos como opções */
  const CONFUSABLE = [['medo', 'ansiedade'], ['raiva', 'frustracao'], ['alegria', 'orgulho'], ['calma', 'tedio'], ['alegria', 'empatia'], ['tristeza', 'tedio'], ['surpresa', 'confusao'], ['tristeza', 'empatia']];
  const emo = id => EMOTIONS.find(e => e.id === id);
  const NPCS = ['teo', 'bia', 'caio', 'jessye', 'lia'];

  const MODULES = [
    { id: 1, short: 'Emoções', key: 'emocoes', title: 'Inteligência emocional', icon: '😊', color: '#f2b84b', desc: 'Expressões, sentimentos, voz, corpo e jeitos de se acalmar.', skills: ['Reconhecimento de emoções'] },
    { id: 2, short: 'Social', key: 'situacoes', title: 'Interação social', icon: '🤝', color: '#3fa57a', desc: 'Esperar a vez, brincar junto, dizer não e fazer amigos.', skills: ['Habilidades sociais'] },
    { id: 3, short: 'Comunicação', key: 'comunicacao', title: 'Comunicação e linguagem', icon: '💬', color: '#5b7cfa', desc: 'Pedir, escolher, completar frases e conversar.', skills: ['Comunicação funcional'] },
    { id: 4, short: 'Histórias', key: 'historias', title: 'Histórias para resolver', icon: '📖', color: '#a07ad9', desc: 'Escolha o que fazer e veja o que acontece.', skills: ['Resolução de situações'] },
    { id: 5, short: 'Lugares', key: 'lugares', title: 'Lugares e ambientes', icon: '🗺️', color: '#4a9fd8', desc: 'Escola, parque, mercado, festa e outros lugares.', skills: ['Compreensão de ambientes'] }
  ];

  /* ---------- Módulo 1: perguntas geradas + situações ---------- */
  function emotionFaceQuestions() {
    const qs = [];
    EMOTIONS.filter(e => Char3D.has(e.id)).forEach(e => {
      qs.push({
        id: `m1-rosto-${e.id}`, levels: e.levels, skill: `Emoção: ${e.label}`, kind: 'emotion-face', emotion: e.id,
        prompt: 'Como você acha que esta pessoa está se sentindo?', explain: e.desc
      });
      qs.push({
        id: `m1-qual-${e.id}`, levels: e.levels.filter(l => l >= 2), skill: `Emoção: ${e.label}`, kind: 'emotion-pick', emotion: e.id,
        prompt: `Quem está sentindo ${e.label.toLowerCase()}?`, explain: e.desc
      });
    });
    return qs.filter(q => q.levels.length);
  }

  const M1_SITUATIONS = [
    { id: 'm1-sit-presente', levels: [1, 2, 3], emotion: 'alegria', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🎁' }, prompt: 'Téo ganhou um presente que queria muito. Como ele pode se sentir?' },
    { id: 'm1-sit-sorvete', levels: [1, 2, 3], emotion: 'tristeza', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '🍦⬇️' }, prompt: 'O sorvete da Jessye caiu no chão. Como ela pode se sentir?' },
    { id: 'm1-sit-trovao', levels: [1, 2, 3], emotion: 'medo', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '⛈️' }, prompt: 'Fez um barulho alto de trovão. Como Téo pode se sentir?' },
    { id: 'm1-sit-festa', levels: [2, 3, 4], emotion: 'surpresa', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🎉' }, prompt: 'Lia abriu a porta e encontrou uma festa surpresa! Como ela pode se sentir?' },
    { id: 'm1-sit-rede', levels: [2, 3, 4], emotion: 'calma', visual: { chars: [{ npc: 'caio', expr: 'neutro' }], props: '🌳🎧' }, prompt: 'Lucas está deitado na rede ouvindo sua música preferida. Como ele pode se sentir?' },
    { id: 'm1-sit-torre', levels: [2, 3], emotion: 'raiva', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🧱💥' }, prompt: 'Alguém derrubou a torre de blocos da Lia sem querer. Como ela pode se sentir?' },
    { id: 'm1-sit-quebra', levels: [3, 4], emotion: 'frustracao', visual: { chars: [{ npc: 'bia', expr: 'neutro' }], props: '🧩❓' }, prompt: 'Bia tentou várias vezes montar o quebra-cabeça e ainda não conseguiu. Como ela pode se sentir?' },
    { id: 'm1-sit-prova', levels: [3, 4], emotion: 'medo', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '📝' }, prompt: 'Téo vai apresentar um trabalho para a turma pela primeira vez. Como ele pode se sentir?' },
    { id: 'm1-sit-mensagem', levels: [4], emotion: 'alegria', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '📱💬' }, prompt: 'Jessye recebeu uma mensagem de um colega convidando para o grupo de estudos. Como ela pode se sentir?' },
    { id: 'm1-sit-senha', levels: [4], emotion: 'frustracao', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '💻🔒' }, prompt: 'Téo esqueceu a senha e o computador bloqueou na hora de entregar a tarefa. Como ele pode se sentir?' },
    { id: 'm1-sit-pista', levels: [3, 4], emotion: 'tristeza', visual: { chars: [{ npc: 'caio', expr: 'neutro' }], props: '🐶🏠' }, prompt: 'O melhor amigo de Lucas se mudou para outra cidade. Como ele pode se sentir?' },
    { id: 'm1-sit-lixo', levels: [2, 3, 4], emotion: 'nojo', visual: { chars: [{ npc: 'bia', expr: 'neutro' }], props: '🗑️💨' }, prompt: 'Bia sentiu o cheiro do lixo que ficou dias sem ser recolhido. Como ela pode se sentir?' },
    { id: 'm1-sit-regras', levels: [3, 4], emotion: 'confusao', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '📋❓' }, prompt: 'O professor explicou as regras de um jogo novo muito rápido e Téo não entendeu. Como ele pode se sentir?' },
    { id: 'm1-sit-medalha', levels: [3, 4], emotion: 'orgulho', visual: { chars: [{ npc: 'caio', expr: 'neutro' }], props: '🏃🏅' }, prompt: 'Lucas treinou muito e ganhou uma medalha na corrida da escola. Como ele pode se sentir?' },
    { id: 'm1-sit-escola-nova', levels: [3, 4], emotion: 'ansiedade', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '🏫🌙' }, prompt: 'Amanhã é o primeiro dia de Jessye numa escola nova e ela não para de pensar nisso. Como ela pode se sentir?' },
    { id: 'm1-sit-espera', levels: [3, 4], emotion: 'tedio', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🪑⏳' }, prompt: 'Téo está esperando há muito tempo sentado, sem nada para fazer. Como ele pode se sentir?' },
    { id: 'm1-sit-amigo-caiu', levels: [3, 4], emotion: 'empatia', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🤕🤝' }, prompt: 'Lia viu um colega cair e chorar. Ela sente vontade de ajudar e consolar. O que ela está sentindo?' }
  ].map(q => Object.assign({ kind: 'emotion-situation', skill: `Emoção: ${emo(q.emotion).label}`, explain: emo(q.emotion).desc }, q));

  /* ---------- Módulo 2: situações sociais ---------- */
  const M2 = [
    { id: 'm2-oi', levels: [1, 2], skill: 'Cumprimentar', scene: 'escola', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🏫' },
      prompt: 'Você chegou na escola e a professora diz "Bom dia!". O que você pode fazer?',
      options: [
        { text: 'Acenar ou dizer "Bom dia!"', icon: '👋', expected: true, feedback: 'Acenar ou responder mostra que você viu a pessoa. Ela fica feliz!' },
        { text: 'Ir direto para a mesa', icon: '🪑', feedback: 'Tudo bem se for difícil falar. Um aceno com a mão também é uma ótima forma de cumprimentar.' },
        { text: 'Esconder o rosto', icon: '🙈', feedback: 'Às vezes chegar é muita coisa ao mesmo tempo. Quando se sentir {pronto|pronta}, um aceno já diz "oi".' }
      ] },
    { id: 'm2-tchau', levels: [1, 2], skill: 'Cumprimentar', scene: 'casa', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '🚪' },
      prompt: 'A amiga Bia está indo embora. Como você pode se despedir?',
      options: [
        { text: 'Dar tchau com a mão', icon: '👋', expected: true, feedback: 'Isso! Dar tchau mostra que você gostou de brincar com ela.' },
        { text: 'Continuar brincando sem olhar', icon: '🧸', feedback: 'É gostoso continuar brincando! Dar um tchauzinho rápido ajuda a amiga a saber que você se importa.' }
      ] },
    { id: 'm2-ajuda-pote', levels: [1, 2, 3], skill: 'Pedir ajuda', scene: 'casa', visual: { chars: [{ npc: 'teo', expr: 'frustracao' }], props: '🫙' },
      prompt: 'Você não consegue abrir o pote de biscoitos. O que pode fazer?',
      options: [
        { text: 'Pedir: "Me ajuda, por favor?"', icon: '🙋', expected: true, feedback: 'Pedir ajuda é uma atitude esperta! Todo mundo precisa de ajuda às vezes.' },
        { text: 'Jogar o pote no chão', icon: '💥', feedback: 'Ficar {chateado|chateada} quando algo não dá certo é normal. Pedir ajuda resolve mais rápido e o biscoito não quebra.' },
        { text: 'Desistir do biscoito', icon: '😔', feedback: 'Você pode tentar outra vez! Mostrar o pote para um adulto ou apontar também é pedir ajuda.' }
      ] },
    { id: 'm2-dividir', levels: [1, 2, 3], skill: 'Dividir brinquedos', scene: 'parque', visual: { chars: [{ npc: 'lia', expr: 'tristeza' }], props: '🚗🚙🚕' },
      prompt: 'Você tem muitos carrinhos e a Lia não tem nenhum. O que você pode fazer?',
      options: [
        { text: 'Emprestar um carrinho', icon: '🤲', expected: true, feedback: 'Que legal! Dividir faz a brincadeira ficar mais divertida para os dois.' },
        { text: 'Guardar todos para mim', icon: '📦', feedback: 'Às vezes queremos tudo por perto, e tudo bem sentir isso. Emprestar um só já pode deixar a Lia feliz.' },
        { text: 'Brincar longe dela', icon: '🚶', feedback: 'Brincar {sozinho|sozinha} também é bom. Se quiser companhia, emprestar um carrinho é um ótimo começo.' }
      ] },
    { id: 'm2-vez-escorrega', levels: [1, 2, 3], skill: 'Esperar a vez', scene: 'parque', visual: { chars: [{ npc: 'teo', expr: 'calma' }, { npc: 'jessye', expr: 'alegria' }], props: '🛝' },
      prompt: 'Tem uma fila para o escorregador. O que você pode fazer?',
      options: [
        { text: 'Esperar na fila', icon: '🧍', expected: true, feedback: 'Isso! Esperando a vez, todo mundo consegue brincar. Contar até 10 ajuda a esperar.' },
        { text: 'Passar na frente', icon: '🏃', feedback: 'Dá vontade de ir logo, né? Quando cada um espera sua vez, ninguém fica chateado.' },
        { text: 'Ir embora do parque', icon: '🚪', feedback: 'Esperar pode ser difícil. Você pode brincar no balanço enquanto a fila diminui.' }
      ] },
    { id: 'm2-obrigado', levels: [1, 2], skill: 'Agradecer', scene: 'casa', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🥤' },
      prompt: 'Alguém trouxe um copo de suco para você. O que você pode dizer?',
      options: [
        { text: '"{Obrigado|Obrigada}!"', icon: '🙏', expected: true, feedback: 'Muito bem! Agradecer mostra que você gostou do que fizeram por você.' },
        { text: 'Pegar o copo sem falar', icon: '🥤', feedback: 'Você pode agradecer falando, sorrindo ou fazendo um joinha 👍. Todas essas formas valem!' }
      ] },
    { id: 'm2-licenca', levels: [2, 3], skill: 'Pedir licença', scene: 'escola', visual: { chars: [{ npc: 'caio', expr: 'neutro' }, { npc: 'lia', expr: 'neutro' }], props: '🚪' },
      prompt: 'Dois colegas estão parados na porta e você precisa passar. O que você pode fazer?',
      options: [
        { text: 'Dizer "Com licença"', icon: '🗣️', expected: true, feedback: 'Excelente! "Com licença" avisa os colegas, e eles abrem espaço.' },
        { text: 'Empurrar para passar', icon: '✋', feedback: 'Empurrar pode assustar ou machucar. Falar "com licença" ou tocar levemente no ombro funciona melhor.' },
        { text: 'Esperar sem falar nada', icon: '⏳', feedback: 'Esperar é calmo e respeitoso. Se demorar, dizer "com licença" ajuda os colegas a perceberem você.' }
      ] },
    { id: 'm2-amizade', levels: [2, 3], skill: 'Fazer amizades', scene: 'escola', visual: { chars: [{ npc: 'lia', expr: 'calma' }], props: '🎨' },
      prompt: 'Uma criança nova está desenhando sozinha. Você quer conhecê-la. O que pode fazer?',
      options: [
        { text: 'Dizer "Oi, posso desenhar com você?"', icon: '😊', expected: true, feedback: 'Ótima ideia! Perguntar se pode participar é um jeito gentil de começar uma amizade.' },
        { text: 'Pegar os lápis dela', icon: '✏️', feedback: 'Pegar sem pedir pode deixar a pessoa chateada. Perguntar primeiro ajuda a fazer amizade.' },
        { text: 'Ficar olhando de longe', icon: '👀', feedback: 'Observar primeiro é um bom começo! Quando se sentir {pronto|pronta}, um "oi" pode abrir a conversa.' }
      ] },
    { id: 'm2-brincadeira', levels: [2, 3], skill: 'Participar de brincadeiras', scene: 'parque', visual: { chars: [{ npc: 'teo', expr: 'alegria' }, { npc: 'bia', expr: 'alegria' }], props: '⚽' },
      prompt: 'Alguns amigos estão jogando bola. Você quer jogar também. O que pode fazer?',
      options: [
        { text: 'Perguntar: "Posso jogar?"', icon: '🙋', expected: true, feedback: 'Isso mesmo! Perguntar é a melhor forma de entrar na brincadeira.' },
        { text: 'Pegar a bola e sair correndo', icon: '🏃', feedback: 'Os amigos podem achar que você quer acabar com o jogo. Perguntar ajuda eles a entenderem que você quer jogar junto.' },
        { text: 'Esperar o jogo acabar', icon: '⏳', feedback: 'Esperar também funciona! Você pode avisar que quer jogar na próxima partida.' }
      ] },
    { id: 'm2-espaco', levels: [2, 3, 4], skill: 'Respeitar o espaço pessoal', scene: 'escola', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '📏' },
      prompt: 'Você quer mostrar seu desenho para a Jessye. Qual é a melhor distância?',
      options: [
        { text: 'Ficar a um braço de distância', icon: '🙆', expected: true, feedback: 'Perfeito! Um braço de distância deixa todo mundo confortável.' },
        { text: 'Colocar o desenho bem no rosto dela', icon: '🖼️', feedback: 'Muito perto pode incomodar, mesmo sem querer. Um pouquinho de espaço ajuda a pessoa a ver melhor.' },
        { text: 'Mostrar do outro lado da sala', icon: '↔️', feedback: 'De longe fica difícil de ver! Chegar mais perto, mas não demais, é o ideal.' }
      ] },
    { id: 'm2-conversa', levels: [3, 4], skill: 'Conversar com outras pessoas', scene: 'escola', visual: { chars: [{ npc: 'teo', expr: 'alegria' }], props: '🦖' },
      prompt: 'Téo está contando sobre o fim de semana dele. O que você pode fazer?',
      options: [
        { text: 'Ouvir e depois perguntar algo sobre o que ele contou', icon: '👂', expected: true, feedback: 'Excelente! Fazer uma pergunta mostra que você prestou atenção.' },
        { text: 'Começar a falar só sobre dinossauros', icon: '🦕', feedback: 'É ótimo ter um assunto favorito! Ouvir o Téo primeiro e depois contar sobre dinossauros deixa a conversa equilibrada.' },
        { text: 'Sair no meio da conversa', icon: '🚶', feedback: 'Se precisar sair, tudo bem! Dizer "preciso ir, depois você me conta" ajuda o Téo a entender.' }
      ] },
    { id: 'm2-obrigado-presente', levels: [3, 4], skill: 'Agradecer', scene: 'festa', visual: { chars: [{ npc: 'lia', expr: 'alegria' }], props: '🎁' },
      prompt: 'Você ganhou um presente que não era bem o que queria. O que você pode fazer?',
      options: [
        { text: 'Agradecer pelo carinho', icon: '🙏', expected: true, feedback: 'Isso! Agradecer valoriza a intenção de quem lembrou de você.' },
        { text: 'Dizer "Não gostei"', icon: '👎', feedback: 'Ser sincero é importante, mas a pessoa pode ficar triste. Agradecer pelo carinho e conversar depois com um adulto é uma opção.' },
        { text: 'Deixar o presente de lado sem falar', icon: '📦', feedback: 'Tudo bem não ter gostado. Um "{obrigado|obrigada}" já mostra que você percebeu o gesto.' }
      ] },
    { id: 'm2-grupo-trabalho', levels: [4], skill: 'Participar de grupos', scene: 'escola', visual: { chars: [{ npc: 'teo', expr: 'neutro' }, { npc: 'lia', expr: 'neutro' }, { npc: 'caio', expr: 'neutro' }], props: '📚' },
      prompt: 'O professor pediu trabalho em grupo e você ainda não tem grupo. O que pode fazer?',
      options: [
        { text: 'Perguntar a um grupo se pode entrar', icon: '🙋', expected: true, feedback: 'Boa! Perguntar diretamente costuma funcionar e mostra iniciativa.' },
        { text: 'Pedir ajuda ao professor para encontrar um grupo', icon: '🧑‍🏫', expected: true, feedback: 'Também é uma ótima escolha! O professor pode ajudar a organizar os grupos.' },
        { text: 'Fazer {sozinho|sozinha} sem avisar', icon: '🧍', feedback: 'Trabalhar {sozinho|sozinha} pode ser mais confortável, mas é importante avisar o professor para combinar o que é possível.' }
      ] },
    { id: 'm2-grupo-mensagem', levels: [4], skill: 'Conversar com outras pessoas', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '📱' },
      prompt: 'No grupo de mensagens da turma, todos estão combinando um passeio. O que você pode fazer?',
      options: [
        { text: 'Responder se quer ir ou fazer uma pergunta', icon: '💬', expected: true, feedback: 'Isso! Responder mostra que você está participando, mesmo com uma mensagem curta.' },
        { text: 'Mandar muitas mensagens seguidas', icon: '📨', feedback: 'É bom querer participar! Mensagens curtas e uma de cada vez ajudam todos a acompanharem.' },
        { text: 'Não responder', icon: '🔕', feedback: 'Às vezes é cansativo conversar por mensagem. Um emoji 👍 já pode mostrar que você leu.' }
      ] },
    { id: 'm2-elogio', levels: [3, 4], skill: 'Agradecer', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '⭐' },
      prompt: 'Uma colega elogiou seu desenho: "Ficou incrível!". O que você pode responder?',
      options: [
        { text: '"{Obrigado|Obrigada}! Fico feliz que gostou."', icon: '😊', expected: true, feedback: 'Excelente! Aceitar o elogio com um {obrigado|obrigada} é gentil e simples.' },
        { text: '"Não ficou bom, não."', icon: '😶', feedback: 'Às vezes é estranho receber elogios. Um "{obrigado|obrigada}" é suficiente e deixa a colega feliz por ter elogiado.' },
        { text: 'Ficar em silêncio', icon: '🤐', feedback: 'Tudo bem se for difícil responder na hora. Um sorriso ou joinha também agradece.' }
      ] }
  ];

  /* ---------- Módulo 3: comunicação funcional ---------- */
  const M3 = [
    { id: 'm3-sede', levels: [1, 2], skill: 'Identificar necessidades', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '☀️🥵' },
      prompt: 'Está muito calor e sua boca está seca. O que você precisa?',
      options: [{ text: 'Água', icon: '💧', expected: true, feedback: 'Isso! Quando a boca está seca, podemos pedir água.' }, { text: 'Brinquedo', icon: '🧸', feedback: 'O brinquedo é legal, mas quando sentimos sede, a água ajuda.' }, { text: 'Cobertor', icon: '🛏️', feedback: 'O cobertor esquenta. Com calor e boca seca, a água é melhor.' }] },
    { id: 'm3-fome', levels: [1, 2], skill: 'Identificar necessidades', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🫃💭' },
      prompt: 'A barriga está roncando. O que você pode pedir?',
      options: [{ text: 'Comida', icon: '🍎', expected: true, feedback: 'Muito bem! Barriga roncando é sinal de fome.' }, { text: 'Sapato', icon: '👟', feedback: 'O sapato serve para sair. Quando a barriga ronca, pedimos comida.' }] },
    { id: 'm3-banheiro', levels: [1, 2, 3], skill: 'Solicitar', visual: { chars: [{ npc: 'teo', expr: 'medo' }], props: '🚻' },
      prompt: 'Você precisa ir ao banheiro durante a aula. Como pode avisar?',
      options: [{ text: 'Mostrar o cartão do banheiro ou dizer "Posso ir ao banheiro?"', icon: '🚻', expected: true, feedback: 'Perfeito! Avisar com palavras ou com o cartão funciona muito bem.' }, { text: 'Esperar até não aguentar', icon: '😖', feedback: 'Esperar demais pode ser desconfortável. Você sempre pode avisar, do jeito que for mais fácil para você.' }, { text: 'Sair sem avisar', icon: '🚪', feedback: 'Os adultos podem ficar preocupados sem saber onde você está. Avisar, mesmo apontando o cartão, ajuda.' }] },
    { id: 'm3-cansado', levels: [1, 2], skill: 'Identificar necessidades', visual: { chars: [{ npc: 'caio', expr: 'calma' }], props: '🥱🌙' },
      prompt: 'Você está bocejando e os olhos estão pesados. O que você precisa?',
      options: [{ text: 'Dormir', icon: '😴', expected: true, feedback: 'Isso! Bocejar é sinal de sono. Descansar faz bem.' }, { text: 'Correr', icon: '🏃', feedback: 'Correr dá mais energia para o corpo cansar. Com sono, descansar é melhor.' }] },
    { id: 'm3-brincar', levels: [1, 2], skill: 'Solicitar objetos', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '🧩🎈🧸' },
      prompt: 'Você quer a bola que está na prateleira alta. O que pode fazer?',
      options: [{ text: 'Apontar e dizer "Bola, por favor"', icon: '👉', expected: true, feedback: 'Ótimo! Apontar e falar ajuda o adulto a entender o que você quer.' }, { text: 'Chorar sem mostrar o que quer', icon: '😭', feedback: 'Ficar {chateado|chateada} é normal. Mostrar o que você quer ajuda o adulto a entender mais rápido.' }] },
    { id: 'm3-barulho', levels: [2, 3, 4], skill: 'Comunicar desconforto', visual: { chars: [{ npc: 'jessye', expr: 'frustracao' }], props: '🔊📢' },
      prompt: 'O barulho na sala está muito alto e está incomodando você. O que você pode fazer?',
      options: [{ text: 'Avisar: "Está muito barulho, preciso de uma pausa"', icon: '✋', expected: true, feedback: 'Excelente! Contar o que incomoda ajuda os adultos a ajudarem você.' }, { text: 'Usar fones ou pedir para ir a um lugar calmo', icon: '🎧', expected: true, feedback: 'Ótima estratégia! Cuidar do seu conforto é muito importante.' }, { text: 'Gritar mais alto que todos', icon: '📣', feedback: 'Quando o barulho incomoda, dá vontade de gritar. Avisar ou usar fones costuma ajudar mais.' }] },
    { id: 'm3-sentimento', levels: [2, 3], skill: 'Expressar sentimentos', visual: { chars: [{ npc: 'teo', expr: 'tristeza' }], props: '🧸💔' },
      prompt: 'Seu brinquedo favorito quebrou e você está triste. O que pode fazer?',
      options: [{ text: 'Contar a um adulto: "Estou triste"', icon: '🗣️', expected: true, feedback: 'Muito bem! Falar o que sentimos ajuda as pessoas a nos apoiarem.' }, { text: 'Mostrar o cartão da tristeza', icon: '😢', expected: true, feedback: 'Isso também é comunicar! Cartões e imagens são formas valiosas de se expressar.' }, { text: 'Guardar só para mim', icon: '🤐', feedback: 'Às vezes queremos ficar quietos, e tudo bem. Quando quiser, contar para alguém pode aliviar.' }] },
    { id: 'm3-escolha', levels: [1, 2, 3], skill: 'Escolher entre opções', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🍌❓🍇' },
      prompt: 'A professora pergunta: "Você quer banana ou uva?". Como você pode responder?',
      options: [{ text: 'Dizer ou apontar a fruta que quer', icon: '👉', expected: true, feedback: 'Isso! Escolher e mostrar sua escolha é se comunicar. Qualquer fruta vale!' }, { text: 'Não responder', icon: '😶', feedback: 'Se for difícil falar, apontar para a fruta já é uma resposta. A professora vai entender.' }] },
    { id: 'm3-pergunta-nome', levels: [2, 3], skill: 'Responder perguntas', visual: { chars: [{ npc: 'lia', expr: 'alegria' }], props: '❓' },
      prompt: 'Uma criança pergunta: "Qual é o seu nome?". O que você pode responder?',
      options: [{ text: 'Dizer seu nome', icon: '🗣️', expected: true, feedback: 'Isso mesmo! Você também pode perguntar: "E o seu?"' }, { text: 'Falar sobre outro assunto', icon: '🔀', feedback: 'Responder a pergunta primeiro ajuda a conversa a continuar.' }, { text: 'Mostrar um crachá ou cartão com o nome', icon: '🪪', expected: true, feedback: 'Ótima alternativa! Mostrar o nome por escrito também é comunicar.' }] },
    { id: 'm3-quer-conversar', levels: [3, 4], skill: 'Perceber sinais de conversa', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '👋💬' },
      prompt: 'Uma colega chega perto, sorri e diz seu nome. O que isso pode significar?',
      options: [{ text: 'Ela quer conversar com você', icon: '💬', expected: true, feedback: 'Isso! Chegar perto, sorrir e chamar pelo nome são sinais de que alguém quer conversar.' }, { text: 'Ela está brava', icon: '😠', feedback: 'O sorriso costuma indicar que a pessoa está amigável. Se ficar em dúvida, pode perguntar: "Oi, tudo bem?"' }, { text: 'Ela quer que você vá embora', icon: '🚪', feedback: 'Quando alguém quer espaço, geralmente se afasta. Chegar perto sorrindo é um convite para conversar.' }] },
    { id: 'm3-precisa-espaco', levels: [3, 4], skill: 'Perceber necessidade de espaço', visual: { chars: [{ npc: 'caio', expr: 'tristeza' }], props: '🎧🪑' },
      prompt: 'Lucas está de fones, de costas, e responde baixinho "agora não". O que isso pode significar?',
      options: [{ text: 'Ele precisa de um tempo sozinho agora', icon: '🫧', expected: true, feedback: 'Isso! Respeitar o espaço dele é uma forma de cuidado. Você pode tentar conversar mais tarde.' }, { text: 'Ele quer que você fale mais alto', icon: '📢', feedback: '"Agora não" e os fones mostram que ele precisa de um tempo. Falar mais alto pode incomodar.' }, { text: 'Ele não gosta de você', icon: '💔', feedback: 'Precisar de espaço não quer dizer que ele não gosta de você. Todo mundo precisa de um tempo às vezes.' }] },
    { id: 'm3-dor', levels: [2, 3, 4], skill: 'Comunicar desconforto', visual: { chars: [{ npc: 'lia', expr: 'tristeza' }], props: '🤕' },
      prompt: 'Você caiu e o joelho está doendo. O que pode fazer?',
      options: [{ text: 'Avisar um adulto e mostrar onde dói', icon: '🩹', expected: true, feedback: 'Muito bem! Mostrar onde dói ajuda o adulto a cuidar de você.' }, { text: 'Esconder o machucado', icon: '🙈', feedback: 'Às vezes temos vergonha, mas avisar é importante para cuidar do machucado.' }, { text: 'Usar a prancha: "dor" + "joelho"', icon: '🗂️', expected: true, feedback: 'Excelente! A prancha de comunicação é uma ótima forma de avisar.' }] },
    { id: 'm3-recusar', levels: [3, 4], skill: 'Expressar preferências', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🍕🙅' },
      prompt: 'Oferecem uma comida que você não quer. Como você pode recusar?',
      options: [{ text: '"Não, {obrigado|obrigada}."', icon: '🙅', expected: true, feedback: 'Perfeito! Recusar com educação é um direito seu.' }, { text: 'Empurrar o prato com força', icon: '💥', feedback: 'Dá para entender que você não quer. Um "não, {obrigado|obrigada}" comunica isso de um jeito mais tranquilo.' }, { text: 'Comer mesmo sem querer', icon: '😖', feedback: 'Você não precisa aceitar o que não quer. Dizer "não, {obrigado|obrigada}" é uma ótima opção.' }] },
    { id: 'm3-teen-ajuda', levels: [4], skill: 'Solicitar ajuda', visual: { chars: [{ npc: 'lia', expr: 'frustracao' }], props: '📐📚' },
      prompt: 'Você não entendeu a explicação de matemática. O que pode fazer?',
      options: [{ text: 'Perguntar ao professor depois da aula ou por mensagem', icon: '✉️', expected: true, feedback: 'Ótimo! Escolher o momento que é mais confortável para perguntar funciona muito bem.' }, { text: 'Pedir para um colega explicar de novo', icon: '🧑‍🤝‍🧑', expected: true, feedback: 'Boa! Colegas muitas vezes explicam com outras palavras.' }, { text: 'Fingir que entendeu', icon: '🙂', feedback: 'É comum ficar com vergonha de perguntar. Mas tirar a dúvida ajuda muito nas próximas aulas.' }] }
  ];

  /* ---------- Módulo 4: histórias com consequências ---------- */
  const M4 = [
    { id: 'm4-participar', levels: [1, 2, 3], skill: 'Incluir outras pessoas', scene: 'parque', visual: { chars: [{ npc: 'lia', expr: 'alegria' }, { npc: 'teo', expr: 'neutro' }], props: '🏰' },
      prompt: 'Você está brincando de castelo de areia e o Téo quer participar. O que você pode fazer?',
      options: [
        { text: 'Convidar: "Vem! Você faz a torre"', icon: '🤝', expected: true, feedback: 'O Téo fica feliz e o castelo fica ainda maior com a ajuda dele!' },
        { text: 'Dizer "Agora não, quero brincar {sozinho|sozinha}"', icon: '🧍', feedback: 'Tudo bem querer brincar {sozinho|sozinha} às vezes! O Téo entende e vocês podem brincar juntos mais tarde.' },
        { text: 'Virar de costas sem responder', icon: '🔄', feedback: 'O Téo fica sem saber o que você quer e pode ficar confuso. Responder, mesmo que seja "agora não", ajuda.' }
      ] },
    { id: 'm4-quebrou', levels: [2, 3], skill: 'Assumir responsabilidade', scene: 'casa', visual: { chars: [{ npc: 'jessye', expr: 'medo' }], props: '🏺💔' },
      prompt: 'Sem querer, você esbarrou e o vaso quebrou. O que você pode fazer?',
      options: [
        { text: 'Contar para um adulto o que aconteceu', icon: '🗣️', expected: true, feedback: 'O adulto agradece a sinceridade, recolhe os cacos com segurança e diz que acidentes acontecem.' },
        { text: 'Esconder os pedaços', icon: '🙈', feedback: 'Alguém pode se machucar com os cacos. Sentir medo é normal, mas contar é mais seguro.' },
        { text: 'Dizer que foi o gato', icon: '🐱', feedback: 'O adulto pode ficar confuso depois. Contar a verdade ajuda a resolver mais rápido.' }
      ] },
    { id: 'm4-perdeu-jogo', levels: [2, 3, 4], skill: 'Lidar com frustração', visual: { chars: [{ npc: 'teo', expr: 'frustracao' }], props: '🎲🏁' },
      prompt: 'Você perdeu no jogo de tabuleiro e está se sentindo {frustrado|frustrada}. O que você pode fazer?',
      options: [
        { text: 'Respirar fundo e dizer "Vamos jogar de novo?"', icon: '🌬️', expected: true, feedback: 'Respirar ajuda a frustração a passar. Na nova partida, todos se divertem!' },
        { text: 'Pedir uma pausa para se acalmar', icon: '⏸️', expected: true, feedback: 'Ótima ideia! Uma pausa ajuda a se sentir melhor, e depois dá para voltar ao jogo.' },
        { text: 'Jogar as peças longe', icon: '💥', feedback: 'Sentir frustração é natural. Mas as peças podem se perder e o jogo acaba. Uma pausa ajuda mais.' }
      ] },
    { id: 'm4-lanche', levels: [1, 2, 3], skill: 'Dividir', scene: 'escola', visual: { chars: [{ npc: 'caio', expr: 'tristeza' }], props: '🍪🍪🍪' },
      prompt: 'Lucas esqueceu o lanche dele. Você tem três biscoitos. O que pode fazer?',
      options: [
        { text: 'Oferecer um biscoito', icon: '🍪', expected: true, feedback: 'O Lucas sorri e agradece. Vocês lancham juntos!' },
        { text: 'Avisar a professora que o Lucas está sem lanche', icon: '🧑‍🏫', expected: true, feedback: 'Também ajuda! A professora encontra um lanche para o Lucas.' },
        { text: 'Comer tudo rapidinho', icon: '😋', feedback: 'Seu lanche é seu, e tudo bem. O Lucas fica com fome; avisar a professora pode ajudar ele.' }
      ] },
    { id: 'm4-mudanca', levels: [2, 3, 4], skill: 'Lidar com mudanças', scene: 'escola', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '📅🔄' },
      prompt: 'Hoje a aula de educação física foi trocada por aula de música. O que você pode fazer?',
      options: [
        { text: 'Perguntar: "Quando vai ter educação física?"', icon: '❓', expected: true, feedback: 'A professora explica que será amanhã. Saber o novo horário traz tranquilidade.' },
        { text: 'Olhar a rotina visual para entender a mudança', icon: '🗓️', expected: true, feedback: 'Ótimo! A rotina ajuda a se organizar quando algo muda.' },
        { text: 'Ficar muito {chateado|chateada} e sair da sala', icon: '🚪', feedback: 'Mudanças podem ser difíceis, e é normal ficar {chateado|chateada}. Pedir para entender o que mudou costuma ajudar.' }
      ] },
    { id: 'm4-provocacao', levels: [3, 4], skill: 'Buscar apoio', scene: 'escola', visual: { chars: [{ npc: 'bia', expr: 'tristeza' }], props: '💬😞' },
      prompt: 'Um colega fica fazendo piadas que deixam você desconfortável. O que você pode fazer?',
      options: [
        { text: 'Dizer com firmeza: "Não gosto disso, pare."', icon: '✋', expected: true, feedback: 'Falar com firmeza mostra seus limites. Se continuar, procure um adulto.' },
        { text: 'Contar para um adulto de confiança', icon: '🧑‍🏫', expected: true, feedback: 'Excelente! Adultos podem ajudar a resolver. Pedir ajuda é sinal de força.' },
        { text: 'Guardar segredo e ficar triste {sozinho|sozinha}', icon: '🤐', feedback: 'Você não precisa enfrentar isso {sozinho|sozinha}. Contar para alguém de confiança pode ajudar muito.' }
      ] },
    { id: 'm4-amigo-triste', levels: [2, 3, 4], skill: 'Empatia', visual: { chars: [{ npc: 'lia', expr: 'tristeza' }], props: '🌧️' },
      prompt: 'Sua amiga Lia está quietinha e com cara de tristeza. O que você pode fazer?',
      options: [
        { text: 'Perguntar: "Você está bem? Quer ajuda?"', icon: '💛', expected: true, feedback: 'Lia conta que está com saudade da avó. Ela se sente acolhida com sua pergunta.' },
        { text: 'Sentar perto dela em silêncio', icon: '🪑', expected: true, feedback: 'Estar perto também é uma forma de apoio! Às vezes, companhia é o que a pessoa precisa.' },
        { text: 'Rir para ela ficar feliz', icon: '😂', feedback: 'Querer animar é gentil! Mas rir pode parecer que você não percebeu a tristeza. Perguntar como ela está ajuda mais.' }
      ] },
    { id: 'm4-fila-mercado', levels: [3, 4], skill: 'Autonomia', scene: 'supermercado', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🛒🧾' },
      prompt: 'No caixa do mercado, a moça diz um valor diferente do que você esperava. O que você pode fazer?',
      options: [
        { text: 'Perguntar com calma: "Pode conferir, por favor?"', icon: '🧾', expected: true, feedback: 'Ela confere e percebe que um produto passou duas vezes. Problema resolvido!' },
        { text: 'Pagar sem falar nada', icon: '💸', feedback: 'Pode dar certo, mas você pode pagar a mais. Perguntar é seu direito e é comum.' },
        { text: 'Sair sem as compras', icon: '🚶', feedback: 'Situações inesperadas podem ser estressantes. Pedir para conferir resolve sem perder as compras.' }
      ] },
    { id: 'm4-teen-convite', levels: [4], skill: 'Expressar limites', visual: { chars: [{ npc: 'caio', expr: 'neutro' }, { npc: 'teo', expr: 'alegria' }], props: '🎤🔊' },
      prompt: 'Seus colegas convidam você para um show muito barulhento. Você não se sente confortável com barulho. O que pode fazer?',
      options: [
        { text: 'Agradecer e sugerir outro programa juntos', icon: '🎬', expected: true, feedback: 'Os colegas aceitam ir ao cinema no fim de semana. Todos se divertem!' },
        { text: 'Ir com protetor auricular e combinar uma pausa', icon: '🎧', expected: true, feedback: 'Ótima adaptação! Planejar ajuda você a aproveitar do seu jeito.' },
        { text: 'Ir sem dizer nada e passar mal', icon: '😖', feedback: 'Você não precisa aguentar desconforto para fazer parte. Falar sobre o que precisa é importante.' }
      ] },
    { id: 'm4-teen-discordar', levels: [4], skill: 'Resolver conflitos', scene: 'escola', visual: { chars: [{ npc: 'jessye', expr: 'raiva' }, { npc: 'teo', expr: 'neutro' }], props: '📊' },
      prompt: 'No trabalho em grupo, você discorda da ideia de uma colega. O que você pode fazer?',
      options: [
        { text: 'Dizer: "Tenho outra ideia, posso explicar?"', icon: '💡', expected: true, feedback: 'O grupo escuta e decide juntar as duas ideias. Discordar com respeito ajuda o trabalho.' },
        { text: 'Dizer que a ideia dela é ruim', icon: '👎', feedback: 'Sua opinião é importante! Falar da sua ideia sem criticar a dela deixa a conversa mais tranquila.' },
        { text: 'Aceitar tudo sem falar nada', icon: '🤐', feedback: 'Às vezes é difícil discordar. Suas ideias também têm valor e merecem ser ouvidas.' }
      ] }
  ];

  /* ---------- Módulo 5: lugares ---------- */
  const PLACES = [
    { id: 'casa', name: 'Casa', emoji: '🏠', bg: 'linear-gradient(160deg,#fff4e0,#ffe2c2)', unlockAt: 0 },
    { id: 'escola', name: 'Escola', emoji: '🏫', bg: 'linear-gradient(160deg,#e6f0ff,#cfe0ff)', unlockAt: 0 },
    { id: 'parque', name: 'Parque', emoji: '🌳', bg: 'linear-gradient(160deg,#e4f7e8,#c8edd2)', unlockAt: 0 },
    { id: 'supermercado', name: 'Supermercado', emoji: '🛒', bg: 'linear-gradient(160deg,#fff7d6,#ffe9a8)', unlockAt: 0 },
    { id: 'festa', name: 'Festa de aniversário', emoji: '🎂', bg: 'linear-gradient(160deg,#ffe6ef,#ffd0e0)', unlockAt: 2 },
    { id: 'restaurante', name: 'Restaurante', emoji: '🍽️', bg: 'linear-gradient(160deg,#f3eaff,#e2d2ff)', unlockAt: 4 },
    { id: 'consultorio', name: 'Consultório', emoji: '🩺', bg: 'linear-gradient(160deg,#e0f7f7,#c3eeee)', unlockAt: 6 },
    { id: 'transporte', name: 'Transporte público', emoji: '🚌', bg: 'linear-gradient(160deg,#eef1f5,#d9e0ea)', unlockAt: 8 }
  ];
  const place = id => PLACES.find(p => p.id === id);

  const M5 = [
    // Casa
    { id: 'm5-casa-1', place: 'casa', levels: [1, 2], skill: 'Rotina em casa', visual: { props: '🪥🦷' }, prompt: 'Acordou de manhã! O que fazemos depois do café?',
      options: [{ text: 'Escovar os dentes', icon: '🪥', expected: true, feedback: 'Isso! Escovar os dentes depois de comer deixa o sorriso limpinho.' }, { text: 'Dormir de novo', icon: '😴', feedback: 'Às vezes dá vontade! Mas depois do café é hora de escovar os dentes.' }] },
    { id: 'm5-casa-2', place: 'casa', levels: [2, 3], skill: 'Convivência em casa', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '📞' }, prompt: 'Um adulto está ao telefone e você quer contar uma novidade. O que pode fazer?',
      options: [{ text: 'Esperar a ligação terminar', icon: '⏳', expected: true, feedback: 'Muito bem! Esperar mostra respeito. Logo ele vai poder te ouvir.' }, { text: 'Tocar no braço e esperar ele olhar', icon: '👆', expected: true, feedback: 'Boa! Um toque leve avisa que você precisa falar, sem interromper.' }, { text: 'Falar bem alto por cima', icon: '📢', feedback: 'Sua novidade é importante! Mas fica difícil para ele ouvir as duas pessoas. Esperar um pouquinho ajuda.' }] },
    { id: 'm5-casa-3', place: 'casa', levels: [3, 4], skill: 'Autonomia', visual: { props: '👕🧺' }, prompt: 'Sua roupa preferida está suja e você quer usar amanhã. O que você pode fazer?',
      options: [{ text: 'Colocar no cesto e combinar quando será lavada', icon: '🧺', expected: true, feedback: 'Excelente! Planejar ajuda a ter a roupa limpa quando precisar.' }, { text: 'Escolher outra roupa para amanhã', icon: '👚', expected: true, feedback: 'Boa solução! Ter uma segunda opção ajuda quando algo muda.' }, { text: 'Usar suja mesmo', icon: '🤢', feedback: 'É compreensível querer a roupa preferida! Mas roupa limpa é mais confortável e higiênica.' }] },
    // Escola
    { id: 'm5-escola-1', place: 'escola', levels: [1, 2], skill: 'Rotina escolar', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🎒' }, prompt: 'Chegou na sala de aula. Onde você guarda a mochila?',
      options: [{ text: 'No lugar das mochilas', icon: '🎒', expected: true, feedback: 'Isso! Cada coisa no seu lugar deixa a sala organizada.' }, { text: 'No meio do chão', icon: '⬇️', feedback: 'Alguém pode tropeçar! O lugar das mochilas é mais seguro.' }] },
    { id: 'm5-escola-2', place: 'escola', levels: [2, 3], skill: 'Comunicação na escola', visual: { chars: [{ npc: 'adulto', expr: 'neutro' }], props: '✋📚' }, prompt: 'Você quer fazer uma pergunta durante a aula. O que pode fazer?',
      options: [{ text: 'Levantar a mão e esperar', icon: '✋', expected: true, feedback: 'Perfeito! Levantar a mão avisa a professora que você quer falar.' }, { text: 'Falar alto na hora', icon: '🗣️', feedback: 'Sua pergunta é importante! Levantar a mão ajuda a professora a ouvir cada um na sua vez.' }, { text: 'Desistir de perguntar', icon: '🤐', feedback: 'Perguntas ajudam a aprender! Você também pode perguntar no fim da aula.' }] },
    { id: 'm5-escola-3', place: 'escola', levels: [3, 4], skill: 'Recreio', visual: { chars: [{ npc: 'teo', expr: 'alegria' }, { npc: 'bia', expr: 'alegria' }], props: '🔔' }, prompt: 'O recreio está muito cheio e barulhento para você. O que pode fazer?',
      options: [{ text: 'Ir a um lugar mais calmo, como a biblioteca, com permissão', icon: '📚', expected: true, feedback: 'Ótima estratégia! Escolher um lugar tranquilo ajuda a recarregar as energias.' }, { text: 'Conversar com um amigo num canto mais tranquilo', icon: '🧑‍🤝‍🧑', expected: true, feedback: 'Muito bom! Dá para aproveitar o recreio do seu jeito.' }, { text: 'Ficar no meio do barulho sem avisar ninguém', icon: '😣', feedback: 'Você não precisa aguentar o desconforto. Avisar um adulto ou procurar um lugar calmo ajuda.' }] },
    // Parque
    { id: 'm5-parque-1', place: 'parque', levels: [1, 2], skill: 'Brincar com segurança', visual: { props: '🛝🧒' }, prompt: 'Como descemos no escorregador?',
      options: [{ text: '{Sentado|Sentada}, um de cada vez', icon: '🛝', expected: true, feedback: 'Isso! {Sentado|Sentada} e um de cada vez é seguro e divertido.' }, { text: 'Todos juntos de pé', icon: '🤸', feedback: 'Assim alguém pode cair. Sentado e um de cada vez é mais seguro.' }] },
    { id: 'm5-parque-2', place: 'parque', levels: [2, 3], skill: 'Brincar juntos', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🪁' }, prompt: 'Você está no balanço há bastante tempo e a Lia está esperando. O que pode fazer?',
      options: [{ text: 'Balançar mais um pouco e dar a vez', icon: '🔁', expected: true, feedback: 'Muito bem! Revezar deixa todo mundo brincar.' }, { text: 'Combinar: "Mais 5 balançadas e é sua vez"', icon: '🖐️', expected: true, feedback: 'Excelente! Combinar deixa claro quando vai ser a vez dela.' }, { text: 'Ficar o dia todo no balanço', icon: '⏰', feedback: 'O balanço é muito bom! Mas a Lia também quer brincar. Combinar um tempo ajuda.' }] },
    { id: 'm5-parque-3', place: 'parque', levels: [3, 4], skill: 'Segurança', visual: { props: '🧍❓' }, prompt: 'Você se afastou e não encontra quem estava com você no parque. O que pode fazer?',
      options: [{ text: 'Ficar parado e pedir ajuda a um funcionário ou segurança', icon: '👮', expected: true, feedback: 'Isso! Ficar em um lugar e pedir ajuda a quem trabalha ali é o mais seguro.' }, { text: 'Ligar ou mandar mensagem para o responsável', icon: '📱', expected: true, feedback: 'Ótimo! Se tiver celular, avisar o responsável é uma excelente escolha.' }, { text: 'Sair andando para casa {sozinho|sozinha}', icon: '🚶', feedback: 'É normal sentir medo nessa hora. Ficar parado e pedir ajuda é mais seguro do que sair andando.' }] },
    // Supermercado
    { id: 'm5-mercado-1', place: 'supermercado', levels: [1, 2], skill: 'Comportamento em público', visual: { props: '🛒🍎' }, prompt: 'No mercado, onde colocamos as frutas que vamos comprar?',
      options: [{ text: 'No carrinho', icon: '🛒', expected: true, feedback: 'Isso! As compras vão no carrinho até o caixa.' }, { text: 'No bolso', icon: '👖', feedback: 'No bolso as frutas podem amassar. O carrinho é o lugar certo.' }] },
    { id: 'm5-mercado-2', place: 'supermercado', levels: [2, 3], skill: 'Esperar a vez', visual: { chars: [{ npc: 'adulto', expr: 'neutro' }], props: '🧾🧍🧍' }, prompt: 'A fila do caixa está grande. O que você pode fazer enquanto espera?',
      options: [{ text: 'Esperar com calma, contando os produtos', icon: '🔢', expected: true, feedback: 'Ótima ideia! Contar ajuda o tempo a passar.' }, { text: 'Pedir ao adulto algo para segurar', icon: '🤲', expected: true, feedback: 'Boa! Ajudar o adulto deixa a espera mais tranquila.' }, { text: 'Correr pelos corredores', icon: '🏃', feedback: 'Esperar cansa, é verdade! Mas correndo você pode se perder. Ficar perto do adulto é mais seguro.' }] },
    { id: 'm5-mercado-3', place: 'supermercado', levels: [3, 4], skill: 'Autonomia', visual: { props: '📝🥛' }, prompt: 'Você foi comprar leite e não encontra no corredor. O que pode fazer?',
      options: [{ text: 'Perguntar a um funcionário onde fica o leite', icon: '🙋', expected: true, feedback: 'Excelente! Funcionários do mercado estão ali para ajudar.' }, { text: 'Olhar as placas no alto dos corredores', icon: '🪧', expected: true, feedback: 'Ótima estratégia! As placas mostram o que tem em cada corredor.' }, { text: 'Ir embora sem o leite', icon: '🚶', feedback: 'Pode ser difícil procurar, mas pedir ajuda resolve rápido.' }] },
    // Festa
    { id: 'm5-festa-1', place: 'festa', levels: [1, 2], skill: 'Celebrar', visual: { chars: [{ npc: 'jessye', expr: 'alegria' }], props: '🎂🎈' }, prompt: 'É aniversário da Jessye! O que podemos dizer para ela?',
      options: [{ text: '"Parabéns, Jessye!"', icon: '🎉', expected: true, feedback: 'Isso! A Jessye fica muito feliz com seu parabéns.' }, { text: '"Quero o bolo agora!"', icon: '🍰', feedback: 'O bolo parece delicioso! Primeiro damos parabéns, depois vem o bolo.' }] },
    { id: 'm5-festa-2', place: 'festa', levels: [2, 3], skill: 'Lidar com barulho', visual: { chars: [{ npc: 'teo', expr: 'medo' }], props: '🎈💥' }, prompt: 'Na festa, os balões estouram e o barulho incomoda você. O que pode fazer?',
      options: [{ text: 'Tapar os ouvidos ou usar fones', icon: '🎧', expected: true, feedback: 'Muito bem! Proteger os ouvidos é cuidar de você.' }, { text: 'Pedir para ir a um lugar mais calmo', icon: '🚪', expected: true, feedback: 'Ótima ideia! Uma pausa num lugar tranquilo ajuda a voltar para a festa depois.' }, { text: 'Ficar perto dos balões aguentando', icon: '😖', feedback: 'Você não precisa aguentar o que incomoda. Avisar um adulto ou usar fones ajuda.' }] },
    { id: 'm5-festa-3', place: 'festa', levels: [3, 4], skill: 'Conversar', visual: { chars: [{ npc: 'lia', expr: 'neutro' }, { npc: 'caio', expr: 'neutro' }], props: '🥤' }, prompt: 'Na festa, você não conhece quase ninguém. O que você pode fazer?',
      options: [{ text: 'Se apresentar para uma pessoa: "Oi, sou {amigo|amiga} da Jessye"', icon: '👋', expected: true, feedback: 'Ótimo! Falar de quem vocês conhecem em comum é um bom começo de conversa.' }, { text: 'Ficar perto do aniversariante ou de quem você conhece', icon: '🧑‍🤝‍🧑', expected: true, feedback: 'Boa! Ficar com alguém conhecido traz segurança.' }, { text: 'Ir embora sem se despedir', icon: '🚪', feedback: 'Lugares novos podem cansar. Se quiser ir embora, avisar e se despedir é importante.' }] },
    // Restaurante
    { id: 'm5-rest-1', place: 'restaurante', levels: [1, 2], skill: 'Comportamento em público', visual: { props: '🍽️🍝' }, prompt: 'No restaurante, como esperamos a comida chegar?',
      options: [{ text: '{Sentado|Sentada} à mesa', icon: '🪑', expected: true, feedback: 'Isso! {Sentado|Sentada} à mesa, o garçom consegue trazer a comida.' }, { text: 'Correndo entre as mesas', icon: '🏃', feedback: 'O garçom pode tropeçar com os pratos. Esperar sentado é mais seguro. Desenhar ajuda a passar o tempo!' }] },
    { id: 'm5-rest-2', place: 'restaurante', levels: [2, 3, 4], skill: 'Pedir', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '📋' }, prompt: 'O garçom pergunta o que você quer comer. O que você pode fazer?',
      options: [{ text: 'Dizer ou apontar no cardápio o que quer', icon: '👉', expected: true, feedback: 'Excelente! Apontar no cardápio também é uma forma ótima de pedir.' }, { text: 'Pedir para o adulto ajudar a escolher', icon: '🤝', expected: true, feedback: 'Boa! Pedir ajuda para escolher é totalmente válido.' }, { text: 'Não responder', icon: '😶', feedback: 'Às vezes é difícil falar com quem não conhecemos. Apontar no cardápio pode ajudar.' }] },
    { id: 'm5-rest-3', place: 'restaurante', levels: [4], skill: 'Autonomia', visual: { props: '🧾💳' }, prompt: 'A comida veio diferente do que você pediu. O que você pode fazer?',
      options: [{ text: 'Chamar o garçom e explicar com calma', icon: '🙋', expected: true, feedback: 'O garçom pede desculpas e traz o prato certo. Falar resolveu!' }, { text: 'Comer mesmo assim, se não se importar', icon: '🍽️', expected: true, feedback: 'Também vale, se você estiver confortável! A escolha é sua.' }, { text: 'Reclamar muito alto', icon: '📢', feedback: 'É chato quando vem errado! Explicar com calma costuma resolver mais rápido.' }] },
    // Consultório
    { id: 'm5-cons-1', place: 'consultorio', levels: [1, 2], skill: 'Cuidar da saúde', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🩺' }, prompt: 'A médica quer ouvir seu coração com o estetoscópio. O que acontece?',
      options: [{ text: 'Ela encosta o aparelho no peito, e não dói', icon: '💓', expected: true, feedback: 'Isso! O estetoscópio é geladinho, mas não dói.' }, { text: 'Vai doer muito', icon: '😨', feedback: 'É normal sentir medo do que não conhecemos. O estetoscópio só escuta, não dói.' }] },
    { id: 'm5-cons-2', place: 'consultorio', levels: [2, 3, 4], skill: 'Comunicar desconforto', visual: { chars: [{ npc: 'teo', expr: 'medo' }], props: '🏥⏳' }, prompt: 'Na sala de espera, você está {nervoso|nervosa}. O que pode ajudar?',
      options: [{ text: 'Respirar devagar, contando até 4', icon: '🌬️', expected: true, feedback: 'Respirar devagar acalma o corpo. Ótima escolha!' }, { text: 'Usar um objeto preferido ou fones', icon: '🧸', expected: true, feedback: 'Objetos preferidos trazem conforto. Muito bem!' }, { text: 'Contar ao adulto: "Estou {nervoso|nervosa}"', icon: '🗣️', expected: true, feedback: 'Falar o que sente ajuda o adulto a te apoiar.' }] },
    { id: 'm5-cons-3', place: 'consultorio', levels: [3, 4], skill: 'Autonomia', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '📋❓' }, prompt: 'O médico explicou algo que você não entendeu. O que pode fazer?',
      options: [{ text: 'Pedir: "Pode explicar de outro jeito?"', icon: '❓', expected: true, feedback: 'Excelente! É seu direito entender o que acontece com sua saúde.' }, { text: 'Pedir para escrever ou desenhar', icon: '📝', expected: true, feedback: 'Boa! Ver escrito ajuda muitas pessoas a entender.' }, { text: 'Concordar sem entender', icon: '🙂', feedback: 'É comum ficar sem jeito de perguntar. Mas o médico gosta quando você tira dúvidas.' }] },
    // Transporte
    { id: 'm5-transp-1', place: 'transporte', levels: [1, 2], skill: 'Segurança', visual: { props: '🚌💺' }, prompt: 'Dentro do ônibus, como ficamos seguros?',
      options: [{ text: '{Sentado|Sentada} ou segurando na barra', icon: '💺', expected: true, feedback: 'Isso! Assim você não cai quando o ônibus freia.' }, { text: 'Pulando no corredor', icon: '🤸', feedback: 'O ônibus balança e você pode cair. {Sentado|Sentada} ou segurando é mais seguro.' }] },
    { id: 'm5-transp-2', place: 'transporte', levels: [2, 3, 4], skill: 'Gentileza', visual: { chars: [{ npc: 'adulto', expr: 'neutro' }], props: '🚇👵' }, prompt: 'Você está {sentado|sentada} e entra uma senhora idosa. Não há lugares livres. O que pode fazer?',
      options: [{ text: 'Oferecer o lugar a ela', icon: '💺', expected: true, feedback: 'Que gentil! A senhora agradece e viaja mais segura.' }, { text: 'Continuar {sentado|sentada} sem perceber', icon: '📱', feedback: 'Às vezes não percebemos quem entra. Olhar em volta de vez em quando ajuda a notar quem precisa.' }] },
    { id: 'm5-transp-3', place: 'transporte', levels: [3, 4], skill: 'Autonomia', visual: { props: '🚏🗺️' }, prompt: 'Você não sabe em qual ponto descer. O que pode fazer?',
      options: [{ text: 'Perguntar ao motorista ou cobrador', icon: '🙋', expected: true, feedback: 'Isso! Eles conhecem o caminho e podem avisar quando chegar.' }, { text: 'Acompanhar o trajeto em um aplicativo de mapas', icon: '📱', expected: true, feedback: 'Ótima estratégia de autonomia!' }, { text: 'Descer em qualquer ponto', icon: '🎲', feedback: 'Você pode acabar longe do destino. Perguntar ou usar o mapa ajuda.' }] }
  ];

  /* ---------- Prancha de comunicação alternativa (CAA) ----------
     Cada figura: { cat, label, e (emoji) | emo (personagem 3D com a emoção), say (texto falado, opcional) } */
  const AAC_CATS = {
    principais: 'Principais', frases: 'Frases prontas', respostas: 'Respostas', acoes: 'Ações', necessidades: 'Necessidades',
    sentimentos: 'Sentimentos', corpo: 'Corpo e dor', comidas: 'Comidas', bebidas: 'Bebidas', pessoas: 'Pessoas',
    lugares: 'Lugares', brincar: 'Brincar', escola: 'Escola', tempo: 'Tempo e rotina', descrever: 'Descrever', minhas: 'Minhas figuras'
  };
  const sym = (cat, list) => list.map(x => Object.assign({ cat }, Array.isArray(x) ? { label: x[0], e: x[1], say: x[2] } : x));
  const AAC = [].concat(
    sym('respostas', [['Sim', '👍'], ['Não', '👎'], ['Não sei', '🤷'], ['Espera', '✋'], ['Por favor', '🙏'], ['{Obrigado|Obrigada}', '💛'], ['Oi', '👋'], ['Tchau', '🖐️'], ['De novo', '🔁'], ['Gostei', '😍'], ['Não gostei', '😖'], ['Desculpa', '🥺'], ['Talvez', '🤔'], ['Pronto', '✅']]),
    sym('acoes', [['Eu quero', '🙋'], ['Não quero', '🙅'], ['Mais', '➕'], ['Acabou', '🏁'], ['Pausa', '⏸️'], ['Ajuda', '🆘'], ['Parar', '🛑'], ['Comer', '🍽️'], ['Beber', '🥤'], ['Ir', '🚶'], ['Brincar', '🧸'], ['Olhar', '👀'], ['Ouvir', '👂'], ['Falar', '🗣️'], ['Abrir', '📂'], ['Fechar', '📁'], ['Pegar', '🤏'], ['Dar', '🤲'], ['Sentar', '🪑'], ['Levantar', '🧍'], ['Desenhar', '🖍️'], ['Ler', '📖'], ['Dormir', '😴'], ['Lavar as mãos', '🧼'], ['Tomar banho', '🛁'], ['Escovar os dentes', '🪥'], ['Vestir', '👕'], ['Abraçar', '🤗']]),
    sym('necessidades', [['Água', '💧'], ['Banheiro', '🚻'], ['Fome', '🍎', 'Estou com fome'], ['Sede', '🥤', 'Estou com sede'], ['Sono', '🥱', 'Estou com sono'], ['Silêncio', '🤫'], ['Abraço', '🤗'], ['Ficar {sozinho|sozinha}', '🫧'], ['Fones de ouvido', '🎧'], ['Frio', '🥶', 'Estou com frio'], ['Calor', '🥵', 'Estou com calor'], ['Remédio', '💊'], ['Trocar de roupa', '👚'], ['Ir para casa', '🏠'], ['Luz mais fraca', '🔅'], ['Objeto preferido', '🧸']]),
    [
      { cat: 'sentimentos', label: 'Feliz', emo: 'alegria', say: 'Estou feliz' }, { cat: 'sentimentos', label: 'Triste', emo: 'tristeza', say: 'Estou triste' },
      { cat: 'sentimentos', label: '{Bravo|Brava}', emo: 'raiva', say: 'Estou {bravo|brava}' }, { cat: 'sentimentos', label: 'Com medo', emo: 'medo', say: 'Estou com medo' },
      { cat: 'sentimentos', label: '{Surpreso|Surpresa}', emo: 'surpresa', say: 'Estou {surpreso|surpresa}' }, { cat: 'sentimentos', label: '{Calmo|Calma}', emo: 'calma', say: 'Estou {calmo|calma}' },
      { cat: 'sentimentos', label: '{Nervoso|Nervosa}', emo: 'ansiedade', e: '😟', say: 'Estou {nervoso|nervosa}' }, { cat: 'sentimentos', label: '{Confuso|Confusa}', emo: 'confusao', e: '😕', say: 'Estou {confuso|confusa}' },
      { cat: 'sentimentos', label: '{Cansado|Cansada}', emo: 'tedio', e: '😴', say: 'Estou {cansado|cansada}' }, { cat: 'sentimentos', label: '{Entediado|Entediada}', emo: 'tedio', e: '🥱', say: 'Estou {entediado|entediada}' },
      { cat: 'sentimentos', label: '{Orgulhoso|Orgulhosa}', emo: 'orgulho', e: '🏅', say: 'Estou {orgulhoso|orgulhosa}' }, { cat: 'sentimentos', label: 'Com nojo', emo: 'nojo', say: 'Estou com nojo' },
      { cat: 'sentimentos', label: 'Com carinho', emo: 'empatia', e: '🤗', say: 'Estou com carinho' }, { cat: 'sentimentos', label: '{Frustrado|Frustrada}', emo: 'frustracao', e: '😣', say: 'Estou {frustrado|frustrada}' }
    ],
    sym('corpo', [['Dor', '🤕', 'Estou com dor'], ['Cabeça', '🧠'], ['Barriga', '🫃'], ['Dente', '🦷'], ['Garganta', '🗣️'], ['Ouvido', '👂'], ['Olho', '👁️'], ['Nariz', '👃'], ['Mão', '✋'], ['Braço', '💪'], ['Perna', '🦵'], ['Pé', '🦶'], ['Machucado', '🩹'], ['Enjoo', '🤢', 'Estou enjoado'], ['Coceira', '🫳', 'Está coçando'], ['Febre', '🤒', 'Acho que estou com febre']]),
    sym('comidas', [['Fruta', '🍉'], ['Banana', '🍌'], ['Maçã', '🍎'], ['Uva', '🍇'], ['Pão', '🍞'], ['Arroz e feijão', '🍛'], ['Macarrão', '🍝'], ['Frango', '🍗'], ['Ovo', '🍳'], ['Biscoito', '🍪'], ['Bolo', '🍰'], ['Iogurte', '🥣'], ['Sorvete', '🍦'], ['Pizza', '🍕'], ['Batata frita', '🍟'], ['Salada', '🥗'], ['Lanche', '🥪'], ['Pipoca', '🍿']]),
    sym('bebidas', [['Água', '💧'], ['Suco', '🧃'], ['Leite', '🥛'], ['Achocolatado', '🍫'], ['Chá', '🍵'], ['Vitamina', '🥤'], ['Mais água', '🚰']]),
    sym('pessoas', [['Eu', '🙂'], ['Você', '👉'], ['Mamãe', '👩'], ['Papai', '👨'], ['Vovó', '👵'], ['Vovô', '👴'], ['Irmão', '👦'], ['Irmã', '👧'], ['Bebê', '👶'], ['Professora', '👩‍🏫'], ['Professor', '👨‍🏫'], ['Amigo', '🧒'], ['Médico', '🧑‍⚕️'], ['Terapeuta', '🧑‍💼'], ['Família', '👨‍👩‍👧'], ['Cachorro', '🐶'], ['Gato', '🐱']]),
    sym('lugares', [['Casa', '🏠'], ['Escola', '🏫'], ['Parque', '🌳'], ['Banheiro', '🚽'], ['Quarto', '🛏️'], ['Cozinha', '🍳'], ['Sala', '🛋️'], ['Mercado', '🛒'], ['Carro', '🚗'], ['Ônibus', '🚌'], ['Médico', '🏥'], ['Praia', '🏖️'], ['Piscina', '🏊'], ['Casa da vovó', '🏡'], ['Lá fora', '🌤️'], ['Lugar calmo', '🕊️']]),
    sym('brincar', [['Bola', '⚽'], ['Blocos', '🧱'], ['Quebra-cabeça', '🧩'], ['Tablet', '📱'], ['Televisão', '📺'], ['Música', '🎵'], ['Livro', '📚'], ['Desenho', '🎨'], ['Balanço', '🎠'], ['Escorregador', '🛝'], ['Bicicleta', '🚲'], ['Boneca', '🪆'], ['Carrinho', '🚗'], ['Massinha', '🟠'], ['Videogame', '🎮'], ['Dançar', '💃'], ['Correr', '🏃'], ['Bolhas de sabão', '🫧'], ['Dinossauro', '🦖'], ['Trem', '🚂']]),
    sym('escola', [['Lápis', '✏️'], ['Caderno', '📓'], ['Mochila', '🎒'], ['Tesoura', '✂️'], ['Cola', '🧴'], ['Lanche', '🥪'], ['Recreio', '🔔'], ['Tarefa', '📝'], ['Computador', '💻'], ['Educação física', '🤸'], ['Fila', '🧍‍♂️'], ['Não entendi', '❓', 'Eu não entendi'], ['Terminei', '✅', 'Eu terminei'], ['Posso ir?', '🚪', 'Posso ir?']]),
    sym('tempo', [['Agora', '⏱️'], ['Depois', '⏭️'], ['Primeiro', '1️⃣'], ['Hoje', '📅'], ['Amanhã', '🌅'], ['Ontem', '🔙'], ['Manhã', '🌞'], ['Tarde', '🌇'], ['Noite', '🌙'], ['Rápido', '⚡'], ['Devagar', '🐢'], ['Esperar', '⏳'], ['Fim de semana', '🎉'], ['Aniversário', '🎂']]),
    sym('descrever', [['Grande', '🐘'], ['Pequeno', '🐭'], ['Quente', '🔥'], ['Frio', '🧊'], ['Alto', '🔊', 'Está alto'], ['Baixo', '🔈'], ['Bom', '👍'], ['Ruim', '👎'], ['Bonito', '🌸'], ['Gostoso', '😋'], ['Sujo', '💩'], ['Limpo', '✨'], ['Molhado', '💦'], ['Cheio', '🈵'], ['Vazio', '🫙'], ['Azul', '🔵'], ['Vermelho', '🔴'], ['Verde', '🟢'], ['Amarelo', '🟡']]),
    sym('frases', [['Eu quero ir ao banheiro', '🚻'], ['Preciso de uma pausa', '⏸️'], ['Estou com dor', '🤕'], ['Me ajuda, por favor', '🆘'], ['Eu não entendi', '❓'], ['Está muito barulho', '🔊'], ['Quero ficar {sozinho|sozinha} um pouco', '🫧'], ['Estou com fome', '🍎'], ['Estou com sede', '💧'], ['Posso brincar?', '🧸'], ['Eu terminei', '✅'], ['Quero a minha mãe', '👩'], ['Quero o meu pai', '👨'], ['Quero ir para casa', '🏠'], ['Pode repetir, por favor?', '🔁'], ['Não gosto disso', '🙅'], ['Eu gosto de você', '💛'], ['Vamos brincar juntos?', '🤝'], ['Estou {cansado|cansada}', '🥱'], ['Está tudo bem', '👌']])
  );
  const AAC_CORE = ['Eu', 'Eu quero', 'Não quero', 'Mais', 'Acabou', 'Ajuda', 'Pausa', 'Sim', 'Não', 'Por favor', '{Obrigado|Obrigada}', 'Banheiro', 'Água', 'Comer', 'Brincar', 'Dor'];

  /* ---------- Recompensas ---------- */
  const MEDALS = [
    { id: 'primeira', icon: '🌱', name: 'Primeiro passo', desc: 'Concluiu a primeira atividade', test: s => s.rounds >= 1 },
    { id: 'emocoes', icon: '😊', name: '{Amigo|Amiga} das emoções', desc: '3 atividades de emoções', test: s => (s.byModule[1] || 0) >= 3 },
    { id: 'social', icon: '🤝', name: 'Coração gentil', desc: '3 atividades do dia a dia', test: s => (s.byModule[2] || 0) >= 3 },
    { id: 'comunica', icon: '💬', name: '{Comunicador|Comunicadora}', desc: '3 atividades de comunicação', test: s => (s.byModule[3] || 0) >= 3 },
    { id: 'historias', icon: '📖', name: '{Contador|Contadora} de histórias', desc: '3 histórias resolvidas', test: s => (s.byModule[4] || 0) >= 3 },
    { id: 'explorador', icon: '🧭', name: '{Explorador|Exploradora}', desc: 'Visitou 4 lugares diferentes', test: s => s.places >= 4 },
    { id: 'persistente', icon: '💪', name: 'Persistente', desc: 'Tentou novamente 10 vezes', test: s => s.retries >= 10 },
    { id: 'todos', icon: '🏆', name: '{Super explorador|Super exploradora}', desc: 'Jogou todos os 5 módulos', test: s => [1, 2, 3, 4, 5].every(m => s.byModule[m]) },
    { id: 'estrelas20', icon: '🌟', name: 'Céu estrelado', desc: 'Juntou 20 estrelas', test: s => s.stars >= 20 }
  ];

  const MESSAGES_EXPECTED = ['Muito bem! Você conseguiu!', 'Excelente escolha!', 'Você está aprendendo!', 'Que ótima ideia!', 'Isso mesmo!'];
  const MESSAGES_OTHER = ['Vamos pensar juntos?', 'Vamos tentar novamente?', 'Boa tentativa! Veja esta ideia:', 'Tudo bem! Vamos descobrir juntos.'];

  const ALL = {
    1: () => emotionFaceQuestions().concat(M1_SITUATIONS),
    2: () => M2, 3: () => M3, 4: () => M4, 5: () => M5
  };
  /** Novos módulos registram suas perguntas aqui (content2.js). */
  function register(id, fn, extra) {
    const base = ALL[id];
    ALL[id] = extra && base ? p => base(p).concat(fn(p)) : fn;
  }

  return { LEVELS, levelForAge, EMOTIONS, CONFUSABLE, AAC_CORE, emo, NPCS, MODULES, PLACES, place, M5, AAC, AAC_CATS, MEDALS, MESSAGES_EXPECTED, MESSAGES_OTHER, register, questionsFor: (m, p) => (ALL[m] ? ALL[m](p) : []) };
})();

;
/* ===== js/conteudo/personal.js ===== */
/* =========================================================
   personal.js — sistema central de personalização
   A idade define a apresentação inicial (faixa visual, linguagem,
   narração). O nível de dificuldade (Fácil, Intermediário,
   Avançado) e a duração podem ser ajustados por responsáveis
   e profissionais, por módulo, sem penalizar o jogador.
   ========================================================= */
'use strict';

const Personal = (() => {
  /* Faixas para histórias: a 1–3, b 4–6, c 7–11, d 12–17 */
  const storyBand = age => age <= 3 ? 'a' : age <= 6 ? 'b' : age <= 11 ? 'c' : 'd';
  /* Faixas visuais: 1 (1–6), 2 (7–11), 3 (12–17) */
  const visualBand = age => age <= 6 ? 1 : age <= 11 ? 2 : 3;
  const VISUAL = {
    1: { name: 'Faixa 1 · 1 a 6 anos', desc: 'Visual lúdico, botões maiores, poucas informações por tela.' },
    2: { name: 'Faixa 2 · 7 a 11 anos', desc: 'Missões e desafios, cenários de escola, família e amigos.' },
    3: { name: 'Faixa 3 · 12 a 17 anos', desc: 'Visual moderno e discreto, situações reais e independência.' }
  };
  const DIFF = [
    null,
    { id: 1, name: 'Fácil', desc: 'Reconhecimento, associação e escolhas simples.' },
    { id: 2, name: 'Intermediário', desc: 'Interpretação, sequência e resolução de situações.' },
    { id: 3, name: 'Avançado', desc: 'Tomada de decisões, situações complexas e aplicação prática.' }
  ];
  const DURATION = { curta: { name: 'Curta', q: 3 }, media: { name: 'Média', q: 5 }, longa: { name: 'Longa', q: 7 } };
  const LEARN = { imagens: 'Imagens e símbolos', texto: 'Texto', audio: 'Áudio e narração' };

  /** Dificuldade sugerida pela idade (apenas ponto de partida). */
  const defaultDifficulty = age => age <= 5 ? 1 : age <= 11 ? 2 : 3;

  /** Dificuldade em uso para um módulo (ajuste do módulo > ajuste geral > idade). */
  function difficulty(p, moduleId) {
    if (!p) return 2;
    const m = moduleId && p.diffByModule && p.diffByModule[moduleId];
    return m || p.difficulty || defaultDifficulty(p.age || 6);
  }
  const roundSize = p => (DURATION[(p && p.duration) || 'media'] || DURATION.media).q;

  /** Garante os campos novos em perfis antigos (sem apagar nada). */
  function ensure(p) {
    if (!p) return p;
    if (!p.difficulty) p.difficulty = defaultDifficulty(p.age || 6);
    if (!p.duration) p.duration = (p.age || 6) <= 3 ? 'curta' : 'media';
    if (!p.learn) p.learn = (p.age || 6) <= 5 ? ['imagens', 'audio'] : ['imagens', 'texto', 'audio'];
    p.diffByModule = p.diffByModule || {};
    p.goals = p.goals || [];
    p.missions = p.missions || [];
    p.journey = p.journey || {};
    return p;
  }

  /** Aplica a aparência da faixa etária e as preferências de aprendizagem. */
  function apply(p) {
    const b = document.body.classList;
    [1, 2, 3].forEach(n => b.remove('faixa' + n));
    ['pref-imagens', 'pref-texto', 'pref-audio'].forEach(c => b.remove(c));
    if (!p) return;
    b.add('faixa' + visualBand(p.visualAge || p.age || 6));
    (p.learn || []).forEach(l => b.add('pref-' + l));
  }

  /** Muda o nível de um módulo (avançar/voltar), sem penalidade. */
  async function setModuleDifficulty(p, moduleId, d) {
    p.diffByModule = p.diffByModule || {};
    p.diffByModule[moduleId] = d;
    try { await DB.profiles.save(p); } catch (e) { console.error(e); }
  }

  /** Seletor de nível usado na introdução dos módulos. */
  function diffPicker(p, moduleId, onChange) {
    const cur = difficulty(p, moduleId);
    const el = U.el(`<div class="diff-pick" role="group" aria-label="Nível de dificuldade">${[1, 2, 3].map(d => `<button type="button" class="diff-btn ${d === cur ? 'active' : ''}" data-d="${d}" aria-pressed="${d === cur}"><b>${DIFF[d].name}</b></button>`).join('')}</div>`);
    el.querySelectorAll('.diff-btn').forEach(b => b.onclick = async () => {
      const d = +b.dataset.d;
      await setModuleDifficulty(p, moduleId, d);
      el.querySelectorAll('.diff-btn').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
      Audio.sfx('select');
      Audio.speak(`Nível ${DIFF[d].name}. ${DIFF[d].desc}`);
      if (onChange) onChange(d);
    });
    return el;
  }

  /** Linguagem: escolhe o texto adequado à faixa (aceita string ou {kid, teen, small}). */
  function text(t, p) {
    if (t == null || typeof t === 'string') return t || '';
    const band = storyBand((p && p.age) || 6);
    if (band === 'd' && t.teen) return t.teen;
    if (band === 'a' && t.small) return t.small;
    return t.kid || t.teen || t.small || '';
  }

  /* Faixa visual ajustada pelos responsáveis (não muda a idade real) */
  const VISUAL_AGES = [['', 'Automática (pela idade)'], [2, '1 a 3 anos'], [5, '4 a 6 anos'], [9, '7 a 11 anos'], [13, '12 a 14 anos'], [16, '15 a 17 anos']];
  return { VISUAL_AGES, storyBand, visualBand, VISUAL, DIFF, DURATION, LEARN, defaultDifficulty, difficulty, roundSize, ensure, apply, setModuleDifficulty, diffPicker, text };
})();

;
/* ===== js/conteudo/content2.js ===== */
/* =========================================================
   content2.js — conteúdo da expansão
   • Amplia: Inteligência emocional (1), Interação social (2),
     Comunicação e linguagem (3)
   • Novos módulos: Autonomia (6), Cognitivo (7), Sensorial (8),
     Coordenação motora (9), Segurança (10)
   • Sistemas: Histórias e Momentos (11), Vivendo Situações (12),
     Minha Jornada (13)
   Cada item tem "levels" (faixas 1–4 do jogo) e, quando preciso,
   "d" (nível de dificuldade mínimo: 1 fácil, 2 intermediário,
   3 avançado). "game" indica um minijogo (games.js).
   ========================================================= */
'use strict';

const Content2 = (() => {
  const o = (text, icon, expected, feedback) => ({ text, icon, expected: !!expected, feedback });
  const ok = (text, icon, feedback) => o(text, icon, true, feedback);

  /* ================= NOVOS MÓDULOS (menu) ================= */
  const NEW_MODULES = [
    { id: 6, short: 'Autonomia', key: 'autonomia', title: 'Autonomia e vida diária', icon: '🪥', color: '#f08a3c', desc: 'Rotinas, higiene, mochila, refeições e horários.', skills: ['Autonomia'] },
    { id: 7, short: 'Cognitivo', key: 'cognitivo', title: 'Desenvolvimento cognitivo', icon: '🧩', color: '#7461f0', desc: 'Memória, atenção, padrões, sequências e lógica.', skills: ['Cognição'] },
    { id: 8, short: 'Sensorial', key: 'sensorial', title: 'Percepção sensorial', icon: '🎧', color: '#14a3c7', desc: 'Sons, texturas, ambientes e jeitos de buscar conforto.', skills: ['Percepção sensorial'], optional: true },
    { id: 9, short: 'Motor', key: 'motor', title: 'Coordenação motora', icon: '✋', color: '#3aa356', desc: 'Arrastar, seguir trajetos, montar e tocar no alvo.', skills: ['Coordenação motora'] },
    { id: 10, short: 'Segurança', key: 'seguranca', title: 'Segurança e vida em sociedade', icon: '🛡️', color: '#e0607e', desc: 'Rua, pessoas de confiança, corpo, internet e emergências.', skills: ['Segurança'] }
  ];
  const SYSTEMS = [
    { id: 11, short: 'Histórias', key: 'momentos', title: 'Histórias e Momentos', icon: '📚', color: '#9a5ae0', desc: 'Histórias sociais interativas: você escolhe o que acontece.', system: true },
    { id: 12, short: 'Situações', key: 'vivendo', title: 'Vivendo Situações', icon: '🎬', color: '#3d8ef8', desc: 'Entre em cenas do dia a dia e experimente jeitos de agir.', system: true },
    { id: 13, short: 'Jornada', key: 'jornada', title: 'Minha Jornada de Independência', icon: '🧭', color: '#f7962c', desc: 'Missões com etapas para fazer no dia a dia.', system: true }
  ];

  /* ================= 1 · INTELIGÊNCIA EMOCIONAL (novos tipos) ================= */
  const M1_EXTRA = [
    // emoção pela voz
    { id: 'm1v-presente', levels: [1, 2, 3], skill: 'Emoção pela voz', game: 'voice', emotion: 'alegria', phrase: 'Oba! Ganhei um presente!', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-quebrou', levels: [1, 2, 3], skill: 'Emoção pela voz', game: 'voice', emotion: 'tristeza', phrase: 'Ah... meu brinquedo quebrou.', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-justo', levels: [2, 3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'raiva', phrase: 'Isso não é justo! Era a minha vez!', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-escuro', levels: [2, 3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'medo', phrase: 'O que foi esse barulho lá fora?', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-nossa', levels: [2, 3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'surpresa', phrase: 'Nossa! Eu não esperava por isso!', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-calma', levels: [3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'calma', phrase: 'Está tudo bem. Vamos com calma.', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    // sensações do corpo
    { id: 'm1c-coracao', levels: [2, 3, 4], skill: 'Sensações corporais', visual: { props: '💓🫨' }, prompt: { kid: 'Antes de apresentar um trabalho, o coração bate rápido e a barriga fica gelada. Que emoção pode ser?', teen: 'Antes de uma apresentação, seu coração acelera e as mãos suam. Que emoção pode estar aparecendo?' },
      options: [ok('Medo ou nervosismo', '😨', 'Coração rápido e barriga gelada são sinais comuns de medo ou nervosismo. Respirar devagar ajuda o corpo a se acalmar.'), o('Tédio', '🥱', false, 'No tédio o corpo costuma ficar mais devagar. Coração rápido combina mais com nervosismo.'), o('Nojo', '🤢', false, 'O nojo aparece com cheiros ou gostos ruins. Aqui o corpo está mostrando nervosismo.')] },
    { id: 'm1c-quente', levels: [2, 3, 4], skill: 'Sensações corporais', visual: { props: '🔥😤' }, prompt: { kid: 'O rosto esquenta, as mãos fecham e dá vontade de gritar. Que emoção pode ser?', teen: 'Rosto quente, mandíbula travada e vontade de responder alto. Qual emoção costuma vir assim?' },
      options: [ok('Raiva', '😠', 'Calor no rosto e mãos fechadas são sinais de raiva. Perceber esses sinais cedo ajuda a escolher o que fazer.'), o('Calma', '😌', false, 'Na calma o corpo fica mais solto. Aqui os sinais combinam com raiva.'), o('Alegria', '😊', false, 'Na alegria o corpo costuma ficar leve. Rosto quente e mãos fechadas lembram raiva.')] },
    { id: 'm1c-leve', levels: [1, 2, 3], skill: 'Sensações corporais', visual: { props: '🎈☀️' }, prompt: 'O corpo fica leve e dá vontade de pular e sorrir. Que emoção é essa?',
      options: [ok('Alegria', '😊', 'Isso! Corpo leve e vontade de sorrir combinam com alegria.'), o('Tristeza', '😢', false, 'Na tristeza o corpo costuma ficar pesado. Corpo leve combina com alegria.')] },
    // estratégias de regulação (várias respostas são boas)
    { id: 'm1r-raiva', levels: [1, 2, 3, 4], skill: 'Regulação emocional', visual: { props: '😠➡️😌' }, prompt: { kid: 'Você ficou com muita raiva. O que pode ajudar a se acalmar?', teen: 'Você está com muita raiva depois de uma discussão. O que pode ajudar a se regular?' },
      options: [ok('Respirar fundo devagar', '🌬️', 'Respirar devagar ajuda o corpo a desacelerar.'), ok('Ir para um lugar calmo', '🛋️', 'Um lugar tranquilo dá tempo para o corpo se acalmar.'), ok('Contar até 10', '🔟', 'Contar ajuda a pensar antes de agir.'), o('Jogar coisas no chão', '💥', false, 'Jogar coisas pode machucar alguém ou quebrar algo. Respirar ou pedir uma pausa costuma ajudar mais.')] },
    { id: 'm1r-triste', levels: [2, 3, 4], skill: 'Regulação emocional', visual: { props: '😢🤗' }, prompt: { kid: 'Você está triste. O que pode ajudar?', teen: 'Você está {desanimado|desanimada} há alguns dias. O que pode ajudar?' },
      options: [ok('Conversar com alguém de confiança', '🗣️', 'Falar sobre o que sentimos com alguém de confiança ajuda muito.'), ok('Fazer algo de que gosto', '🎨', 'Atividades favoritas podem trazer conforto.'), ok({ kid: 'Pedir um abraço', teen: 'Pedir apoio a alguém' }.kid, '🤗', 'Pedir apoio é um jeito corajoso de cuidar de si.'), o('Guardar tudo e não contar para ninguém', '🤐', false, 'Guardar tudo pode deixar o sentimento mais pesado. Contar para alguém de confiança ajuda.')] },
    { id: 'm1r-medo', levels: [1, 2, 3], skill: 'Regulação emocional', visual: { props: '😨🧸' }, prompt: 'Você ficou com medo de um barulho alto. O que pode fazer?',
      options: [ok('Procurar um adulto', '🧑', 'Um adulto de confiança pode ajudar e explicar o que aconteceu.'), ok('Abraçar meu bichinho', '🧸', 'Objetos queridos trazem segurança.'), ok('Tapar os ouvidos', '🙉', 'Tapar os ouvidos ajuda quando o som incomoda.'), o('Sair correndo {sozinho|sozinha} para a rua', '🏃', false, 'Sair {sozinho|sozinha} pode ser perigoso. Procurar um adulto é mais seguro.')] },
    // pontos de vista: pessoas sentem diferente
    { id: 'm1p-chuva', levels: [2, 3, 4], skill: 'Diferentes reações', visual: { chars: [{ npc: 'teo', expr: 'tristeza' }, { npc: 'bia', expr: 'alegria' }], props: '🌧️' }, prompt: 'Começou a chover. O Téo ficou triste e a Bia ficou feliz. Por que será?',
      options: [ok('Cada pessoa pode sentir algo diferente', '🤝', 'Isso! O Téo queria ir ao parque e a Bia adora chuva. A mesma situação pode trazer sentimentos diferentes.'), o('Um dos dois está errado', '❌', false, 'Ninguém está errado. Cada pessoa tem seus gostos e planos, por isso pode sentir algo diferente.')] },
    { id: 'm1p-festa', levels: [3, 4], skill: 'Diferentes reações', visual: { chars: [{ npc: 'caio', expr: 'alegria' }, { npc: 'jessye', expr: 'medo' }], props: '🎉🔊' }, prompt: { kid: 'Na festa, o Lucas adora a música alta e a Jessye prefere ficar longe da caixa de som. O que podemos pensar?', teen: 'Numa festa, um amigo curte o som alto e outro prefere um canto mais quieto. O que isso mostra?' },
      options: [ok('Gostos diferentes merecem respeito', '💛', 'Cada pessoa sente os sons de um jeito. Respeitar o conforto de cada um é importante.'), o('Quem não gosta de música está estragando a festa', '👎', false, 'Ninguém estraga a festa por sentir diferente. Dá para cada um ficar onde se sente melhor.')] },
    // situações de desconforto (várias respostas possíveis)
    { id: 'm1d-desconforto', levels: [2, 3, 4], skill: 'Situações de desconforto', visual: { props: '🔊💡👥' }, prompt: { kid: 'Qual destes lugares pode deixar algumas pessoas desconfortáveis?', teen: 'Qual dessas situações pode ser desconfortável para algumas pessoas?' },
      options: [ok('Lugar muito barulhento', '🔊', 'Barulho alto pode incomodar bastante. Tudo bem pedir para sair ou usar protetor de ouvido.'), ok('Luzes muito fortes', '💡', 'Luz forte pode cansar os olhos. Óculos escuros ou um lugar mais escuro ajudam.'), ok('Muita gente perto', '👥', 'Ficar com muita gente perto pode ser desconfortável. Pedir espaço é um direito.'), o('Um quarto calmo e quieto', '🛏️', false, 'Para muita gente, um lugar calmo é confortável. Mas cada pessoa é única!')] }
  ];

  /* ================= 2 · INTERAÇÃO SOCIAL (novos) ================= */
  const M2_EXTRA = [
    { id: 'm2x-limite', levels: [1, 2, 3], skill: 'Respeitar limites', visual: { chars: [{ npc: 'jessye', expr: 'raiva' }], props: '✋' }, prompt: 'A Jessye disse "não quero abraço agora". O que você pode fazer?',
      options: [ok('Respeitar e dar um tchau de longe', '👋', 'Isso mesmo! Cada pessoa decide sobre o próprio corpo. Dá para mostrar carinho de outros jeitos.'), o('Abraçar mesmo assim', '🫂', false, 'Quando alguém diz não, é importante respeitar. Um tchau ou um sorriso também mostram carinho.')] },
    { id: 'm2x-dizer-nao', levels: [2, 3, 4], skill: 'Dizer não', visual: { chars: [{ npc: 'caio', expr: 'alegria' }], props: '🎮' }, prompt: { kid: 'O Lucas pede seu brinquedo favorito, mas você ainda está brincando. O que pode dizer?', teen: 'Um colega pede seu caderno emprestado, mas você precisa dele hoje. O que pode dizer?' },
      options: [ok({ kid: '"Agora não, posso emprestar depois"', teen: '"Hoje não dá, posso te mandar foto da matéria"' }.kid, '🙂', 'Dá para dizer não com gentileza e oferecer outra solução.'), ok('"Não, {obrigado|obrigada}"', '✋', 'Dizer não de forma simples também é válido. Você tem direito de recusar.'), o('Gritar e sair correndo', '😫', false, 'Gritar pode assustar o amigo. Falar com calma costuma funcionar melhor.')] },
    { id: 'm2x-participar', levels: [1, 2, 3], skill: 'Pedir para participar', visual: { chars: [{ npc: 'teo', expr: 'alegria' }, { npc: 'bia', expr: 'alegria' }], props: '⚽' }, prompt: 'O Téo e a Bia estão jogando bola. Você quer brincar também. O que pode fazer?',
      options: [ok('Perguntar: "Posso jogar com vocês?"', '🙋', 'Perguntar é um ótimo jeito de entrar na brincadeira.'), ok('Esperar uma pausa e chegar perto', '⏸️', 'Esperar a pausa certa também ajuda.'), o('Pegar a bola sem pedir', '🏃', false, 'Pegar sem pedir pode atrapalhar o jogo. Perguntar costuma dar certo.')] },
    { id: 'm2x-compartilhar', levels: [1, 2], skill: 'Compartilhar quando desejar', visual: { chars: [{ npc: 'lia', expr: 'alegria' }], props: '🖍️' }, prompt: 'A Lia não tem lápis de cor. Você tem vários. O que pode fazer?',
      options: [ok('Oferecer alguns, se quiser', '🖍️', 'Compartilhar quando você quer deixa a brincadeira gostosa para os dois.'), ok('Desenhar juntos com os mesmos lápis', '🎨', 'Usar juntos é outra boa ideia.'), o('Esconder os lápis', '🙈', false, 'Você pode escolher, mas esconder pode deixar a Lia triste. Que tal oferecer alguns?')] },
    { id: 'm2x-conflito', levels: [3, 4], skill: 'Identificar conflitos', visual: { chars: [{ npc: 'teo', expr: 'raiva' }, { npc: 'caio', expr: 'raiva' }], props: '⚡' }, prompt: { kid: 'O Téo e o Lucas querem escolher o mesmo jogo e começaram a discutir. Como resolver?', teen: 'Dois amigos discordam sobre o que fazer no fim de semana e o clima ficou tenso. Como resolver?' },
      options: [ok('Fazer um combinado: um de cada vez', '🔄', 'Revezar é uma solução justa.'), ok('Sortear quem escolhe primeiro', '🎲', 'Sortear também resolve sem brigar.'), ok('Encontrar uma terceira opção que os dois gostem', '💡', 'Procurar uma opção nova pode agradar a todos.'), o('Parar de falar com o amigo para sempre', '🚫', false, 'Conflitos acontecem e podem ser resolvidos. Conversar ajuda a manter a amizade.')] },
    { id: 'm2x-ponto-vista', levels: [3, 4], d: 2, skill: 'Pontos de vista', visual: { chars: [{ npc: 'bia', expr: 'tristeza' }], props: '🎂' }, prompt: { kid: 'Você não foi {convidado|convidada} para uma festa. Depois descobriu que a Bia só podia chamar 5 pessoas. O que você pode pensar?', teen: 'Você não foi {chamado|chamada} para um rolê. Depois soube que era só a família de um amigo. O que pode pensar?' },
      options: [ok('Talvez não tenha sido de propósito', '🤔', 'Pensar no lado do outro ajuda a entender a situação e diminui a tristeza.'), ok('Perguntar com calma depois', '💬', 'Conversar tira dúvidas e evita mal-entendidos.'), o('Ela não gosta mais de mim', '💔', false, 'Às vezes há motivos que não conhecemos. Perguntar com calma pode esclarecer.')] },
    { id: 'm2x-amizade-teen', levels: [4], skill: 'Amizades', visual: { props: '📱💬' }, prompt: 'Um amigo parou de responder suas mensagens há alguns dias. O que você pode fazer?',
      options: [ok('Mandar uma mensagem perguntando se está tudo bem', '💬', 'Mostrar interesse é um jeito gentil de cuidar da amizade.'), ok('Dar um tempo e conversar pessoalmente depois', '🧍', 'Às vezes a pessoa está ocupada. Conversar pessoalmente pode ajudar.'), o('Mandar muitas mensagens seguidas cobrando resposta', '📨', false, 'Muitas mensagens podem pressionar. Uma mensagem tranquila costuma funcionar melhor.')] }
  ];

  /* ================= 3 · COMUNICAÇÃO E LINGUAGEM (novos) ================= */
  const M3_EXTRA = [
    { id: 'm3x-frase-agua', levels: [1, 2], skill: 'Completar frases', visual: { props: '💧' }, prompt: 'Complete a frase: "Eu quero ___."', options: [ok('Água', '💧', 'Isso! "Eu quero água." Você pode tocar ou mostrar a figura.'), o('Dormir', '🛏️', false, 'A figura mostra água. "Eu quero água."')] },
    { id: 'm3x-frase-ajuda', levels: [2, 3], skill: 'Completar frases', visual: { props: '🧩' }, prompt: 'Complete: "Você pode me ___, por favor?"', options: [ok('Ajudar', '🤝', '"Você pode me ajudar, por favor?" é um ótimo jeito de pedir ajuda.'), o('Correr', '🏃', false, 'Para pedir ajuda: "Você pode me ajudar, por favor?"'), o('Comer', '🍽️', false, 'A frase pede ajuda: "Você pode me ajudar?"')] },
    { id: 'm3x-preferencia', levels: [1, 2, 3], skill: 'Comunicar preferências', visual: { props: '🍎🍌🍇' }, prompt: 'Qual fruta você prefere? Toque na sua escolha.', options: [ok('Maçã', '🍎', 'Que bom que você contou! Dizer o que preferimos ajuda os outros a nos conhecer.'), ok('Banana', '🍌', 'Ótima escolha! Contar sua preferência é comunicação.'), ok('Uva', '🍇', 'Legal! Toda preferência vale.')] },
    { id: 'm3x-escolher', levels: [1, 2], skill: 'Escolher entre opções', visual: { props: '🧱🎨' }, prompt: 'Hora de brincar! Você quer blocos ou desenhar?', options: [ok('Blocos', '🧱', 'Você escolheu! Escolher é um jeito de comunicar o que deseja.'), ok('Desenhar', '🎨', 'Você escolheu! Mostrar a figura também é comunicar.')] },
    { id: 'm3x-esclarecer', levels: [2, 3, 4], skill: 'Solicitar esclarecimentos', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '❓' }, prompt: { kid: 'A professora falou muito rápido e você não entendeu. O que pode fazer?', teen: 'O professor explicou a tarefa rápido demais e você não entendeu. O que pode fazer?' },
      options: [ok('Pedir para repetir', '🔁', 'Pedir para repetir é ótimo: "Pode repetir, por favor?"'), ok('Mostrar o cartão "não entendi"', '🃏', 'Usar cartões ou a prancha também é comunicação.'), o('Ficar {quieto|quieta} e adivinhar', '🤷', false, 'Pedir esclarecimento ajuda você a fazer do jeito certo.')] },
    { id: 'm3x-desconforto', levels: [1, 2, 3, 4], skill: 'Comunicar desconforto', visual: { props: '👕😣' }, prompt: { kid: 'A etiqueta da roupa está pinicando. Como você pode avisar?', teen: 'A roupa está incomodando muito na pele. Como você pode avisar alguém?' },
      options: [ok('Dizer "está me incomodando"', '🗣️', 'Avisar ajuda os adultos a resolver.'), ok('Apontar para a roupa na prancha', '👉', 'Apontar ou usar a prancha também comunica.'), o('Aguentar {quieto|quieta} o dia todo', '😖', false, 'Você não precisa aguentar {sozinho|sozinha}. Avisar de qualquer jeito é importante.')] },
    { id: 'm3x-iniciar', levels: [2, 3, 4], skill: 'Iniciar conversas', visual: { chars: [{ npc: 'caio', expr: 'calma' }], props: '🦖' }, prompt: { kid: 'Você quer conversar com o Lucas, que está desenhando um dinossauro. Como começar?', teen: 'Você quer puxar conversa com um colega novo que está com uma camiseta de banda. Como começar?' },
      options: [ok({ kid: '"Que dinossauro legal! Qual é?"', teen: '"Curto essa banda também! Qual música você mais gosta?"' }.kid, '💬', 'Comentar sobre algo que a pessoa gosta é um ótimo começo.'), ok('"Oi, posso sentar aqui?"', '👋', 'Um cumprimento simples abre a conversa.'), o('Pegar o desenho para ver', '✋', false, 'Pegar sem pedir pode incomodar. Comentar ou perguntar funciona melhor.')] },
    { id: 'm3x-responder', levels: [1, 2, 3], skill: 'Responder perguntas', visual: { chars: [{ npc: 'jessye', expr: 'alegria' }], props: '❓' }, prompt: 'A Jessye perguntou: "Quantos anos você tem?" Como você pode responder?',
      options: [ok('Dizer ou mostrar com os dedos', '🖐️', 'Falar ou mostrar com os dedos: os dois jeitos funcionam!'), ok('Escrever o número', '✍️', 'Escrever também é uma ótima forma de responder.'), o('Virar de costas', '🔄', false, 'Responder, de qualquer jeito, ajuda a conversa a continuar.')] }
  ];

  /* ================= 6 · AUTONOMIA E VIDA DIÁRIA ================= */
  const S = (t, i) => ({ t, i });
  const M6 = [
    { id: 'm6-dentes', levels: [1, 2, 3, 4], skill: 'Escovar os dentes', game: 'sequence', prompt: 'Coloque em ordem: escovar os dentes.', steps: [S('Pegar a escova', '🪥'), S('Colocar pasta', '🧴'), S('Escovar todos os dentes', '😁'), S('Cuspir e enxaguar', '💧'), S('Guardar a escova', '🗄️')] },
    { id: 'm6-banho', levels: [1, 2, 3], skill: 'Tomar banho', game: 'sequence', prompt: 'Coloque em ordem: hora do banho.', steps: [S('Tirar a roupa', '👕'), S('Abrir o chuveiro', '🚿'), S('Passar sabonete', '🧼'), S('Enxaguar', '💦'), S('Secar com a toalha', '🧺')] },
    { id: 'm6-vestir', levels: [1, 2, 3], skill: 'Vestir-se', game: 'sequence', prompt: 'Qual a ordem para se vestir?', steps: [S('Cueca ou calcinha', '🩲'), S('Camiseta', '👕'), S('Calça', '👖'), S('Meias', '🧦'), S('Tênis', '👟')] },
    { id: 'm6-mochila', levels: [2, 3, 4], skill: 'Preparar a mochila', game: 'pickmany', prompt: 'Toque em tudo o que vai na mochila da escola.', items: [{ t: 'Caderno', i: '📓', ok: true }, { t: 'Estojo', i: '✏️', ok: true }, { t: 'Lanche', i: '🥪', ok: true }, { t: 'Garrafa de água', i: '🚰', ok: true }, { t: 'Travesseiro', i: '🛏️' }, { t: 'Panela', i: '🍳' }] },
    { id: 'm6-materiais', levels: [2, 3, 4], skill: 'Organizar materiais escolares', game: 'sort', prompt: 'Guarde cada coisa no lugar certo.', bins: [{ t: 'Estojo', i: '✏️' }, { t: 'Mochila', i: '🎒' }], items: [{ t: 'Lápis', i: '✏️', bin: 0 }, { t: 'Borracha', i: '🧽', bin: 0 }, { t: 'Caderno', i: '📓', bin: 1 }, { t: 'Livro', i: '📘', bin: 1 }, { t: 'Régua', i: '📏', bin: 0 }, { t: 'Garrafinha', i: '🚰', bin: 1 }] },
    { id: 'm6-organizar', levels: [1, 2], skill: 'Organizar objetos pessoais', game: 'sort', prompt: 'Hora de arrumar! Coloque cada coisa no lugar.', bins: [{ t: 'Caixa de brinquedos', i: '🧸' }, { t: 'Cesto de roupas', i: '🧺' }], items: [{ t: 'Bola', i: '⚽', bin: 0 }, { t: 'Carrinho', i: '🚗', bin: 0 }, { t: 'Meia', i: '🧦', bin: 1 }, { t: 'Camiseta', i: '👕', bin: 1 }, { t: 'Boneca', i: '🪆', bin: 0 }, { t: 'Shorts', i: '🩳', bin: 1 }] },
    { id: 'm6-sanduiche', levels: [2, 3, 4], skill: 'Preparar refeições simples', game: 'sequence', prompt: 'Como preparar um sanduíche?', steps: [S('Lavar as mãos', '🧼'), S('Pegar o pão', '🍞'), S('Colocar o recheio', '🧀'), S('Fechar o sanduíche', '🥪'), S('Limpar a bancada', '🧽')] },
    { id: 'm6-manha', levels: [2, 3, 4], skill: 'Organizar horários', game: 'sequence', prompt: 'Organize a manhã antes da escola.', steps: [S('Acordar', '⏰'), S('Ir ao banheiro', '🚽'), S('Tomar café', '🥣'), S('Escovar os dentes', '🪥'), S('Pegar a mochila', '🎒'), S('Sair para a escola', '🚌')] },
    { id: 'm6-planejar', levels: [3, 4], d: 2, skill: 'Planejar tarefas', prompt: { kid: 'Você tem lição, quer jogar e precisa arrumar o quarto. Qual plano ajuda?', teen: 'Você tem prova amanhã, treino hoje e quer ver uma série. Qual plano ajuda?' }, visual: { props: '📝⏰' },
      options: [ok('Fazer primeiro o mais importante e depois o lazer', '📋', 'Começar pelo mais importante deixa o tempo livre mais tranquilo.'), ok('Fazer uma lista com horários', '🗓️', 'Uma lista com horários ajuda a não esquecer nada.'), o('Deixar tudo para a última hora', '😰', false, 'Deixar para depois costuma gerar correria. Planejar ajuda.')] },
    { id: 'm6-pertences', levels: [1, 2, 3], skill: 'Cuidar dos pertences', prompt: 'Você chegou da escola. Onde deixar a mochila?', visual: { props: '🎒🏠' },
      options: [ok('No lugar combinado', '📍', 'Guardar no mesmo lugar ajuda a encontrar amanhã.'), o('Jogada no meio do caminho', '🚧', false, 'Alguém pode tropeçar e é difícil achar depois. Guardar no lugar combinado ajuda.')] },
    { id: 'm6-troco', levels: [3, 4], d: 2, skill: 'Usar dinheiro', prompt: { kid: 'Você tem R$ 10 e o lanche custa R$ 6. Quanto volta de troco?', teen: 'Você paga R$ 20 por um lanche de R$ 13. Qual é o troco?' }, visual: { props: '💵🪙' },
      options: [ok({ kid: 'R$ 4', teen: 'R$ 7' }.kid, '🪙', 'Isso! 10 menos 6 é igual a 4.'), o('R$ 6', '💵', false, '10 menos 6 dá 4 reais de troco.'), o('R$ 16', '💰', false, 'O troco é menor que o valor pago: 10 − 6 = 4.')] }
  ];
  // troco do adolescente: troca o conteúdo pela versão teen ao preparar (ver Content2.adapt)

  /* ================= 7 · DESENVOLVIMENTO COGNITIVO ================= */
  const M7 = [
    { id: 'm7-memoria-amigos', levels: [1, 2, 3, 4], skill: 'Memória visual', game: 'memory', faces: true, prompt: 'Jogo da memória: encontre os pares.' },
    { id: 'm7-memoria-objetos', levels: [2, 3, 4], skill: 'Memória visual', game: 'memory', items: ['🍎', '🚗', '⚽', '🐶', '🌻', '🎈', '🦋', '⭐'], prompt: 'Jogo da memória: encontre os pares.' },
    { id: 'm7-diferente', levels: [1, 2, 3, 4], skill: 'Atenção e concentração', game: 'odd', base: '🐟', other: '🐠', prompt: 'Encontre o peixinho diferente.' },
    { id: 'm7-diferente2', levels: [2, 3, 4], skill: 'Atenção e concentração', game: 'odd', base: '🌸', other: '🌺', prompt: 'Qual flor é diferente?' },
    { id: 'm7-contar', levels: [1, 2, 3], skill: 'Atenção e concentração', game: 'count', icon: '⭐', prompt: 'Quantas estrelas você vê?' },
    { id: 'm7-associar', levels: [1, 2, 3], skill: 'Associação de imagens', game: 'match', pairs: [['🐶', '🦴'], ['🐝', '🍯'], ['🐰', '🥕'], ['🐟', '💧'], ['🐵', '🍌']], prompt: 'Ligue cada bicho ao que ele gosta.' },
    { id: 'm7-associar2', levels: [3, 4], skill: 'Associação de imagens', game: 'match', pairs: [['🌧️', '☂️'], ['☀️', '🕶️'], ['❄️', '🧤'], ['🌙', '🛏️'], ['🔥', '🧯']], prompt: 'Ligue cada situação ao objeto que combina.' },
    { id: 'm7-tamanho', levels: [1, 2, 3], skill: 'Sequenciamento lógico', game: 'sequence', ordered: true, prompt: 'Coloque do menor para o maior.', steps: [S('Formiga', '🐜'), S('Gato', '🐱'), S('Cavalo', '🐴'), S('Elefante', '🐘'), S('Baleia', '🐋')] },
    { id: 'm7-planta', levels: [2, 3, 4], skill: 'Planejamento', game: 'sequence', prompt: 'Como uma planta cresce? Coloque em ordem.', steps: [S('Semente na terra', '🌰'), S('Regar', '💧'), S('Brotinho', '🌱'), S('Planta crescida', '🌿'), S('Flor', '🌻')] },
    { id: 'm7-classificar', levels: [1, 2, 3], skill: 'Classificação', game: 'sort', prompt: 'Separe: o que é de comer e o que é de brincar?', bins: [{ t: 'De comer', i: '🍽️' }, { t: 'De brincar', i: '🧸' }], items: [{ t: 'Maçã', i: '🍎', bin: 0 }, { t: 'Pão', i: '🍞', bin: 0 }, { t: 'Bola', i: '⚽', bin: 1 }, { t: 'Pipa', i: '🪁', bin: 1 }, { t: 'Banana', i: '🍌', bin: 0 }, { t: 'Blocos', i: '🧱', bin: 1 }, { t: 'Queijo', i: '🧀', bin: 0 }, { t: 'Ioiô', i: '🪀', bin: 1 }] },
    { id: 'm7-classificar2', levels: [3, 4], skill: 'Organização de informações', game: 'sort', prompt: 'Separe: o que é seguro compartilhar na internet e o que é privado?', bins: [{ t: 'Pode compartilhar', i: '✅' }, { t: 'É privado', i: '🔒' }], items: [{ t: 'Meu desenho favorito', i: '🎨', bin: 0 }, { t: 'Minha senha', i: '🔑', bin: 1 }, { t: 'Meu endereço', i: '🏠', bin: 1 }, { t: 'Um meme engraçado', i: '😂', bin: 0 }, { t: 'Meu telefone', i: '📱', bin: 1 }, { t: 'Nome do meu time', i: '⚽', bin: 0 }] },
    { id: 'm7-padrao', levels: [1, 2, 3, 4], skill: 'Identificação de padrões', game: 'pattern', prompt: 'O que vem depois?' },
    { id: 'm7-problema', levels: [3, 4], d: 2, skill: 'Resolução de problemas', visual: { props: '🔦🌑' }, prompt: { kid: 'A lanterna não acende. O que você testaria primeiro?', teen: 'O celular não carrega. Qual seria um primeiro teste lógico?' },
      options: [ok({ kid: 'Trocar as pilhas', teen: 'Testar outro cabo ou tomada' }.kid, '🔋', 'Começar pelo mais simples e provável é um bom jeito de resolver problemas.'), o('Jogar fora na hora', '🗑️', false, 'Antes de desistir, vale testar as causas mais simples.')] },
    { id: 'm7-logica', levels: [3, 4], d: 3, skill: 'Raciocínio lógico', visual: { props: '🧠' }, prompt: 'Todos os gatos têm bigode. A Mimi é uma gata. Então...',
      options: [ok('A Mimi tem bigode', '🐱', 'Isso! Se todos os gatos têm bigode e a Mimi é gata, ela também tem.'), o('A Mimi não tem bigode', '❌', false, 'Se todos os gatos têm bigode, a Mimi, que é gata, também tem.'), o('Não dá para saber nada', '🤷', false, 'Dá para saber: todos os gatos têm bigode, então a Mimi também tem.')] }
  ];

  /* ================= 8 · PERCEPÇÃO SENSORIAL (opcional) ================= */
  const M8 = [
    { id: 'm8-som-chuva', levels: [1, 2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'chuva', prompt: 'Ouça o som. O que é?', choices: [['chuva', 'Chuva', '🌧️'], ['sino', 'Sino', '🔔'], ['tambor', 'Tambor', '🥁'], ['passaro', 'Passarinho', '🐦']] },
    { id: 'm8-som-sino', levels: [1, 2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'sino', prompt: 'Ouça o som. O que é?', choices: [['sino', 'Sino', '🔔'], ['chuva', 'Chuva', '🌧️'], ['coracao', 'Coração', '💓'], ['vento', 'Vento', '🌬️']] },
    { id: 'm8-som-passaro', levels: [1, 2, 3], skill: 'Identificação de sons', game: 'sound', sound: 'passaro', prompt: 'Ouça. Quem faz esse som?', choices: [['passaro', 'Passarinho', '🐦'], ['tambor', 'Tambor', '🥁'], ['campainha', 'Campainha', '🛎️']] },
    { id: 'm8-som-coracao', levels: [2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'coracao', prompt: 'Ouça com atenção. Que som é esse?', choices: [['coracao', 'Batida do coração', '💓'], ['sino', 'Sino', '🔔'], ['vento', 'Vento', '🌬️'], ['chuva', 'Chuva', '🌧️']] },
    { id: 'm8-som-tambor', levels: [1, 2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'tambor', prompt: 'Ouça. Que instrumento é?', choices: [['tambor', 'Tambor', '🥁'], ['sino', 'Sino', '🔔'], ['passaro', 'Passarinho', '🐦']] },
    { id: 'm8-textura-macio', levels: [1, 2, 3], skill: 'Texturas (representação visual)', game: 'texture', target: 'macio', prompt: 'Qual destas parece macia, como um travesseiro?' },
    { id: 'm8-textura-aspero', levels: [2, 3, 4], skill: 'Texturas (representação visual)', game: 'texture', target: 'aspero', prompt: 'Qual parece áspera, como uma lixa?' },
    { id: 'm8-textura-liso', levels: [2, 3, 4], skill: 'Texturas (representação visual)', game: 'texture', target: 'liso', prompt: 'Qual parece lisa, como um vidro?' },
    { id: 'm8-estimulo', levels: [1, 2, 3], skill: 'Reconhecimento de estímulos', visual: { props: '🔊🔈' }, prompt: 'Qual destes faz um som mais forte?', options: [ok('Fogos de artifício', '🎆', 'Isso! Fogos fazem um som bem forte. Tapar os ouvidos ou usar abafador ajuda.'), o('Folha caindo', '🍂', false, 'A folha caindo é bem silenciosa. Os fogos fazem um som forte.')] },
    { id: 'm8-ambiente', levels: [1, 2, 3, 4], skill: 'Ambientes confortáveis', visual: { props: '🛋️🌿' }, prompt: { kid: 'Qual lugar parece mais confortável para você?', teen: 'Em qual ambiente você se sente mais à vontade?' },
      options: [ok('Quarto com luz baixa', '🛏️', 'Que bom saber! Conhecer o que nos deixa confortáveis ajuda a buscar esses lugares.'), ok('Parque com natureza', '🌳', 'Natureza traz calma para muita gente. Ótima escolha!'), ok('Cantinho com música suave', '🎵', 'Música suave pode ajudar a relaxar. Escolha registrada!')] },
    { id: 'm8-preferido', levels: [1, 2, 3, 4], skill: 'Estímulos preferidos', visual: { props: '🎶🌊' }, prompt: 'Qual som você gosta mais de ouvir?',
      options: [ok('Mar e ondas', '🌊', 'Escolha registrada! Saber do que gostamos ajuda a criar momentos de conforto.'), ok('Música calma', '🎶', 'Ótimo! Música calma pode ajudar quando queremos relaxar.'), ok('Silêncio', '🤫', 'Silêncio também é uma ótima escolha. Cada pessoa é única.'), ok('Chuva', '🌧️', 'Som de chuva acalma muita gente. Escolha registrada!')] },
    { id: 'm8-pausa', levels: [2, 3, 4], skill: 'Sinais de que preciso de pausa', visual: { props: '🙉⏸️' }, prompt: { kid: 'Que sinais mostram que eu preciso de uma pausa?', teen: 'Quais sinais podem indicar que você precisa de uma pausa?' },
      options: [ok('Vontade de tapar os ouvidos', '🙉', 'Isso é um sinal importante. Tudo bem pedir para sair do barulho.'), ok('Ficar {irritado|irritada} com tudo', '😣', 'Irritação pode ser sinal de cansaço. Uma pausa ajuda.'), ok('Cansaço e dificuldade para pensar', '😵‍💫', 'Quando fica difícil pensar, uma pausa ajuda o corpo e a mente.'), o('Estar {calmo e animado|calma e animada}', '😌', false, 'Calma e ânimo mostram que está tudo bem. Os outros sinais pedem pausa.')] },
    { id: 'm8-conforto', levels: [1, 2, 3, 4], skill: 'Estratégias de conforto', visual: { props: '🎧🧸' }, prompt: 'O lugar está barulhento demais. O que pode ajudar?',
      options: [ok('Usar abafador ou fone', '🎧', 'Abafadores diminuem o som e ajudam muito.'), ok('Pedir para ir a um lugar calmo', '🚪', 'Pedir uma pausa é um direito seu.'), ok('Segurar meu objeto preferido', '🧸', 'Objetos queridos trazem conforto.'), o('Ficar e aguentar sem falar nada', '😖', false, 'Você não precisa aguentar {sozinho|sozinha}. Avisar alguém ajuda.')] }
  ];

  /* ================= 9 · COORDENAÇÃO MOTORA ================= */
  const M9 = [
    { id: 'm9-arrastar', levels: [1, 2, 3], skill: 'Arrastar e soltar', game: 'sort', prompt: 'Arraste os brinquedos para dentro da caixa.', bins: [{ t: 'Caixa', i: '📦' }], items: [{ t: 'Bola', i: '⚽', bin: 0 }, { t: 'Ursinho', i: '🧸', bin: 0 }, { t: 'Carrinho', i: '🚗', bin: 0 }, { t: 'Pião', i: '🪀', bin: 0 }, { t: 'Blocos', i: '🧱', bin: 0 }, { t: 'Pato', i: '🦆', bin: 0 }] },
    { id: 'm9-trajeto', levels: [1, 2, 3, 4], skill: 'Seguir trajetos', game: 'path', prompt: 'Leve a abelha até a flor seguindo o caminho.', from: '🐝', to: '🌻' },
    { id: 'm9-trajeto2', levels: [2, 3, 4], skill: 'Seguir trajetos', game: 'path', curvy: true, prompt: 'Leve o carrinho até a casa pela estrada.', from: '🚗', to: '🏠' },
    { id: 'm9-quebra', levels: [1, 2, 3, 4], skill: 'Montar quebra-cabeças', game: 'puzzle', prompt: 'Monte o quebra-cabeça: toque em duas peças para trocar de lugar.' },
    { id: 'm9-bolhas', levels: [1, 2, 3], skill: 'Coordenação olho-mão', game: 'bubbles', prompt: 'Toque nas bolhas com calma. Não tem pressa!' },
    { id: 'm9-movimento', levels: [1, 2, 3], skill: 'Associar movimentos', game: 'match', pairs: [['👏', 'Bater palmas'], ['🦶', 'Chutar'], ['👋', 'Acenar'], ['🤸', 'Pular'], ['🖐️', 'Pegar']], textRight: true, prompt: 'Ligue cada parte do corpo ou movimento ao nome.' },
    { id: 'm9-cores', levels: [1, 2, 3, 4], skill: 'Completar sequências', game: 'pattern', colors: true, prompt: 'Complete a sequência de cores.' },
    { id: 'm9-planejar', levels: [2, 3, 4], d: 2, skill: 'Planejamento motor', game: 'path', maze: true, prompt: 'Planeje o caminho: leve o coelho até a cenoura sem passar pelas pedras.', from: '🐰', to: '🥕' }
  ];

  /* ================= 10 · SEGURANÇA E VIDA EM SOCIEDADE ================= */
  const M10 = [
    { id: 'm10-rua', levels: [1, 2, 3], skill: 'Atravessar a rua', visual: { props: '🚦🚸' }, prompt: { kid: 'Como atravessamos a rua com segurança?', small: 'Para atravessar a rua, damos a mão para quem?' },
      options: [ok('De mãos dadas com um adulto, na faixa', '🤝', 'Isso! Na faixa, com um adulto, olhando para os dois lados.'), o('Correndo {sozinho|sozinha}', '🏃', false, 'Correr {sozinho|sozinha} na rua é perigoso. Dê a mão para um adulto e use a faixa.')] },
    { id: 'm10-semaforo', levels: [2, 3, 4], skill: 'Atravessar a rua', visual: { props: '🚦' }, prompt: { kid: 'O boneco do semáforo de pedestre está vermelho. O que fazer?', teen: 'O sinal de pedestre está vermelho, mas a rua parece vazia. O que fazer?' },
      options: [ok('Esperar ficar verde', '🟢', 'Esperar o verde é o mais seguro. Carros podem aparecer de repente.'), o('Atravessar rapidinho', '🔴', false, 'Mesmo com a rua vazia, um carro pode chegar rápido. Espere o verde.')] },
    { id: 'm10-perigo', levels: [1, 2, 3], skill: 'Situações perigosas', visual: { props: '🔌🔥' }, prompt: 'O que é perigoso mexer sem um adulto?',
      options: [ok('Tomada e fogão', '🔌', 'Isso! Tomada e fogão podem machucar. Peça ajuda a um adulto.'), o('Livro de histórias', '📚', false, 'Livros são seguros! Tomada e fogão são perigosos.')] },
    { id: 'm10-confianca', levels: [1, 2, 3], skill: 'Pessoas de confiança', visual: { props: '👨‍👩‍👧🧑‍🏫' }, prompt: 'Se você se perder, a quem pode pedir ajuda?',
      options: [ok('Segurança ou funcionário com crachá', '🧑‍✈️', 'Funcionários com crachá ou uniforme podem ajudar a encontrar sua família.'), ok('Uma mãe com crianças', '👩‍👧', 'Pedir ajuda a uma mãe com crianças também é uma boa ideia.'), o('Sair do lugar {sozinho|sozinha}', '🚪', false, 'Sair {sozinho|sozinha} pode deixar você mais longe da família. Fique e peça ajuda.')] },
    { id: 'm10-corpo', levels: [1, 2, 3], skill: 'Limites corporais', visual: { props: '🛡️👕' }, prompt: { kid: 'As partes do corpo cobertas pela roupa de baixo são privadas. Se alguém tentar tocar, o que fazer?', small: 'Meu corpo é meu. Se alguém tocar e eu não gostar, eu...' },
      options: [ok('Dizer NÃO, sair e contar para um adulto de confiança', '✋', 'Muito bem! Seu corpo é seu. Você pode dizer não e sempre contar para um adulto de confiança. Você nunca tem culpa.'), o('Guardar segredo', '🤐', false, 'Esse tipo de segredo nunca deve ser guardado. Conte para um adulto de confiança. Você não tem culpa.')] },
    { id: 'm10-consentimento', levels: [2, 3, 4], skill: 'Consentimento', visual: { props: '🤗❓' }, prompt: { kid: 'Você quer abraçar um amigo. O que fazer antes?', teen: 'Você quer abraçar alguém que acabou de conhecer. O que é respeitoso?' },
      options: [ok('Perguntar se a pessoa quer', '🙋', 'Perguntar mostra respeito. Se a resposta for não, tudo bem.'), o('Abraçar de surpresa', '🫂', false, 'Algumas pessoas não gostam de abraço de surpresa. Perguntar antes é o mais respeitoso.')] },
    { id: 'm10-privacidade', levels: [3, 4], skill: 'Privacidade pessoal', visual: { props: '📱🔒' }, prompt: { kid: 'Alguém num jogo online pergunta onde você mora. O que fazer?', teen: 'Uma pessoa que você não conhece pessoalmente pede seu endereço e fotos. O que fazer?' },
      options: [ok('Não responder e contar para um adulto', '🚫', 'Isso! Endereço e fotos são informações privadas. Conte para um adulto de confiança e bloqueie se precisar.'), o('Responder para ser educado', '🏠', false, 'Ser educado não significa contar informações privadas. Não responda e avise um adulto.')] },
    { id: 'm10-bullying', levels: [2, 3, 4], skill: 'Prevenção ao bullying', visual: { chars: [{ npc: 'caio', expr: 'tristeza' }], props: '🗯️' }, prompt: { kid: 'Alguns colegas riem do Lucas todos os dias. O que você pode fazer?', teen: 'Um colega é zoado no grupo da turma todos os dias. O que você pode fazer?' },
      options: [ok('Contar para um professor ou adulto', '🧑‍🏫', 'Contar para um adulto é um jeito importante de ajudar.'), ok('Ficar ao lado do colega e convidar para estar junto', '🤝', 'Mostrar apoio faz diferença para quem sofre bullying.'), o('Rir junto para não ser zoado também', '😬', false, 'Rir junto aumenta o sofrimento do colega. Apoiar e avisar um adulto ajuda mais.')] },
    { id: 'm10-internet', levels: [3, 4], skill: 'Segurança na internet', visual: { props: '🔑💻' }, prompt: 'Um amigo pede sua senha do jogo "só para ver uma coisa". O que fazer?',
      options: [ok('Não compartilhar a senha', '🔐', 'Senha é só sua (e dos seus responsáveis). Mesmo amigos não devem ter.'), o('Passar a senha porque é amigo', '🔓', false, 'Mesmo com amigos, a senha deve ficar com você e seus responsáveis.')] },
    { id: 'm10-golpe', levels: [4], skill: 'Identificação de golpes', visual: { props: '📩⚠️' }, prompt: 'Chega uma mensagem: "Você ganhou um prêmio! Clique no link e informe seus dados." O que fazer?',
      options: [ok('Não clicar e apagar a mensagem', '🗑️', 'Prêmios que pedem dados por link costumam ser golpe. Não clique e avise um adulto.'), ok('Mostrar para um adulto antes de fazer qualquer coisa', '🧑', 'Conferir com alguém de confiança é uma ótima atitude.'), o('Clicar rápido antes que acabe', '🖱️', false, 'Pressa é uma estratégia comum de golpes. Não clique e confira com um adulto.')] },
    { id: 'm10-golpe-pix', levels: [4], d: 2, skill: 'Identificação de golpes', visual: { props: '💸📱' }, prompt: 'Alguém com a foto de um parente pede um Pix urgente por mensagem. O que fazer?',
      options: [ok('Ligar para o parente e confirmar', '📞', 'Confirmar por ligação é a melhor proteção contra esse golpe.'), o('Fazer o Pix rápido para ajudar', '💸', false, 'Golpistas usam fotos de parentes. Sempre confirme por ligação antes.')] },
    { id: 'm10-emergencia', levels: [2, 3, 4], skill: 'Emergências', visual: { props: '🚑📞' }, prompt: { kid: 'Alguém se machucou muito e precisa de ambulância. Qual número chamar?', teen: 'Numa emergência médica, qual número chamar no Brasil?' },
      options: [ok('192 (SAMU)', '🚑', 'Isso! 192 é o SAMU. Bombeiros: 193. Polícia: 190.'), o('100', '☎️', false, 'Para ambulância, o número é 192 (SAMU).'), o('0800', '📞', false, 'Para ambulância, ligue 192.')] },
    { id: 'm10-ajuda', levels: [1, 2, 3, 4], skill: 'Como pedir ajuda', visual: { props: '🆘' }, prompt: { kid: 'Você se machucou no parque. Como pedir ajuda?', small: 'Dodói! O que fazer?', teen: 'Você passou mal na rua. Como pedir ajuda?' },
      options: [ok('Chamar um adulto e mostrar onde dói', '🩹', 'Isso! Mostrar onde dói ajuda o adulto a cuidar de você.'), ok('Usar o cartão ou a prancha "preciso de ajuda"', '🃏', 'Cartões e a prancha também servem para pedir ajuda.'), o('Esconder e não falar nada', '🙈', false, 'Pedir ajuda é importante. Você pode falar, apontar ou mostrar um cartão.')] }
  ];

  /* ============ Adaptação por faixa: textos {kid, teen, small} ============ */
  function adapt(list, p) {
    return list.map(q => {
      const c = Object.assign({}, q);
      c.prompt = Personal.text(q.prompt, p);
      if (q.options) c.options = q.options.map(op => Object.assign({}, op));
      return c;
    });
  }
  // versões teen das respostas que dependem de idade
  const TEEN_ANS = { 'm6-troco': ['R$ 7', '20 menos 13 é igual a 7.'], 'm7-problema': ['Testar outro cabo ou tomada', null], 'm2x-dizer-nao': ['"Hoje não dá, posso te mandar foto da matéria"', null], 'm3x-iniciar': ['"Curto essa banda também! Qual música você mais gosta?"', null], 'm1r-triste': [null, null] };
  function teenFix(list, p) {
    if (Personal.storyBand((p && p.age) || 6) !== 'd') return list;
    return list.map(q => {
      const t = TEEN_ANS[q.id]; if (!t || !t[0]) return q;
      const c = Object.assign({}, q); c.options = q.options.map((op, i) => i === 0 ? Object.assign({}, op, { text: t[0], feedback: t[1] ? `Isso! ${t[1]}` : op.feedback }) : op);
      if (q.id === 'm6-troco') c.options = c.options.map((op, i) => i === 1 ? Object.assign({}, op, { text: 'R$ 13', feedback: '20 − 13 = 7 reais de troco.' }) : i === 2 ? Object.assign({}, op, { text: 'R$ 33', feedback: 'O troco é menor que o valor pago: 20 − 13 = 7.' }) : op);
      return c;
    });
  }
  const pack = list => p => teenFix(adapt(list, p), p);

  /* rotinas personalizadas pelos responsáveis viram atividades de sequência */
  const customRoutines = p => ((p && p.missions) || []).filter(m => m.steps && m.steps.length >= 3).map(m => ({ id: 'm6-custom-' + m.id, levels: [1, 2, 3, 4], skill: 'Rotina personalizada', game: 'sequence', prompt: `Coloque em ordem: ${m.title}.`, steps: m.steps.slice(0, 6).map(s => ({ t: s.t, i: s.i || '✅' })) }));

  function registerAll() {
    Content.MODULES.push(...NEW_MODULES);
    Content.register(1, pack(M1_EXTRA), true);
    Content.register(2, pack(M2_EXTRA), true);
    Content.register(3, pack(M3_EXTRA), true);
    Content.register(6, p => pack(M6)(p).concat(customRoutines(p)));
    Content.register(7, pack(M7));
    Content.register(8, pack(M8));
    Content.register(9, pack(M9));
    Content.register(10, pack(M10));
    Content.MEDALS.push(
      { id: 'novos3', icon: '🧭', name: '{Desbravador|Desbravadora}', desc: 'Experimentou 3 módulos novos', test: s => s.newModules >= 3 },
      { id: 'momentos', icon: '📚', name: '{Leitor|Leitora} de momentos', desc: 'Viveu 3 Histórias e Momentos', test: s => (s.byModule[11] || 0) >= 3 },
      { id: 'vivendo', icon: '🎬', name: '{Ator|Atriz} do dia a dia', desc: 'Experimentou 3 situações', test: s => (s.byModule[12] || 0) >= 3 },
      { id: 'jornada', icon: '🏅', name: 'Independente', desc: 'Concluiu 3 missões da jornada', test: s => s.missions >= 3 },
      { id: 'calma', icon: '🌿', name: 'Cuidado comigo', desc: 'Visitou o Espaço de Tranquilidade', test: s => s.calm >= 1 },
      { id: 'tentativas', icon: '🌱', name: 'Sempre tentando', desc: 'Participou de 15 atividades', test: s => s.rounds >= 15 }
    );
  }
  registerAll();
  /** Informações de qualquer módulo ou sistema pelo número. */
  Content.modInfo = id => Content.MODULES.concat(SYSTEMS).find(m => m.id === id) || { id, title: id === 0 ? 'Espaço de tranquilidade' : id === 14 ? 'Minhas histórias (com fotos)' : id === 15 ? 'Veja e faça (vídeos)' : 'Outros', short: id === 0 ? 'Calma' : id === 14 ? 'Minhas histórias' : id === 15 ? 'Veja e faça' : 'Outros', color: '#8a94b8', icon: '•' };

  return { NEW_MODULES, SYSTEMS, M1_EXTRA };
})();

;
/* ===== js/conteudo/narrator.js ===== */
/* =========================================================
   narrator.js — roteiro da narradora
   Falas contextualizadas e adaptadas a cada faixa etária:
     bebe (1–4)   linguagem muito simples, frases curtas, carinho
     crianca (5–8) alegre, divertida, com perguntas interativas
     pre (9–12)   natural, descontraída, objetiva
     teen (13–17) madura e respeitosa, sem infantilizar
   ========================================================= */
'use strict';

const Narrator = (() => {
  const L = {
    splash: {
      bebe: ['Oi! Vamos brincar? Toque no botão laranja.'],
      crianca: ['Olá! Que bom ter você aqui. Vamos brincar e aprender juntos? Toque em começar!'],
      pre: ['Oi! Boas-vindas ao jogo Conexões. Toque em começar.'],
      teen: ['Olá! Boas-vindas ao jogo Conexões. Toque em começar quando quiser.']
    },
    chooseProfile: { all: ['Quem vai jogar agora? Toque no seu personagem.'] },
    avatar: {
      bebe: ['Vamos escolher como você é? Toque nas cores.'],
      crianca: ['Hora de criar o seu personagem! Escolha o cabelo, as cores e a roupa que você mais gostar.'],
      pre: ['Monte o seu personagem do jeito que preferir. Tudo é salvo automaticamente.'],
      teen: ['Personalize o seu personagem como quiser. As mudanças são salvas automaticamente.']
    },
    menuGreet: {
      bebe: ['Oi, {name}! Vamos brincar?', 'Oi, {name}! Que bom te ver!'],
      crianca: ['Olá, {name}! O que vamos aprender hoje?', 'Oba, {name}! Escolha uma aventura!'],
      pre: ['E aí, {name}! Escolha uma atividade.', 'Oi, {name}! Por onde vamos começar hoje?'],
      teen: ['Oi, {name}. Escolha por onde quer começar.', 'Olá, {name}. Qual atividade você quer fazer hoje?']
    },
    moduleIntro: {
      bebe: ['{title}! Toque no botão para começar.'],
      crianca: ['{title}! {desc} Vamos lá? Toque em começar!'],
      pre: ['{title}. {desc} Toque em começar quando quiser.'],
      teen: ['{title}. {desc} Toque em começar quando estiver {pronto|pronta}.']
    },
    places: {
      bebe: ['Para onde vamos? Toque em um lugar.'],
      crianca: ['Para onde vamos passear hoje? Escolha um lugar!'],
      pre: ['Escolha um lugar para explorar.'],
      teen: ['Escolha um ambiente para explorar.']
    },
    watch: {
      bebe: ['Olha! Olha {o} {name}. {cue}'],
      crianca: ['Olha só! Vamos observar {o} {name}. {cue}', 'Preste atenção no rosto {d} {name}.'],
      pre: ['Observe {o} {name} com atenção: rosto e corpo.'],
      teen: ['Observe a expressão e a postura {d} {name}.']
    },
    askFeeling: {
      bebe: ['{Ele} está {opts}?'],
      crianca: ['Como você acha que {ele} está se sentindo?', 'E aí, como {o} {name} está se sentindo?'],
      pre: ['Como {o} {name} parece estar se sentindo?'],
      teen: ['Como {o} {name} parece estar se sentindo?']
    },
    askWho: {
      bebe: ['Quem está sentindo {emo}? Toque no amigo.'],
      crianca: ['Quem será que está sentindo {emo}? Observe todos os amigos!'],
      pre: ['Quem está demonstrando {emo}?'],
      teen: ['Quem demonstra {emo}?']
    },
    questionIntro: {
      crianca: ['Vamos pensar juntos.', 'Hora de um novo desafio!', 'Escute com atenção.'],
      pre: ['Próxima situação.']
    },
    correct: {
      bebe: ['Isso! Muito bem!', 'Eba! Você conseguiu!'],
      crianca: ['Muito bem! Você conseguiu!', 'Excelente escolha!', 'Uau, que ideia boa!', 'Isso mesmo!'],
      pre: ['Boa escolha!', 'Mandou bem!', 'Isso mesmo.'],
      teen: ['Boa escolha.', 'Faz sentido.', 'Ótima leitura da situação.']
    },
    correctEmotion: {
      bebe: ['Isso! {Ele} está {adj}!'],
      crianca: ['Muito bem! Você percebeu que {ele} está {adj}!', 'Isso mesmo! {O} {name} está {adj}!'],
      pre: ['Boa! {O} {name} está {adj} mesmo.'],
      teen: ['Exato. {O} {name} está {adj}.']
    },
    tryAgain: {
      bebe: ['Tudo bem! Vamos tentar de novo?'],
      crianca: ['Não tem problema errar. Vamos tentar novamente?', 'Quase! Vamos pensar juntos?'],
      pre: ['Sem problema, vamos pensar de novo.', 'Boa tentativa! Dá para tentar outra vez.'],
      teen: ['Tudo bem, faz parte. Vale considerar outra possibilidade.', 'Entendo a escolha. Vale olhar por outro ângulo.']
    },
    showIdea: {
      bebe: ['Olha esta ideia:'],
      crianca: ['Tudo bem! Olha esta ideia:', 'Vamos descobrir juntos. Uma ideia que ajuda:'],
      pre: ['Uma ideia que pode ajudar:'],
      teen: ['Uma alternativa que costuma funcionar:']
    },
    encourage: {
      bebe: ['Você está indo muito bem!'],
      crianca: ['Você está indo muito bem! Cada desafio é uma nova oportunidade de aprender.'],
      pre: ['Você está mandando bem. Continue assim!'],
      teen: ['Bom ritmo. Continue assim.']
    },
    roundEnd: {
      bebe: ['Eba! Acabou! Você ganhou estrelas!'],
      crianca: ['Parabéns! Você completou a atividade e ganhou {stars} estrelas!', 'Que legal! Mais {stars} estrelas para a sua coleção!'],
      pre: ['Atividade concluída! Você ganhou {stars} estrelas.'],
      teen: ['Atividade concluída. Mais {stars} estrelas.']
    },
    medal: { all: ['E você ganhou uma nova medalha: {medal}!'] },
    aac: {
      bebe: ['Toque nas figuras para falar.'],
      crianca: ['Toque nas figuras para montar o que você quer dizer. Depois, toque em falar.'],
      pre: ['Monte sua frase tocando nas figuras e depois toque em falar.'],
      teen: ['Monte sua mensagem com as figuras e toque em falar.']
    },
    settings: { all: ['Aqui você ajusta sons, voz, imagens e animações para ficar confortável.'] },
    achievements: { all: ['Você tem {stars} estrelas e {medals} medalhas. Continue explorando!'] }
  };

  /* Pistas visuais para os pequenos (como no exemplo "nosso amigo está sorrindo") */
  const CUE = {
    alegria: 'Ele está sorrindo!', tristeza: 'Ele está com a boca para baixo.', raiva: 'Ele juntou as sobrancelhas.', medo: 'Ele ficou com os olhos bem abertos.',
    surpresa: 'Ele abriu a boca.', calma: 'Ele fechou os olhos e respira devagar.', frustracao: 'Ele levantou os ombros.', nojo: 'Ele colocou a língua para fora.',
    confusao: 'Ele está coçando a cabeça.', orgulho: 'Ele colocou as mãos na cintura.', ansiedade: 'Ele está com as mãos juntinhas.', tedio: 'Ele apoiou o rosto na mão.', empatia: 'Ele colocou a mão no coração.'
  };
  // estados emocionais e gênero dos personagens vêm do mecanismo central (gender.js)
  const ADJ = Gender.EMO_STATE;

  let lastPick = {};
  function pickLine(ctx, band) {
    const set = L[ctx]; if (!set) return '';
    const list = set[band] || set.all || set.crianca || [];
    if (!list.length) return '';
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && lastPick[ctx] === i) i = (i + 1) % list.length;
    lastPick[ctx] = i;
    return list[i];
  }
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  /** Preenche {variáveis}; ajusta gênero e remove o nome se não puder ser enviado. */
  function fill(t, v = {}) {
    const f = v.female;
    const map = Object.assign({ ele: f ? 'ela' : 'ele', o: f ? 'a' : 'o', d: f ? 'da' : 'do' }, v);
    if (v.emotion) {
      const a = ADJ[v.emotion] || ['', ''];
      map.adj = a[f ? 1 : 0]; map.adjAny = a[0] === a[1] ? a[0] : `${a[0]}`;
      map.emo = (Content.emo(v.emotion) || {}).label ? Content.emo(v.emotion).label.toLowerCase() : '';
      map.cue = v.band === 'bebe' || (v.band === 'crianca' && Math.random() < 0.5) ? (CUE[v.emotion] || '').replace(/^Ele/, f ? 'Ela' : 'Ele') : '';
    }
    if (!map.name) t = t.replace(/,?\s*\{[oOd]\}\s*\{name\}/g, f ? ' ela' : ' ele').replace(/,?\s*\{name\}/g, '');
    let out = t.replace(/\{(\w+)\}/g, (m, k) => {
      if (map[k] != null) return map[k];
      const low = k.charAt(0).toLowerCase() + k.slice(1);
      if (map[low] != null) return cap(String(map[low]));
      return '';
    });
    return out.replace(/\s+([!?.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  }

  const band = () => (typeof Voice !== 'undefined' ? Voice.band() : 'crianca');

  /** Texto da fala para um contexto. */
  function line(ctx, vars = {}) { const b = vars.band || band(); return fill(pickLine(ctx, b), Object.assign({ band: b }, vars)); }

  /** Fala uma ou mais partes (contextos ou textos), com pausas. Devolve Promise. */
  function say(parts, opts = {}) {
    const text = parts.filter(Boolean).join(' ');
    return Audio.speak(text, opts.force) || Promise.resolve();
  }

  /** Para os pequenos, encurta textos longos de explicação (só a primeira frase). */
  function simplify(text) {
    if (band() !== 'bebe' || !text) return text;
    const first = String(text).split(/(?<=[.!?])\s+/)[0];
    return first;
  }

  /** Nome de personagem que pode ser falado (respeita a proteção do nome do jogador). */
  function playerName(p) { return (typeof Voice === 'undefined' || Voice.canSayName()) ? (p.avatar && p.avatar.charName) || p.name : ''; }
  const isFemale = npc => Gender.charFemale(npc);

  return { line, say, simplify, playerName, isFemale, fill, ADJ };
})();

;
/* ===== js/atividades/engine.js ===== */
/* =========================================================
   engine.js — lógica do jogo: montagem das rodadas,
   dificuldade adaptativa, registro de respostas,
   pontuação, estrelas, medalhas e desbloqueios.
   ========================================================= */
'use strict';

const Engine = (() => {
  const ROUND_SIZE = 5;
  let round = null;

  /* ---------- Dificuldade ---------- */
  function optionCount(level, offset, isEmotion) {
    let base = isEmotion ? [0, 2, 3, 4, 4][level] : [0, 2, 3, 3, 3][level];
    return Math.max(2, Math.min(isEmotion ? 4 : 3, base + offset));
  }

  /** Seleciona perguntas do nível; com desempenho alto inclui o nível seguinte. */
  function poolFor(moduleId, level, offset, placeId, profile, diff, qp) {
    let all = Content.questionsFor(moduleId, profile);
    if (placeId) all = all.filter(q => q.place === placeId);
    // itens marcados com "d" só aparecem a partir daquele nível de dificuldade
    // (com qp, cada pergunta usa o nível da própria habilidade)
    const dOf = q => (qp ? qp(q).diff : diff) || 2, oOf = q => (qp ? qp(q).offset : offset);
    const byDiff = all.filter(q => !q.d || q.d <= dOf(q));
    if (byDiff.length >= 2) all = byDiff;
    let pool = all.filter(q => q.levels.includes(level));
    if (level < 4) pool = pool.concat(all.filter(q => oOf(q) > 0 && q.levels.includes(level + 1) && !pool.includes(q)));
    if (pool.length < 2) pool = pool.concat(all.filter(q => !pool.includes(q) && (q.levels.includes(level - 1) || q.levels.includes(level + 1))));
    if (!pool.length) pool = all;
    return pool;
  }

  function emotionsFor(level) { return Content.EMOTIONS.filter(e => e.levels.some(l => l <= level)); }

  /** Outra criança do mesmo gênero da personagem da pergunta, para os rostos das opções combinarem com ela. */
  const isFem = k => (typeof Char3D !== 'undefined' && Char3D.isFemale ? Char3D.isFemale(k) : ['bia', 'jessye', 'lia'].includes(k));
  function sameGender(npc) {
    const f = isFem(npc);
    const pool = Content.NPCS.filter(k => k !== npc && isFem(k) === f);
    return U.pick(pool.length ? pool : Content.NPCS.filter(k => k !== npc));
  }

  /** Transforma a pergunta do conteúdo em pergunta pronta (opções resolvidas). */
  /* ---------- Variação de personagens ----------
     A mesma situação aparece com outro personagem do mesmo gênero (os pronomes continuam certos),
     para a criança reconhecer a habilidade em pessoas diferentes e não decorar a imagem.
     Dentro da rodada, prefere quem apareceu menos. */
  let usedInRound = {};
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function varyCast(q) {
    const cast = ((q.visual && q.visual.chars) || []).map(c => c.npc).filter(n => Content.NPCS.includes(n));
    if (!cast.length || q.fixedCast || Math.random() < 0.35) { cast.forEach(n => { usedInRound[n] = (usedInRound[n] || 0) + 1; }); return q; }
    const map = {}; const taken = new Set();
    cast.forEach(n => {
      if (map[n]) return;
      const pool = U.shuffle(Content.NPCS.filter(k => isFem(k) === isFem(n) && !taken.has(k) && !cast.some(c => c !== n && c === k)));
      pool.sort((a, b) => (usedInRound[a] || 0) - (usedInRound[b] || 0));
      const to = pool[0] || n; map[n] = to; taken.add(to);
      usedInRound[to] = (usedInRound[to] || 0) + 1;
    });
    if (cast.every(n => map[n] === n)) return q;
    const pairs = Object.entries(map).filter(([a, b]) => a !== b).map(([a, b]) => [Char3D.names(a), Char3D.names(b)]);
    const re = new RegExp(`(^|[^\\wÀ-ú])(${pairs.map(([a]) => esc(a)).join('|')})(?=$|[^\\wÀ-ú])`, 'g');
    const swap = t => (typeof t === 'string' ? t.replace(re, (m, pre, name) => pre + pairs.find(([a]) => a === name)[1]) : t);
    const v = Object.assign({}, q, { prompt: swap(q.prompt), narration: swap(q.narration) });
    v.visual = Object.assign({}, q.visual, { chars: q.visual.chars.map(c => Object.assign({}, c, { npc: map[c.npc] || c.npc })) });
    if (q.options) v.options = q.options.map(o => Object.assign({}, o, { text: swap(o.text), imgText: o.imgText || o.text, feedback: swap(o.feedback), record: o.record }));
    return v;
  }

  function prepare(q0, level, offset, diff) {
    const q = q0.game ? q0 : varyCast(q0);
    const p = Object.assign({}, q);
    p.diff = diff || 2;
    // concordância com o personagem principal da cena ({@masc|fem}), pelo cadastro do personagem
    if (typeof Gender !== 'undefined') {
      const who = Gender.mainChar(q);
      ['prompt', 'narration', 'explain'].forEach(k => { if (typeof p[k] === 'string') p[k] = Gender.charText(p[k], who); });
      if (q.options) p.options = q.options.map(o => Object.assign({}, o, { text: Gender.charText(o.text, who), feedback: Gender.charText(o.feedback, who) }));
    }
    if (q.game) return p;   // minijogos montam a própria interação (games.js)
    const isEmotion = q.kind && q.kind.startsWith('emotion');
    const n = optionCount(level, offset, isEmotion);
    if (isEmotion) {
      const target = Content.emo(q.emotion);
      const clash = (x, y) => Content.CONFUSABLE.some(([m, n]) => (m === x && n === y) || (m === y && n === x));
      // em perguntas de reconhecer rostos só entram emoções que têm imagem própria
      const needFace = q.kind !== 'emotion-situation';
      let candidates = U.shuffle(emotionsFor(level).filter(e => e.id !== target.id && !clash(e.id, target.id) && (!needFace || Char3D.has(e.id))));
      const distract = [];
      candidates.forEach(c => { if (distract.length < n - 1 && !distract.some(d => clash(d.id, c.id))) distract.push(c); });
      const set = U.shuffle([target, ...distract]);
      if (q.kind === 'emotion-pick') {
        const npcs = U.shuffle(Content.NPCS);
        p.options = set.map((e, i) => {
          const who = Char3D.names(npcs[i]);
          return {
            text: who, char: npcs[i], emotionId: e.id, record: `${who} (${e.label})`, expected: e.id === target.id,
            feedback: e.id === target.id ? `Isso! ${who} mostra ${target.label.toLowerCase()}. ${target.desc}` : `${who} está mostrando ${e.label.toLowerCase()}. Procure quem mostra ${target.label.toLowerCase()}: ${target.desc}`
          };
        });
        p.faceOptions = true;
      } else {
        if (q.kind === 'emotion-face') {
          const npc = U.shuffle(Content.NPCS).sort((a, b) => (usedInRound[a] || 0) - (usedInRound[b] || 0))[0];
          usedInRound[npc] = (usedInRound[npc] || 0) + 1;
          p.visual = { char: npc, emo: target.id };
          p.prompt = `Como você acha que ${Char3D.names(npc)} está se sentindo?`;
          p.optChar = sameGender(npc);   // rostos das opções: outra criança do mesmo gênero (Lucas → Téo; Bia → Jessye ou Lia)
        } else {
          const sit = ((q.visual && q.visual.chars) || [])[0];
          p.optChar = sit ? sameGender(sit.npc) : U.pick(Content.NPCS);
        }
        // forma da alternativa pela pergunta: "Como X está se sentindo?" → estado (Frustrada); "Qual emoção?" → nome (Frustração)
        const who = q.kind === 'emotion-face' ? p.visual.char : ((q.visual && q.visual.chars) || [])[0] && q.visual.chars[0].npc;
        const fem = typeof Gender !== 'undefined' && Gender.charFemale(who);
        const form = typeof Gender !== 'undefined' ? Gender.formOf(p) : 'emocao';
        p.answerForm = form; p.charFemale = fem; p.mainChar = who || null;
        const txt = id => (typeof Gender !== 'undefined' ? Gender.emoAnswer(id, form, fem) : Content.emo(id).label);
        const rightTxt = target.desc;   // a frase com concordância ("ela está frustrada") vem do Narrator (correctEmotion)
        p.options = set.map(e => ({
          text: txt(e.id), imgText: e.label, headEmo: Char3D.has(e.id) ? e.id : null, icon: e.emoji, emotionId: e.id, expected: e.id === target.id,
          feedback: e.id === target.id ? rightTxt : (q.kind === 'emotion-situation'
            ? `As pessoas podem sentir coisas diferentes, e tudo bem. Nessa situação, muitas pessoas sentiriam ${target.label.toLowerCase()}. ${target.desc}`
            : `Observe as sobrancelhas, os olhos, a boca e o corpo. ${target.desc}`)
        }));
      }
    } else {
      const exp = U.shuffle(q.options.filter(o => o.expected));
      const oth = U.shuffle(q.options.filter(o => !o.expected));
      const take = [exp[0]];
      const rest = U.shuffle(exp.slice(1).concat(oth));
      // garante ao menos uma alternativa diferente
      if (oth.length && n >= 2) { take.push(oth[0]); rest.splice(rest.indexOf(oth[0]), 1); }
      while (take.length < n && rest.length) take.push(rest.shift());
      p.options = U.shuffle(take);
    }
    return p;
  }

  /* ---------- Rodada ---------- */
  function start(profile, moduleId, opts = {}) {
    const level = profile.level;
    // dificuldade: automática (adaptive.js) ou a escolhida pelos responsáveis
    const ap = typeof Adaptive !== 'undefined' ? Adaptive.params(profile, moduleId) : null;
    const diff = ap ? ap.diff : (typeof Personal !== 'undefined' ? Personal.difficulty(profile, moduleId) : 2);
    const offset = ap ? ap.offset : ((profile.adapt && profile.adapt[moduleId]) || 0) + (diff - 2);
    usedInRound = {};
    // nível por habilidade: cada pergunta usa o nível da habilidade dela (adaptive.js)
    const qpCache = new Map();
    const qp = (ap && ap.auto && Adaptive.qParams) ? (q => { if (!qpCache.has(q)) qpCache.set(q, Adaptive.qParams(profile, q, moduleId)); return qpCache.get(q); }) : null;
    const pool = U.shuffle(poolFor(moduleId, level, offset, opts.placeId, profile, diff, qp));
    // revisão espaçada e metas do PEI/PTI: essas habilidades vêm primeiro (até metade da rodada)
    if (typeof Mastery !== 'undefined' || typeof Goals !== 'undefined') {
      const due = new Set([...(typeof Mastery !== 'undefined' ? Mastery.cached(profile) : []), ...(typeof Goals !== 'undefined' ? Goals.cached(profile) : [])]);
      if (due.size) {
        const rev = pool.filter(q => due.has(q.skill)), rest = pool.filter(q => !due.has(q.skill));
        const cap = Math.max(1, Math.ceil(((typeof Personal !== 'undefined' ? Personal.roundSize(profile) : ROUND_SIZE)) / 2));
        pool.splice(0, pool.length, ...rev.slice(0, cap), ...rest, ...rev.slice(cap));
      }
    }
    const want = typeof Personal !== 'undefined' ? Personal.roundSize(profile) : ROUND_SIZE;
    const size = opts.placeId ? Math.min(pool.length, 4) : Math.min(want, pool.length);
    round = {
      profileId: profile.id, moduleId, placeId: opts.placeId || null, level, offset,
      activityId: opts.placeId ? `m${moduleId}-${opts.placeId}` : `m${moduleId}-rodada`,
      diff, rung: ap ? ap.rung : null, auto: !!(ap && ap.auto), raw: pool.slice(0, size), live: 0, streak: [],
      qp: pool.slice(0, size).map(q => qp ? qp(q) : { diff, offset, level: null, area: typeof Adaptive !== 'undefined' && Adaptive.areaOf ? Adaptive.areaOf(q, moduleId) : null }),
      questions: pool.slice(0, size).map(q => { const x = qp ? qp(q) : null; return prepare(q, level, x ? x.offset : offset, x ? x.diff : diff); }),
      index: 0, start: Date.now(), qStart: Date.now(), attemptsOnQ: 0,
      results: [] // {questionId, firstTryExpected, attempts}
    };
    return round;
  }

  function current() { return round && round.questions[round.index]; }
  /** Habilidade e nível da pergunta atual. */
  function qInfo() { return (round && round.qp && round.qp[round.index]) || { area: null, level: null }; }

  /** Adaptação dentro da rodada: muda o número de opções das próximas perguntas. */
  function liveAdapt(firstTryOk) {
    if (!round || !round.auto || typeof Adaptive === 'undefined') return;
    round.streak.push(firstTryOk ? 1 : 0);
    const shift = Adaptive.liveShift(round.streak);
    if (!shift) return;
    const live = Math.max(-1, Math.min(1, round.live + shift));
    round.streak = [];
    if (live === round.live) return;
    round.live = live;
    for (let i = round.index + 1; i < round.questions.length; i++) {
      if (round.raw[i] && !round.raw[i].game) round.questions[i] = prepare(round.raw[i], round.level, round.qp[i].offset + live, round.qp[i].diff);
    }
  }

  /** Registra a resposta escolhida. Retorna { expected, option }. */
  async function answer(optIndex) {
    const q = current(); if (!q) return null;
    const opt = q.options[optIndex];
    round.attemptsOnQ++;
    const rec = {
      profileId: round.profileId, module: round.moduleId, activityId: round.activityId, questionId: q.id, skill: q.skill,
      prompt: q.prompt, choice: opt.record || opt.text, expected: !!opt.expected, attempt: round.attemptsOnQ,
      firstTry: round.attemptsOnQ === 1, durationMs: Date.now() - round.qStart, ts: Date.now(), type: 'question', level: round.level, hint: round.hintOnQ || 0,
      rung: round.rung, options: q.options ? q.options.length : null, area: qInfo().area, skillLevel: qInfo().level
    };
    if (round.attemptsOnQ === 1) liveAdapt(!!opt.expected);
    try { await DB.attempts.add(rec); } catch (e) { console.error(e); U.toast('Não foi possível salvar a resposta.', 'err'); }
    let r = round.results.find(x => x.questionId === q.id);
    if (!r) { r = { questionId: q.id, skill: q.skill, area: qInfo().area, firstTryExpected: !!opt.expected, attempts: 0, reached: false, hint: round.hintOnQ || 0, ms: rec.durationMs }; round.results.push(r); }
    r.attempts = round.attemptsOnQ;
    if (opt.expected) r.reached = true;
    return { expected: !!opt.expected, option: opt, attempt: round.attemptsOnQ };
  }

  /** Registra o resultado de um minijogo (arrastar, memória, sequência...). */
  async function answerResult(res) {
    const q = current(); if (!q) return null;
    round.attemptsOnQ++;
    const rec = {
      profileId: round.profileId, module: round.moduleId, activityId: round.activityId, questionId: q.id, skill: q.skill,
      prompt: q.prompt, choice: res.choice || (res.expected ? 'Concluiu' : 'Tentou'), expected: !!res.expected, attempt: round.attemptsOnQ,
      firstTry: round.attemptsOnQ === 1, durationMs: Date.now() - round.qStart, ts: Date.now(), type: 'question', level: round.level, game: q.game || null, rung: round.rung,
      hint: round.hintOnQ || 0, area: qInfo().area, skillLevel: qInfo().level
    };
    if (round.attemptsOnQ === 1) liveAdapt(!!res.expected);
    try { await DB.attempts.add(rec); } catch (e) { console.error(e); }
    let r = round.results.find(x => x.questionId === q.id);
    if (!r) { r = { questionId: q.id, skill: q.skill, area: qInfo().area, firstTryExpected: !!res.expected && round.attemptsOnQ === 1, attempts: 0, reached: false, hint: round.hintOnQ || 0, ms: rec.durationMs }; round.results.push(r); }
    r.attempts = round.attemptsOnQ;
    if (res.expected) r.reached = true;
    return { expected: !!res.expected, attempt: round.attemptsOnQ };
  }

  /** Registra uma experiência fora das rodadas (histórias, situações, missões) e dá a recompensa. */
  async function award(profile, o) {
    const oldStars = profile.stars || 0;
    const stars = o.stars || 1, xp = o.xp || 10;
    profile.xp = (profile.xp || 0) + xp;
    profile.stars = oldStars + stars;
    profile.lastActive = Date.now();
    try {
      await DB.sessions.add({
        profileId: profile.id, module: o.moduleId, activityId: o.activityId, placeId: null, level: profile.level,
        start: o.start || Date.now(), end: Date.now(), durationMs: Date.now() - (o.start || Date.now()), questions: o.questions || 0,
        firstTryExpected: o.firstTry || 0, starsEarned: stars, xpEarned: xp, completed: true, day: U.dayKey()
      });
    } catch (e) { console.error(e); }
    const stats = await statsFor(profile);
    profile.medals = profile.medals || [];
    const newMedals = Content.MEDALS.filter(m => !profile.medals.includes(m.id) && m.test(stats));
    newMedals.forEach(m => profile.medals.push(m.id));
    try { await DB.profiles.save(profile); } catch (e) { console.error(e); }
    return { xp, stars, newMedals, unlocks: unlockedBetween(oldStars, profile.stars) };
  }

  /** Registra um evento simples (pedido de ajuda, pausa, sentimento escolhido). */
  async function logEvent(profileId, o) {
    try { await DB.attempts.add(Object.assign({ profileId, attempt: 1, firstTry: true, durationMs: 0, ts: Date.now(), expected: null }, o)); } catch (e) { console.error(e); }
  }

  function next() {
    // garante resultado mesmo se a pergunta foi pulada sem resposta
    const q = current();
    if (q && !round.results.find(x => x.questionId === q.id)) round.results.push({ questionId: q.id, skill: q.skill, area: qInfo().area, firstTryExpected: false, attempts: 0, reached: false, skipped: true });
    round.index++; round.attemptsOnQ = 0; round.hintOnQ = 0; round.qStart = Date.now();
    return round.index < round.questions.length;
  }

  /* ---------- Estatísticas para medalhas ---------- */
  async function statsFor(profile) {
    const sess = (await DB.sessions.byProfile(profile.id)).filter(s => s.completed);
    const atts = await DB.attempts.byProfile(profile.id);
    const byModule = {};
    sess.forEach(s => { byModule[s.module] = (byModule[s.module] || 0) + 1; });
    return {
      rounds: sess.length, byModule, stars: profile.stars,
      newModules: [6, 7, 8, 9, 10].filter(m => byModule[m]).length,
      missions: Object.values(profile.journey || {}).reduce((a, j) => a + (j.completed || 0), 0),
      calm: atts.filter(a => a.type === 'calm').length,
      places: new Set(sess.filter(s => s.placeId).map(s => s.placeId)).size,
      retries: atts.filter(a => a.type === 'question' && a.attempt > 1).length
    };
  }

  function unlockedBetween(oldStars, newStars) {
    const list = [];
    Avatar.CATEGORIES.forEach(c => c.items.forEach(it => { if (it.unlockAt && it.unlockAt > oldStars && it.unlockAt <= newStars) list.push(`${c.label}: ${it.label}`); }));
    Content.PLACES.forEach(p => { if (p.unlockAt && p.unlockAt > oldStars && p.unlockAt <= newStars) list.push(`Lugar: ${p.name}`); });
    return list;
  }

  /** Encerra a rodada concluída: XP, estrelas, adaptação, medalhas. */
  async function finish(profile) {
    if (typeof Mastery !== 'undefined') setTimeout(() => Mastery.refresh(profile), 0);
    if (typeof Goals !== 'undefined') setTimeout(() => Goals.refresh(profile), 0);   // atualiza as revisões depois da rodada
    const r = round; round = null;
    const answered = r.results.filter(x => !x.skipped);
    const firstTry = answered.filter(x => x.firstTryExpected).length;
    const rate = answered.length ? firstTry / answered.length : 0;
    let xp = 0;
    answered.forEach(x => { xp += x.firstTryExpected ? 10 : x.reached ? 6 : 3; });
    const stars = 1 + (rate >= 0.5 ? 1 : 0) + (rate >= 0.8 ? 1 : 0);

    const oldStars = profile.stars || 0;
    profile.xp = (profile.xp || 0) + xp;
    profile.stars = oldStars + stars;
    profile.adapt = profile.adapt || {};
    let adaptMsg = null;
    if (typeof Adaptive !== 'undefined' && Adaptive.isAuto(profile)) {
      Adaptive.afterRound(profile, r.moduleId, r.results);   // degrau do módulo (continuidade dos relatórios)
      const ch = Adaptive.afterRoundSkills(profile, r.results, r.moduleId);   // nível de cada habilidade: sobe ou desce, sem escolha da criança
      if (ch.some(c => c.to > c.from)) adaptMsg = 'Novos desafios liberados!';
    } else {
      if (typeof Adaptive !== 'undefined') { Adaptive.afterRound(profile, r.moduleId, r.results); Adaptive.afterRoundSkills(profile, r.results, r.moduleId); }   // só registra
      const prevOffset = profile.adapt[r.moduleId] || 0;
      if (answered.length >= 3 && rate >= 0.8 && prevOffset < 1) { profile.adapt[r.moduleId] = prevOffset + 1; adaptMsg = 'Novos desafios liberados neste módulo!'; }
      else if (answered.length >= 3 && rate <= 0.4 && prevOffset > -1) { profile.adapt[r.moduleId] = prevOffset - 1; }
    }
    profile.lastActive = Date.now();

    const session = {
      profileId: profile.id, module: r.moduleId, activityId: r.activityId, placeId: r.placeId, level: r.level,
      start: r.start, end: Date.now(), durationMs: Date.now() - r.start, questions: answered.length,
      firstTryExpected: firstTry, starsEarned: stars, xpEarned: xp, completed: true, day: U.dayKey()
    };
    try { await DB.sessions.add(session); } catch (e) { console.error(e); }

    const stats = await statsFor(profile);
    profile.medals = profile.medals || [];
    const newMedals = Content.MEDALS.filter(m => !profile.medals.includes(m.id) && m.test(stats));
    newMedals.forEach(m => profile.medals.push(m.id));
    try { await DB.profiles.save(profile); } catch (e) { console.error(e); U.toast('Não foi possível salvar o progresso.', 'err'); }

    return { xp, stars, rate, answered: answered.length, newMedals, unlocks: unlockedBetween(oldStars, profile.stars), adaptMsg, moduleId: r.moduleId, placeId: r.placeId };
  }

  /** Registra uma rodada interrompida (respostas já foram salvas). */
  async function abort() {
    if (!round) return;
    const r = round; round = null;
    const answered = r.results.filter(x => !x.skipped);
    if (!answered.length) return;
    try {
      await DB.sessions.add({
        profileId: r.profileId, module: r.moduleId, activityId: r.activityId, placeId: r.placeId, level: r.level,
        start: r.start, end: Date.now(), durationMs: Date.now() - r.start, questions: answered.length,
        firstTryExpected: answered.filter(x => x.firstTryExpected).length, starsEarned: 0, xpEarned: 0, completed: false, day: U.dayKey()
      });
    } catch (e) { console.error(e); }
  }

  /** Registra uso da prancha de comunicação. */
  async function logAAC(profileId, sentence) {
    try {
      await DB.attempts.add({ profileId, module: 3, activityId: 'm3-prancha', questionId: 'prancha', skill: 'Comunicação alternativa (prancha)', choice: sentence, expected: null, attempt: 1, firstTry: true, durationMs: 0, ts: Date.now(), type: 'aac' });
    } catch (e) { console.error(e); }
  }

  const playerLevel = xp => Math.floor((xp || 0) / 100) + 1;
  const xpInLevel = xp => (xp || 0) % 100;

  /** Nível de dica já mostrado nesta pergunta (1 leve, 2 forte, 3 resposta) */
  function markHint(level) { if (round) round.hintOnQ = Math.max(round.hintOnQ || 0, level); }

  return { start, current, answer, markHint, answerResult, award, logEvent, next, finish, abort, logAAC, getRound: () => round, prepareQ: prepare, poolFor, playerLevel, xpInLevel, statsFor };
})();

;
/* ===== js/relatorios/charts.js ===== */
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

;
/* ===== js/atividades/mastery.js ===== */
/* =========================================================
   mastery.js — domínio por habilidade com revisão espaçada
   Regras (definidas pela psicóloga responsável):
   • Dia válido: a criança respondeu pelo menos MIN_Q perguntas da
     habilidade no dia e acertou ≥ 80% na primeira tentativa.
   • Dominada: 3 dias válidos diferentes (não precisam ser seguidos).
   • Revisões depois de dominar: 7, 15 e 30 dias. Depois da revisão de
     30 dias, a habilidade fica "consolidada" e as revisões passam
     para 60, 90 e 120 dias (a de 120 se repete).
   • Errou a revisão (< 80% no dia): nova revisão em 3 dias; passando,
     o ciclo recomeça em 7, 15 e 30 dias.
   Tudo é calculado a partir do histórico de respostas já salvo
   (nenhum dado novo é gravado), então funciona também para o
   histórico antigo e não apaga nada.
   ========================================================= */
'use strict';

const Mastery = (() => {
  const RATE = 0.8, DAYS_TO_MASTER = 3, MIN_Q = 2;
  const CYCLE = [7, 15, 30], LONG = [60, 90, 120], RETRY = 3;
  const DAY = 864e5;

  const dayKey = U.dayStart;   // meia-noite do dia (função comum em utils)

  /** Resumo diário por habilidade: { skill: [{ day, q, ok, rate }] } em ordem. */
  function daily(attempts) {
    const by = {};
    attempts.forEach(a => {
      if (a.type !== 'question' || !a.firstTry || !a.skill || a.expected === null || a.expected === undefined) return;
      const s = (by[a.skill] = by[a.skill] || { module: a.module, days: {} });
      const k = dayKey(a.ts), d = (s.days[k] = s.days[k] || { day: k, q: 0, ok: 0 });
      d.q++; if (a.expected) d.ok++;
    });
    Object.values(by).forEach(s => { s.list = Object.values(s.days).sort((x, y) => x.day - y.day); s.list.forEach(d => { d.rate = d.ok / d.q; d.valid = d.q >= MIN_Q && d.rate >= RATE; }); });
    return by;
  }

  /** Estado de uma habilidade a partir dos dias praticados. */
  function stateOf(list, today) {
    let good = 0, masteredAt = null, i = 0;
    for (; i < list.length; i++) { if (list[i].valid) good++; if (good >= DAYS_TO_MASTER) { masteredAt = list[i].day; i++; break; } }
    const practiced = list.length, last = list.length ? list[list.length - 1].day : null;
    if (!masteredAt) return { status: 'treino', good, need: DAYS_TO_MASTER, practiced, last };
    // ciclo de revisões
    // passos do ciclo: 7, 15, 30 (dominada) e depois 60, 90, 120 (consolidada); a de 120 se repete
    const STEPS = CYCLE.concat(LONG);
    let step = 0, retry = false, due = masteredAt + STEPS[0] * DAY, reviews = [];
    for (; i < list.length; i++) {
      const d = list[i];
      if (d.day < due || d.q < MIN_Q) continue;                 // praticou antes da hora (ou pouco): não conta como revisão
      const pass = d.rate >= RATE;
      reviews.push({ day: d.day, pass, rate: Math.round(d.rate * 100) });
      if (!pass) { retry = true; step = 0; due = d.day + RETRY * DAY; continue; }
      if (retry) { retry = false; step = 0; due = d.day + STEPS[0] * DAY; continue; }
      step = Math.min(step + 1, STEPS.length - 1); due = d.day + STEPS[step] * DAY;
    }
    const consolidated = !retry && step >= CYCLE.length;
    const nextGap = retry ? RETRY : STEPS[step];
    const status = retry ? 'reforco' : consolidated ? 'consolidada' : 'dominada';
    return { status, good, need: DAYS_TO_MASTER, practiced, last, masteredAt, due, dueNow: due <= today, nextGap, reviews };
  }

  /** Lista de habilidades com estado, para o painel e para priorizar rodadas. */
  function compute(attempts, now = Date.now()) {
    const today = dayKey(now), by = daily(attempts);
    return Object.entries(by).map(([skill, s]) => Object.assign({ skill, module: s.module }, stateOf(s.list, today)));
  }

  /** Habilidades com revisão marcada para hoje ou atrasada. */
  async function dueSkills(profile) {
    if (!profile || typeof DB === 'undefined') return [];
    try { return compute(await DB.attempts.byProfile(profile.id)).filter(s => s.dueNow).map(s => s.skill); } catch (e) { console.error(e); return []; }
  }

  /* cache em memória para a rodada (Engine.start é síncrono) */
  const cache = {};
  async function refresh(profile) { if (profile) cache[profile.id] = await dueSkills(profile); return cache[profile && profile.id] || []; }
  const cached = profile => (profile && cache[profile.id]) || [];

  const LABEL = { treino: 'Em treino', dominada: 'Dominada', reforco: 'Reforço', consolidada: 'Consolidada' };
  return { compute, dueSkills, refresh, cached, LABEL, RATE, DAYS_TO_MASTER, MIN_Q, CYCLE, LONG, RETRY };
})();

;
/* ===== js/atividades/adaptive.js ===== */
/* =========================================================
   adaptive.js — adaptação automática da dificuldade
   NÍVEIS POR HABILIDADE (dez/2026)
   • Cada habilidade (Reconhecer emoções, Comunicação, Interação social,
     Atenção, Memória...) tem o próprio nível de 1 a 5, independente das
     outras: 1 Muito fácil · 2 Fácil · 3 Médio · 4 Difícil · 5 Muito difícil.
   • O ponto de partida vem da avaliação inicial (feita logo depois do
     cadastro). Sem escolha manual no cadastro.
   • Depois de cada rodada, cada resposta vira uma nota de 0 a 1:
       acerto na 1ª tentativa sem dica = 1 · com dica = 0,6
       acerto depois de errar = 0,3 (2ª tentativa) ou 0,15 · não chegou = 0
     O tempo só pesa num acerto muito lento (bem acima do tempo habitual
     da própria criança naquela habilidade): a nota cai para 0,85.
     O tempo sozinho nunca faz o nível descer.
   • Sobe 1 nível: pelo menos 5 respostas no nível atual, média ≥ 0,8 e
     ao menos 4 das últimas 5 boas (constância).
     Desce 1 nível: pelo menos 5 respostas e média ≤ 0,45, ou 3 respostas
     seguidas sem acerto (alívio rápido para não frustrar).
     Contra oscilação: depois de uma mudança, inverter a direção exige
     8 respostas no nível novo (exceto as 3 seguidas sem acerto);
     no máximo 1 nível por rodada.
   • O profissional pode ver tudo e fixar o nível de uma habilidade
     (opcional). Tudo fica salvo no perfil e no histórico de respostas.
   • Também mantém o "degrau" antigo por módulo (1 a 7) para continuidade
     dos relatórios e do modo manual.
   ========================================================= */
'use strict';

const Adaptive = (() => {
  const LADDER = [
    null,
    { diff: 1, offset: -1, name: 'Fácil · com mais apoio' },
    { diff: 1, offset: 0, name: 'Fácil' },
    { diff: 1, offset: 1, name: 'Fácil · mais desafios' },
    { diff: 2, offset: 0, name: 'Intermediário' },
    { diff: 2, offset: 1, name: 'Intermediário · mais desafios' },
    { diff: 3, offset: 0, name: 'Avançado' },
    { diff: 3, offset: 1, name: 'Avançado · mais desafios' }
  ];
  const MAX = 7, WINDOW = 10, MIN_WINDOW = 6;
  const UP_RATE = 0.8, DOWN_ROUND = 0.4, DOWN_WINDOW = 0.5;

  const isAuto = p => !!p && p.autoAdapt !== false;
  const clamp = r => Math.max(1, Math.min(MAX, Math.round(r)));
  /** Degrau inicial pela idade: Fácil (2), Intermediário (4) ou Avançado (6). */
  const ageRung = p => [0, 2, 4, 6][Personal.defaultDifficulty((p && p.age) || 6)];

  /** Degrau mais próximo de um nível + ajuste antigos (continuidade para perfis que já jogavam). */
  function fromLegacy(p, moduleId) {
    const d = Personal.difficulty(p, moduleId), o = (p.adapt && p.adapt[moduleId]) || 0;
    let best = 4, dist = 99;
    for (let r = 1; r <= MAX; r++) { const x = Math.abs(LADDER[r].diff - d) * 3 + Math.abs(LADDER[r].offset - o); if (x < dist) { dist = x; best = r; } }
    return best;
  }

  function rung(p, moduleId) {
    if (!p) return 4;
    const r = p.rung && p.rung[moduleId];
    return r ? clamp(r) : fromLegacy(p, moduleId);
  }

  /** Parâmetros que a rodada usa: { diff, offset, rung, auto }. */
  function params(p, moduleId) {
    if (!isAuto(p)) {
      const diff = Personal.difficulty(p, moduleId);
      return { diff, offset: ((p && p.adapt && p.adapt[moduleId]) || 0) + (diff - 2), rung: null, auto: false };
    }
    const r = rung(p, moduleId), L = LADDER[r];
    // o "offset" do motor junta o ajuste de opções e o nível (como antes: ajuste + (dificuldade − 2))
    return { diff: L.diff, offset: L.offset + (L.diff - 2), rung: r, auto: true };
  }

  const label = r => (LADDER[clamp(r)] || LADDER[4]).name;
  const levelName = (p, m) => label(rung(p, m));

  /** Atualiza o degrau do módulo depois da rodada. Retorna { from, to, msg } ou null. */
  function afterRound(p, moduleId, results) {
    if (!p || !moduleId) return null;
    const answered = results.filter(x => !x.skipped);
    if (!answered.length) return null;
    p.adaptLog = p.adaptLog || {};
    const log = (p.adaptLog[moduleId] = (p.adaptLog[moduleId] || []).concat(answered.map(x => x.firstTryExpected ? 1 : 0)).slice(-WINDOW));
    if (!isAuto(p)) return null;
    const rate = answered.filter(x => x.firstTryExpected).length / answered.length;
    const win = log.length >= MIN_WINDOW ? log.reduce((a, b) => a + b, 0) / log.length : null;
    const from = rung(p, moduleId);
    let to = from, reason = '';
    if (answered.length >= 3 && rate >= UP_RATE && (win === null ? rate === 1 : win >= UP_RATE)) { to = from + 1; reason = `rodada com ${Math.round(rate * 100)}% de acertos`; }
    else if (answered.length >= 3 && (rate <= DOWN_ROUND || (win !== null && win <= DOWN_WINDOW))) { to = from - 1; reason = rate <= DOWN_ROUND ? `rodada com ${Math.round(rate * 100)}% de acertos` : `últimas respostas com ${Math.round(win * 100)}% de acertos`; }
    to = clamp(to);
    p.rung = p.rung || {};
    p.rung[moduleId] = to;
    if (to === from) return null;
    // começa uma janela nova no degrau novo
    p.adaptLog[moduleId] = [];
    p.rungHistory = (p.rungHistory || []).concat({ ts: Date.now(), module: moduleId, from, to, reason }).slice(-60);
    return { from, to, msg: to > from ? 'Novos desafios liberados neste módulo!' : null };
  }

  /** Define o ponto de partida (avaliação inicial ou ajuste do profissional). */
  function setStart(p, moduleId, r, reason) {
    p.rung = p.rung || {};
    const from = rung(p, moduleId), to = clamp(r);
    p.rung[moduleId] = to;
    if (p.adaptLog) p.adaptLog[moduleId] = [];
    if (from !== to || reason) p.rungHistory = (p.rungHistory || []).concat({ ts: Date.now(), module: moduleId, from, to, reason: reason || 'ajuste' }).slice(-60);
  }

  /* ---- Dentro da rodada ---- */
  /** Recebe a sequência de acertos (1/0) na 1ª tentativa e diz se as próximas perguntas devem mudar: −1, 0 ou +1. */
  function liveShift(streak) {
    const n = streak.length;
    if (n >= 2 && !streak[n - 1] && !streak[n - 2]) return -1;
    if (n >= 3 && streak[n - 1] && streak[n - 2] && streak[n - 3]) return 1;
    return 0;
  }


  /* =====================================================
     NÍVEIS POR HABILIDADE (1 a 5)
     ===================================================== */
  const AREAS = [
    { id: 'emocoes', name: 'Reconhecer emoções', icon: '😊' },
    { id: 'regulacao', name: 'Regulação emocional', icon: '🌈' },
    { id: 'social', name: 'Interação social', icon: '🤝' },
    { id: 'comunicacao', name: 'Comunicação', icon: '💬' },
    { id: 'problemas', name: 'Resolução de problemas', icon: '🧠' },
    { id: 'autonomia', name: 'Autonomia e rotina', icon: '🪥' },
    { id: 'atencao', name: 'Atenção', icon: '🔎' },
    { id: 'memoria', name: 'Memória', icon: '🧩' },
    { id: 'raciocinio', name: 'Raciocínio e sequência', icon: '🔢' },
    { id: 'sensorial', name: 'Percepção sensorial', icon: '👂' },
    { id: 'motor', name: 'Coordenação motora', icon: '✋' },
    { id: 'seguranca', name: 'Segurança e proteção', icon: '🛡️' }
  ];
  const AREA_BY_ID = Object.fromEntries(AREAS.map(a => [a.id, a]));
  const MOD_AREA = { 1: 'emocoes', 2: 'social', 3: 'comunicacao', 4: 'problemas', 5: 'autonomia', 6: 'autonomia', 7: 'raciocinio', 8: 'sensorial', 9: 'motor', 10: 'seguranca' };
  // habilidades do conteúdo que pertencem a outra área que não a padrão do módulo
  const SKILL_AREA = {
    'Sensações corporais': 'regulacao', 'Regulação emocional': 'regulacao', 'Diferentes reações': 'regulacao', 'Situações de desconforto': 'regulacao',
    'Lidar com frustração': 'regulacao', 'Lidar com mudanças': 'regulacao', 'Buscar apoio': 'regulacao', 'Lidar com barulho': 'regulacao',
    'Sinais de que preciso de pausa': 'regulacao', 'Estratégias de conforto': 'regulacao', 'Ambientes confortáveis': 'regulacao',
    'Incluir outras pessoas': 'social', 'Dividir': 'social', 'Convivência em casa': 'social', 'Recreio': 'social', 'Brincar juntos': 'social',
    'Comportamento em público': 'social', 'Esperar a vez': 'social', 'Celebrar': 'social', 'Gentileza': 'social',
    'Comunicação na escola': 'comunicacao', 'Conversar': 'comunicacao', 'Pedir': 'comunicacao', 'Comunicar desconforto': 'comunicacao', 'Expressar limites': 'comunicacao',
    'Brincar com segurança': 'seguranca', 'Segurança': 'seguranca',
    'Memória visual': 'memoria', 'Atenção e concentração': 'atencao', 'Associação de imagens': 'atencao', 'Identificação de padrões': 'atencao', 'Classificação': 'atencao'
  };
  const LEVELS = [null,
    { diff: 1, offset: -1, name: 'Muito fácil' },
    { diff: 1, offset: 0, name: 'Fácil' },
    { diff: 2, offset: 0, name: 'Médio' },
    { diff: 3, offset: 0, name: 'Difícil' },
    { diff: 3, offset: 1, name: 'Muito difícil' }
  ];
  const clampL = l => Math.max(1, Math.min(5, Math.round(l) || 3));
  const rungToLevel = r => [0, 1, 2, 2, 3, 4, 4, 5][clamp(r)];
  const levelToRung = l => [0, 1, 2, 4, 6, 7][clampL(l)];
  const levelLabel = l => LEVELS[clampL(l)].name;
  const R = { MIN: 5, REVERSE: 8, WIN: 8, UP: 0.8, DOWN: 0.45, KEEP: 12 };

  function areaOf(q, moduleId) {
    const sk = q && q.skill;
    if (sk && SKILL_AREA[sk]) return SKILL_AREA[sk];
    if (sk && /^Emoç/.test(sk)) return 'emocoes';
    const m = (q && (q.module || q.moduleId)) || moduleId;
    return MOD_AREA[m] || 'social';
  }
  const areaName = a => (AREA_BY_ID[a] || { name: a }).name;
  const areaIcon = a => (AREA_BY_ID[a] || { icon: '•' }).icon;

  /** Nível de partida quando ainda não há nada salvo: degrau do módulo principal (avaliação antiga) ou a idade. */
  function fallbackLevel(p, area) {
    const m = Object.keys(MOD_AREA).find(k => MOD_AREA[k] === area);
    if (m && p.rung && p.rung[m]) return rungToLevel(p.rung[m]);
    return rungToLevel(ageRung(p));
  }

  /** Nível atual (1 a 5) da habilidade. O nível fixado pelo profissional vale primeiro. */
  function skillLevel(p, area) {
    if (!p) return 3;
    if (p.skillManual && p.skillManual[area]) return clampL(p.skillManual[area]);
    if (p.skillLevel && p.skillLevel[area]) return clampL(p.skillLevel[area]);
    return fallbackLevel(p, area);
  }

  /** Parâmetros de uma pergunta: { diff, offset, level, area }. No modo manual valem os do módulo. */
  function qParams(p, q, moduleId) {
    const area = areaOf(q, moduleId);
    if (!isAuto(p)) { const mp = params(p, moduleId); return { diff: mp.diff, offset: mp.offset, level: null, area }; }
    const lvl = skillLevel(p, area), L = LEVELS[lvl];
    return { diff: L.diff, offset: L.offset + (L.diff - 2), level: lvl, area };
  }

  /** Nota de 0 a 1 de uma resposta (tempo só modula um acerto). */
  function scoreOf(r, typicalMs) {
    if (r.skipped) return null;
    let s;
    if (r.firstTryExpected) s = r.hint ? 0.6 : 1;
    else if (r.reached) s = r.attempts <= 2 ? 0.3 : 0.15;
    else s = 0;
    if (s === 1 && typicalMs && r.ms && r.ms > Math.max(typicalMs * 2.5, 20000)) s = 0.85;
    return s;
  }
  const median = a => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

  function statOf(p, area) {
    p.skillStats = p.skillStats || {};
    return (p.skillStats[area] = p.skillStats[area] || { s: [], since: 0, dir: 0, n: 0, ok: 0, ms: [], last: 0 });
  }

  function logSkill(p, area, from, to, reason, by) {
    p.skillLog = (p.skillLog || []).concat({ ts: Date.now(), area, from, to, reason, by: by || 'auto' }).slice(-300);
  }

  /** Decide se a habilidade muda de nível. Retorna { to, reason } ou null. */
  function decide(st, lvl) {
    const recent = st.s.slice(-Math.min(st.since, R.WIN));
    const zeros3 = st.since >= 3 && st.s.slice(-3).length === 3 && st.s.slice(-3).every(x => x === 0);
    if (zeros3 && lvl > 1) return { to: lvl - 1, reason: '3 respostas seguidas sem acerto' };
    if (st.since < R.MIN) return null;
    const a = avg(recent), last5 = st.s.slice(-5), good = last5.filter(x => x >= 0.6).length;
    if (a >= R.UP && good >= 4 && lvl < 5) {
      if (st.dir < 0 && st.since < R.REVERSE) return null;
      return { to: lvl + 1, reason: `média ${Math.round(a * 100)}% nas últimas ${recent.length} respostas, com constância` };
    }
    if (a <= R.DOWN && lvl > 1) {
      if (st.dir > 0 && st.since < R.REVERSE) return null;
      return { to: lvl - 1, reason: `média ${Math.round(a * 100)}% nas últimas ${recent.length} respostas` };
    }
    return null;
  }

  /** Atualiza as habilidades com as respostas da rodada. Retorna a lista de mudanças. */
  function afterRoundSkills(p, results, moduleId) {
    if (!p) return [];
    const by = {};
    results.filter(r => !r.skipped).forEach(r => { const a = r.area || areaOf(r, moduleId); (by[a] = by[a] || []).push(r); });
    const changes = [];
    Object.entries(by).forEach(([area, rs]) => {
      const st = statOf(p, area);
      rs.forEach(r => {
        const sc = scoreOf(r, median(st.ms));
        if (sc === null) return;
        st.s = st.s.concat(sc).slice(-R.KEEP); st.since++; st.n++; if (r.firstTryExpected) st.ok++;
        if (r.firstTryExpected && r.ms) st.ms = st.ms.concat(r.ms).slice(-R.KEEP);
        st.last = Date.now();
      });
      if (!isAuto(p) || (p.skillManual && p.skillManual[area])) return;   // nível fixado: só registra
      const lvl = skillLevel(p, area);
      p.skillLevel = p.skillLevel || {};
      if (!p.skillLevel[area]) p.skillLevel[area] = lvl;
      const d = decide(st, lvl);
      if (!d) return;
      p.skillLevel[area] = d.to; st.dir = d.to > lvl ? 1 : -1; st.since = 0;
      logSkill(p, area, lvl, d.to, d.reason, 'auto');
      changes.push({ area, from: lvl, to: d.to, reason: d.reason });
    });
    return changes;
  }

  /** Ponto de partida das habilidades (avaliação inicial ou reavaliação). */
  function seedSkills(p, items, reason) {
    const by = {};
    (items || []).filter(i => !i.skipped).forEach(i => { const a = areaOf({ skill: i.skill }, i.module); (by[a] = by[a] || []).push(i.right ? i.rung + 1 : i.rung - 1); });
    p.skillLevel = p.skillLevel || {};
    AREAS.forEach(({ id }) => {
      const from = skillLevel(p, id);
      const to = by[id] ? clampL(rungToLevel(clamp(avg(by[id])))) : fallbackLevel(p, id);
      p.skillLevel[id] = to;
      const st = statOf(p, id); st.since = 0; st.dir = 0;
      logSkill(p, id, from, to, (reason || 'Avaliação') + (by[id] ? ` (${by[id].length} resposta${by[id].length > 1 ? 's' : ''})` : ' (pela idade e pelo módulo)'), 'avaliacao');
    });
  }

  /** Profissional fixa (lvl 1–5) ou devolve ao automático (lvl null) uma habilidade. */
  function setManual(p, area, lvl) {
    p.skillManual = p.skillManual || {};
    const from = skillLevel(p, area);
    if (lvl) { p.skillManual[area] = clampL(lvl); logSkill(p, area, from, clampL(lvl), 'nível fixado pelo profissional', 'profissional'); }
    else { delete p.skillManual[area]; p.skillLevel = p.skillLevel || {}; p.skillLevel[area] = from; statOf(p, area).since = 0; logSkill(p, area, from, from, 'voltou ao ajuste automático', 'profissional'); }
  }

  /** Situação da habilidade pelas últimas respostas. */
  function status(p, area) {
    const st = (p.skillStats || {})[area];
    if (!st || st.s.length < R.MIN) return { id: 'dados', name: 'Poucos dados' };
    const a = avg(st.s);
    if (a >= 0.8 && st.s.length >= R.WIN) return { id: 'consolidada', name: 'Consolidada' };
    if (a <= 0.5) return { id: 'reforco', name: 'Precisa de reforço' };
    return { id: 'desenvolvimento', name: 'Em desenvolvimento' };
  }

  /** Linhas para telas e relatórios. */
  function skillRows(p) {
    return AREAS.map(a => {
      const st = (p.skillStats || {})[a.id] || { s: [], n: 0, ok: 0, ms: [] };
      const lvl = skillLevel(p, a.id);
      const lastCh = (p.skillLog || []).filter(x => x.area === a.id).slice(-1)[0] || null;
      return { area: a.id, name: a.name, icon: a.icon, level: lvl, levelName: levelLabel(lvl), manual: !!(p.skillManual && p.skillManual[a.id]),
        answers: st.n, firstTry: st.ok, rate: st.n ? st.ok / st.n : null, recent: st.s.length ? avg(st.s) : null, typicalMs: median(st.ms || []),
        status: status(p, a.id), lastChange: lastCh };
    });
  }

  return { AREAS, LEVELS, R, areaOf, areaName, areaIcon, skillLevel, qParams, scoreOf, afterRoundSkills, seedSkills, setManual, status, skillRows, levelLabel, rungToLevel, levelToRung, LADDER, MAX, isAuto, ageRung, rung, params, label, levelName, afterRound, setStart, liveShift, clamp };
})();

;
/* ===== js/atividades/levels.js ===== */
/* =========================================================
   levels.js — níveis por habilidade para o profissional
   • Aba 📶 Níveis na área dos responsáveis: nível atual (1 a 5) de
     cada habilidade, situação (consolidada / em desenvolvimento /
     precisa de reforço), evolução mês a mês, atividades recentes e
     registro de todas as adaptações.
   • Ajuste manual opcional: fixar o nível de uma habilidade ou
     devolver ao automático. Fica registrado no histórico.
   • Seções para o relatório em PDF e abas para a planilha.
   Nada é apagado: tudo vem do perfil e das respostas já salvas.
   ========================================================= */
'use strict';

const Levels = (() => {
  const e = U.esc;
  const ST_PILL = { consolidada: 'ok', desenvolvimento: 'info', reforco: 'warn', dados: '' };
  const BY = { auto: 'Automático', avaliacao: 'Avaliação', profissional: 'Profissional' };
  const pct = v => v === null || v === undefined ? '—' : Math.round(v * 100) + '%';
  const arrow = (f, t) => t > f ? '⬆️' : t < f ? '⬇️' : '•';

  /** Respostas de perguntas com a habilidade (as antigas, sem o campo, ganham a área pela habilidade/módulo). */
  async function answers(p) {
    let atts = [];
    try { atts = await DB.attempts.byProfile(p.id); } catch (err) { console.error(err); }
    return atts.filter(a => a.type === 'question' && a.expected !== null && a.attempt === 1)
      .map(a => Object.assign({}, a, { area: a.area || Adaptive.areaOf({ skill: a.skill }, a.module) }));
  }

  /** Acertos na 1ª tentativa por mês e por habilidade (últimos 6 meses com dados). */
  function monthly(atts) {
    const key = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
    const months = [...new Set(atts.map(a => key(a.ts)))].sort().slice(-6);
    const label = k => { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }); };
    const rows = Adaptive.AREAS.map(ar => ({
      area: ar.id, name: ar.name, icon: ar.icon,
      cells: months.map(k => { const xs = atts.filter(a => a.area === ar.id && key(a.ts) === k); return xs.length ? { rate: xs.filter(a => a.expected).length / xs.length, n: xs.length } : null; })
    })).filter(r => r.cells.some(Boolean));
    return { months: months.map(label), rows };
  }

  /** Linha do tempo do nível de uma habilidade, a partir do registro de adaptações. */
  function timeline(p, area) {
    const xs = (p.skillLog || []).filter(x => x.area === area && x.from !== x.to || (x.area === area && x.by === 'avaliacao'));
    if (!xs.length) return '';
    return xs.slice(-6).map(x => `${x.to}<span class="muted small"> (${U.fmtDate(x.ts)})</span>`).join(' → ');
  }

  async function parentTab(body, p, root, redraw) {
    const rows = Adaptive.skillRows(p);
    const atts = await answers(p);
    const mon = monthly(atts);
    const recent = atts.slice().sort((a, b) => b.ts - a.ts).slice(0, 15);
    const log = (p.skillLog || []).slice().reverse();
    const cons = rows.filter(r => r.status.id === 'consolidada'), ref = rows.filter(r => r.status.id === 'reforco');
    body.innerHTML = `
      <div class="card"><h3>📶 Nível de cada habilidade</h3>
        <p class="small muted">O jogo ajusta sozinho, separado por habilidade, de 1 (muito fácil) a 5 (muito difícil). Sobe com média de 80% ou mais e constância; desce com média de 45% ou menos, ou com 3 respostas seguidas sem acerto. Precisa de pelo menos 5 respostas no nível e muda no máximo 1 nível por rodada. O tempo de resposta só é considerado junto com o acerto.</p>
        ${Adaptive.isAuto(p) ? '' : '<p class="note small">O ajuste automático está desligado na aba 👤 Perfil e ajustes. Os níveis abaixo ficam registrados, mas valem os níveis por módulo escolhidos manualmente.</p>'}
        <div class="tbl-wrap"><table class="data lv-table"><tr><th>Habilidade</th><th>Nível</th><th>Respostas</th><th>1ª tentativa</th><th>Situação</th><th>Ajuste do profissional</th></tr>
        ${rows.map(r => `<tr><td class="lv-name">${r.icon} ${e(r.name)}</td>
          <td data-l="Nível"><b>${r.level}</b> · ${e(r.levelName)}${r.manual ? ' <span class="pill">fixado</span>' : ''}</td>
          <td data-l="Respostas">${r.answers}</td><td data-l="1ª tentativa">${pct(r.rate)}</td>
          <td data-l="Situação"><span class="pill ${ST_PILL[r.status.id]}">${e(r.status.name)}</span></td>
          <td data-l="Ajuste"><select class="lv-sel" data-a="${r.area}" aria-label="Ajuste de ${e(r.name)}">
            <option value="">Automático</option>${[1, 2, 3, 4, 5].map(l => `<option value="${l}" ${r.manual && r.level === l ? 'selected' : ''}>Fixar ${l} · ${Adaptive.levelLabel(l)}</option>`).join('')}</select></td></tr>`).join('')}
        </table></div></div>
      <div class="grid grid-2">
        <div class="card"><h3>✅ Habilidades consolidadas</h3>${cons.length ? `<ul class="list-clean">${cons.map(r => `<li>${r.icon} ${e(r.name)} · nível ${r.level}</li>`).join('')}</ul>` : '<p class="muted small">Ainda nenhuma. Consolidada = média de 80% ou mais nas últimas respostas (pelo menos 8).</p>'}</div>
        <div class="card"><h3>🔁 Precisam de reforço</h3>${ref.length ? `<ul class="list-clean">${ref.map(r => `<li>${r.icon} ${e(r.name)} · nível ${r.level}</li>`).join('')}</ul>` : '<p class="muted small">Nenhuma no momento.</p>'}</div>
      </div>
      <div class="card"><h3>📈 Evolução ao longo do tempo</h3>
        ${mon.rows.length ? `<p class="small muted">Acertos na 1ª tentativa por mês (entre parênteses, número de perguntas).</p>
        <div class="tbl-wrap"><table class="data"><tr><th>Habilidade</th>${mon.months.map(m => `<th>${e(m)}</th>`).join('')}<th>Nível ao longo do tempo</th></tr>
        ${mon.rows.map(r => `<tr><td>${r.icon} ${e(r.name)}</td>${r.cells.map(c => `<td>${c ? `${pct(c.rate)} <span class="muted small">(${c.n})</span>` : '—'}</td>`).join('')}<td>${timeline(p, r.area) || '—'}</td></tr>`).join('')}</table></div>` : '<p class="muted small">Ainda sem respostas registradas.</p>'}</div>
      <div class="card"><h3>🧩 Atividades recentes</h3>
        ${recent.length ? `<div class="tbl-wrap"><table class="data"><tr><th>Data</th><th>Habilidade</th><th>Pergunta</th><th>Resposta</th><th>Resultado</th><th>Nível</th></tr>
        ${recent.map(a => `<tr><td>${new Date(a.ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${e(Adaptive.areaName(a.area))}<div class="muted small">${e(a.skill || '')}</div></td><td>${e((a.prompt || '').slice(0, 80))}</td><td>${e(a.choice || '')}</td><td>${a.expected ? '✔️ esperada' : '✖️ outra'}${a.hint ? ' <span class="muted small">(com dica)</span>' : ''}${a.assessment ? ' <span class="muted small">(avaliação)</span>' : ''}</td><td>${a.skillLevel || '—'}</td></tr>`).join('')}</table></div>` : '<p class="muted small">Sem atividades ainda.</p>'}</div>
      <div class="card"><h3>🗂️ Registro de adaptações</h3>
        ${log.length ? `<div class="tbl-wrap"><table class="data"><tr><th>Data</th><th>Habilidade</th><th>Mudança</th><th>Motivo</th><th>Por</th></tr>
        ${log.slice(0, 40).map(x => `<tr><td>${new Date(x.ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${Adaptive.areaIcon(x.area)} ${e(Adaptive.areaName(x.area))}</td><td>${arrow(x.from, x.to)} ${x.from} → ${x.to}</td><td>${e(x.reason || '')}</td><td>${BY[x.by] || e(x.by || '')}</td></tr>`).join('')}</table></div>
        ${log.length > 40 ? `<p class="small muted">Mostrando as 40 mais recentes de ${log.length}. Todas estão na planilha.</p>` : ''}` : '<p class="muted small">Nenhuma adaptação ainda. A primeira acontece na avaliação inicial.</p>'}</div>
      <div class="card"><h3>📚 Faixa de conteúdo</h3>
        <p class="small muted">Define o tipo de linguagem e de situação (por idade). Normalmente segue a idade sozinha; o profissional pode fixar outra.</p>
        <select id="lv-band" aria-label="Faixa de conteúdo"><option value="">Pela idade (${e((Content.LEVELS.find(l => l.id === Content.levelForAge(p.age)) || {}).name || '')})</option>
          ${Content.LEVELS.map(l => `<option value="${l.id}" ${p.levelAuto === false && p.level === l.id ? 'selected' : ''}>${l.id} · ${e(l.name)} (${e(l.ages)})</option>`).join('')}</select></div>`;

    const persist = async () => {
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) Object.assign(App.profile, { skillLevel: p.skillLevel, skillManual: p.skillManual, skillLog: p.skillLog, skillStats: p.skillStats, level: p.level, levelAuto: p.levelAuto });
    };
    U.$$('.lv-sel', body).forEach(s => s.onchange = async () => {
      Adaptive.setManual(p, s.dataset.a, s.value ? +s.value : null);
      await persist();
      U.toast(s.value ? `Nível fixado em ${s.value}.` : 'Voltou ao ajuste automático.', 'ok');
      (redraw || (() => parentTab(body, p, root)))();
    });
    U.$('#lv-band', body).onchange = async ev => {
      const v = +ev.target.value;
      p.levelAuto = v ? false : true;
      p.level = v || Content.levelForAge(p.age);
      await persist();
      U.toast('Faixa de conteúdo atualizada.', 'ok');
    };
  }

  /** Seção do relatório em PDF. */
  function reportSection(p, n, atts) {
    const rows = Adaptive.skillRows(p);
    const xs = (atts || []).filter(a => a.type === 'question' && a.attempt === 1 && a.expected !== null).map(a => Object.assign({}, a, { area: a.area || Adaptive.areaOf({ skill: a.skill }, a.module) }));
    const mon = monthly(xs);
    const log = (p.skillLog || []).filter(x => x.from !== x.to).slice(-15).reverse();
    return `<h2>${n}. Níveis por habilidade (ajuste automático)</h2>
      <p>Cada habilidade tem o próprio nível, de 1 (muito fácil) a 5 (muito difícil), ajustado pelo jogo a partir dos acertos, das tentativas, das dicas e da constância das respostas.</p>
      <table><tr><th>Habilidade</th><th>Nível atual</th><th>Respostas</th><th>Acertos 1ª tentativa</th><th>Situação</th></tr>
      ${rows.map(r => `<tr><td>${e(r.name)}</td><td>${r.level} · ${e(r.levelName)}${r.manual ? ' (fixado)' : ''}</td><td>${r.answers}</td><td>${pct(r.rate)}</td><td>${e(r.status.name)}</td></tr>`).join('')}</table>
      ${mon.rows.length ? `<p><b>Evolução mensal</b> (acertos na 1ª tentativa)</p><table><tr><th>Habilidade</th>${mon.months.map(m => `<th>${e(m)}</th>`).join('')}</tr>
      ${mon.rows.map(r => `<tr><td>${e(r.name)}</td>${r.cells.map(c => `<td>${c ? pct(c.rate) + ' (' + c.n + ')' : '—'}</td>`).join('')}</tr>`).join('')}</table>` : ''}
      ${log.length ? `<p><b>Últimas adaptações</b></p><table><tr><th>Data</th><th>Habilidade</th><th>Mudança</th><th>Motivo</th></tr>
      ${log.map(x => `<tr><td>${U.fmtDate(x.ts)}</td><td>${e(Adaptive.areaName(x.area))}</td><td>${x.from} → ${x.to}</td><td>${e(x.reason || '')} (${BY[x.by] || ''})</td></tr>`).join('')}</table>` : ''}`;
  }

  /** Abas da planilha: níveis atuais e registro de adaptações. */
  function sheets(p) {
    const rows = Adaptive.skillRows(p);
    return [
      { name: 'Níveis por habilidade', widths: [28, 8, 16, 12, 12, 14, 22, 12, 40],
        rows: [['Habilidade', 'Nível', 'Nome do nível', 'Fixado?', 'Respostas', 'Acertos 1ª tent. (%)', 'Situação', 'Últ. mudança', 'Motivo da última mudança'],
          ...rows.map(r => [r.name, r.level, r.levelName, r.manual ? 'Sim' : 'Não', r.answers, r.rate === null ? '' : Math.round(r.rate * 100), r.status.name, r.lastChange ? new Date(r.lastChange.ts) : '', r.lastChange ? r.lastChange.reason : ''])] },
      { name: 'Adaptações', widths: [18, 28, 8, 8, 50, 14],
        rows: [['Data', 'Habilidade', 'De', 'Para', 'Motivo', 'Por'], ...(p.skillLog || []).map(x => [new Date(x.ts), Adaptive.areaName(x.area), x.from, x.to, x.reason || '', BY[x.by] || x.by || ''])] }
    ];
  }

  return { parentTab, reportSection, sheets, monthly, answers };
})();

;
/* ===== js/atividades/goals.js ===== */
/* =========================================================
   goals.js — metas individuais (PEI/PTI) com critério de domínio
   • Cada jogador pode ter metas definidas pelo profissional:
     habilidade do jogo, objetivo funcional, critério (% de acertos
     na 1ª tentativa em N dias diferentes, com um mínimo de perguntas
     por dia), data de início e prazo.
   • As metas ficam no próprio perfil (profile.goals); o progresso é
     calculado sempre a partir do histórico de respostas, sem gravar
     nada novo e sem apagar registros.
   • Linha de base: acertos da habilidade nas 2 semanas antes do início.
   • Metas ativas ganham prioridade nas rodadas (junto com as revisões).
   ========================================================= */
'use strict';

const Goals = (() => {
  const DAY = 864e5;
  const dayKey = U.dayStart;   // meia-noite do dia (função comum em utils)
  const isQ = a => a.type === 'question' && a.firstTry && a.skill && a.expected !== null && a.expected !== undefined;
  const DEFAULTS = { rate: 80, days: 3, minQ: 2, weeks: 8 };
  const STATUS = { andamento: 'Em andamento', atingida: 'Atingida', atrasada: 'Prazo vencido', pausada: 'Pausada', futura: 'Ainda não começou' };

  const list = p => (p && Array.isArray(p.goals) ? p.goals : []);
  const newId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /** Progresso de uma meta a partir das tentativas do jogador. */
  function progress(g, attempts, now = Date.now()) {
    const start = dayKey(g.start), end = g.deadline ? dayKey(g.deadline) + DAY : Infinity, today = dayKey(now);
    const qs = attempts.filter(a => isQ(a) && a.skill === g.skill);
    const pre = qs.filter(a => a.ts >= start - 14 * DAY && a.ts < start);
    const baseline = pre.length ? Math.round(100 * pre.filter(a => a.expected).length / pre.length) : null;
    const days = {};
    qs.filter(a => a.ts >= start).forEach(a => { const k = dayKey(a.ts), d = (days[k] = days[k] || { day: k, q: 0, ok: 0 }); d.q++; if (a.expected) d.ok++; });
    const dl = Object.values(days).sort((x, y) => x.day - y.day);
    dl.forEach(d => { d.rate = Math.round(100 * d.ok / d.q); d.valid = d.q >= g.minQ && d.rate >= g.rate; });
    let good = 0, achievedAt = null;
    for (const d of dl) { if (d.valid) good++; if (good >= g.days) { achievedAt = d.day; break; } }
    const last7 = qs.filter(a => a.ts >= now - 7 * DAY);
    const current = last7.length ? Math.round(100 * last7.filter(a => a.expected).length / last7.length) : null;
    const total = dl.reduce((s, d) => s + d.q, 0);
    const lateAchieve = achievedAt !== null && achievedAt >= end;
    let status = 'andamento';
    if (achievedAt !== null) status = 'atingida';
    else if (g.paused) status = 'pausada';
    else if (start > today) status = 'futura';
    else if (today >= end) status = 'atrasada';
    const daysLeft = end === Infinity ? null : Math.ceil((end - today) / DAY) - 1;
    return { good: Math.min(good, g.days), need: g.days, achievedAt, lateAchieve, baseline, current, total, practiced: dl.length, lastDays: dl.slice(-5), status, daysLeft, pct: Math.round(100 * Math.min(good, g.days) / g.days) };
  }

  /** Todas as metas do jogador com o progresso calculado. */
  function computeAll(p, attempts, now) { return list(p).map(g => Object.assign({}, g, { prog: progress(g, attempts, now) })); }

  /** Texto do critério, ex.: "80% de acertos em 3 dias diferentes (mín. 2 perguntas/dia)". */
  const criterion = g => `${g.rate}% de acertos na 1ª tentativa em ${g.days} dia${g.days > 1 ? 's' : ''} diferente${g.days > 1 ? 's' : ''} (mín. ${g.minQ} pergunta${g.minQ > 1 ? 's' : ''} por dia)`;

  /** Habilidades disponíveis no jogo para este jogador, agrupadas por módulo. */
  function catalog(p, attempts = []) {
    const out = [], seen = new Set();
    (Content.MODULES || []).forEach(m => {
      let qs = []; try { qs = Content.questionsFor(m.id, p) || []; } catch (e) { qs = []; }
      const sk = [...new Set(qs.map(q => q.skill).filter(Boolean))].filter(s => !seen.has(s));
      sk.forEach(s => seen.add(s));
      if (sk.length) out.push({ module: m.id, title: m.title, skills: sk.sort((a, b) => a.localeCompare(b, 'pt-BR')) });
    });
    const extra = [...new Set(attempts.filter(isQ).map(a => a.skill))].filter(s => !seen.has(s));
    if (extra.length) out.push({ module: null, title: 'Outras habilidades já praticadas', skills: extra.sort((a, b) => a.localeCompare(b, 'pt-BR')) });
    return out;
  }

  /* cache em memória das habilidades com meta ativa (Engine.start é síncrono) */
  const cache = {};
  async function refresh(p) {
    if (!p || typeof DB === 'undefined') return [];
    if (!list(p).length) { cache[p.id] = []; return []; }
    try {
      const atts = await DB.attempts.byProfile(p.id);
      cache[p.id] = computeAll(p, atts).filter(g => g.prog.status === 'andamento' || g.prog.status === 'atrasada').map(g => g.skill);
    } catch (e) { console.error(e); cache[p.id] = []; }
    return cache[p.id];
  }
  const cached = p => (p && cache[p.id]) || [];

  return { list, newId, progress, computeAll, criterion, catalog, refresh, cached, STATUS, DEFAULTS };
})();

;
/* ===== js/relatorios/weekly.js ===== */
/* =========================================================
   weekly.js — relatório de evolução por semana
   • Semanas de segunda a domingo, a partir do histórico de respostas.
   • Por habilidade: acertos na 1ª tentativa em cada semana e tendência
     (última semana comparada com a média das anteriores).
   • Sugestão da próxima meta, usando o domínio (mastery.js).
   ========================================================= */
'use strict';

const Weekly = (() => {
  const DAY = 864e5;
  const weekStart = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); const wd = (d.getDay() + 6) % 7; return d.getTime() - wd * DAY; };
  const label = ws => { const a = new Date(ws), b = new Date(ws + 6 * DAY); const f = x => `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}`; return `${f(a)}–${f(b)}`; };
  const isQ = a => a.type === 'question' && a.firstTry && a.skill && a.expected !== null && a.expected !== undefined;

  function compute(attempts, n = 8, now = Date.now()) {
    const cur = weekStart(now);
    const weeks = Array.from({ length: n }, (_, i) => cur - (n - 1 - i) * 7 * DAY);
    const idx = ws => weeks.indexOf(ws);
    const tot = weeks.map(ws => ({ ws, label: label(ws), q: 0, ok: 0, days: new Set() }));
    const sk = {};
    attempts.filter(isQ).forEach(a => {
      const i = idx(weekStart(a.ts)); if (i < 0) return;
      const t = tot[i]; t.q++; if (a.expected) t.ok++; t.days.add(new Date(a.ts).toDateString());
      const s = (sk[a.skill] = sk[a.skill] || { skill: a.skill, module: a.module, w: weeks.map(() => ({ q: 0, ok: 0 })) });
      s.w[i].q++; if (a.expected) s.w[i].ok++;
    });
    tot.forEach(t => { t.rate = t.q ? Math.round(100 * t.ok / t.q) : null; t.days = t.days.size; });
    const skills = Object.values(sk).map(s => {
      s.w.forEach(x => { x.rate = x.q ? Math.round(100 * x.ok / x.q) : null; });
      const withData = s.w.map((x, i) => ({ i, r: x.rate })).filter(x => x.r !== null);
      const last = withData[withData.length - 1], prev = withData.slice(0, -1);
      const prevAvg = prev.length ? Math.round(prev.reduce((a, x) => a + x.r, 0) / prev.length) : null;
      s.lastRate = last ? last.r : null; s.lastWeek = last ? last.i : null;
      s.trend = last && prevAvg !== null ? last.r - prevAvg : null;
      s.total = s.w.reduce((a, x) => a + x.q, 0);
      return s;
    }).sort((a, b) => b.total - a.total);
    return { weeks: tot, skills };
  }

  /** Próxima meta: 1 principal e até 2 de apoio. */
  function goals(attempts, weekly, profile) {
    const m = typeof Mastery !== 'undefined' ? Mastery.compute(attempts) : [];
    const ms = Object.fromEntries(m.map(s => [s.skill, s]));
    const out = [];
    // metas do PEI/PTI definidas pelo profissional vêm primeiro
    if (profile && typeof Goals !== 'undefined') Goals.computeAll(profile, attempts).filter(g => g.prog.status === 'andamento' || g.prog.status === 'atrasada')
      .sort((a, b) => (a.deadline || Infinity) - (b.deadline || Infinity)).slice(0, 2)
      .forEach(g => { const left = g.prog.need - g.prog.good; out.push({ kind: 'pei', skill: g.skill, text: `Meta do plano: "${g.title || g.skill}". Falta${left > 1 ? 'm' : ''} ${left} dia${left > 1 ? 's' : ''} com ${g.rate}% ou mais${g.prog.status === 'atrasada' ? ' (prazo vencido: rever a meta)' : g.prog.daysLeft !== null ? ` — prazo em ${g.prog.daysLeft} dia${g.prog.daysLeft === 1 ? '' : 's'}` : ''}.` }); });
    m.filter(s => s.status === 'reforco' && !out.some(o => o.skill === s.skill)).forEach(s => out.push({ kind: 'reforco', skill: s.skill, text: `Reforçar "${s.skill}": a revisão ficou abaixo de ${Math.round(Mastery.RATE * 100)}%. Praticar de novo até ${U.fmtDate(s.due)}, em rodadas curtas e com apoio.` }));
    m.filter(s => s.status !== 'treino' && s.status !== 'reforco' && s.dueNow).forEach(s => out.push({ kind: 'revisao', skill: s.skill, text: `Revisar "${s.skill}" hoje (revisão de ${s.nextGap} dias). O jogo já coloca essas perguntas primeiro.` }));
    const recent = weekly.skills.filter(s => s.lastWeek !== null && s.lastWeek >= weekly.weeks.length - 3);
    recent.filter(s => ms[s.skill] && ms[s.skill].status === 'treino' && s.lastRate >= 60 && !out.some(o => o.skill === s.skill)).sort((a, b) => (ms[b.skill].good - ms[a.skill].good) || (b.lastRate - a.lastRate))
      .forEach(s => { const left = ms[s.skill].need - ms[s.skill].good; out.push({ kind: 'dominar', skill: s.skill, text: `Dominar "${s.skill}": falta${left > 1 ? 'm' : ''} ${left} dia${left > 1 ? 's' : ''} com ${Math.round(Mastery.RATE * 100)}% ou mais de acertos. Última semana: ${s.lastRate}%.` }); });
    recent.filter(s => s.lastRate !== null && s.lastRate < 60 && s.w[s.lastWeek].q >= 3 && !out.some(o => o.skill === s.skill))
      .forEach(s => out.push({ kind: 'apoio', skill: s.skill, text: `Dar mais apoio em "${s.skill}" (${s.lastRate}% na última semana): use as dicas e as atividades para casa dessa habilidade.` }));
    if (!out.length) out.push({ kind: 'novo', text: weekly.skills.length ? 'Todas as habilidades praticadas estão em dia. Próxima meta: experimentar um módulo novo ou subir o nível de dificuldade.' : 'Comece com rodadas curtas em 3 dias diferentes da semana para formar a linha de base.' });
    return out.slice(0, 3);
  }

  return { compute, goals, weekStart, label };
})();

;
/* ===== js/relatorios/reports.js ===== */
/* =========================================================
   reports.js — análise dos dados registrados e geração dos
   relatórios pedagógicos mensais (exportação em PDF via
   impressão do navegador → "Salvar como PDF").
   Linguagem descritiva: sem diagnóstico, classificação ou
   afirmações de evolução terapêutica.
   ========================================================= */
'use strict';

const Analytics = (() => {
  const ALLMODS = () => Content.MODULES.concat(typeof Content2 !== 'undefined' ? Content2.SYSTEMS : []);
  const MODCOLORS = ALLMODS().map(m => m.color);

  /** Calcula indicadores a partir dos registros reais (opcionalmente em um intervalo). */
  function compute(attempts, sessions, range) {
    const inR = ts => !range || (ts >= range[0] && ts < range[1]);
    const atts = attempts.filter(a => inR(a.ts));
    const qAtts = atts.filter(a => a.type === 'question');
    const firsts = qAtts.filter(a => a.attempt === 1);
    const sess = sessions.filter(s => inR(s.start));
    const done = sess.filter(s => s.completed);
    const days = new Set([...atts.map(a => U.dayKey(a.ts)), ...sess.map(s => U.dayKey(s.start))]);

    const byModule = {};
    ALLMODS().forEach(m => { byModule[m.id] = { id: m.id, title: m.title, sessions: 0, questions: 0, firstExpected: 0, attempts: 0, time: 0 }; });
    done.forEach(s => { if (byModule[s.module]) byModule[s.module].sessions++; });
    sess.forEach(s => { if (byModule[s.module]) byModule[s.module].time += s.durationMs || 0; });
    firsts.forEach(a => { const m = byModule[a.module]; if (m) { m.questions++; if (a.expected) m.firstExpected++; } });
    qAtts.forEach(a => { const m = byModule[a.module]; if (m) m.attempts++; });
    Object.values(byModule).forEach(m => { m.rate = m.questions ? Math.round(100 * m.firstExpected / m.questions) : null; m.avgAttempts = m.questions ? +(m.attempts / m.questions).toFixed(1) : null; });

    const bySkill = {};
    firsts.forEach(a => {
      const k = a.skill || 'Outras';
      bySkill[k] = bySkill[k] || { skill: k, module: a.module, questions: 0, firstExpected: 0, attempts: 0 };
      bySkill[k].questions++; if (a.expected) bySkill[k].firstExpected++;
    });
    qAtts.forEach(a => { const k = a.skill || 'Outras'; if (bySkill[k]) bySkill[k].attempts++; });
    const skills = Object.values(bySkill).map(s => Object.assign(s, { rate: Math.round(100 * s.firstExpected / s.questions), avgAttempts: +(s.attempts / s.questions).toFixed(1) }));
    const eligible = skills.filter(s => s.questions >= 2);
    const easiest = eligible.filter(s => s.rate >= 70).sort((a, b) => b.rate - a.rate || b.questions - a.questions).slice(0, 5);
    const needsMore = eligible.filter(s => s.rate < 60).sort((a, b) => a.rate - b.rate || b.questions - a.questions).slice(0, 5);
    const mostPracticed = skills.slice().sort((a, b) => b.questions - a.questions).slice(0, 5);

    return {
      activities: done.length, partial: sess.length - done.length,
      questions: firsts.length, answers: qAtts.length,
      firstRate: firsts.length ? Math.round(100 * firsts.filter(a => a.expected).length / firsts.length) : null,
      retries: qAtts.filter(a => a.attempt > 1).length,
      days: days.size, dayList: [...days].sort(), time: sess.reduce((t, s) => t + (s.durationMs || 0), 0),
      aac: atts.filter(a => a.type === 'aac').length,
      byModule, skills, easiest, needsMore, mostPracticed,
      lastTs: atts.length ? Math.max(...atts.map(a => a.ts)) : null
    };
  }

  /** Lista de meses (YYYY-MM) com algum registro, do mais recente ao mais antigo. */
  function monthsWithData(attempts, sessions) {
    const set = new Set([...attempts.map(a => U.monthKey(a.ts)), ...sessions.map(s => U.monthKey(s.start))]);
    return [...set].sort().reverse();
  }

  /** Série mensal dos últimos n meses. */
  function monthlySeries(attempts, sessions, n = 6) {
    const keys = []; let k = U.monthKey();
    for (let i = 0; i < n; i++) { keys.unshift(k); k = U.prevMonthKey(k); }
    return keys.map(mk => ({ mk, ...compute(attempts, sessions, U.monthRange(mk)) }));
  }

  return { compute, monthsWithData, monthlySeries, MODCOLORS };
})();

const Reports = (() => {
  const SUGGEST = {
    1: ['Rever as atividades de "Reconhecer emoções", começando pelas emoções em que houve mais tentativas.', 'Fora do jogo: nomear emoções de personagens em livros ilustrados e desenhos animados.'],
    2: ['Repetir as situações do dia a dia, principalmente as habilidades listadas acima.', 'Fora do jogo: ensaiar a situação em brincadeira de faz de conta antes de vivê-la.'],
    3: ['Usar a prancha de comunicação em momentos do cotidiano (lanche, banho, brincadeira).', 'Retomar as atividades de comunicação com o apoio de um adulto lendo as opções em voz alta.'],
    4: ['Ler as histórias juntos e conversar sobre as consequências de cada escolha.', 'Fora do jogo: criar pequenas histórias sobre situações reais da semana.'],
    5: ['Explorar os lugares antes de visitá-los na vida real (ex.: consultório antes de uma consulta).', 'Fora do jogo: montar uma sequência de figuras com as etapas do passeio.'],
      6: ['Treinar rotinas curtas com figuras em sequência também fora do jogo, no momento real.', 'Começar pela rotina de escovar os dentes ou de se vestir.'],
    7: ['Usar menos peças ou pares (nível Fácil) e aumentar aos poucos.', 'Experimentar o jogo da memória com os personagens.'],
    8: ['Manter o volume baixo e oferecer as atividades sensoriais só quando a criança quiser.', 'É um módulo opcional: pode ser explorado com um adulto por perto.'],
    9: ['Usar o modo "tocar nos pontos" no lugar de arrastar, se for mais confortável.', 'Começar pelas bolhas e pelo quebra-cabeça de 4 peças.'],
    10: ['Conversar sobre as situações de segurança no dia a dia, com exemplos reais.', 'Começar por atravessar a rua e pessoas de confiança.'],
    11: ['Ler a história junto e conversar sobre outras escolhas possíveis.', 'Escolher uma história ligada a algo que vai acontecer em breve.'],
    12: ['Retomar a situação e experimentar outras escolhas, sem pressa.', 'Começar por uma situação familiar ao jogador.'],
    13: ['Combinar uma missão por dia, com apoio visual.', 'Criar uma rotina personalizada na aba Personalizar.'],
  };

  function suggestions(cur) {
    const mods = Object.values(cur.byModule);
    const out = [];
    const notPlayed = mods.filter(m => !m.questions);
    const lowRate = mods.filter(m => m.questions && m.rate < 60).sort((a, b) => a.rate - b.rate);
    lowRate.slice(0, 2).forEach(m => out.push({ module: m.title, text: (SUGGEST[m.id] || ['Praticar com apoio, em rodadas curtas.'])[0] }));
    notPlayed.slice(0, 2).forEach(m => out.push({ module: m.title, text: `Módulo ainda não explorado no período. ${(SUGGEST[m.id] || ['', 'Vale experimentar quando houver interesse.'])[1]}` }));
    cur.needsMore.slice(0, 2).forEach(s => out.push({ module: 'Habilidade', text: `Praticar novamente "${s.skill}" com apoio, em rodadas curtas.` }));
    if (!out.length) {
      const top = mods.filter(m => m.questions).sort((a, b) => b.rate - a.rate)[0];
      if (top) out.push({ module: top.title, text: 'O jogo passa a oferecer desafios um pouco maiores automaticamente quando há muitas respostas esperadas na primeira tentativa. Vale continuar a rotina de uso.' });
      out.push({ module: 'Geral', text: 'Manter sessões curtas e frequentes, respeitando o ritmo e as preferências da criança.' });
    }
    return out.slice(0, 6);
  }

  function diff(a, b, unit = '') {
    if (a == null || b == null) return '—';
    const d = a - b;
    return d === 0 ? 'sem alteração' : (d > 0 ? `+${d}${unit}` : `${d}${unit}`);
  }

  /** Monta o HTML do relatório mensal a partir dos registros reais. */
  async function build(profile, mk) {
    const attempts = await DB.attempts.byProfile(profile.id);
    const sessions = await DB.sessions.byProfile(profile.id);
    const cur = Analytics.compute(attempts, sessions, U.monthRange(mk));
    const pmk = U.prevMonthKey(mk);
    const prev = Analytics.compute(attempts, sessions, U.monthRange(pmk));
    const level = Content.LEVELS.find(l => l.id === profile.level);
    const e = U.esc;
    const [from, to] = U.monthRange(mk);

    let body;
    if (!cur.questions && !cur.activities && !cur.aac) {
      body = `<h2>Resumo</h2><p>Nenhuma atividade foi registrada neste período. Este relatório não contém dados porque o jogo não foi utilizado em ${e(U.monthLabel(mk))}.</p>`;
    } else {
      const mods = Object.values(cur.byModule);
      const modImg = Charts.toImage('bar', { labels: mods.map(m => Content.modInfo(m.id).short), values: mods.map(m => m.rate), max: 100, unit: '%', colors: Analytics.MODCOLORS, emptyText: 'Sem respostas no período' });
      const [y, m] = mk.split('-').map(Number);
      const nDays = new Date(y, m, 0).getDate();
      const perDay = Array.from({ length: nDays }, (_, i) => cur.dayList.includes(`${mk}-${String(i + 1).padStart(2, '0')}`) ? 1 : 0);
      const weekly = [0, 0, 0, 0, 0];
      perDay.forEach((v, i) => { weekly[Math.min(4, Math.floor(i / 7))] += v; });
      const freqImg = Charts.toImage('bar', { labels: ['Dias 1–7', 'Dias 8–14', 'Dias 15–21', 'Dias 22–28', `Dias 29–${nDays}`].slice(0, nDays > 28 ? 5 : 4), values: weekly.slice(0, nDays > 28 ? 5 : 4), max: 7, colors: Array(5).fill('#5b7cfa') }, 640, 220);
      const sug = suggestions(cur);
      const evol = prev.questions || prev.activities
        ? `<table><tr><th>Indicador</th><th>${e(U.monthLabel(pmk))}</th><th>${e(U.monthLabel(mk))}</th><th>Diferença</th></tr>
            <tr><td>Atividades concluídas</td><td>${prev.activities}</td><td>${cur.activities}</td><td>${diff(cur.activities, prev.activities)}</td></tr>
            <tr><td>Dias com uso</td><td>${prev.days}</td><td>${cur.days}</td><td>${diff(cur.days, prev.days)}</td></tr>
            <tr><td>Perguntas respondidas</td><td>${prev.questions}</td><td>${cur.questions}</td><td>${diff(cur.questions, prev.questions)}</td></tr>
            <tr><td>Respostas esperadas na 1ª tentativa</td><td>${prev.firstRate ?? '—'}${prev.firstRate != null ? '%' : ''}</td><td>${cur.firstRate ?? '—'}${cur.firstRate != null ? '%' : ''}</td><td>${diff(cur.firstRate, prev.firstRate, ' p.p.')}</td></tr>
            <tr><td>Tempo total de atividade</td><td>${U.fmtDuration(prev.time)}</td><td>${U.fmtDuration(cur.time)}</td><td>—</td></tr></table>
            <p class="r-meta">Comparação numérica entre os registros dos dois meses. Variações podem refletir fatores como frequência de uso, nível das atividades e contexto do dia.</p>`
        : `<p>Não há registros em ${e(U.monthLabel(pmk))} para comparação.</p>`;

      body = `
        <h2>3. Quantidade de atividades realizadas</h2>
        <table><tr><th>Atividades concluídas</th><th>Atividades interrompidas</th><th>Perguntas respondidas</th><th>Total de tentativas</th><th>Usos da prancha de comunicação</th></tr>
        <tr><td>${cur.activities}</td><td>${cur.partial}</td><td>${cur.questions}</td><td>${cur.answers}</td><td>${cur.aac}</td></tr></table>

        <h2>4. Frequência de utilização</h2>
        <p>Dias com uso no mês: <b>${cur.days}</b> de ${nDays}. Tempo total registrado em atividades: <b>${U.fmtDuration(cur.time)}</b>.</p>
        <img class="chart" src="${freqImg}" alt="Dias com uso por semana">

        <h2>5. Desempenho em cada módulo</h2>
        <img class="chart" src="${modImg}" alt="Respostas esperadas na primeira tentativa por módulo">
        <table><tr><th>Módulo</th><th>Atividades concluídas</th><th>Perguntas</th><th>Resposta esperada na 1ª tentativa</th><th>Média de tentativas por pergunta</th><th>Tempo</th></tr>
        ${mods.map(m => `<tr><td>${e(m.title)}</td><td>${m.sessions}</td><td>${m.questions}</td><td>${m.rate == null ? '—' : m.rate + '%'}</td><td>${m.avgAttempts ?? '—'}</td><td>${U.fmtDuration(m.time)}</td></tr>`).join('')}</table>

        <h2>6. Evolução em relação ao mês anterior</h2>
        ${evol}

        <h2>7. Habilidades mais trabalhadas</h2>
        ${cur.mostPracticed.length ? `<table><tr><th>Habilidade</th><th>Perguntas</th><th>Resposta esperada na 1ª tentativa</th></tr>${cur.mostPracticed.map(s => `<tr><td>${e(s.skill)}</td><td>${s.questions}</td><td>${s.rate}%</td></tr>`).join('')}</table>` : '<p>Sem registros.</p>'}

        <h2>8. Atividades com maior participação</h2>
        ${(() => { const top = mods.filter(m => m.questions || m.sessions).sort((a, b) => (b.sessions - a.sessions) || (b.questions - a.questions)); return top.length ? '<ul>' + top.slice(0, 3).map(m => `<li><b>${e(m.title)}</b>: ${m.sessions} atividade(s) concluída(s), ${m.questions} pergunta(s) respondida(s).</li>`).join('') + (cur.aac ? `<li><b>Prancha de comunicação</b>: ${cur.aac} frase(s) montada(s).</li>` : '') + '</ul>' : '<p>Sem registros.</p>'; })()}
        ${cur.easiest.length ? `<p>Habilidades em que a resposta esperada foi escolhida com mais frequência na primeira tentativa: ${cur.easiest.map(s => `${e(s.skill)} (${s.rate}%)`).join('; ')}.</p>` : ''}

        <h2>9. Dificuldades observadas durante as atividades</h2>
        ${cur.needsMore.length
          ? `<p>Habilidades em que a resposta esperada foi alcançada com mais tentativas ou escolhida com menor frequência na primeira tentativa (mínimo de 2 perguntas):</p>
             <table><tr><th>Habilidade</th><th>Perguntas</th><th>Resposta esperada na 1ª tentativa</th><th>Média de tentativas</th></tr>${cur.needsMore.map(s => `<tr><td>${e(s.skill)}</td><td>${s.questions}</td><td>${s.rate}%</td><td>${s.avgAttempts}</td></tr>`).join('')}</table>`
          : '<p>Não houve habilidade com taxa de resposta esperada abaixo de 60% (considerando habilidades com pelo menos 2 perguntas) neste período.</p>'}

        <h2>10. Sugestões de atividades para o próximo período</h2>
        <ul>${sug.map(s => `<li><b>${e(s.module)}:</b> ${e(s.text)}</li>`).join('')}</ul>`;
    }

    return `<div class="report">
      <h1>Relatório pedagógico mensal — Conexões – Desenvolvendo Habilidades</h1>
      <div class="r-meta">Gerado em ${U.fmtDateTime(Date.now())}</div>
      <h2>1. Identificação do jogador</h2>
      <table><tr><th>Nome/apelido</th><td>${e(profile.name)}</td><th>Idade</th><td>${e(profile.age)} anos</td></tr>
      <tr><th>Nível das atividades</th><td>${e(level ? `Nível ${level.id} — ${level.name}` : profile.level)}</td><th>Início no jogo</th><td>${U.fmtDate(profile.startDate)}</td></tr></table>
      <h2>2. Período analisado</h2>
      <p>${e(U.monthLabel(mk))} (${U.fmtDate(from)} a ${U.fmtDate(to - 1)}).</p>
      ${body}
      <div class="disclaimer">Este relatório foi gerado exclusivamente a partir dos registros feitos durante o uso do jogo neste dispositivo. Ele descreve a participação nas atividades e não constitui avaliação, diagnóstico ou laudo, nem indica evolução terapêutica. Para interpretação clínica, consulte os profissionais que acompanham o jogador.</div>
    </div>`;
  }

  /** Abre a janela de impressão para salvar o relatório em PDF. */
  function exportPDF(html, title) {
    const area = document.getElementById('print-area');
    area.innerHTML = html;
    const old = document.title;
    document.title = title || 'Relatorio';
    const imgs = Array.from(area.querySelectorAll('img'));
    Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
      setTimeout(() => {
        try { window.print(); } catch (e) { U.toast('A impressão não está disponível neste navegador. Use "Baixar arquivo".', 'err'); }
        setTimeout(() => { document.title = old; }, 1000);
      }, 150);
    });
  }

  /** Alternativa: baixa o relatório como arquivo HTML autônomo. */
  function downloadHTML(html, filename) {
    const styles = Array.from(document.styleSheets).map(s => { try { return Array.from(s.cssRules).map(r => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
    const doc = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${U.esc(filename)}</title><style>${styles} body{background:#fff;padding:20px}</style></head><body>${html}</body></html>`;
    U.download(filename + '.html', doc, 'text/html');
  }

  return { build, exportPDF, downloadHTML };
})();

;
/* ===== js/nucleo/ui.js ===== */
/* =========================================================
   ui.js — componentes visuais reutilizáveis (novo visual)
   e as telas principais do menu inferior:
   Início, Atividades, Desafios, Progresso e Perfil.
   Não altera a lógica do jogo: só lê o perfil e as sessões.
   ========================================================= */
'use strict';

const UI = (() => {
  const e = U.esc;
  const IMG = 'assets/ui/';

  /* ---------- Ícones do menu inferior (traço arredondado) ---------- */
  const NAV_ICON = {
    inicio: '<path d="M4 11.2 12 4.5l8 6.7V19a1.6 1.6 0 0 1-1.6 1.6h-3.6v-5.4H9.2v5.4H5.6A1.6 1.6 0 0 1 4 19z"/>',
    atividades: '<path d="M7.6 7h8.8a4.6 4.6 0 0 1 4.5 3.7l.9 4.9a2.8 2.8 0 0 1-4.9 2.3L15 16H9l-1.9 1.9a2.8 2.8 0 0 1-4.9-2.3l.9-4.9A4.6 4.6 0 0 1 7.6 7z"/><path d="M8 10v3.6M6.2 11.8h3.6" class="nv-d"/><circle cx="15.6" cy="10.6" r=".9" class="nv-f"/><circle cx="17.4" cy="12.6" r=".9" class="nv-f"/>',
    progresso: '<rect x="4" y="12.5" width="3.8" height="7.5" rx="1.9"/><rect x="10.1" y="8.5" width="3.8" height="11.5" rx="1.9"/><rect x="16.2" y="4.5" width="3.8" height="15.5" rx="1.9"/>',
    perfil: '<circle cx="12" cy="8.2" r="4"/><path d="M4.5 20.2c.6-4 3.6-6.4 7.5-6.4s6.9 2.4 7.5 6.4"/>'
  };
  const TABS = [
    { id: 'inicio', label: 'Início', route: 'menu' },
    { id: 'atividades', label: 'Atividades', route: 'activities' },
    { id: 'progresso', label: 'Progresso', route: 'progress' },
    { id: 'perfil', label: 'Perfil', route: 'profile' }
  ];
  /* a qual aba cada tela pertence (para destacar no menu) */
  const TAB_OF = { menu: 'inicio', activities: 'atividades', challenges: 'atividades', module: 'atividades', characters: 'atividades', aac: 'atividades', stories: 'atividades', situations: 'atividades', journey: 'atividades', progress: 'progresso', achievements: 'progresso', profile: 'perfil', avatar: 'perfil', settings: 'perfil', wardrobe: 'perfil' };
  const ROOTS = ['menu', 'activities', 'progress', 'profile'];

  const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6.5 15 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Identidade de cada atividade ---------- */
  const ACT = {
    1: { color: '#f7962c', tint: '#fde9dc', art: { img: 'smile' } },
    2: { color: '#3d8ef8', tint: '#dcecfd', art: { img: 'people' } },
    3: { color: '#14a3c7', tint: '#d9f3f9', art: { kid: 'caio', emo: 'alegria' } },
    4: { color: '#e0607e', tint: '#fde3ea', art: { kid: 'jessye', emo: 'surpresa' } },
    5: { color: '#3aa356', tint: '#dcf3e2', art: { kid: 'lia', emo: 'calma' } },
    desafios: { color: '#3aa356', tint: '#dcf3e2', art: { img: 'target' } },
    conquistas: { color: '#7461f0', tint: '#ebe4fc', art: { img: 'trophy' } },
    prancha: { color: '#4f6df5', tint: '#e0e7fe', art: { kid: 'bia', emo: 'alegria' } },
    personagens: { color: '#9a5ae0', tint: '#efe4fb', art: { kid: 'teo', emo: 'alegria' } },
    6: { color: '#f08a3c', tint: '#fde6d6', art: { kid: 'teo', emo: 'calma' } },
    7: { color: '#7461f0', tint: '#ebe4fc', art: { kid: 'caio', emo: 'surpresa' } },
    8: { color: '#14a3c7', tint: '#d9f3f9', art: { kid: 'jessye', emo: 'calma' } },
    9: { color: '#3aa356', tint: '#dcf3e2', art: { kid: 'bia', emo: 'alegria' } },
    10: { color: '#e0607e', tint: '#fde3ea', art: { kid: 'lia', emo: 'surpresa' } },
    11: { color: '#9a5ae0', tint: '#efe4fb', art: { kid: 'jessye', emo: 'alegria' } },
    12: { color: '#3d8ef8', tint: '#dcecfd', art: { kid: 'caio', emo: 'surpresa' } },
    13: { color: '#f7962c', tint: '#fde9dc', art: { kid: 'teo', emo: 'alegria' } },
    calma: { color: '#3aa38c', tint: '#d9f3ec', art: { kid: 'lia', emo: 'calma' } },
    realm: { color: '#3a9b6a', tint: '#dcf1e4', art: { kid: 'jessye', emo: 'orgulho' } },
    agenda: { color: '#4a7fd4', tint: '#dde9fb', art: { kid: 'teo', emo: 'calma' } },
    mystories: { color: '#4a7fd4', tint: '#dde9fb', art: { kid: 'jessye', emo: 'alegria' } },
    vmodel: { color: '#d04f7a', tint: '#fbe1ea', art: { kid: 'caio', emo: 'alegria' } },
    diario: { color: '#d4724a', tint: '#fbe5d9', art: { kid: 'bia', emo: 'alegria' } }
  };
  function art(a) {
    if (a.img) return `<img src="${IMG}${a.img}.webp" alt="" draggable="false">`;
    return `<img class="kid" src="${Char3D.src(a.kid, a.emo)}" alt="" draggable="false">`;
  }
  const img = n => `<img class="ui-ic" src="${IMG}${n}.webp?v=2" alt="" draggable="false">`;

  /** Card de atividade (imagem + nome + descrição + progresso + seta). */
  function activityCard(o, i = 0) {
    const s = ACT[o.key] || ACT[1];
    const pct = Math.max(0, Math.min(100, o.pct || 0));
    const b = U.el(`<button class="act-card" style="--ac:${s.color};--at:${s.tint};--i:${i}" aria-label="${e(o.title)}. ${e(o.desc)}">
      <span class="act-art" aria-hidden="true">${art(s.art)}</span>
      <span class="act-body">
        <span class="act-title">${e(o.title)}</span>
        <span class="act-desc">${e(o.desc)}</span>
        ${o.progress !== false ? `<span class="act-prog"><span class="bar"><i style="width:${pct}%"></i></span><span class="lbl">${e(o.label || '')}</span></span>` : ''}
      </span>
      <span class="act-go" aria-hidden="true">${chevron}</span></button>`);
    b.onclick = () => { Audio.sfx('tap'); o.go(); };
    return b;
  }

  /** Três cards de progresso: nível, estrelas e medalhas + barra até o próximo nível. */
  function stats(p, opts = {}) {
    const lvl = Engine.playerLevel(p.xp), inLvl = Engine.xpInLevel(p.xp);
    return `<div class="stat-cards" role="group" aria-label="Seu progresso">
        <div class="stat-card lvl"><span class="sc-ic">${img('rocket')}</span><span class="sc-txt"><span class="sc-l">Nível</span><b>${lvl}</b></span></div>
        <div class="stat-card stars"><span class="sc-ic">${img('star')}</span><span class="sc-txt"><span class="sc-l">Estrelas</span><b>${p.stars || 0}</b></span></div>
        <div class="stat-card medals"><span class="sc-ic">${img('medal')}</span><span class="sc-txt"><span class="sc-l">Medalhas</span><b>${(p.medals || []).length}</b></span></div>
      </div>
      ${opts.bar === false ? '' : `<div class="level-bar" aria-label="Faltam ${100 - inLvl} pontos para o nível ${lvl + 1}">
        <div class="lb-top"><span>Rumo ao nível ${lvl + 1}</span><b>${inLvl}/100</b></div>
        <div class="lb-track"><i style="width:${Math.max(4, inLvl)}%"></i></div>
      </div>`}`;
  }

  /** Título de seção com ícone 3D. */
  const sectionTitle = (text, icon) => `<h3 class="sec-title">${icon ? img(icon) : ''}<span>${e(text)}</span></h3>`;

  /** Linha de menu (perfil, ferramentas). */
  function row(o) {
    const b = U.el(`<button class="menu-row" style="--ac:${o.color || '#4f6df5'}"><span class="mr-ic">${o.icon}</span><span class="mr-txt"><b>${e(o.title)}</b>${o.desc ? `<span>${e(o.desc)}</span>` : ''}</span><span class="act-go" aria-hidden="true">${chevron}</span></button>`);
    b.onclick = () => { Audio.sfx('tap'); o.go(); };
    return b;
  }

  /* ---------- Menu inferior ---------- */
  function initNav() {
    const nav = U.$('#bottomnav');
    nav.innerHTML = TABS.map(t => `<button class="nav-btn" data-tab="${t.id}" aria-label="${t.label}"><span class="nav-pill"><svg viewBox="0 0 24 24" aria-hidden="true">${NAV_ICON[t.id]}</svg></span><span class="nav-l">${t.label}</span></button>`).join('');
    nav.querySelectorAll('.nav-btn').forEach(b => b.onclick = () => {
      const t = TABS.find(x => x.id === b.dataset.tab);
      const cur = App.stack[App.stack.length - 1];
      if (cur && cur.name === t.route) return;
      Audio.sfx('tap');
      if (t.route === 'menu') App.go('menu', {}, { reset: true });
      else { App.stack = [{ name: 'menu', params: {} }]; App.go(t.route); }
    });
  }
  function updateNav(screen) {
    const tab = TAB_OF[screen];
    const show = !!tab && !!App.profile;
    document.body.classList.toggle('has-nav', show);
    U.$('#bottomnav').classList.toggle('hidden', !show);
    U.$('#bottomnav').querySelectorAll('.nav-btn').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  /* ---------- Dados ---------- */
  /** true se o usuário já saiu desta tela enquanto os dados carregavam */
  const stale = cur => App.stack[App.stack.length - 1] !== cur;
  async function sessionsOf(p) {
    try { return (await DB.sessions.byProfile(p.id)).filter(s => s.completed); } catch (err) { return []; }
  }
  const GOAL = 5;   // rodadas para completar a barra de cada atividade
  const progLabel = n => n === 0 ? 'Ainda não começou' : n === 1 ? '1 rodada feita' : `${n} rodadas feitas`;

  function bannerMsg(p) {
    const name = e(p.avatar.charName || p.name);
    const stars = p.stars || 0;
    const opts = p.level === 4
      ? ['{Pronto|Pronta} para mais um desafio?', 'Bora praticar um pouco hoje?', `Você já tem ${stars} estrelas. Vamos continuar?`]
      : stars === 0
        ? ['Vamos aprender e nos divertir hoje?', 'Que tal começar pelas emoções?']
        : ['Vamos aprender e nos divertir hoje?', `Você já tem ${stars} estrelas. Vamos buscar mais?`, 'Que bom ver você de novo!'];
    const msg = opts[new Date().getDate() % opts.length];
    return { title: `Olá, ${name}!`, msg: e(msg) };
  }

  /* ======================= TELAS ======================= */

  /* ---------- Início ---------- */
  async function home(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const sess = await sessionsOf(p);
    if (stale(cur)) return;
    const n = m => sess.filter(s => s.module === m).length;
    const DES = [7, 9, 10, 4, 5];
    const nd = DES.reduce((a, m) => a + n(m), 0);
    const b = bannerMsg(p);
    root.innerHTML = `<section class="screen home">
      <div class="hello-banner">
        <div class="hb-text"><h2>${b.title}<span class="hb-spark" aria-hidden="true"><i></i><i></i><i></i></span></h2><p>${b.msg}</p></div>
        ${Wardrobe.look(p) ? `<div class="hb-look">${Wardrobe.look(p, { label: 'Seu personagem' })}</div>` : `<img class="hb-char" src="${IMG}banner-teo.webp?v=3" alt="Téo sorrindo" draggable="false">`}
      </div>
      ${stats(p)}
      ${typeof Assess !== 'undefined' && !p.assessSkip && (Assess.draftOf(p) || !Assess.history(p).length) ? `<div class="card" id="disc" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:14px;border-left:5px solid #5b7cfa">
        <span style="font-size:40px" aria-hidden="true">🧭</span><span style="flex:1;min-width:200px"><b>${Assess.draftOf(p) ? 'Vamos continuar a descoberta?' : 'Brincadeira de descoberta'}</b><br><span class="small muted">Perguntas rápidas para o jogo conhecer você e ajustar os desafios.</span></span>
        <span class="row" style="gap:8px"><button class="btn accent small" id="disc-go">${Assess.draftOf(p) ? 'Continuar' : 'Começar'}</button>${Assess.draftOf(p) ? '' : '<button class="btn secondary small" id="disc-no">Agora não</button>'}</span></div>` : ''}
      <button class="feature-card" id="feat" aria-label="Histórias e Momentos: você escolhe o que acontece">
        <span class="fc-imgs" aria-hidden="true"><img src="${Char3D.src('jessye', 'alegria')}" alt=""><img src="${Char3D.src('caio', 'surpresa')}" alt=""></span>
        <span class="fc-body"><span class="fc-tag">Destaque</span><b>Histórias e Momentos</b><span>${p.level === 4 ? 'Situações reais. Você decide o que fazer.' : 'Histórias em que você escolhe o que acontece.'}</span></span>
        <span class="act-go" aria-hidden="true">${chevron}</span></button>
      ${sectionTitle('O que vamos fazer hoje?', 'controller')}
      <div class="act-list" id="acts"></div>
      ${sectionTitle('Explorar mais')}
      <div class="act-list" id="more"></div>
    </section>`;
    U.$('#feat', root).onclick = () => { Audio.sfx('tap'); App.go('stories'); };
    const dg = U.$('#disc-go', root); if (dg) dg.onclick = () => { Audio.sfx('tap'); App.go('assess'); };
    const dn = U.$('#disc-no', root); if (dn) dn.onclick = async () => { p.assessSkip = true; try { await DB.profiles.save(p); } catch (err) { } U.$('#disc', root).remove(); };
    const list = U.$('#acts', root);
    const medalsTotal = Content.MEDALS.length, medals = (p.medals || []).length;
    [
      { key: 1, title: 'Reconhecer emoções', desc: 'Aprenda a identificar e expressar emoções.', pct: n(1) / GOAL * 100, label: progLabel(n(1)), go: () => App.go('module', { id: 1 }) },
      { key: 2, title: 'Situações do dia a dia', desc: 'Veja como agir em diferentes situações.', pct: n(2) / GOAL * 100, label: progLabel(n(2)), go: () => App.go('module', { id: 2 }) },
      { key: 'desafios', title: 'Desafios', desc: 'Coloque seus conhecimentos em prática.', pct: nd / (GOAL * DES.length) * 100, label: progLabel(nd), go: () => App.go('challenges') },
      { key: 'conquistas', title: 'Minhas conquistas', desc: 'Acompanhe seu progresso, estrelas e medalhas.', pct: medals / medalsTotal * 100, label: `${medals} de ${medalsTotal} medalhas`, go: () => App.go('achievements') }
    ].forEach((o, i) => list.appendChild(activityCard(o, i)));
    const more = U.$('#more', root);
    const sd = (p.situationsDone || []).length, jd = Object.values(p.journey || {}).reduce((a, j) => a + (j.completed || 0), 0);
    [
      { key: 12, title: 'Vivendo Situações', desc: 'Entre na cena e escolha como agir.', pct: sd / 7 * 100, label: sd ? `${sd} ${sd === 1 ? 'situação vivida' : 'situações vividas'}` : 'Ainda não começou', go: () => App.go('situations') },
      { key: 13, title: 'Minha Jornada', desc: 'Missões de independência para o dia a dia.', pct: Math.min(100, jd * 20), label: jd ? `${jd} ${jd === 1 ? 'missão concluída' : 'missões concluídas'}` : 'Ainda não começou', go: () => App.go('journey') },
      ...(typeof VideoModel !== 'undefined' && VideoModel.count(p) ? [{ key: 'vmodel', title: 'Veja e faça', desc: 'Assista como os amigos fazem e depois faça você.', progress: false, go: () => App.go('vmodel') }] : []),
      { key: 'mystories', title: 'Minhas histórias', desc: 'Histórias com fotos dos seus lugares. Crie as suas!', progress: false, go: () => App.go('mystories') },
      { key: 'realm', title: 'Missões da semana', desc: 'Desafios para fazer em casa e na escola.', progress: false, go: () => App.go('realm') },
      { key: 'agenda', title: 'Minha agenda', desc: 'Veja o que é agora e o que vem depois.', progress: false, go: () => App.go('agenda') },
      { key: 'diario', title: 'Diário de emoções', desc: 'Conte como você está se sentindo agora.', progress: false, go: () => App.go('diary') },
      { key: 'calma', title: 'Meu espaço de tranquilidade', desc: 'Um lugar calmo para respirar e descansar.', progress: false, go: () => App.go('calm') }
    ].forEach((o, i) => more.appendChild(activityCard(o, i + 4)));
    if (typeof Agenda !== 'undefined') Agenda.summary(App.profile.id).then(t => { const c = [...more.querySelectorAll('.act-card')].find(b => /Minha agenda/.test(b.textContent)); if (t && c) { c.querySelector('.act-desc').textContent = t; c.setAttribute('aria-label', 'Minha agenda. ' + t); } }).catch(() => {});
    const greet = Narrator.line('menuGreet', { name: Narrator.playerName(p) });
    Audio.setLast(greet);
    if (!App._greeted) { App._greeted = true; Audio.speak(greet); }
  }

  /* ---------- Atividades (todas) ---------- */
  async function activities(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const sess = await sessionsOf(p);
    if (stale(cur)) return;
    const n = m => sess.filter(s => s.module === m).length;
    root.innerHTML = `<section class="screen hub">
      <h2 class="screen-title">Atividades</h2>
      <p class="screen-sub">Escolha uma atividade para jogar.</p>
      ${sectionTitle('Aprender')}
      <div class="act-list" id="mods"></div>
      ${sectionTitle('Histórias e situações')}
      <div class="act-list" id="hist"></div>
      ${sectionTitle('Para usar quando quiser')}
      <div class="act-list" id="tools"></div>
    </section>`;
    const mods = U.$('#mods', root), card = (m, i) => activityCard({ key: m.id, title: m.title, desc: m.desc, pct: n(m.id) / GOAL * 100, label: progLabel(n(m.id)), go: () => App.go('module', { id: m.id }) }, i);
    [1, 2, 3, 6, 7, 8, 9, 10].map(id => Content.MODULES.find(m => m.id === id)).forEach((m, i) => mods.appendChild(card(m, i)));
    const hist = U.$('#hist', root);
    hist.appendChild(activityCard({ key: 11, title: 'Histórias e Momentos', desc: 'Histórias sociais em que você escolhe o que acontece.', pct: (p.storiesDone || []).length / 8 * 100, label: progLabel((p.storiesDone || []).length).replace('rodada', 'história'), go: () => App.go('stories') }, 0));
    hist.appendChild(activityCard({ key: 12, title: 'Vivendo Situações', desc: 'Entre na cena e escolha como agir.', pct: (p.situationsDone || []).length / 7 * 100, label: progLabel((p.situationsDone || []).length).replace('rodada', 'situação'), go: () => App.go('situations') }, 1));
    [4, 5].forEach((id, i) => hist.appendChild(card(Content.MODULES.find(m => m.id === id), i + 2)));
    const tools = U.$('#tools', root);
    tools.appendChild(activityCard({ key: 13, title: 'Minha Jornada de Independência', desc: 'Missões com etapas para o dia a dia.', progress: false, go: () => App.go('journey') }, 0));
    tools.appendChild(activityCard({ key: 'calma', title: 'Meu espaço de tranquilidade', desc: 'Respirar, descansar e pedir pausa ou ajuda.', progress: false, go: () => App.go('calm') }, 1));
    tools.appendChild(activityCard({ key: 'prancha', title: 'Prancha de comunicação', desc: 'Monte frases com figuras e ouça em voz alta.', progress: false, go: () => App.go('aac') }, 2));
    tools.appendChild(activityCard({ key: 'personagens', title: 'Personagens', desc: 'Conheça os amigos e as emoções de cada um.', progress: false, go: () => App.go('characters') }, 3));
    Audio.setLast('Escolha uma atividade para jogar.');
  }

  /* ---------- Desafios (comunicação, histórias e lugares) ---------- */
  async function challenges(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const sess = await sessionsOf(p);
    if (stale(cur)) return;
    const n = m => sess.filter(s => s.module === m).length;
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--ac:${ACT.desafios.color};--at:${ACT.desafios.tint}"><span class="ph-art">${img('target')}</span><div><h2 class="screen-title">Desafios</h2><p class="screen-sub">Coloque seus conhecimentos em prática.</p></div></div>
      <div class="act-list" id="mods"></div></section>`;
    const mods = U.$('#mods', root);
    [7, 9, 10, 4, 5].map(id => Content.MODULES.find(m => m.id === id)).forEach((m, i) => mods.appendChild(activityCard({ key: m.id, title: m.title, desc: m.desc, pct: n(m.id) / GOAL * 100, label: progLabel(n(m.id)), go: () => App.go('module', { id: m.id }) }, i)));
    Narrator.say(['Desafios. Escolha uma atividade.']);
  }

  /* ---------- Progresso ---------- */
  async function progress(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const st = await Engine.statsFor(p);
    if (stale(cur)) return;
    root.innerHTML = `<section class="screen hub">
      <h2 class="screen-title">Meu progresso</h2>
      <p class="screen-sub">Veja tudo o que você já conquistou.</p>
      ${stats(p)}
      ${sectionTitle('Por atividade')}
      <div class="card prog-list">
        ${Content.MODULES.concat(Content2.SYSTEMS).map(m => { const k = st.byModule[m.id] || 0; const s = ACT[m.id] || ACT[1]; return `<div class="prog-row" style="--ac:${s.color};--at:${s.tint}"><span class="pr-art">${art(s.art)}</span><div class="pr-body"><div class="pr-top"><b>${e(m.title)}</b><span>${k} ${k === 1 ? 'rodada' : 'rodadas'}</span></div><div class="lb-track"><i style="width:${Math.max(k ? 6 : 0, Math.min(100, k / GOAL * 100))}%"></i></div></div></div>`; }).join('')}
      </div>
      <div class="mini-kpis"><div class="card"><b>${st.rounds}</b><span>atividades concluídas</span></div><div class="card"><b>${st.places}</b><span>lugares visitados</span></div><div class="card"><b>${p.xp || 0}</b><span>pontos de experiência</span></div></div>
      <div class="act-list" id="more"></div>
    </section>`;
    U.$('#more', root).appendChild(activityCard({ key: 'conquistas', title: 'Minhas conquistas', desc: 'Medalhas e prêmios que você liberou.', progress: false, go: () => App.go('achievements') }));
    Narrator.say([Narrator.line('achievements', { stars: p.stars || 0, medals: (p.medals || []).length })]);
  }

  /* ---------- Perfil ---------- */
  function profile(root) {
    const p = App.profile;
    const band = ['', '1 a 4 anos', '5 a 8 anos', '9 a 12 anos', '13 a 17 anos'][p.level] || '';
    root.innerHTML = `<section class="screen hub">
      <div class="profile-hero">
        <div class="ph-avatar">${Wardrobe.photo(p, { headOnly: true, title: p.name })}</div>
        <div><h2>${e(p.avatar.charName || p.name)}</h2><p>${e(p.name)}${p.age ? ` · ${p.age} anos` : ''}</p><span class="chip-lvl">Faixa: ${band}</span></div>
      </div>
      ${Wardrobe.look(p) ? `<div class="card my-look">${Wardrobe.look(p)}<div><b>Meu visual: ${e(Wardrobe.current(p).name)}</b><p class="small muted">Troque de roupa ou volte ao visual original na Loja das Conquistas.</p></div></div>` : ''}
      <div class="menu-list" id="rows"></div>
    </section>`;
    const rows = U.$('#rows', root);
    const ic = (name, color) => Icons.badge(name, color);
    [
      { icon: ic('avatar', '#9a5ae0'), color: '#9a5ae0', title: 'Meu personagem', desc: 'Escolha quem vai ser você no jogo.', go: () => App.go('avatar') },
      { icon: `<span class="ic-badge" style="--bc:#7461f0"><img src="assets/ui/trophy.webp" alt="" style="width:70%"></span>`, color: '#7461f0', title: 'Loja das Conquistas', desc: `Roupas e acessórios. Você tem ${Wardrobe.balance(p)} estrelas para usar.`, go: () => App.go('wardrobe') },
      { icon: ic('settings', '#3d8ef8'), color: '#3d8ef8', title: 'Configurações', desc: 'Sons, voz, animações e letras.', go: () => App.openSettings() },
      { icon: ic('personagens', '#f7962c'), color: '#f7962c', title: 'Trocar de jogador', desc: 'Voltar para a lista de jogadores.', go: () => App.go('profiles', {}, { reset: true }) },
      { icon: ic('pais', '#3aa356'), color: '#3aa356', title: 'Área dos responsáveis', desc: 'Relatórios e ajustes (com senha).', go: () => Parent.open() }
    ].forEach(o => rows.appendChild(row(o)));
    Audio.setLast('Seu perfil.');
  }

  return { initNav, updateNav, ROOTS, TAB_OF, activityCard, stats, sectionTitle, row, art, img, ACT, home, activities, challenges, progress, profile };
})();

;
/* ===== js/visual/illustrations.js ===== */
/* =========================================================
   illustrations.js — ILUSTRAÇÕES DOS CARDS DE RESPOSTA
   Lê assets/ilustracoes/indice.json (gerado pela ferramenta
   ferramentas/ilustracoes, só com imagens APROVADAS) e troca o
   emoji da alternativa pela ilustração da faixa etária do aluno.
   Sem ilustração (ou se ela não carregar), o emoji continua.
   Adolescentes nunca recebem ilustrações infantis.
   ========================================================= */
'use strict';

const Illu = (() => {
  let idx = {}, loaded = false;
  /** Mesma normalização da ferramenta (ferramentas/ilustracoes/lib.mjs) */
  const norm = t => String(t || '').replace(/\{([^{}|]*)\|[^{}|]*\}/g, '$1').toLowerCase().replace(/["“”'‘’«»().,!?;:…]/g, ' ').replace(/\s+/g, ' ').trim();
  const groupOfAge = a => (a <= 3 ? 'a' : a <= 11 ? 'bc' : 'd');
  const ORDER = { a: ['a', 'bc'], bc: ['bc', 'a'], d: ['d'] };

  const getJson = async url => { try { const r = await fetch(url, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  /** indice.json (geradas e aprovadas no painel) + manuais.json (imagens criadas à mão, que têm prioridade) */
  async function load() {
    const [gen, man] = await Promise.all([getJson('assets/ilustracoes/indice.json'), getJson('assets/ilustracoes/manuais.json')]);
    idx = Object.assign({}, (gen && gen.itens) || {});
    Object.entries((man && man.itens) || {}).forEach(([k, v]) => { idx[k] = Object.assign({}, idx[k] || {}, v); });
    loaded = true;
  }

  /** Caminho da ilustração da alternativa para o aluno atual, ou null */
  function get(text, p, genero) {
    p = p || (typeof App !== 'undefined' ? App.profile : null);
    const e = idx[norm(text)]; if (!e) return null;
    const age = p ? (p.visualAge || p.age || 6) : 6;
    for (const g of ORDER[groupOfAge(age)]) {
      // versão do mesmo gênero do personagem da pergunta ('m' ou 'f'), quando existe
      const v = (genero && e[g + '-' + genero]) || e[g]; if (!v) continue;
      if (v.startsWith('emo:')) {   // emoção: reaproveita a imagem oficial do personagem do aluno
        const kid = (p && p.avatar && Char3D.KIDS.includes(p.avatar.kid)) ? p.avatar.kid : 'teo';
        return Char3D.src(kid, v.slice(4), age);
      }
      return v;
    }
    return null;
  }

  /** HTML da ilustração com volta automática ao emoji se a imagem não carregar.
      'folha:<arquivo>:<n>' = recorte n de uma folha 4x4 (assets/ilustracoes/folhas), mostrado por posição de fundo. */
  const SHEET = 4;
  function html(src, emoji) {
    const m = /^folha:([\w.-]+):(\d+)(?::(\d+))?$/.exec(src || '');
    if (m) {
      const SHEET = +(m[3] || 4);
      const url = `assets/ilustracoes/folhas/${m[1]}`, i = +m[2], x = (i % SHEET) / (SHEET - 1) * 100, y = Math.floor(i / SHEET) / (SHEET - 1) * 100;
      return `<span class="o-illu o-sheet" role="img" aria-hidden="true" data-fallback="${U.esc(emoji || '')}" style="background-image:url('${url}');background-size:${SHEET * 100}% ${SHEET * 100}%;background-position:${x}% ${y}%"><img src="${url}" alt="" hidden onerror="Illu.fail(this.parentNode)"></span>`;
    }
    return `<img class="o-illu" src="${U.esc(src)}" alt="" loading="lazy" decoding="async" draggable="false" data-fallback="${U.esc(emoji || '')}" onerror="Illu.fail(this)">`;
  }
  function fail(img) {
    if (!img || !img.isConnected) return;
    const card = img.closest('.option'); if (card) card.classList.remove('has-illu');
    const span = document.createElement('span'); span.textContent = img.dataset.fallback || ''; img.replaceWith(span);
  }

  /**
   * Lista todas as alternativas do jogo (atividades, histórias e situações), com as faixas em que aparecem.
   * Usada pelo painel de ilustrações para saber o que precisa de imagem.
   */
  function catalog() {
    const BAND = { 1: 'a', 2: 'b', 3: 'c', 4: 'd' }, AGE = { 1: 2, 2: 5, 3: 9, 4: 14 }, out = {};
    const add = (src, act, q, text, icon, band) => {
      const k = `${src}|${act}|${q}|${text}`;
      const e = out[k] || (out[k] = { src, act, q, text, icon: typeof icon === 'string' ? icon : '', bands: [] });
      if (!e.bands.includes(band)) e.bands.push(band);
    };
    for (const m of Content.MODULES) for (const lvl of [1, 2, 3, 4]) for (const diff of ['facil', 'intermediario', 'avancado']) for (let r = 0; r < 25; r++) {
      let qs = []; try { qs = Content.questionsFor(m.id, { level: lvl, age: AGE[lvl], settings: {}, difficulty: diff }); } catch (e) { }
      for (const q of qs) {
        if (Games.handles && Games.handles(q)) continue;
        for (const o of (q.options || [])) if (!o.char) add(`modulo-${m.id}`, m.title, q.prompt, o.text, o.icon, BAND[lvl]);
      }
    }
    for (const s of Stories.KIDS.concat(Stories.TEENS)) {
      const bands = Stories.TEENS.includes(s) ? ['d'] : ['a', 'b', 'c'];
      (s.choices || []).forEach(c => bands.forEach(b => add('historia', s.title, s.question, c.t, c.i, b)));
      if (s.check) (s.check.options || s.check.opts || []).forEach(c => bands.forEach(b => add('historia', s.title, s.check.q, c.t, c.i, b)));
    }
    for (const s of Situations.KIDS.concat(Situations.TEENS)) {
      const bands = Situations.TEENS.includes(s) ? ['d'] : ['b', 'c'];
      (s.choices || []).forEach(c => bands.forEach(b => add('situacao', s.title, s.question, c.t, c.i, b)));
    }
    return Object.values(out);
  }

  return { load, get, html, fail, catalog, norm, ready: () => loaded, count: () => Object.keys(idx).length };
})();

;
/* ===== js/visual/prancha-imagens.js ===== */
/* Gerado por ferramentas/ilustracoes/empacotar-prancha.py — não editar à mão. */
window.PRANCHA_IMG = {"frases|Eu quero ir ao banheiro":["prancha-01-1dd22809.webp",0],"frases|Preciso de uma pausa":["prancha-01-1dd22809.webp",1],"frases|Estou com dor":["prancha-01-1dd22809.webp",2],"frases|Me ajuda, por favor":["prancha-01-1dd22809.webp",3],"frases|Eu não entendi":["prancha-01-1dd22809.webp",4],"frases|Está muito barulho":["prancha-01-1dd22809.webp",5],"frases|Quero ficar sozinho/sozinha um pouco":["prancha-01-1dd22809.webp",6],"frases|Estou com fome":["prancha-01-1dd22809.webp",7],"frases|Estou com sede":["prancha-01-1dd22809.webp",8],"frases|Posso brincar?":["prancha-01-1dd22809.webp",9],"frases|Eu terminei":["prancha-01-1dd22809.webp",10],"frases|Quero a minha mãe":["prancha-01-1dd22809.webp",11],"frases|Quero o meu pai":["prancha-01-1dd22809.webp",12],"frases|Quero ir para casa":["prancha-01-1dd22809.webp",13],"frases|Pode repetir, por favor?":["prancha-01-1dd22809.webp",14],"frases|Não gosto disso":["prancha-01-1dd22809.webp",15],"frases|Eu gosto de você":["prancha-02-5227e291.webp",0],"frases|Vamos brincar juntos?":["prancha-02-5227e291.webp",1],"frases|Estou cansado/cansada":["prancha-02-5227e291.webp",2],"frases|Está tudo bem":["prancha-02-5227e291.webp",3],"respostas|Sim":["prancha-02-5227e291.webp",4],"respostas|Não":["prancha-02-5227e291.webp",5],"respostas|Não sei":["prancha-02-5227e291.webp",6],"respostas|Espera":["prancha-02-5227e291.webp",7],"respostas|Por favor":["prancha-02-5227e291.webp",8],"respostas|Obrigado/Obrigada":["prancha-02-5227e291.webp",9],"respostas|Oi":["prancha-02-5227e291.webp",10],"respostas|Tchau":["prancha-02-5227e291.webp",11],"respostas|De novo":["prancha-02-5227e291.webp",12],"respostas|Gostei":["prancha-02-5227e291.webp",13],"respostas|Não gostei":["prancha-02-5227e291.webp",14],"respostas|Desculpa":["prancha-02-5227e291.webp",15],"respostas|Talvez":["prancha-03-34301b62.webp",0],"respostas|Pronto":["prancha-03-34301b62.webp",1],"acoes|Eu quero":["prancha-03-34301b62.webp",2],"acoes|Não quero":["prancha-03-34301b62.webp",3],"acoes|Mais":["prancha-03-34301b62.webp",4],"acoes|Acabou":["prancha-03-34301b62.webp",5],"acoes|Pausa":["prancha-03-34301b62.webp",6],"acoes|Ajuda":["prancha-03-34301b62.webp",7],"acoes|Parar":["prancha-03-34301b62.webp",8],"acoes|Comer":["prancha-03-34301b62.webp",9],"acoes|Beber":["prancha-03-34301b62.webp",10],"acoes|Ir":["prancha-03-34301b62.webp",11],"acoes|Brincar":["prancha-03-34301b62.webp",12],"acoes|Olhar":["prancha-03-34301b62.webp",13],"acoes|Ouvir":["prancha-03-34301b62.webp",14],"acoes|Falar":["prancha-03-34301b62.webp",15],"acoes|Abrir":["prancha-04-7765db07.webp",0],"acoes|Fechar":["prancha-04-7765db07.webp",1],"acoes|Pegar":["prancha-04-7765db07.webp",2],"acoes|Dar":["prancha-04-7765db07.webp",3],"acoes|Sentar":["prancha-04-7765db07.webp",4],"acoes|Levantar":["prancha-04-7765db07.webp",5],"acoes|Desenhar":["prancha-04-7765db07.webp",6],"acoes|Ler":["prancha-04-7765db07.webp",7],"acoes|Dormir":["prancha-04-7765db07.webp",8],"acoes|Lavar as mãos":["prancha-04-7765db07.webp",9],"acoes|Tomar banho":["prancha-04-7765db07.webp",10],"acoes|Escovar os dentes":["prancha-04-7765db07.webp",11],"acoes|Vestir":["prancha-04-7765db07.webp",12],"acoes|Abraçar":["prancha-04-7765db07.webp",13],"necessidades|Água":["prancha-04-7765db07.webp",14],"necessidades|Banheiro":["prancha-04-7765db07.webp",15],"necessidades|Fome":["prancha-05-6017bf02.webp",0],"necessidades|Sede":["prancha-05-6017bf02.webp",1],"necessidades|Sono":["prancha-05-6017bf02.webp",2],"necessidades|Silêncio":["prancha-05-6017bf02.webp",3],"necessidades|Abraço":["prancha-05-6017bf02.webp",4],"necessidades|Ficar sozinho/sozinha":["prancha-05-6017bf02.webp",5],"necessidades|Fones de ouvido":["prancha-05-6017bf02.webp",6],"necessidades|Frio":["prancha-05-6017bf02.webp",7],"necessidades|Calor":["prancha-05-6017bf02.webp",8],"necessidades|Remédio":["prancha-05-6017bf02.webp",9],"necessidades|Trocar de roupa":["prancha-05-6017bf02.webp",10],"necessidades|Ir para casa":["prancha-05-6017bf02.webp",11],"necessidades|Luz mais fraca":["prancha-05-6017bf02.webp",12],"necessidades|Objeto preferido":["prancha-05-6017bf02.webp",13],"sentimentos|Feliz":["prancha-05-6017bf02.webp",14],"sentimentos|Triste":["prancha-05-6017bf02.webp",15],"sentimentos|Bravo":["prancha-06-7491b942.webp",0],"sentimentos|Com medo":["prancha-06-7491b942.webp",1],"sentimentos|Surpreso/Surpresa":["prancha-06-7491b942.webp",2],"sentimentos|Calmo/Calma":["prancha-06-7491b942.webp",3],"sentimentos|Nervoso/Nervosa":["prancha-06-7491b942.webp",4],"sentimentos|Confuso/Confusa":["prancha-06-7491b942.webp",5],"sentimentos|Cansado/Cansada":["prancha-06-7491b942.webp",6],"sentimentos|Entediado/Entediada":["prancha-06-7491b942.webp",7],"sentimentos|Orgulhoso/Orgulhosa":["prancha-06-7491b942.webp",8],"sentimentos|Com nojo":["prancha-06-7491b942.webp",9],"sentimentos|Com carinho":["prancha-06-7491b942.webp",10],"sentimentos|Frustrado/Frustrada":["prancha-06-7491b942.webp",11],"corpo|Dor":["prancha-06-7491b942.webp",12],"corpo|Cabeça":["prancha-06-7491b942.webp",13],"corpo|Barriga":["prancha-06-7491b942.webp",14],"corpo|Dente":["prancha-06-7491b942.webp",15],"corpo|Garganta":["prancha-07-5280a15b.webp",0],"corpo|Ouvido":["prancha-07-5280a15b.webp",1],"corpo|Olho":["prancha-07-5280a15b.webp",2],"corpo|Nariz":["prancha-07-5280a15b.webp",3],"corpo|Mão":["prancha-07-5280a15b.webp",4],"corpo|Braço":["prancha-07-5280a15b.webp",5],"corpo|Perna":["prancha-07-5280a15b.webp",6],"corpo|Pé":["prancha-07-5280a15b.webp",7],"corpo|Machucado":["prancha-07-5280a15b.webp",8],"corpo|Enjoo":["prancha-07-5280a15b.webp",9],"corpo|Coceira":["prancha-07-5280a15b.webp",10],"corpo|Febre":["prancha-07-5280a15b.webp",11],"comidas|Fruta":["prancha-07-5280a15b.webp",12],"comidas|Banana":["prancha-07-5280a15b.webp",13],"comidas|Maçã":["prancha-07-5280a15b.webp",14],"comidas|Uva":["prancha-07-5280a15b.webp",15],"comidas|Pão":["prancha-08-626c6523.webp",0],"comidas|Arroz e feijão":["prancha-08-626c6523.webp",1],"comidas|Macarrão":["prancha-08-626c6523.webp",2],"comidas|Frango":["prancha-08-626c6523.webp",3],"comidas|Ovo":["prancha-08-626c6523.webp",4],"comidas|Biscoito":["prancha-08-626c6523.webp",5],"comidas|Bolo":["prancha-08-626c6523.webp",6],"comidas|Iogurte":["prancha-08-626c6523.webp",7],"comidas|Sorvete":["prancha-08-626c6523.webp",8],"comidas|Pizza":["prancha-08-626c6523.webp",9],"comidas|Batata frita":["prancha-08-626c6523.webp",10],"comidas|Salada":["prancha-08-626c6523.webp",11],"comidas|Lanche":["prancha-08-626c6523.webp",12],"comidas|Pipoca":["prancha-08-626c6523.webp",13],"bebidas|Água":["prancha-04-7765db07.webp",14],"bebidas|Suco":["prancha-08-626c6523.webp",14],"bebidas|Leite":["prancha-08-626c6523.webp",15],"bebidas|Achocolatado":["prancha-09-afdf7936.webp",0],"bebidas|Chá":["prancha-09-afdf7936.webp",1],"bebidas|Vitamina":["prancha-09-afdf7936.webp",2],"bebidas|Mais água":["prancha-09-afdf7936.webp",3],"pessoas|Eu":["prancha-09-afdf7936.webp",4],"pessoas|Você":["prancha-09-afdf7936.webp",5],"pessoas|Mamãe":["prancha-09-afdf7936.webp",6],"pessoas|Papai":["prancha-09-afdf7936.webp",7],"pessoas|Vovó":["prancha-09-afdf7936.webp",8],"pessoas|Vovô":["prancha-09-afdf7936.webp",9],"pessoas|Irmão":["prancha-09-afdf7936.webp",10],"pessoas|Irmã":["prancha-09-afdf7936.webp",11],"pessoas|Bebê":["prancha-09-afdf7936.webp",12],"pessoas|Professora":["prancha-09-afdf7936.webp",13],"pessoas|Professor":["prancha-09-afdf7936.webp",14],"pessoas|Amigo":["prancha-09-afdf7936.webp",15],"pessoas|Médico":["prancha-10-b6898e37.webp",0],"pessoas|Terapeuta":["prancha-10-b6898e37.webp",1],"pessoas|Família":["prancha-10-b6898e37.webp",2],"pessoas|Cachorro":["prancha-10-b6898e37.webp",3],"pessoas|Gato":["prancha-10-b6898e37.webp",4],"lugares|Casa":["prancha-10-b6898e37.webp",5],"lugares|Escola":["prancha-10-b6898e37.webp",6],"lugares|Parque":["prancha-10-b6898e37.webp",7],"lugares|Banheiro":["prancha-04-7765db07.webp",15],"lugares|Quarto":["prancha-10-b6898e37.webp",8],"lugares|Cozinha":["prancha-10-b6898e37.webp",9],"lugares|Sala":["prancha-10-b6898e37.webp",10],"lugares|Mercado":["prancha-10-b6898e37.webp",11],"lugares|Carro":["prancha-10-b6898e37.webp",12],"lugares|Ônibus":["prancha-10-b6898e37.webp",13],"lugares|Médico":["prancha-10-b6898e37.webp",0],"lugares|Praia":["prancha-10-b6898e37.webp",14],"lugares|Piscina":["prancha-10-b6898e37.webp",15],"lugares|Casa da vovó":["prancha-11-a59df113.webp",0],"lugares|Lá fora":["prancha-11-a59df113.webp",1],"lugares|Lugar calmo":["prancha-11-a59df113.webp",2],"brincar|Bola":["prancha-11-a59df113.webp",3],"brincar|Blocos":["prancha-11-a59df113.webp",4],"brincar|Quebra-cabeça":["prancha-11-a59df113.webp",5],"brincar|Tablet":["prancha-11-a59df113.webp",6],"brincar|Televisão":["prancha-11-a59df113.webp",7],"brincar|Música":["prancha-11-a59df113.webp",8],"brincar|Livro":["prancha-11-a59df113.webp",9],"brincar|Desenho":["prancha-11-a59df113.webp",10],"brincar|Balanço":["prancha-11-a59df113.webp",11],"brincar|Escorregador":["prancha-11-a59df113.webp",12],"brincar|Bicicleta":["prancha-11-a59df113.webp",13],"brincar|Boneca":["prancha-11-a59df113.webp",14],"brincar|Carrinho":["prancha-11-a59df113.webp",15],"brincar|Massinha":["prancha-12-05160412.webp",0],"brincar|Videogame":["prancha-12-05160412.webp",1],"brincar|Dançar":["prancha-12-05160412.webp",2],"brincar|Correr":["prancha-12-05160412.webp",3],"brincar|Bolhas de sabão":["prancha-12-05160412.webp",4],"brincar|Dinossauro":["prancha-12-05160412.webp",5],"brincar|Trem":["prancha-12-05160412.webp",6],"escola|Lápis":["prancha-12-05160412.webp",7],"escola|Caderno":["prancha-12-05160412.webp",8],"escola|Mochila":["prancha-12-05160412.webp",9],"escola|Tesoura":["prancha-12-05160412.webp",10],"escola|Cola":["prancha-12-05160412.webp",11],"escola|Lanche":["prancha-08-626c6523.webp",12],"escola|Recreio":["prancha-12-05160412.webp",12],"escola|Tarefa":["prancha-12-05160412.webp",13],"escola|Computador":["prancha-12-05160412.webp",14],"escola|Educação física":["prancha-12-05160412.webp",15],"escola|Fila":["prancha-13-3673327b.webp",0],"escola|Não entendi":["prancha-13-3673327b.webp",1],"escola|Terminei":["prancha-13-3673327b.webp",2],"escola|Posso ir?":["prancha-13-3673327b.webp",3],"tempo|Agora":["prancha-13-3673327b.webp",4],"tempo|Depois":["prancha-13-3673327b.webp",5],"tempo|Primeiro":["prancha-13-3673327b.webp",6],"tempo|Hoje":["prancha-13-3673327b.webp",7],"tempo|Amanhã":["prancha-13-3673327b.webp",8],"tempo|Ontem":["prancha-13-3673327b.webp",9],"tempo|Manhã":["prancha-13-3673327b.webp",10],"tempo|Tarde":["prancha-13-3673327b.webp",11],"tempo|Noite":["prancha-13-3673327b.webp",12],"tempo|Rápido":["prancha-13-3673327b.webp",13],"tempo|Devagar":["prancha-13-3673327b.webp",14],"tempo|Esperar":["prancha-13-3673327b.webp",15],"tempo|Fim de semana":["prancha-14-3a68d051.webp",0],"tempo|Aniversário":["prancha-14-3a68d051.webp",1],"descrever|Grande":["prancha-14-3a68d051.webp",2],"descrever|Pequeno":["prancha-14-3a68d051.webp",3],"descrever|Quente":["prancha-14-3a68d051.webp",4],"descrever|Frio":["prancha-05-6017bf02.webp",7],"descrever|Alto":["prancha-14-3a68d051.webp",5],"descrever|Baixo":["prancha-14-3a68d051.webp",6],"descrever|Bom":["prancha-14-3a68d051.webp",7],"descrever|Ruim":["prancha-14-3a68d051.webp",8],"descrever|Bonito":["prancha-14-3a68d051.webp",9],"descrever|Gostoso":["prancha-14-3a68d051.webp",10],"descrever|Sujo":["prancha-14-3a68d051.webp",11],"descrever|Limpo":["prancha-14-3a68d051.webp",12],"descrever|Molhado":["prancha-14-3a68d051.webp",13],"descrever|Cheio":["prancha-14-3a68d051.webp",14],"descrever|Vazio":["prancha-14-3a68d051.webp",15],"descrever|Azul":["prancha-15-10026c72.webp",0],"descrever|Vermelho":["prancha-15-10026c72.webp",1],"descrever|Verde":["prancha-15-10026c72.webp",2],"descrever|Amarelo":["prancha-15-10026c72.webp",3]};

;
/* ===== js/atividades/actkit.js ===== */
/* =========================================================
   actkit.js — KIT DAS ATIVIDADES (componentes compartilhados)
   Toda atividade (atual ou nova) monta a tela na mesma ordem:
     1. ActKit.head()   título da atividade + progresso
     2. cenário ilustrado (.scene / .story-scene)
     3–4. ActKit.prompt() situação (texto) + pergunta principal
     5. ActKit.options() + ActKit.option()  cards de alternativas
     6. #fb  retorno depois da escolha
   O visual (espaçamentos, tamanhos, fontes, cantos) vem das
   variáveis --ak-* em css/theme.css, seção "PADRÃO GLOBAL DAS
   ATIVIDADES". Mudou lá, muda em todas as atividades.
   ========================================================= */
'use strict';

const ActKit = (() => {
  const e = U.esc;

  /** Separa a situação (frases iniciais) da pergunta final, sem mudar o texto. */
  function split(text) {
    const t = String(text || '').trim();
    const parts = t.split(/(?<=[.!…])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ"“{])/);
    if (parts.length > 1 && /\?["”]?\s*$/.test(parts[parts.length - 1])) return { sit: parts.slice(0, -1).join(' '), q: parts[parts.length - 1] };
    return { sit: '', q: t };
  }

  /** Bolinhas de progresso. done = quantas já foram, total, atual = índice atual */
  const dots = (total, cur, label) => `<div class="progress-dots" ${label ? `aria-label="${e(label)}"` : 'aria-hidden="true"'}>${Array.from({ length: total }, (_, i) => `<span class="${i < cur ? 'done' : i === cur ? 'current' : ''}"></span>`).join('')}</div>`;

  /** 1. Título da atividade + progresso */
  function head(title, opts = {}) {
    const { index, total, sub, dotsHtml } = opts;
    const has = total > 0;
    const count = has ? `Pergunta ${index + 1} de ${total}` : '';
    return `<header class="ak-head">
      <div class="ak-title-row"><h2 class="ak-title">${e(title || '')}</h2>${has ? `<span class="ak-count">${index + 1}/${total}</span>` : sub ? `<span class="ak-count">${e(sub)}</span>` : ''}</div>
      ${has ? dots(total, index, count) : dotsHtml || ''}
    </header>`;
  }

  /** 3–4. Situação + pergunta, com botão de ouvir */
  function prompt(text, opts = {}) {
    const { sit, q } = opts.whole ? { sit: '', q: text } : split(text);
    return `<div class="prompt ${opts.cls || ''}" id="${opts.id || 'prompt'}">
      <div class="pr-body">${opts.tag ? `<span class="pr-tag">${e(opts.tag)}</span>` : ''}${sit ? `<p class="pr-sit">${e(sit)}</p>` : ''}<p class="pr-q">${e(q)}</p></div>
      <button class="icon-btn speak" aria-label="${e(opts.label || 'Ouvir a pergunta')}">${Icons.get('sound')}</button>
    </div>`;
  }

  /** 5. Um card de alternativa. icon pode ser emoji (texto) ou HTML pronto (iconHtml). */
  function option(o) {
    const attrs = Object.entries(o.data || {}).map(([k, v]) => `data-${k}="${e(v)}"`).join(' ');
    let icon = o.iconHtml != null ? o.iconHtml : e(o.icon || '');
    let cls = o.cls || '';
    // ilustração aprovada para esta alternativa (imagem à esquerda, texto à direita); senão fica o emoji
    const ill = !/face-opt/.test(cls) && typeof Illu !== 'undefined' ? Illu.get(o.imgText || o.text, null, o.imgGenero) : null;
    if (ill) { icon = Illu.html(ill, o.icon || (o.iconHtml && !/</.test(o.iconHtml) ? o.iconHtml : '')); cls += ' has-illu'; }
    return `<button class="option ${cls}" ${attrs}>${icon ? `<span class="o-icon" aria-hidden="true">${icon}</span>` : ''}<span class="o-text">${e(o.text)}</span></button>`;
  }
  /** Grade de alternativas */
  const options = (inner, opts = {}) => `<div class="options ${opts.cls || ''}" ${opts.id ? `id="${opts.id}"` : ''}>${inner}</div>`;

  /** Corpo da atividade: cenário (stage) + painel (texto, pergunta, alternativas, retorno).
      Celular e tablet: um embaixo do outro. Computador: lado a lado. */
  const body = (stage, panel) => `<div class="ak-body">${stage ? `<div class="ak-stage">${stage}</div>` : ''}<div class="ak-panel">${panel}</div></div>`;

  return { split, head, prompt, option, options, dots, body };
})();

;
/* ===== js/visual/gameicons-data.js ===== */
/* Gerado por ferramentas/icones/empacotar-icones.py — não editar à mão. */
window.GAME_ICON_CAT = [{"c": "ICO-001", "t": "Pegar a escova", "e": "🪥", "g": ["sequence"]}, {"c": "ICO-002", "t": "Colocar pasta", "e": "🧴", "g": ["sequence"]}, {"c": "ICO-003", "t": "Escovar todos os dentes", "e": "😁", "g": ["sequence"]}, {"c": "ICO-004", "t": "Cuspir e enxaguar", "e": "💧", "g": ["sequence"]}, {"c": "ICO-005", "t": "Guardar a escova", "e": "🗄️", "g": ["sequence"]}, {"c": "ICO-006", "t": "Tirar a roupa", "e": "👕", "g": ["sequence"]}, {"c": "ICO-007", "t": "Abrir o chuveiro", "e": "🚿", "g": ["sequence"]}, {"c": "ICO-008", "t": "Passar sabonete", "e": "🧼", "g": ["sequence"]}, {"c": "ICO-009", "t": "Enxaguar", "e": "💦", "g": ["sequence"]}, {"c": "ICO-010", "t": "Secar com a toalha", "e": "🧺", "g": ["sequence"]}, {"c": "ICO-011", "t": "Cueca ou calcinha", "e": "🩲", "g": ["sequence"]}, {"c": "ICO-012", "t": "Camiseta", "e": "👕", "g": ["sequence", "sort"]}, {"c": "ICO-013", "t": "Calça", "e": "👖", "g": ["sequence"]}, {"c": "ICO-014", "t": "Meias", "e": "🧦", "g": ["sequence"]}, {"c": "ICO-015", "t": "Tênis", "e": "👟", "g": ["sequence"]}, {"c": "ICO-016", "t": "Caderno", "e": "📓", "g": ["pickmany", "sort"]}, {"c": "ICO-017", "t": "Estojo", "e": "✏️", "g": ["pickmany", "sort"]}, {"c": "ICO-018", "t": "Lanche", "e": "🥪", "g": ["pickmany"]}, {"c": "ICO-019", "t": "Garrafa de água", "e": "🚰", "g": ["pickmany"]}, {"c": "ICO-020", "t": "Travesseiro", "e": "🛏️", "g": ["pickmany"]}, {"c": "ICO-021", "t": "Panela", "e": "🍳", "g": ["pickmany"]}, {"c": "ICO-022", "t": "Mochila", "e": "🎒", "g": ["sort"]}, {"c": "ICO-023", "t": "Lápis", "e": "✏️", "g": ["sort"]}, {"c": "ICO-024", "t": "Borracha", "e": "🧽", "g": ["sort"]}, {"c": "ICO-025", "t": "Livro", "e": "📘", "g": ["sort"]}, {"c": "ICO-026", "t": "Régua", "e": "📏", "g": ["sort"]}, {"c": "ICO-027", "t": "Garrafinha", "e": "🚰", "g": ["sort"]}, {"c": "ICO-028", "t": "Caixa de brinquedos", "e": "🧸", "g": ["sort"]}, {"c": "ICO-029", "t": "Cesto de roupas", "e": "🧺", "g": ["sort"]}, {"c": "ICO-030", "t": "Bola", "e": "⚽", "g": ["sort"]}, {"c": "ICO-031", "t": "Carrinho", "e": "🚗", "g": ["sort"]}, {"c": "ICO-032", "t": "Meia", "e": "🧦", "g": ["sort"]}, {"c": "ICO-033", "t": "Boneca", "e": "🪆", "g": ["sort"]}, {"c": "ICO-034", "t": "Shorts", "e": "🩳", "g": ["sort"]}, {"c": "ICO-035", "t": "Lavar as mãos", "e": "🧼", "g": ["sequence"]}, {"c": "ICO-036", "t": "Pegar o pão", "e": "🍞", "g": ["sequence"]}, {"c": "ICO-037", "t": "Colocar o recheio", "e": "🧀", "g": ["sequence"]}, {"c": "ICO-038", "t": "Fechar o sanduíche", "e": "🥪", "g": ["sequence"]}, {"c": "ICO-039", "t": "Limpar a bancada", "e": "🧽", "g": ["sequence"]}, {"c": "ICO-040", "t": "Acordar", "e": "⏰", "g": ["sequence"]}, {"c": "ICO-041", "t": "Ir ao banheiro", "e": "🚽", "g": ["sequence"]}, {"c": "ICO-042", "t": "Tomar café", "e": "🥣", "g": ["sequence"]}, {"c": "ICO-043", "t": "Escovar os dentes", "e": "🪥", "g": ["sequence"]}, {"c": "ICO-044", "t": "Pegar a mochila", "e": "🎒", "g": ["sequence"]}, {"c": "ICO-045", "t": "Sair para a escola", "e": "🚌", "g": ["sequence"]}, {"c": "ICO-046", "t": "Maçã vermelha", "e": "🍎", "g": ["memory"]}, {"c": "ICO-047", "t": "Carrinho vermelho", "e": "🚗", "g": ["memory", "path"]}, {"c": "ICO-048", "t": "Bola de futebol", "e": "⚽", "g": ["memory"]}, {"c": "ICO-049", "t": "Cachorrinho", "e": "🐶", "g": ["match", "memory"]}, {"c": "ICO-050", "t": "Girassol", "e": "🌻", "g": ["memory", "path"]}, {"c": "ICO-051", "t": "Balão vermelho", "e": "🎈", "g": ["memory"]}, {"c": "ICO-052", "t": "Borboleta azul", "e": "🦋", "g": ["memory"]}, {"c": "ICO-053", "t": "Estrela dourada", "e": "⭐", "g": ["count", "memory"]}, {"c": "ICO-054", "t": "Peixinho azul", "e": "🐟", "g": ["match", "odd"]}, {"c": "ICO-055", "t": "Peixinho listrado laranja", "e": "🐠", "g": ["odd"]}, {"c": "ICO-056", "t": "Flor rosa de cerejeira", "e": "🌸", "g": ["odd"]}, {"c": "ICO-057", "t": "Flor de hibisco vermelha", "e": "🌺", "g": ["odd"]}, {"c": "ICO-058", "t": "Osso de cachorro", "e": "🦴", "g": ["match"]}, {"c": "ICO-059", "t": "Abelhinha", "e": "🐝", "g": ["match", "path"]}, {"c": "ICO-060", "t": "Pote de mel", "e": "🍯", "g": ["match"]}, {"c": "ICO-061", "t": "Coelhinho", "e": "🐰", "g": ["match", "path"]}, {"c": "ICO-062", "t": "Cenoura", "e": "🥕", "g": ["match", "path"]}, {"c": "ICO-063", "t": "Gota de água", "e": "💧", "g": ["match"]}, {"c": "ICO-064", "t": "Macaquinho", "e": "🐵", "g": ["match"]}, {"c": "ICO-065", "t": "Banana", "e": "🍌", "g": ["match", "sort"]}, {"c": "ICO-066", "t": "Nuvem de chuva", "e": "🌧️", "g": ["match"]}, {"c": "ICO-067", "t": "Guarda-chuva", "e": "☂️", "g": ["match"]}, {"c": "ICO-068", "t": "Sol", "e": "☀️", "g": ["match"]}, {"c": "ICO-069", "t": "Óculos escuros", "e": "🕶️", "g": ["match"]}, {"c": "ICO-070", "t": "Floco de neve", "e": "❄️", "g": ["match"]}, {"c": "ICO-071", "t": "Luvas de lã", "e": "🧤", "g": ["match"]}, {"c": "ICO-072", "t": "Lua crescente", "e": "🌙", "g": ["match"]}, {"c": "ICO-073", "t": "Cama", "e": "🛏️", "g": ["match"]}, {"c": "ICO-074", "t": "Fogo", "e": "🔥", "g": ["match"]}, {"c": "ICO-075", "t": "Extintor de incêndio", "e": "🧯", "g": ["match"]}, {"c": "ICO-076", "t": "Formiga", "e": "🐜", "g": ["sequence"]}, {"c": "ICO-077", "t": "Gato", "e": "🐱", "g": ["sequence"]}, {"c": "ICO-078", "t": "Cavalo", "e": "🐴", "g": ["sequence"]}, {"c": "ICO-079", "t": "Elefante", "e": "🐘", "g": ["sequence"]}, {"c": "ICO-080", "t": "Baleia", "e": "🐋", "g": ["sequence"]}, {"c": "ICO-081", "t": "Semente na terra", "e": "🌰", "g": ["sequence"]}, {"c": "ICO-082", "t": "Regar", "e": "💧", "g": ["sequence"]}, {"c": "ICO-083", "t": "Brotinho", "e": "🌱", "g": ["sequence"]}, {"c": "ICO-084", "t": "Planta crescida", "e": "🌿", "g": ["sequence"]}, {"c": "ICO-085", "t": "Flor", "e": "🌻", "g": ["sequence"]}, {"c": "ICO-086", "t": "De comer", "e": "🍽️", "g": ["sort"]}, {"c": "ICO-087", "t": "De brincar", "e": "🧸", "g": ["sort"]}, {"c": "ICO-088", "t": "Maçã", "e": "🍎", "g": ["sort"]}, {"c": "ICO-089", "t": "Pão", "e": "🍞", "g": ["sort"]}, {"c": "ICO-090", "t": "Pipa", "e": "🪁", "g": ["sort"]}, {"c": "ICO-091", "t": "Blocos", "e": "🧱", "g": ["sort"]}, {"c": "ICO-092", "t": "Queijo", "e": "🧀", "g": ["sort"]}, {"c": "ICO-093", "t": "Ioiô", "e": "🪀", "g": ["sort"]}, {"c": "ICO-094", "t": "Pode compartilhar", "e": "✅", "g": ["sort"]}, {"c": "ICO-095", "t": "É privado", "e": "🔒", "g": ["sort"]}, {"c": "ICO-096", "t": "Meu desenho favorito", "e": "🎨", "g": ["sort"]}, {"c": "ICO-097", "t": "Minha senha", "e": "🔑", "g": ["sort"]}, {"c": "ICO-098", "t": "Meu endereço", "e": "🏠", "g": ["sort"]}, {"c": "ICO-099", "t": "Um meme engraçado", "e": "😂", "g": ["sort"]}, {"c": "ICO-100", "t": "Meu telefone", "e": "📱", "g": ["sort"]}, {"c": "ICO-101", "t": "Nome do meu time", "e": "⚽", "g": ["sort"]}, {"c": "ICO-102", "t": "Caixa", "e": "📦", "g": ["sort"]}, {"c": "ICO-103", "t": "Ursinho", "e": "🧸", "g": ["sort"]}, {"c": "ICO-104", "t": "Pião", "e": "🪀", "g": ["sort"]}, {"c": "ICO-105", "t": "Pato", "e": "🦆", "g": ["sort"]}, {"c": "ICO-106", "t": "Casinha", "e": "🏠", "g": ["path"]}, {"c": "ICO-107", "t": "Bater palmas", "e": "👏", "g": ["match"]}, {"c": "ICO-108", "t": "Chutar", "e": "🦶", "g": ["match"]}, {"c": "ICO-109", "t": "Acenar", "e": "👋", "g": ["match"]}, {"c": "ICO-110", "t": "Pular", "e": "🤸", "g": ["match"]}, {"c": "ICO-111", "t": "Pegar", "e": "🖐️", "g": ["match"]}, {"c": "ICO-112", "t": "Chuva", "e": "🌧️", "g": ["sound"]}, {"c": "ICO-113", "t": "Sino", "e": "🔔", "g": ["sound"]}, {"c": "ICO-114", "t": "Tambor", "e": "🥁", "g": ["sound"]}, {"c": "ICO-115", "t": "Passarinho", "e": "🐦", "g": ["sound"]}, {"c": "ICO-116", "t": "Coração", "e": "💓", "g": ["sound"]}, {"c": "ICO-117", "t": "Vento", "e": "🌬️", "g": ["sound"]}, {"c": "ICO-118", "t": "Campainha", "e": "🛎️", "g": ["sound"]}, {"c": "ICO-119", "t": "Batida do coração", "e": "💓", "g": ["sound"]}];
window.GAME_ICON_IMG = {"ICO-001": ["icones-01-77d54ba5.webp", 0, 8], "ICO-002": ["icones-01-77d54ba5.webp", 1, 8], "ICO-003": ["icones-01-77d54ba5.webp", 2, 8], "ICO-004": ["icones-01-77d54ba5.webp", 3, 8], "ICO-005": ["icones-01-77d54ba5.webp", 4, 8], "ICO-006": ["icones-01-77d54ba5.webp", 5, 8], "ICO-007": ["icones-01-77d54ba5.webp", 6, 8], "ICO-008": ["icones-01-77d54ba5.webp", 7, 8], "ICO-009": ["icones-01-77d54ba5.webp", 8, 8], "ICO-010": ["icones-01-77d54ba5.webp", 9, 8], "ICO-011": ["icones-01-77d54ba5.webp", 10, 8], "ICO-012": ["icones-01-77d54ba5.webp", 11, 8], "ICO-013": ["icones-01-77d54ba5.webp", 12, 8], "ICO-014": ["icones-01-77d54ba5.webp", 13, 8], "ICO-015": ["icones-01-77d54ba5.webp", 14, 8], "ICO-016": ["icones-01-77d54ba5.webp", 15, 8], "ICO-017": ["icones-01-77d54ba5.webp", 16, 8], "ICO-018": ["icones-01-77d54ba5.webp", 17, 8], "ICO-019": ["icones-01-77d54ba5.webp", 18, 8], "ICO-020": ["icones-01-77d54ba5.webp", 19, 8], "ICO-021": ["icones-01-77d54ba5.webp", 20, 8], "ICO-022": ["icones-01-77d54ba5.webp", 21, 8], "ICO-023": ["icones-01-77d54ba5.webp", 22, 8], "ICO-024": ["icones-01-77d54ba5.webp", 23, 8], "ICO-025": ["icones-01-77d54ba5.webp", 24, 8], "ICO-026": ["icones-01-77d54ba5.webp", 25, 8], "ICO-027": ["icones-01-77d54ba5.webp", 26, 8], "ICO-028": ["icones-01-77d54ba5.webp", 27, 8], "ICO-029": ["icones-01-77d54ba5.webp", 28, 8], "ICO-030": ["icones-01-77d54ba5.webp", 29, 8], "ICO-031": ["icones-01-77d54ba5.webp", 30, 8], "ICO-032": ["icones-01-77d54ba5.webp", 31, 8], "ICO-033": ["icones-01-77d54ba5.webp", 32, 8], "ICO-034": ["icones-01-77d54ba5.webp", 33, 8], "ICO-035": ["icones-01-77d54ba5.webp", 34, 8], "ICO-036": ["icones-01-77d54ba5.webp", 35, 8], "ICO-037": ["icones-01-77d54ba5.webp", 36, 8], "ICO-038": ["icones-01-77d54ba5.webp", 37, 8], "ICO-039": ["icones-01-77d54ba5.webp", 38, 8], "ICO-040": ["icones-01-77d54ba5.webp", 39, 8], "ICO-041": ["icones-01-77d54ba5.webp", 40, 8], "ICO-042": ["icones-01-77d54ba5.webp", 41, 8], "ICO-043": ["icones-01-77d54ba5.webp", 42, 8], "ICO-044": ["icones-01-77d54ba5.webp", 43, 8], "ICO-045": ["icones-01-77d54ba5.webp", 44, 8], "ICO-046": ["icones-01-77d54ba5.webp", 45, 8], "ICO-047": ["icones-01-77d54ba5.webp", 46, 8], "ICO-048": ["icones-01-77d54ba5.webp", 47, 8], "ICO-049": ["icones-01-77d54ba5.webp", 48, 8], "ICO-050": ["icones-01-77d54ba5.webp", 49, 8], "ICO-051": ["icones-01-77d54ba5.webp", 50, 8], "ICO-052": ["icones-01-77d54ba5.webp", 51, 8], "ICO-053": ["icones-01-77d54ba5.webp", 52, 8], "ICO-054": ["icones-01-77d54ba5.webp", 53, 8], "ICO-055": ["icones-01-77d54ba5.webp", 54, 8], "ICO-056": ["icones-01-77d54ba5.webp", 55, 8], "ICO-057": ["icones-01-77d54ba5.webp", 56, 8], "ICO-058": ["icones-01-77d54ba5.webp", 57, 8], "ICO-059": ["icones-01-77d54ba5.webp", 58, 8], "ICO-060": ["icones-01-77d54ba5.webp", 59, 8], "ICO-061": ["icones-01-77d54ba5.webp", 60, 8], "ICO-062": ["icones-01-77d54ba5.webp", 61, 8], "ICO-063": ["icones-01-77d54ba5.webp", 62, 8], "ICO-064": ["icones-01-77d54ba5.webp", 63, 8], "ICO-065": ["icones-02-e99104a8.webp", 0, 7], "ICO-066": ["icones-02-e99104a8.webp", 1, 7], "ICO-067": ["icones-02-e99104a8.webp", 2, 7], "ICO-068": ["icones-02-e99104a8.webp", 3, 7], "ICO-069": ["icones-02-e99104a8.webp", 4, 7], "ICO-070": ["icones-02-e99104a8.webp", 5, 7], "ICO-071": ["icones-02-e99104a8.webp", 6, 7], "ICO-072": ["icones-02-e99104a8.webp", 7, 7], "ICO-073": ["icones-02-e99104a8.webp", 8, 7], "ICO-074": ["icones-02-e99104a8.webp", 9, 7], "ICO-075": ["icones-02-e99104a8.webp", 10, 7], "ICO-076": ["icones-02-e99104a8.webp", 11, 7], "ICO-077": ["icones-02-e99104a8.webp", 12, 7], "ICO-078": ["icones-02-e99104a8.webp", 13, 7], "ICO-079": ["icones-02-e99104a8.webp", 14, 7], "ICO-080": ["icones-02-e99104a8.webp", 15, 7], "ICO-081": ["icones-02-e99104a8.webp", 16, 7], "ICO-082": ["icones-02-e99104a8.webp", 17, 7], "ICO-083": ["icones-02-e99104a8.webp", 18, 7], "ICO-084": ["icones-02-e99104a8.webp", 19, 7], "ICO-085": ["icones-02-e99104a8.webp", 20, 7], "ICO-086": ["icones-02-e99104a8.webp", 21, 7], "ICO-087": ["icones-02-e99104a8.webp", 22, 7], "ICO-088": ["icones-02-e99104a8.webp", 23, 7], "ICO-089": ["icones-02-e99104a8.webp", 24, 7], "ICO-090": ["icones-02-e99104a8.webp", 25, 7], "ICO-091": ["icones-02-e99104a8.webp", 26, 7], "ICO-092": ["icones-02-e99104a8.webp", 27, 7], "ICO-093": ["icones-02-e99104a8.webp", 28, 7], "ICO-094": ["icones-02-e99104a8.webp", 29, 7], "ICO-095": ["icones-02-e99104a8.webp", 30, 7], "ICO-096": ["icones-02-e99104a8.webp", 31, 7], "ICO-097": ["icones-02-e99104a8.webp", 32, 7], "ICO-098": ["icones-02-e99104a8.webp", 33, 7], "ICO-099": ["icones-02-e99104a8.webp", 34, 7], "ICO-100": ["icones-02-e99104a8.webp", 35, 7], "ICO-101": ["icones-02-e99104a8.webp", 36, 7], "ICO-102": ["icones-02-e99104a8.webp", 37, 7], "ICO-103": ["icones-02-e99104a8.webp", 38, 7], "ICO-104": ["icones-02-e99104a8.webp", 39, 7], "ICO-105": ["icones-02-e99104a8.webp", 40, 7], "ICO-106": ["icones-02-e99104a8.webp", 41, 7], "ICO-107": ["icones-02-e99104a8.webp", 42, 7], "ICO-108": ["icones-02-e99104a8.webp", 43, 7], "ICO-109": ["icones-02-e99104a8.webp", 44, 7], "ICO-110": ["icones-02-e99104a8.webp", 45, 7], "ICO-111": ["icones-02-e99104a8.webp", 46, 7], "ICO-112": ["icones-02-e99104a8.webp", 47, 7], "ICO-113": ["icones-02-e99104a8.webp", 48, 7], "ICO-114": ["icones-02-e99104a8.webp", 49, 7], "ICO-115": ["icones-02-e99104a8.webp", 50, 7], "ICO-116": ["icones-02-e99104a8.webp", 51, 7], "ICO-117": ["icones-02-e99104a8.webp", 52, 7], "ICO-118": ["icones-02-e99104a8.webp", 53, 7], "ICO-119": ["icones-02-e99104a8.webp", 54, 7]};

;
/* ===== js/visual/gameicons.js ===== */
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

;
/* ===== js/atividades/games.js ===== */
/* =========================================================
   games.js — minijogos interativos usados pelos módulos
   memória, sequência, classificar/arrastar, padrões, diferente,
   contar, ligar pares, trajeto, quebra-cabeça, bolhas,
   sons, emoção pela voz, texturas e "toque em tudo que...".
   • Sem tempo limite e sem perder pontos.
   • Tudo que se arrasta também funciona tocando (controle alternativo).
   • A dificuldade (q.diff 1–3) muda o tamanho de cada jogo.
   ========================================================= */
'use strict';

const Games = (() => {
  const e = U.esc;
  let curApi = null, curGame = null;
  /** figura do minijogo: imagem nova (ICO-…) se já instalada, senão o emoji */
  const gi = (emoji, text) => (typeof GameIcons !== 'undefined' ? GameIcons.html(emoji, text, curGame) : emoji);
  const lvl = () => (App.profile ? App.profile.level : 2);
  const small = () => lvl() === 1;
  const byDiff = (d, a, b, c) => (d <= 1 ? a : d === 2 ? b : c);

  /* ---------- casca comum: progresso, enunciado, área do jogo, retorno ---------- */
  function render(root, q, ctx) {
    curGame = q.game;
    const r = Engine.getRound();
    const mod = Content.MODULES.find(m => m.id === r.moduleId);
    root.innerHTML = `<section class="screen activity game-screen">
      ${ActKit.head(mod ? mod.title : '', { index: r.index, total: r.questions.length })}
      ${ActKit.prompt(q.prompt, { label: 'Ouvir a instrução', whole: true })}
      <div class="game-area card" id="game"></div>
      <div id="fb"></div>
    </section>`;
    U.$('.speak', root).onclick = () => Narrator.say([q.prompt], { force: true });
    Audio.setLast(q.prompt);
    const area = U.$('#game', root), fb = U.$('#fb', root);
    let reported = false, firstOk = true;
    const api = {
      area, q,
      /** erro gentil: registra só a primeira vez e mostra uma dica, sem bloquear */
      miss(hint) {
        Audio.sfx('other');
        if (firstOk) { firstOk = false; Engine.answerResult({ expected: false, choice: 'Tentou de outro jeito' }); }
        if (hint) { U.toast(hint); Narrator.say([hint]); }
      },
      /** concluiu o jogo */
      async done(msg, choice) {
        if (reported) return; reported = true;
        await Engine.answerResult({ expected: true, choice: choice || 'Concluiu' });
        Audio.sfx('expected'); FX.sparkle(area);
        const title = U.pick(Content.MESSAGES_EXPECTED);
        fb.innerHTML = `<div class="feedback expected" role="status"><div class="f-icon"><img src="assets/ui/star.webp?v=2" alt="" style="width:52px"></div><div>
          <div class="f-title">${e(title)}</div><div>${e(msg || '')}</div>
          <div class="f-actions"><button class="btn success" id="next">Continuar ${Icons.get('arrow')}</button></div></div></div>`;
        Narrator.say([title, msg || '']);
        U.$('#next', root).onclick = ctx.next; U.$('#next', root).focus();
        fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };
    Narrator.say([q.prompt]);
    curApi = api;
    (G[q.game] || G.fallback)(api);
  }

  const svgIcon = (emoji, x, y, size, attrs) => (typeof GameIcons !== 'undefined' ? GameIcons.svg(emoji, curGame, x, y, size, attrs) : null);
  const tile = (t, i, cls = '', attrs = '') => `<button type="button" class="g-tile ${cls}" ${attrs} aria-label="${e(t)}"><span class="g-ic" aria-hidden="true">${gi(i, t)}</span><span class="g-t">${e(t)}</span></button>`;
  const shake = el => { el.classList.remove('g-shake'); void el.offsetWidth; el.classList.add('g-shake'); };

  /* ======================= JOGOS ======================= */
  const G = {
    fallback(api) { api.area.innerHTML = '<p>Atividade indisponível.</p>'; api.done(''); },

    /* ---- Sequência: tocar nas etapas na ordem certa ---- */
    sequence(api) {
      const q = api.q;
      const n = Math.min(q.steps.length, small() ? 3 : byDiff(q.diff, 3, 4, 6));
      const steps = q.steps.slice(0, n);
      let next = 0;
      api.area.innerHTML = `<div class="seq-slots">${steps.map((_, i) => `<div class="seq-slot" data-s="${i}"><span class="seq-n">${i + 1}</span></div>`).join('')}</div>
        <p class="g-hint">Toque nas figuras na ordem certa.</p><div class="g-tray">${U.shuffle(steps.map((s, i) => ({ s, i }))).map(x => tile(x.s.t, x.s.i, '', `data-i="${x.i}"`)).join('')}</div>`;
      U.$$('.g-tray .g-tile', api.area).forEach(b => b.onclick = () => {
        const i = +b.dataset.i;
        if (i !== next) { shake(b); api.miss(next === 0 ? 'Pense: o que vem primeiro?' : 'Quase! O que vem logo depois?'); return; }
        Audio.sfx('select');
        const slot = U.$(`.seq-slot[data-s="${next}"]`, api.area);
        slot.innerHTML = `<span class="seq-n">${next + 1}</span><span class="g-ic">${gi(steps[i].i, steps[i].t)}</span><span class="g-t">${e(steps[i].t)}</span>`;
        slot.classList.add('filled'); b.remove();
        Audio.speak(steps[i].t);
        next++;
        if (next === steps.length) api.done('Você colocou tudo na ordem certa!', steps.map(s => s.t).join(' → '));
      });
    },

    /* ---- Classificar / arrastar para a caixa (arrasta ou toca) ---- */
    sort(api) {
      const q = api.q;
      const n = Math.min(q.items.length, small() ? 3 : byDiff(q.diff, 4, 6, 8));
      const items = U.shuffle(q.items).slice(0, n);
      let left = items.length, picked = null;
      api.area.innerHTML = `<p class="g-hint">Arraste ou toque na figura e depois no lugar certo.</p>
        <div class="g-tray">${items.map((it, k) => tile(it.t, it.i, 'drag', `data-k="${k}"`)).join('')}</div>
        <div class="g-bins ${q.bins.length === 1 ? 'one' : ''}">${q.bins.map((bn, j) => `<button type="button" class="g-bin" data-b="${j}"><span class="g-ic">${gi(bn.i, bn.t)}</span><b>${e(bn.t)}</b><span class="g-in"></span></button>`).join('')}</div>`;
      const drop = (k, j, el) => {
        const it = items[k];
        if (it.bin !== j) { shake(el); api.miss(`Hum, ${it.t.toLowerCase()} vai em outro lugar.`); return; }
        Audio.sfx('select');
        U.$(`.g-bin[data-b="${j}"] .g-in`, api.area).insertAdjacentHTML('beforeend', `<span>${gi(it.i, it.t)}</span>`);
        el.remove(); picked = null; left--;
        if (!left) api.done(q.bins.length === 1 ? 'Tudo guardado!' : 'Tudo no lugar certo!');
      };
      U.$$('.g-tile.drag', api.area).forEach(el => {
        el.onclick = () => { U.$$('.g-tile.drag', api.area).forEach(x => x.classList.toggle('picked', x === el)); picked = el; Audio.sfx('tap'); };
        dragify(el, (x, y) => {
          const bin = document.elementsFromPoint(x, y).map(n => n.closest && n.closest('.g-bin')).find(Boolean);
          if (bin) drop(+el.dataset.k, +bin.dataset.b, el);
        });
      });
      U.$$('.g-bin', api.area).forEach(b => b.onclick = () => { if (picked) drop(+picked.dataset.k, +b.dataset.b, picked); else U.toast('Primeiro toque em uma figura.'); });
    },

    /* ---- Toque em tudo que... (mochila) ---- */
    pickmany(api) {
      const q = api.q;
      api.area.innerHTML = `<div class="g-grid">${q.items.map((it, k) => tile(it.t, it.i, 'pick', `data-k="${k}" aria-pressed="false"`)).join('')}</div><div class="g-actions"><button class="btn success" id="ready">Pronto ${Icons.get('check')}</button></div>`;
      U.$$('.pick', api.area).forEach(b => b.onclick = () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); Audio.sfx('toggle'); });
      U.$('#ready', api.area).onclick = () => {
        const sel = U.$$('.pick', api.area).map(b => b.classList.contains('on'));
        const missing = q.items.filter((it, k) => it.ok && !sel[k]), extra = q.items.filter((it, k) => !it.ok && sel[k]);
        if (!missing.length && !extra.length) return api.done('Mochila pronta! Você lembrou de tudo.', q.items.filter(i => i.ok).map(i => i.t).join(', '));
        api.miss(missing.length ? `Falta alguma coisa. Que tal ${missing[0].t.toLowerCase()}?` : `${extra[0].t} não precisa ir.`);
      };
    },

    /* ---- Memória ---- */
    memory(api) {
      const q = api.q;
      const pairs = small() ? 2 : byDiff(q.diff, 3, 4, 6);
      let faces;
      if (q.faces) faces = U.shuffle(Content.NPCS.flatMap(k => ['alegria', 'surpresa', 'calma'].map(em => `<img src="${Char3D.src(k, em)}" alt="">`))).slice(0, pairs);
      else faces = U.shuffle(q.items).slice(0, pairs).map(f => gi(f));
      const cards = U.shuffle(faces.flatMap((f, i) => [{ f, i }, { f, i }]));
      api.area.innerHTML = `<div class="mem-grid c${cards.length}">${cards.map((c, k) => `<button type="button" class="mem-card" data-k="${k}" aria-label="Carta ${k + 1}"><span class="mem-back"><img src="assets/ui/star.webp?v=2" alt=""></span><span class="mem-front">${c.f}</span></button>`).join('')}</div><p class="g-hint" id="moves">Toque em duas cartas.</p>`;
      let open = [], found = 0, moves = 0, lock = false;
      U.$$('.mem-card', api.area).forEach(b => b.onclick = () => {
        if (lock || b.classList.contains('up')) return;
        b.classList.add('up'); open.push(b); Audio.sfx('tap');
        if (open.length < 2) return;
        moves++; U.$('#moves', api.area).textContent = `Jogadas: ${moves}`;
        const [a, c] = open; open = [];
        if (cards[+a.dataset.k].i === cards[+c.dataset.k].i) {
          a.classList.add('ok'); c.classList.add('ok'); found++; Audio.sfx('select');
          if (found === pairs) api.done(`Você encontrou todos os pares em ${moves} jogadas!`, `${moves} jogadas`);
        } else { lock = true; setTimeout(() => { a.classList.remove('up'); c.classList.remove('up'); lock = false; }, 1000); }
      });
    },

    /* ---- Encontre o diferente ---- */
    odd(api) {
      const q = api.q;
      const n = small() ? 4 : byDiff(q.diff, 4, 9, 16);
      const pos = Math.floor(Math.random() * n);
      api.area.innerHTML = `<div class="odd-grid c${n}">${Array.from({ length: n }, (_, i) => `<button type="button" class="odd-cell" data-i="${i}" aria-label="Figura ${i + 1}">${i === pos ? gi(q.other) : gi(q.base)}</button>`).join('')}</div>`;
      U.$$('.odd-cell', api.area).forEach(b => b.onclick = () => {
        if (+b.dataset.i === pos) { b.classList.add('ok'); api.done('Você encontrou! Ótima atenção.'); }
        else { shake(b); api.miss('Olhe com calma, procure a cor ou o desenho diferente.'); }
      });
    },

    /* ---- Contar ---- */
    count(api) {
      const q = api.q;
      const [a, b] = small() ? [1, 3] : byDiff(q.diff, [2, 5], [3, 8], [5, 12]);
      const n = a + Math.floor(Math.random() * (b - a + 1));
      const opts = U.shuffle([n, n + 1, Math.max(1, n - 1) === n ? n + 2 : n - 1].filter((v, i, s) => s.indexOf(v) === i)).slice(0, small() ? 2 : 3);
      if (!opts.includes(n)) opts[0] = n;
      api.area.innerHTML = `<div class="count-box">${Array.from({ length: n }, () => `<span>${gi(q.icon)}</span>`).join('')}</div><div class="g-row">${U.shuffle(opts).map(v => `<button type="button" class="btn secondary big num" data-v="${v}">${v}</button>`).join('')}</div>`;
      U.$$('.num', api.area).forEach(b => b.onclick = () => { if (+b.dataset.v === n) api.done(`Isso! São ${n}.`, String(n)); else { shake(b); api.miss('Conte devagar, apontando cada uma.'); } });
    },

    /* ---- Ligar pares (toque à esquerda e depois à direita) ---- */
    match(api) {
      const q = api.q;
      const n = small() ? 2 : byDiff(q.diff, 3, 4, 5);
      const pairs = U.shuffle(q.pairs).slice(0, n);
      const right = U.shuffle(pairs.map((p, i) => ({ v: p[1], i })));
      let sel = null, done = 0;
      const rv = v => q.textRight ? `<span class="g-t big">${e(v)}</span>` : `<span class="g-ic">${gi(v)}</span>`;
      api.area.innerHTML = `<p class="g-hint">Toque em um item da esquerda e depois no par da direita.</p><div class="match-cols"><div>${pairs.map((p, i) => `<button type="button" class="g-tile m-l" data-i="${i}"><span class="g-ic">${q.textRight ? gi(p[0], p[1]) : gi(p[0])}</span></button>`).join('')}</div><div>${right.map(r => `<button type="button" class="g-tile m-r" data-i="${r.i}">${rv(r.v)}</button>`).join('')}</div></div>`;
      U.$$('.m-l', api.area).forEach(b => b.onclick = () => { if (b.classList.contains('ok')) return; sel = b; U.$$('.m-l', api.area).forEach(x => x.classList.toggle('picked', x === b)); Audio.sfx('tap'); });
      U.$$('.m-r', api.area).forEach(b => b.onclick = () => {
        if (b.classList.contains('ok')) return;
        if (!sel) return U.toast('Primeiro toque em um item da esquerda.');
        if (sel.dataset.i === b.dataset.i) {
          const c = `hsl(${(done * 67) % 360} 70% 88%)`;
          [sel, b].forEach(x => { x.classList.add('ok'); x.classList.remove('picked'); x.style.background = c; });
          sel = null; done++; Audio.sfx('select');
          if (done === pairs.length) api.done('Todos os pares ligados!');
        } else { shake(b); api.miss('Esse não combina. Tente outro.'); }
      });
    },

    /* ---- Padrões / completar sequência de cores ---- */
    pattern(api) {
      const q = api.q;
      const pal = q.colors ? ['🔴', '🔵', '🟡', '🟢', '🟣'] : U.pick([['⭐', '🌙', '☀️', '☁️'], ['🍎', '🍌', '🍇', '🍊'], ['🐶', '🐱', '🐰', '🐸']]);
      const set = U.shuffle(pal);
      const units = small() ? [[0, 1]] : byDiff(q.diff, [[0, 1]], [[0, 0, 1], [0, 1, 2]], [[0, 1, 1, 2], [0, 1, 2, 3], [0, 0, 1, 2]]);
      const unit = U.pick(units).map(i => set[i]);
      const len = unit.length * 2 + Math.floor(Math.random() * unit.length);
      const seq = Array.from({ length: len }, (_, i) => unit[i % unit.length]);
      const answer = unit[len % unit.length];
      const opts = U.shuffle([...new Set([answer, ...U.shuffle(set.slice(0, 4))])].slice(0, small() ? 2 : 3));
      if (!opts.includes(answer)) opts[0] = answer;
      api.area.innerHTML = `<div class="pat-row">${seq.map(s => `<span>${s}</span>`).join('')}<span class="pat-q">?</span></div><div class="g-row">${U.shuffle(opts).map(v => `<button type="button" class="g-tile pat-opt" data-v="${v}"><span class="g-ic">${v}</span></button>`).join('')}</div>`;
      U.$$('.pat-opt', api.area).forEach(b => b.onclick = () => {
        if (b.dataset.v === answer) { U.$('.pat-q', api.area).textContent = answer; U.$('.pat-q', api.area).classList.add('ok'); api.done('Você descobriu o padrão!', answer); }
        else { shake(b); api.miss('Olhe o que se repete: qual vem depois?'); }
      });
    },

    /* ---- Trajeto (arrastar pelo caminho ou tocar nos pontos) ---- */
    path(api) {
      const q = api.q;
      const W = 340, H = 240;
      const width = small() ? 64 : byDiff(q.diff, 60, 48, 38);
      const pts = q.maze ? [[30, 200], [110, 200], [110, 60], [230, 60], [230, 190], [310, 190]]
        : q.curvy ? [[28, 120], [80, 50], [150, 70], [190, 170], [260, 190], [312, 110]]
          : [[30, 180], [120, 150], [200, 110], [312, 60]];
      const dense = []; for (let i = 0; i < pts.length - 1; i++) for (let t = 0; t < 1; t += 0.05) dense.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]); dense.push(pts[pts.length - 1]);
      const d = 'M' + pts.map(p => p.join(' ')).join(' L');
      const rocks = q.maze ? [[60, 110], [170, 130], [290, 120], [170, 220]] : [];
      let tapMode = false, idx = 0;
      const draw = () => {
        const way = dense.filter((_, i) => i % 6 === 0 && i > 0).concat([dense[dense.length - 1]]);
        api.area.innerHTML = `<div class="path-box"><svg viewBox="0 0 ${W} ${H}" class="path-svg" role="img" aria-label="Caminho">
          <path d="${d}" stroke="#dfe6fb" stroke-width="${width + 10}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${d}" stroke="#fff" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${d}" stroke="#b7c6f5" stroke-width="3" stroke-dasharray="6 9" fill="none" stroke-linecap="round"/>
          ${rocks.map(r => `<text x="${r[0]}" y="${r[1]}" font-size="30" text-anchor="middle">🪨</text>`).join('')}
          ${svgIcon(q.to, pts[pts.length - 1][0], pts[pts.length - 1][1], 44) || `<text x="${pts[pts.length - 1][0]}" y="${pts[pts.length - 1][1] + 12}" font-size="36" text-anchor="middle">${q.to}</text>`}
          ${tapMode ? way.map((p, i) => `<g class="wp ${i < idx ? 'ok' : ''}" data-i="${i}"><circle cx="${p[0]}" cy="${p[1]}" r="17"/><text x="${p[0]}" y="${p[1] + 6}" text-anchor="middle">${i + 1}</text></g>`).join('') : ''}
          ${svgIcon(q.from, pts[0][0], pts[0][1], 44, 'id="token"') || `<text id="token" x="${pts[0][0]}" y="${pts[0][1] + 12}" font-size="36" text-anchor="middle">${q.from}</text>`}</svg></div>
          <div class="g-actions"><button class="btn secondary small" id="mode">${tapMode ? 'Prefiro arrastar' : 'Prefiro tocar nos pontos'}</button></div>`;
        U.$('#mode', api.area).onclick = () => { tapMode = !tapMode; idx = 0; draw(); };
        const svg = U.$('.path-svg', api.area), tok = U.$('#token', api.area);
        // o marcador pode ser a imagem (svg) ou o emoji (text)
        const setTok = (x, y) => { if (tok.tagName.toLowerCase() === 'svg') { tok.setAttribute('x', x - 22); tok.setAttribute('y', y - 22); } else { tok.setAttribute('x', x); tok.setAttribute('y', y + 12); } };
        const toSvg = (cx, cy) => { const r = svg.getBoundingClientRect(); return [(cx - r.left) * W / r.width, (cy - r.top) * H / r.height]; };
        if (tapMode) {
          U.$$('.wp', api.area).forEach(g => g.addEventListener('click', () => {
            const i = +g.dataset.i;
            if (i !== idx) { api.miss('Toque no próximo número.'); return; }
            g.classList.add('ok'); idx++; Audio.sfx('tap');
            const p = way[i]; setTok(p[0], p[1]);
            if (idx === way.length) api.done('Chegou! Caminho completo.');
          }));
          return;
        }
        let best = 0, dragging = false, warned = false;
        const move = ev => {
          if (!dragging) return;
          const [x, y] = toSvg(ev.clientX, ev.clientY);
          // procura o ponto do caminho mais próximo à frente
          let bi = -1, bd = 1e9;
          for (let i = Math.max(0, best - 3); i < Math.min(dense.length, best + 8); i++) { const dd = Math.hypot(dense[i][0] - x, dense[i][1] - y); if (dd < bd) { bd = dd; bi = i; } }
          if (bd > width * 0.75) { if (!warned) { warned = true; api.miss('Fique dentro do caminho branco. Pode continuar de onde parou!'); } return; }
          if (bi > best) best = bi;
          setTok(dense[best][0], dense[best][1]);
          if (best >= dense.length - 2) { dragging = false; api.done('Chegou! Você seguiu o caminho.'); }
        };
        svg.addEventListener('pointerdown', ev => { const [x, y] = toSvg(ev.clientX, ev.clientY); if (Math.hypot(dense[best][0] - x, dense[best][1] - y) < 50) { dragging = true; svg.setPointerCapture(ev.pointerId); } });
        svg.addEventListener('pointermove', move);
        svg.addEventListener('pointerup', () => { dragging = false; warned = false; });
      };
      draw();
    },

    /* ---- Quebra-cabeça (toque em duas peças para trocar) ---- */
    puzzle(api) {
      const q = api.q;
      const n = small() ? 2 : byDiff(q.diff, 2, 3, 3);
      const kid = U.pick(Content.NPCS), src = Char3D.src(kid, 'alegria');
      let order; do { order = U.shuffle([...Array(n * n).keys()]); } while (order.every((v, i) => v === i));
      let sel = null;
      const draw = () => {
        api.area.innerHTML = `<div class="puz-wrap"><div class="puz" style="--n:${n}">${order.map((v, i) => `<button type="button" class="puz-p ${sel === i ? 'picked' : ''} ${v === i ? 'ok' : ''}" data-i="${i}" aria-label="Peça ${i + 1}" style="background-image:url('${src}');background-size:${n * 100}% ${n * 100}%;background-position:${(v % n) * 100 / (n - 1)}% ${Math.floor(v / n) * 100 / (n - 1)}%"></button>`).join('')}</div>
          <div class="puz-ref"><img src="${src}" alt="Modelo"><span>Modelo</span></div></div>`;
        U.$$('.puz-p', api.area).forEach(b => b.onclick = () => {
          const i = +b.dataset.i;
          if (sel === null) { sel = i; Audio.sfx('tap'); return draw(); }
          if (sel !== i) { [order[sel], order[i]] = [order[i], order[sel]]; Audio.sfx('select'); }
          sel = null; draw();
          if (order.every((v, k) => v === k)) api.done(`Quebra-cabeça montado! É ${Char3D.names(kid)}.`);
        });
      };
      draw();
    },

    /* ---- Bolhas: tocar com calma (sem tempo) ---- */
    bubbles(api) {
      const q = api.q;
      const n = small() ? 4 : byDiff(q.diff, 5, 7, 9);
      let left = n;
      api.area.innerHTML = `<div class="bub-box">${Array.from({ length: n }, (_, i) => `<button type="button" class="bub" aria-label="Bolha ${i + 1}" style="left:${8 + Math.random() * 74}%;top:${8 + Math.random() * 68}%;--d:${6 + Math.random() * 5}s;--s:${byDiff(q.diff, 76, 62, 50)}px;--h:${Math.floor(Math.random() * 360)}"></button>`).join('')}</div><p class="g-hint" id="bl">Faltam ${n}</p>`;
      U.$$('.bub', api.area).forEach(b => b.onclick = () => {
        b.classList.add('pop'); b.disabled = true; Audio.tone('pop'); left--;
        U.$('#bl', api.area).textContent = left ? `Faltam ${left}` : 'Todas!';
        setTimeout(() => b.remove(), 300);
        if (!left) api.done('Você tocou em todas as bolhas!');
      });
    },

    /* ---- Identificar sons ---- */
    sound(api) {
      const q = api.q;
      const ch = U.shuffle(q.choices.filter(c => c[0] !== q.sound)).slice(0, small() ? 1 : byDiff(q.diff, 1, 2, 3)).concat([q.choices.find(c => c[0] === q.sound)]);
      api.area.innerHTML = `<div class="g-actions"><button class="btn big" id="play">${Icons.get('sound')} Ouvir o som</button></div><p class="g-hint">O som é suave. Ajuste o volume em Configurações.</p><div class="g-grid">${U.shuffle(ch).map(c => tile(c[1], c[2], 'snd', `data-v="${c[0]}"`)).join('')}</div>`;
      const play = () => Audio.tone(q.sound);
      U.$('#play', api.area).onclick = play; setTimeout(play, 700);
      U.$$('.snd', api.area).forEach(b => b.onclick = () => {
        if (b.dataset.v === q.sound) { b.classList.add('on'); api.done(`Isso! Era o som de ${b.textContent.trim().toLowerCase()}.`, b.textContent.trim()); }
        else { shake(b); api.miss('Ouça mais uma vez com atenção.'); play(); }
      });
    },

    /* ---- Emoção pela voz ---- */
    voice(api) {
      const q = api.q;
      const STYLE = { alegria: { pitch: 1.35, rate: 1.12 }, tristeza: { pitch: .78, rate: .76 }, raiva: { pitch: .9, rate: 1.22 }, medo: { pitch: 1.3, rate: 1.28 }, surpresa: { pitch: 1.5, rate: 1.02 }, calma: { pitch: .95, rate: .8 } };
      const pool = Content.EMOTIONS.filter(x => Char3D.has(x.id) && STYLE[x.id] && x.id !== q.emotion);
      const set = U.shuffle(U.shuffle(pool).slice(0, small() ? 1 : byDiff(q.diff, 1, 2, 3)).concat([Content.emo(q.emotion)]));
      const kid = U.pick(Content.NPCS);
      api.area.innerHTML = `<div class="voice-box"><button class="btn big" id="play">${Icons.get('sound')} Ouvir a voz</button><p class="voice-phrase">“${e(q.phrase)}”</p></div><div class="g-grid">${set.map(x => `<button type="button" class="g-tile vo" data-v="${x.id}">${Char3D.html(kid, x.id, { mode: 'head', static: true, sound: false })}<span class="g-t">${e(x.label)}</span></button>`).join('')}</div>`;
      const play = () => { if ('speechSynthesis' in window) Voice.speakStyled(q.phrase, STYLE[q.emotion]); else U.toast('Este aparelho não tem voz disponível. Leia a frase.'); };
      U.$('#play', api.area).onclick = play; setTimeout(play, 600);
      U.$$('.vo', api.area).forEach(b => b.onclick = () => {
        const em = Content.emo(q.emotion);
        if (b.dataset.v === q.emotion) { b.classList.add('on'); api.done(`Isso! A voz mostrava ${em.label.toLowerCase()}. ${em.desc}`, em.label); }
        else { shake(b); api.miss('Ouça de novo: a voz está rápida ou devagar? Alta ou baixa?'); }
      });
    },

    /* ---- Texturas (representação visual) ---- */
    texture(api) {
      const q = api.q;
      const T = {
        macio: { name: 'Macio', svg: '<rect width="100" height="100" fill="#fbe6f1"/>' + Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 37) % 100}" cy="${(i * 53) % 100}" r="16" fill="#fff" opacity=".85"/>`).join('') },
        aspero: { name: 'Áspero', svg: '<rect width="100" height="100" fill="#c9a26b"/>' + Array.from({ length: 160 }, (_, i) => `<circle cx="${(i * 71) % 100}" cy="${(i * 29 + i * i) % 100}" r="${1 + (i % 3) * .6}" fill="${i % 2 ? '#8a6638' : '#e8cf9e'}"/>`).join('') },
        liso: { name: 'Liso', svg: '<defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f4ff"/><stop offset="1" stop-color="#9fc7ef"/></linearGradient></defs><rect width="100" height="100" fill="url(#lg)"/><path d="M10 25 L40 10" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>' },
        espinhoso: { name: 'Espinhoso', svg: '<rect width="100" height="100" fill="#7cc576"/>' + Array.from({ length: 25 }, (_, i) => { const x = (i % 5) * 20 + 10, y = Math.floor(i / 5) * 20 + 12; return `<path d="M${x - 5} ${y + 5} L${x} ${y - 8} L${x + 5} ${y + 5}" fill="#2f6b2a"/>`; }).join('') }
      };
      const keys = U.shuffle(Object.keys(T).filter(k => k !== q.target)).slice(0, small() ? 1 : byDiff(q.diff, 1, 2, 3)).concat([q.target]);
      api.area.innerHTML = `<div class="g-grid tex">${U.shuffle(keys).map(k => `<button type="button" class="g-tile tx" data-v="${k}" aria-label="Textura ${T[k].name}"><svg viewBox="0 0 100 100" class="tex-svg">${T[k].svg}</svg><span class="g-t tx-l">${T[k].name}</span></button>`).join('')}</div>`;
      U.$$('.tx', api.area).forEach(b => b.onclick = () => {
        api.area.classList.add('show-labels');
        if (b.dataset.v === q.target) { b.classList.add('on'); api.done(`Isso! Parece ${T[q.target].name.toLowerCase()}.`, T[q.target].name); }
        else { shake(b); api.miss(`Essa parece ${T[b.dataset.v].name.toLowerCase()}. Tente outra.`); }
      });
    }
  };

  /** Arrastar com o dedo ou mouse (o toque simples continua funcionando). */
  function dragify(el, onDrop) {
    let sx, sy, moved = false, ghost = null;
    el.addEventListener('pointerdown', ev => { sx = ev.clientX; sy = ev.clientY; moved = false; el.setPointerCapture(ev.pointerId); });
    el.addEventListener('pointermove', ev => {
      if (sx == null) return;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 10) return;
      moved = true; el.classList.add('dragging');
      el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    });
    el.addEventListener('pointerup', ev => {
      if (sx == null) return; sx = null;
      if (!moved) return;
      el.classList.remove('dragging'); el.style.transform = '';
      el.style.pointerEvents = 'none'; const x = ev.clientX, y = ev.clientY;
      requestAnimationFrame(() => { el.style.pointerEvents = ''; onDrop(x, y); });
      ev.preventDefault();
      el.addEventListener('click', stop, { capture: true, once: true });
    });
    function stop(e2) { e2.stopPropagation(); e2.preventDefault(); }
  }

  return { render, handles: q => !!(q && q.game), current: () => curApi };
})();

;
/* ===== js/conteudo/stories.js ===== */
/* =========================================================
   stories.js — HISTÓRIAS E MOMENTOS (histórias sociais interativas)
   Estrutura de cada história:
   1 personagem e cenário · 2 situação · 3 reação · 4 pergunta ·
   5 escolhas · 6 desenvolvimento conforme a escolha ·
   7 explicação simples · 8 atividade de compreensão.
   Adaptação: 1–3 anos (curta, 2 escolhas), 4–6 (2–3 escolhas),
   7–11 (todas as escolhas + outras possibilidades),
   12–17 (histórias próprias, situações realistas).
   ========================================================= */
'use strict';

const Stories = (() => {
  const e = U.esc;
  const C = (t, i, good, emo, out) => ({ t, i, good: !!good, emo, out });

  /* ---------- Crianças (1 a 11 anos) ---------- */
  const KIDS = [
    { id: 'h-escola', title: 'Meu primeiro dia na escola', kid: 'teo', place: 'escola', cover: 'surpresa',
      intro: 'Este é o Téo. Hoje é o primeiro dia dele na escola nova.', situation: 'A sala é grande, tem muitas crianças que ele não conhece e a professora está chamando todo mundo para a roda.', reaction: { emo: 'medo', t: 'O Téo sentiu um friozinho na barriga. Tudo é novo!' },
      question: 'O que o Téo pode fazer?', choices: [C('Contar para a professora que está nervoso', '🧑‍🏫', true, 'calma', 'A professora sorriu e mostrou onde ele podia sentar. O Téo ficou mais tranquilo.'), C('Respirar fundo e sentar na roda', '🌬️', true, 'calma', 'Respirando devagar, o corpo do Téo se acalmou e ele conseguiu sentar na roda.'), C('Esconder embaixo da mesa', '🙈', false, 'tristeza', 'Escondido, o Téo continuou com medo e perdeu a roda. Depois, a professora veio ajudar.')],
      explain: 'Em lugares novos, é comum sentir medo. Contar para um adulto ou respirar devagar ajuda.', check: { q: 'Quando estamos em um lugar novo e sentimos medo, o que ajuda?', options: [{ t: 'Contar para um adulto', i: '🧑', ok: true }, { t: 'Ficar {sozinho|sozinha} escondido', i: '🙈' }] } },
    { id: 'h-amigos', title: 'Conhecendo novos amigos', kid: 'bia', place: 'parque', cover: 'alegria',
      intro: 'A Bia foi ao parque com a família.', situation: 'Ela viu uma menina brincando sozinha de construir castelo de areia.', reaction: { emo: 'alegria', t: 'A Bia ficou animada. Ela adora castelos!' },
      question: 'Como a Bia pode fazer uma amiga nova?', choices: [C('Dizer "Oi! Posso brincar com você?"', '👋', true, 'alegria', 'A menina disse "Pode!" e as duas fizeram um castelo enorme.'), C('Levar um balde para ajudar', '🪣', true, 'alegria', 'A menina gostou da ajuda e elas brincaram juntas.'), C('Pegar a pá da menina sem pedir', '✋', false, 'raiva', 'A menina ficou chateada. A Bia devolveu a pá e pediu desculpa.')],
      explain: 'Cumprimentar e perguntar se pode brincar é um jeito gentil de começar uma amizade.', check: { q: 'Para brincar com alguém novo, eu posso...', options: [{ t: 'Perguntar se posso brincar', i: '🙋', ok: true }, { t: 'Pegar o brinquedo sem pedir', i: '✋' }] } },
    { id: 'h-entender', title: 'Quando alguém não entende o que eu quero', kid: 'caio', place: 'casa', cover: 'raiva',
      intro: 'O Lucas está em casa com a vovó.', situation: 'Ele quer o suco de uva, mas a vovó trouxe leite.', reaction: { emo: 'raiva', t: 'O Lucas ficou frustrado. A vovó não entendeu!' },
      question: 'O que o Lucas pode fazer?', choices: [C('Apontar para o suco na geladeira', '👉', true, 'alegria', 'A vovó entendeu na hora e serviu o suco.'), C('Mostrar a figura do suco na prancha', '🃏', true, 'alegria', 'Com a figura, ficou fácil! A vovó trouxe o suco.'), C('Jogar o copo no chão', '💥', false, 'tristeza', 'O leite derramou e a vovó ainda não sabia o que ele queria.')],
      explain: 'Quando não nos entendem, podemos mostrar de outro jeito: apontar, usar figuras ou falar de novo.', check: { q: 'Se não me entenderem, eu posso...', options: [{ t: 'Mostrar de outro jeito', i: '👉', ok: true }, { t: 'Desistir e jogar coisas', i: '💥' }] } },
    { id: 'h-esperar', title: 'Quando preciso esperar', kid: 'jessye', place: 'supermercado', cover: 'tristeza',
      intro: 'A Jessye foi ao mercado com o papai.', situation: 'A fila do caixa está bem grande e ela quer ir embora logo.', reaction: { emo: 'tristeza', t: 'A Jessye ficou impaciente e cansada.' },
      question: 'O que pode ajudar a Jessye a esperar?', choices: [C('Contar as frutas do carrinho', '🍎', true, 'calma', 'Contando as frutas, o tempo passou mais rápido!'), C('Ouvir uma música baixinho', '🎧', true, 'calma', 'A música ajudou a Jessye a ficar tranquila.'), C('Sair correndo pelo mercado', '🏃', false, 'medo', 'A Jessye se afastou e ficou assustada. O papai a encontrou e combinaram ficar juntos.')],
      explain: 'Esperar pode ser difícil. Ter algo para fazer enquanto espera ajuda muito.', check: { q: 'Para esperar na fila, posso...', options: [{ t: 'Contar ou ouvir música', i: '🎧', ok: true }, { t: 'Sair correndo', i: '🏃' }] } },
    { id: 'h-inesperado', title: 'Quando acontece algo inesperado', kid: 'lia', place: 'escola', cover: 'surpresa',
      intro: 'A Lia adora a aula de educação física.', situation: 'Mas hoje choveu e a professora avisou que a aula vai ser na sala.', reaction: { emo: 'surpresa', t: 'A Lia levou um susto. Não era o combinado!' },
      question: 'O que a Lia pode fazer?', choices: [C('Perguntar o que vai acontecer agora', '❓', true, 'calma', 'A professora explicou o novo plano e a Lia se sentiu melhor.'), C('Respirar e lembrar que amanhã pode ter aula lá fora', '🌈', true, 'calma', 'Pensar no amanhã ajudou a Lia a aceitar a mudança.'), C('Gritar que não vai participar', '😫', false, 'raiva', 'A Lia ficou mais nervosa. Depois, com calma, conversou com a professora.')],
      explain: 'Mudanças de plano acontecem. Perguntar o que vem depois ajuda a se organizar.', check: { q: 'Quando o plano muda, ajuda...', options: [{ t: 'Perguntar o que vai acontecer', i: '❓', ok: true }, { t: 'Gritar', i: '😫' }] } },
    { id: 'h-brincadeira', title: 'Quando quero participar de uma brincadeira', kid: 'caio', place: 'parque', cover: 'alegria',
      intro: 'O Lucas está no recreio.', situation: 'Um grupo está brincando de pega-pega e ele quer brincar também.', reaction: { emo: 'surpresa', t: 'O Lucas ficou com vontade, mas não sabe como entrar.' },
      question: 'Como o Lucas pode entrar na brincadeira?', choices: [C('Perguntar: "Posso brincar?"', '🙋', true, 'alegria', 'O grupo disse "Claro!" e o Lucas virou o pegador.'), C('Esperar o fim da rodada e pedir', '⏸️', true, 'alegria', 'Na rodada seguinte, o Lucas já estava brincando.'), C('Empurrar alguém para entrar', '🤚', false, 'tristeza', 'Um colega caiu e o grupo parou. O Lucas pediu desculpa.')],
      explain: 'Perguntar se pode participar é um jeito simples e gentil de entrar no grupo.', check: { q: 'Para entrar na brincadeira, eu...', options: [{ t: 'Pergunto se posso brincar', i: '🙋', ok: true }, { t: 'Empurro alguém', i: '🤚' }] } },
    { id: 'h-frustrado', title: 'Quando fico {frustrado|frustrada}', kid: 'teo', place: 'casa', cover: 'raiva',
      intro: 'O Téo está montando uma torre de blocos.', situation: 'A torre caiu pela terceira vez!', reaction: { emo: 'raiva', t: 'O Téo ficou muito frustrado.' },
      question: 'O que o Téo pode fazer?', choices: [C('Fazer uma pausa e tentar de novo depois', '⏸️', true, 'calma', 'Depois da pausa, o Téo montou a torre com mais calma e conseguiu!'), C('Pedir ajuda para alguém', '🤝', true, 'alegria', 'A mamãe mostrou um truque: blocos grandes embaixo. Deu certo!'), C('Chutar os blocos', '🦶', false, 'tristeza', 'Os blocos se espalharam e um quebrou. O Téo ficou triste.')],
      explain: 'Frustração acontece quando algo não dá certo. Pausar ou pedir ajuda faz a gente tentar de novo.', check: { q: 'Quando estou {frustrado|frustrada}, posso...', options: [{ t: 'Fazer uma pausa', i: '⏸️', ok: true }, { t: 'Quebrar as coisas', i: '💥' }] } },
    { id: 'h-ajuda', title: 'Quando preciso pedir ajuda', kid: 'bia', place: 'escola', cover: 'tristeza',
      intro: 'A Bia está fazendo a tarefa na escola.', situation: 'Ela não consegue abrir a tampa da cola.', reaction: { emo: 'tristeza', t: 'A Bia ficou chateada. Já tentou muitas vezes.' },
      question: 'O que a Bia pode fazer?', choices: [C('Levantar a mão e pedir ajuda', '✋', true, 'alegria', 'A professora abriu a cola e a Bia terminou o trabalho.'), C('Pedir para um colega ajudar', '🧒', true, 'alegria', 'O colega ajudou e os dois ficaram felizes.'), C('Desistir da tarefa', '😞', false, 'tristeza', 'A Bia ficou sem terminar. Depois aprendeu que pode pedir ajuda.')],
      explain: 'Pedir ajuda é corajoso! Todo mundo precisa de ajuda às vezes.', check: { q: 'Quando não consigo fazer algo, posso...', options: [{ t: 'Pedir ajuda', i: '🤝', ok: true }, { t: 'Desistir sempre', i: '😞' }] } },
    { id: 'h-espaco', title: 'Quando alguém invade meu espaço', kid: 'jessye', place: 'escola', cover: 'raiva',
      intro: 'A Jessye está sentada lendo um livro.', situation: 'Um colega senta muito perto e encosta nela o tempo todo.', reaction: { emo: 'raiva', t: 'A Jessye ficou incomodada. Ela gosta de ter espaço.' },
      question: 'O que a Jessye pode fazer?', choices: [C('Dizer: "Pode chegar um pouco para lá?"', '🗣️', true, 'calma', 'O colega se afastou um pouco e os dois continuaram lendo.'), C('Mudar de lugar', '🪑', true, 'calma', 'Num lugar mais tranquilo, a Jessye continuou a leitura.'), C('Empurrar o colega', '🤚', false, 'tristeza', 'O colega se assustou. Falar teria resolvido sem machucar.')],
      explain: 'Cada pessoa tem seu espaço. Podemos pedir espaço com palavras ou mudar de lugar.', check: { q: 'Quando alguém chega perto demais, posso...', options: [{ t: 'Pedir espaço com palavras', i: '🗣️', ok: true }, { t: 'Empurrar', i: '🤚' }] } },
    { id: 'h-nao', title: 'Quando preciso dizer não', kid: 'lia', place: 'festa', cover: 'calma',
      intro: 'A Lia está numa festa de aniversário.', situation: 'Oferecem para ela um doce que ela não gosta.', reaction: { emo: 'nojo', t: 'A Lia fez uma careta. Ela não quer!' },
      question: 'O que a Lia pode fazer?', choices: [C('Dizer "Não, obrigada"', '🙅', true, 'calma', 'A pessoa respeitou e ofereceu outra coisa.'), C('Balançar a cabeça e sorrir', '🙂', true, 'calma', 'Sem palavras, a Lia também conseguiu dizer não.'), C('Comer mesmo sem querer', '😖', false, 'tristeza', 'A Lia ficou com o gosto ruim na boca. Ela pode dizer não da próxima vez.')],
      explain: 'Podemos dizer não com educação. Nosso "não" merece respeito.', check: { q: 'Quando não quero algo, posso...', options: [{ t: 'Dizer "não, {obrigado|obrigada}"', i: '🙅', ok: true }, { t: 'Aceitar sem querer', i: '😖' }] } }
  ];

  /* ---------- Adolescentes (12 a 17 anos) ---------- */
  const TEENS = [
    { id: 't-curso', title: 'Primeiro dia na escola nova', kid: 'teo', place: 'escola', cover: 'surpresa',
      intro: 'O Téo mudou de escola no meio do ano.', situation: 'No intervalo, todo mundo já tem seu grupo e ele não conhece ninguém.', reaction: { emo: 'medo', t: 'Ele sente ansiedade e não sabe onde ficar.' },
      question: 'O que ele pode fazer?', choices: [C('Puxar assunto com alguém sobre algo em comum', '💬', true, 'alegria', 'Um colega também curte o mesmo jogo. A conversa fluiu.'), C('Procurar um clube ou atividade da escola', '🎸', true, 'calma', 'No clube de música, ele encontrou pessoas com interesses parecidos.'), C('Ficar no celular e não falar com ninguém', '📱', false, 'tristeza', 'O intervalo passou e ele continuou se sentindo sozinho.')],
      explain: 'Fazer amizades leva tempo. Interesses em comum e atividades em grupo facilitam.', check: { q: 'Uma estratégia para se enturmar é...', options: [{ t: 'Buscar interesses em comum', i: '🤝', ok: true }, { t: 'Evitar qualquer contato', i: '🚫' }] } },
    { id: 't-grupo', title: 'Conflito no grupo da turma', kid: 'bia', place: 'casa', cover: 'raiva',
      intro: 'A Bia participa do grupo de mensagens da turma.', situation: 'Alguém mandou um comentário irônico sobre o trabalho dela e outros mandaram risadas.', reaction: { emo: 'raiva', t: 'Ela ficou magoada e com raiva.' },
      question: 'Como a Bia pode agir?', choices: [C('Esperar se acalmar antes de responder', '⏳', true, 'calma', 'Com calma, ela escreveu uma resposta clara e respeitosa.'), C('Conversar com a pessoa em particular', '💬', true, 'calma', 'Em particular, a colega pediu desculpas. Foi uma brincadeira mal pensada.'), C('Responder com ofensas na hora', '🔥', false, 'raiva', 'A discussão cresceu e várias pessoas ficaram chateadas.')],
      explain: 'Em conflitos online, pausar antes de responder e conversar em particular evita que o problema aumente.', check: { q: 'Antes de responder algo que me irritou, é útil...', options: [{ t: 'Pausar e me acalmar', i: '⏳', ok: true }, { t: 'Responder na hora com raiva', i: '🔥' }] } },
    { id: 't-privacidade', title: 'Pedem para ver minhas fotos', kid: 'jessye', place: 'casa', cover: 'medo',
      intro: 'A Jessye conheceu uma pessoa num jogo online.', situation: 'Depois de alguns dias, a pessoa pede fotos e o endereço dela.', reaction: { emo: 'medo', t: 'A Jessye ficou desconfortável e insegura.' },
      question: 'O que ela pode fazer?', choices: [C('Não enviar e bloquear a pessoa', '🚫', true, 'calma', 'Ela bloqueou e se sentiu mais segura.'), C('Contar para um adulto de confiança', '🧑', true, 'calma', 'O adulto ajudou a denunciar o perfil na plataforma.'), C('Enviar para não parecer chata', '📤', false, 'medo', 'Informações pessoais podem ser usadas de forma perigosa. Sempre dá para voltar atrás e pedir ajuda.')],
      explain: 'Fotos, endereço e dados pessoais são privados. Ninguém tem o direito de pressionar você. Pedir ajuda é sempre possível.', check: { q: 'Se alguém online pede fotos ou endereço, eu...', options: [{ t: 'Não envio e conto para alguém de confiança', i: '🛡️', ok: true }, { t: 'Envio para agradar', i: '📤' }] } },
    { id: 't-trabalho', title: 'Divisão de tarefas no trabalho em grupo', kid: 'caio', place: 'escola', cover: 'tristeza',
      intro: 'O Lucas está num trabalho em grupo.', situation: 'Dois colegas não fazem a parte deles e a entrega é amanhã.', reaction: { emo: 'raiva', t: 'Ele está sobrecarregado de tarefas e chateado.' },
      question: 'Como o Lucas pode se comunicar de forma assertiva?', choices: [C('Dizer com clareza o que precisa de cada um e até quando', '📋', true, 'calma', 'Com tarefas e prazos claros, os colegas fizeram suas partes.'), C('Conversar com o professor se não resolver', '🧑‍🏫', true, 'calma', 'O professor ajudou a reorganizar o grupo.'), C('Fazer tudo sozinho e não falar nada', '😓', false, 'tristeza', 'O Lucas terminou exausto e frustrado.')],
      explain: 'Ser assertivo é dizer o que você pensa e precisa com clareza e respeito.', check: { q: 'Comunicação assertiva é...', options: [{ t: 'Falar com clareza e respeito', i: '🗣️', ok: true }, { t: 'Ficar quieto e aguentar tudo', i: '🤐' }] } },
    { id: 't-entrevista', title: 'Minha primeira entrevista de estágio', kid: 'lia', place: 'estudio', cover: 'calma',
      intro: 'A Lia tem uma entrevista de estágio amanhã.', situation: 'Ela está nervosa e com medo de não saber responder.', reaction: { emo: 'medo', t: 'O coração dela acelera só de pensar.' },
      question: 'O que pode ajudar a Lia?', choices: [C('Treinar respostas com alguém', '🗣️', true, 'calma', 'Treinar deixou a Lia mais segura para falar.'), C('Separar a roupa e o caminho no dia anterior', '🗺️', true, 'calma', 'Com tudo organizado, a manhã foi mais tranquila.'), C('Não ir para evitar o nervosismo', '🚪', false, 'tristeza', 'Evitar trouxe alívio na hora, mas a Lia perdeu a oportunidade.')],
      explain: 'Preparar-se antes diminui o nervosismo. Também é possível pedir adaptações, como receber as perguntas por escrito.', check: { q: 'Para uma entrevista, ajuda...', options: [{ t: 'Me preparar e treinar', i: '📝', ok: true }, { t: 'Faltar sem avisar', i: '🚪' }] } },
    { id: 't-consentimento', title: 'Espaço pessoal e consentimento', kid: 'teo', place: 'festa', cover: 'calma',
      intro: 'O Téo está numa festa da turma.', situation: 'Uma colega o abraça e ele não gosta de contato físico sem aviso.', reaction: { emo: 'surpresa', t: 'Ele ficou desconfortável.' },
      question: 'Como ele pode lidar?', choices: [C('Dizer com calma: "Prefiro um aperto de mão"', '🤝', true, 'calma', 'A colega entendeu e respeitou o jeito dele.'), C('Se afastar um pouco e mudar de assunto', '↔️', true, 'calma', 'Ele recuperou o espaço sem conflito.'), C('Aguentar calado sempre', '😣', false, 'tristeza', 'Ele continuou desconfortável. Seus limites também importam.')],
      explain: 'Consentimento vale para todos: você pode dizer não ao contato físico e deve respeitar o não dos outros.', check: { q: 'Sobre contato físico, é correto dizer que...', options: [{ t: 'Cada pessoa pode dizer não', i: '✋', ok: true }, { t: 'Quem é amigo pode tocar sempre', i: '🫂' }] } },
    { id: 't-mudanca', title: 'Quando o plano muda de última hora', kid: 'bia', place: 'transporte', cover: 'surpresa',
      intro: 'A Bia ia de ônibus para o curso.', situation: 'O ônibus de sempre não passou e o aplicativo mostra outra rota.', reaction: { emo: 'medo', t: 'Ela ficou ansiosa com a mudança.' },
      question: 'O que ela pode fazer?', choices: [C('Avisar o curso e conferir a nova rota com calma', '📱', true, 'calma', 'Avisando que ia atrasar, a Bia reduziu a pressão e chegou bem.'), C('Ligar para alguém de confiança e decidir junto', '📞', true, 'calma', 'Conversar ajudou a escolher a melhor opção.'), C('Voltar para casa sem avisar ninguém', '🏠', false, 'tristeza', 'Ela perdeu a aula e ficou preocupada depois.')],
      explain: 'Ter um plano B e avisar as pessoas ajuda a lidar com imprevistos.', check: { q: 'Diante de um imprevisto, ajuda...', options: [{ t: 'Avisar e buscar um plano B', i: '🔀', ok: true }, { t: 'Sumir sem avisar', i: '👻' }] } },
    { id: 't-professor', title: 'Pedir ajuda ao professor', kid: 'caio', place: 'escola', cover: 'tristeza',
      intro: 'O Lucas não entendeu a matéria de matemática.', situation: 'A prova é na semana que vem e ele tem vergonha de perguntar.', reaction: { emo: 'tristeza', t: 'Ele se sente inseguro.' },
      question: 'O que o Lucas pode fazer?', choices: [C('Mandar uma mensagem ou falar com o professor no fim da aula', '✉️', true, 'alegria', 'O professor explicou de novo e indicou exercícios.'), C('Estudar com um colega', '👥', true, 'alegria', 'Explicando um para o outro, os dois aprenderam.'), C('Fingir que entendeu', '🙃', false, 'tristeza', 'A dúvida continuou e a prova ficou mais difícil.')],
      explain: 'Pedir ajuda é uma habilidade importante na escola e no trabalho.', check: { q: 'Quando não entendo algo, posso...', options: [{ t: 'Perguntar ao professor', i: '🙋', ok: true }, { t: 'Fingir que entendi', i: '🙃' }] } }
  ];

  const listFor = p => (Personal.storyBand(p.age || 6) === 'd' ? TEENS : KIDS);
  const firstSentence = t => (t.match(/^[^.!?]+[.!?]/) || [t])[0];

  /* ---------- Lista ---------- */
  function list(root) {
    const p = App.profile, done = p.storiesDone || [];
    const items = listFor(p);
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--at:#efe4fb"><span class="ph-art"><img class="kid" src="${Char3D.src('jessye', 'alegria')}" alt=""></span><div><h2 class="screen-title">Histórias e Momentos</h2><p class="screen-sub">Escolha uma história. Você decide o que acontece.</p></div></div>
      <div class="story-grid" id="sg"></div></section>`;
    const g = U.$('#sg', root);
    items.forEach((s, i) => {
      const b = U.el(`<button class="story-card" style="--i:${i}"><span class="sc-img"><img src="${Char3D.src(s.kid, s.cover)}" alt=""></span><span class="sc-body"><b>${e(s.title)}</b><span>${e(Char3D.names(s.kid))}</span></span>${done.includes(s.id) ? '<span class="sc-done" aria-label="Concluída">✓</span>' : ''}</button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('story', { id: s.id }); };
      g.appendChild(b);
    });
    Narrator.say(['Histórias e momentos. Escolha uma história.']);
  }

  /* ---------- Reprodução da história ---------- */
  function play(root, params) {
    const p = App.profile, band = Personal.storyBand(p.age || 6);
    const s = KIDS.concat(TEENS).find(x => x.id === params.id);
    if (!s) return App.back();
    const nChoices = band === 'a' ? 2 : band === 'b' ? Math.min(3, s.choices.length) : s.choices.length;
    const good = s.choices.filter(c => c.good), other = s.choices.filter(c => !c.good);
    const choices = U.shuffle(band === 'a' ? [good[0], other[0]] : good.slice(0, nChoices - 1).concat(other.slice(0, 1)));
    const start = Date.now();
    const name = Char3D.names(s.kid);
    const short = band === 'a';
    let chosen = null;
    const steps = [
      { emo: 'alegria', text: short ? firstSentence(s.intro) : s.intro, tag: 'Começo' },
      { emo: s.reaction.emo === 'nojo' ? 'nojo' : 'surpresa', text: short ? firstSentence(s.situation) : s.situation, tag: 'O que aconteceu' },
      ...(short ? [] : [{ emo: s.reaction.emo, text: s.reaction.t, tag: `Como ${name} se sentiu` }]),
      { ask: true }
    ];
    let i = 0;
    const storyText = [s.title].concat(steps.map(x => (x && (x.text || x.t)) || (typeof x === 'string' ? x : ''))).join(' ');
    const head = () => ActKit.head(s.title, { dotsHtml: ActKit.dots(steps.length + 2, i) });
    const stage = emo => `<div class="story-scene">${Scenery.svg(s.place, null, { text: storyText, setting: s.setting })}<div class="story-char">${Char3D.html(s.kid, emo, { sound: false, label: name })}</div></div>`;
    const panel = (emo, text, tag, extra = '') => `<section class="screen story-play">${head()}
      ${ActKit.body(stage(emo), `<div class="story-text card"><span class="st-tag">${e(tag)}</span><p>${e(text)}</p>${extra}</div>`)}</section>`;
    /** pergunta + alternativas no padrão global (ActKit) */
    const askPanel = (emo, question, tag, list, extra = '') => `<section class="screen story-play">${head()}
      ${ActKit.body(stage(emo), `${ActKit.prompt(question, { tag, whole: true })}
      ${ActKit.options(list.map((c, k) => ActKit.option({ data: { k }, icon: c.i, text: c.t })).join(''), { cls: list.length === 2 ? 'two' : '' })}${extra}`)}</section>`;
    const bindSpeak = text => { const b = U.$('#prompt .speak', root); if (b) b.onclick = () => Narrator.say([text], { force: true }); };
    const next = () => { i++; show(); };
    function show() {
      const st = steps[i];
      if (st && !st.ask) {
        root.innerHTML = panel(st.emo, st.text, st.tag, `<div class="f-actions"><button class="btn" id="go">Continuar ${Icons.get('arrow')}</button></div>`);
        U.$('#go', root).onclick = () => { Audio.sfx('tap'); next(); };
        Narrator.say([st.text]);
        return;
      }
      if (st && st.ask) {
        root.innerHTML = askPanel(s.reaction.emo, s.question, 'Sua vez de escolher', choices);
        bindSpeak(s.question + ' ' + choices.map(c => c.t).join('. '));
        U.$$('.option', root).forEach(b => b.onclick = () => { chosen = choices[+b.dataset.k]; Audio.sfx(chosen.good ? 'expected' : 'other'); Engine.logEvent(p.id, { module: 11, activityId: 'historia-' + s.id, questionId: s.id, skill: 'História social', type: 'question', prompt: s.question, choice: chosen.t, expected: chosen.good }); outcome(); });
        Narrator.say([s.question, choices.map(c => c.t).join('. ')]);
      }
    }
    function outcome() {
      const others = band === 'c' || band === 'd' ? s.choices.filter(c => c !== chosen) : [];
      root.innerHTML = panel(chosen.emo, chosen.out, 'O que aconteceu depois', `
        <div class="note story-explain">${Icons.get('bulb')} ${e(s.explain)}</div>
        ${others.length ? `<details class="others"><summary>Outras possibilidades</summary><ul class="list-clean">${others.map(c => `<li><b>${c.i} ${e(c.t)}:</b> ${e(c.out)}</li>`).join('')}</ul></details>` : ''}
        <div class="f-actions"><button class="btn secondary" id="retry">${Icons.get('replay')} Escolher de novo</button><button class="btn" id="go">Continuar ${Icons.get('arrow')}</button></div>`);
      U.$('#retry', root).onclick = () => { i = steps.length - 1; show(); };
      U.$('#go', root).onclick = check;
      Narrator.say([chosen.out, s.explain]);
    }
    function check() {
      i = steps.length;
      const opts = U.shuffle(s.check.options.slice(0, short ? 2 : 3));
      root.innerHTML = askPanel('calma', s.check.q, 'Para pensar', opts, '<div id="fb"></div>');
      bindSpeak(s.check.q + ' ' + opts.map(c => c.t).join('. '));
      let first = true;
      U.$$('.option', root).forEach(b => b.onclick = async () => {
        const c = opts[+b.dataset.k];
        Engine.logEvent(p.id, { module: 11, activityId: 'historia-' + s.id, questionId: s.id + '-compreensao', skill: 'Compreensão da história', type: 'question', prompt: s.check.q, choice: c.t, expected: !!c.ok, attempt: first ? 1 : 2, firstTry: first });
        if (!c.ok) { first = false; b.classList.add('chosen-other'); b.disabled = true; Audio.sfx('other'); Narrator.say(['Vamos pensar juntos. Tente a outra opção.']); return; }
        b.classList.add('chosen-expected'); U.$$('.option', root).forEach(x => x.disabled = true);
        p.storiesDone = Array.from(new Set((p.storiesDone || []).concat(s.id)));
        const res = await Engine.award(p, { moduleId: 11, activityId: 'historia-' + s.id, stars: first ? 3 : 2, xp: 15, start, questions: 2, firstTry: first ? 1 : 0 });
        App.updateTopbar();
        App.go('reward', { result: Object.assign({ rate: first ? 1 : .5, answered: 2, adaptMsg: null, moduleId: 11 }, res), module: 11, again: 'story', againParams: { id: s.id } }, { replace: true });
      });
      Narrator.say([s.check.q]);
    }
    show();
  }

  return { list, play, KIDS, TEENS, listFor };
})();

;
/* ===== js/conteudo/situations.js ===== */
/* =========================================================
   situations.js — VIVENDO SITUAÇÕES (simulador de momentos reais)
   Cenário + personagens + diálogo → escolha → consequência
   (troca de expressão do personagem), explicação acessível,
   outras possibilidades e "tentar de novo". Sem punição.
   ========================================================= */
'use strict';

const Situations = (() => {
  const e = U.esc;
  const L = (who, t) => ({ who, t });
  const C = (t, i, good, emo, out, why) => ({ t, i, good: !!good, emo, out, why });

  const KIDS = [
    { id: 'v-escola', title: 'Escola: o lápis que sumiu', place: 'escola', chars: ['bia'], lines: [L('narr', 'Na sala de aula, a Bia procura seu lápis favorito.'), L('bia', 'Alguém viu meu lápis azul? Eu deixei aqui!')],
      question: 'Você está com um lápis azul que achou no chão. O que faz?', choices: [C('Devolver: "Achei este aqui, é seu?"', '✏️', true, 'alegria', 'A Bia sorriu: "É meu! Obrigada!"', 'Devolver o que não é nosso deixa a outra pessoa feliz e cria confiança.'), C('Ficar com o lápis', '🤫', false, 'tristeza', 'A Bia continuou procurando e ficou triste.', 'Ficar com algo dos outros pode magoar. Sempre dá para devolver depois.'), C('Avisar a professora que achou um lápis', '🧑‍🏫', true, 'alegria', 'A professora ajudou a devolver o lápis para a Bia.', 'Pedir ajuda a um adulto também resolve.')] },
    { id: 'v-parque', title: 'Parque: a fila do escorregador', place: 'parque', chars: ['caio'], lines: [L('narr', 'No parque, tem uma fila no escorregador.'), L('caio', 'Eu cheguei primeiro, estou esperando a minha vez.')],
      question: 'Você quer muito escorregar. O que faz?', choices: [C('Entrar no fim da fila', '🧍', true, 'alegria', 'O Lucas escorregou e logo chegou a sua vez!', 'Esperar a vez deixa a brincadeira justa para todo mundo.'), C('Passar na frente do Lucas', '🏃', false, 'raiva', 'O Lucas ficou chateado: "Não é justo!"', 'Furar a fila pode deixar os outros com raiva. Na próxima, tente esperar.'), C('Perguntar se pode ir depois dele', '🙋', true, 'alegria', 'O Lucas respondeu: "Pode sim!"', 'Combinar a ordem é uma ótima ideia.')] },
    { id: 'v-casa', title: 'Casa: hora de desligar o tablet', place: 'casa', chars: ['adulto'], lines: [L('narr', 'Você está jogando no tablet.'), L('adulto', 'Daqui a pouco é hora do jantar. Pode desligar em 5 minutos?')],
      question: 'O que você responde?', choices: [C('"Tá bom, vou terminar a fase e desligar"', '👍', true, 'alegria', 'Você terminou a fase e foi jantar {tranquilo|tranquila}.', 'Combinar um tempo ajuda a parar sem susto.'), C('Fingir que não ouviu', '🙉', false, 'raiva', 'A comida esfriou e o adulto ficou chateado.', 'Responder ajuda a combinar. Você pode pedir mais um minutinho.'), C('"Posso salvar o jogo primeiro?"', '💾', true, 'calma', 'Você salvou e desligou. O jogo estava lá depois do jantar.', 'Pedir algo com educação também é uma boa escolha.')] },
    { id: 'v-festa', title: 'Festa de aniversário', place: 'festa', chars: ['jessye'], lines: [L('narr', 'É aniversário da Jessye!'), L('jessye', 'Que bom que você veio! Vamos brincar?')],
      question: 'A música está alta e você quer um momento tranquilo. O que faz?', choices: [C('Dizer: "Vou descansar um pouco e já volto"', '🛋️', true, 'calma', 'A Jessye entendeu e guardou um lugar para você na brincadeira.', 'Avisar que precisa de uma pausa é um direito seu.'), C('Ir embora sem avisar ninguém', '🚪', false, 'medo', 'A Jessye e os adultos ficaram preocupados procurando você.', 'Sempre avise um adulto quando sair de perto.'), C('Pedir a um adulto um lugar mais calmo', '🧑', true, 'alegria', 'O adulto mostrou um cantinho calmo. Depois você voltou para a festa.', 'Adultos podem ajudar a encontrar um lugar confortável.')] },
    { id: 'v-mercado', title: 'Supermercado', place: 'supermercado', chars: ['adulto'], lines: [L('narr', 'No mercado, você vê um doce que adora.'), L('adulto', 'Hoje vamos comprar só o que está na lista.')],
      question: 'O que você faz?', choices: [C('Perguntar se pode colocar na lista da próxima vez', '📝', true, 'calma', 'O adulto anotou o doce para a próxima compra.', 'Combinar para outro dia é um jeito de lidar com o "não".'), C('Chorar e gritar no chão', '😭', false, 'tristeza', 'Todo mundo ficou triste e a compra demorou mais.', 'Tudo bem ficar {chateado|chateada}. Respirar fundo e conversar ajuda mais.'), C('Ajudar a achar os itens da lista', '🛒', true, 'alegria', 'Com sua ajuda, a compra terminou rapidinho!', 'Ajudar deixa o passeio mais legal.')] },
    { id: 'v-consultorio', title: 'Consultório', place: 'consultorio', chars: ['adulto'], lines: [L('narr', 'Você está no consultório.'), L('adulto', 'Vou olhar sua garganta. Pode abrir a boca bem grande?')],
      question: 'Você está com um pouco de medo. O que faz?', choices: [C('Perguntar como vai ser', '❓', true, 'calma', 'A doutora mostrou a lanterninha. Foi rápido e não doeu.', 'Saber o que vai acontecer diminui o medo.'), C('Segurar a mão de quem está com você', '🤝', true, 'calma', 'Segurando a mão, você se sentiu mais {seguro|segura}.', 'Ter alguém de confiança por perto ajuda.'), C('Sair correndo da sala', '🏃', false, 'medo', 'A consulta demorou mais. Depois, com calma, deu tudo certo.', 'Você pode pedir uma pausa em vez de correr.')] },
    { id: 'v-brincadeira', title: 'Brincando com outras crianças', place: 'parque', chars: ['teo', 'lia'], lines: [L('teo', 'Vamos brincar de pega-pega!'), L('lia', 'Eu prefiro esconde-esconde...')],
      question: 'Os dois querem brincadeiras diferentes. O que você sugere?', choices: [C('"Primeiro pega-pega, depois esconde-esconde"', '🔄', true, 'alegria', 'Os dois toparam e todo mundo brincou feliz.', 'Revezar é uma forma justa de resolver.'), C('"Vamos tirar par ou ímpar"', '✌️', true, 'alegria', 'O sorteio decidiu e ninguém brigou.', 'Sortear também é justo.'), C('"Eu decido e pronto"', '😤', false, 'raiva', 'O Téo e a Lia ficaram chateados.', 'Ouvir os amigos faz a brincadeira ficar boa para todos.')] }
  ];

  const TEENS = [
    { id: 'vt-aula', title: 'Sala de aula: trabalho em dupla', place: 'escola', chars: ['caio'], lines: [L('narr', 'O professor pede trabalhos em dupla.'), L('caio', 'Quer fazer comigo? Eu também não tenho dupla.')],
      question: 'Você prefere trabalhar {sozinho|sozinha}, mas é obrigatório ser em dupla. O que faz?', choices: [C('Aceitar e combinar como dividir as tarefas', '🤝', true, 'alegria', 'Vocês dividiram as partes e o trabalho ficou bom.', 'Dividir tarefas com clareza deixa a parceria mais confortável.'), C('Perguntar ao professor se há outra possibilidade', '🙋', true, 'calma', 'O professor explicou o objetivo da dupla e sugeriu papéis definidos.', 'Pedir adaptações de forma respeitosa é válido.'), C('Ignorar o colega', '🙄', false, 'tristeza', 'O Lucas ficou sem graça e você continuou sem dupla.', 'Mesmo quando não queremos, responder com respeito evita mal-entendidos.')] },
    { id: 'vt-amigos', title: 'Conversa com amigos', place: 'parque', chars: ['teo', 'bia'], lines: [L('teo', 'Vocês viram o jogo ontem?'), L('bia', 'Vi! Foi incrível!')],
      question: 'Você não assistiu, mas quer participar da conversa. O que faz?', choices: [C('Perguntar: "Perdi! Como foi?"', '💬', true, 'alegria', 'Eles contaram tudo animados e você entrou na conversa.', 'Fazer perguntas é um ótimo jeito de participar.'), C('Mudar o assunto para outro tema que você gosta', '🔀', false, 'surpresa', 'Eles estranharam a mudança brusca.', 'Dá para falar do seu tema depois, quando a conversa abrir espaço.'), C('Comentar algo relacionado que você sabe', '⚽', true, 'alegria', 'Seu comentário rendeu boas risadas.', 'Conectar o que você sabe ao assunto mantém a conversa fluindo.')] },
    { id: 'vt-onibus', title: 'Transporte público', place: 'transporte', chars: ['adulto'], lines: [L('narr', 'O ônibus está cheio.'), L('adulto', 'Com licença, eu desço no próximo ponto.')],
      question: 'Você está perto da porta e o ponto da pessoa chegou. O que faz?', choices: [C('Dar passagem', '↔️', true, 'calma', 'A pessoa desceu tranquila e agradeceu.', 'Pequenas atitudes deixam o transporte mais confortável para todos.'), C('Ficar parado na frente da porta', '🧍', false, 'raiva', 'A pessoa teve dificuldade para descer.', 'Dar passagem é uma regra de convivência no transporte.'), C('Descer rapidinho e subir de novo, se precisar', '🚪', true, 'calma', 'Funcionou bem e você não perdeu seu ponto.', 'Em ônibus cheio, essa é uma solução comum.')] },
    { id: 'vt-compras', title: 'Compras com dinheiro contado', place: 'supermercado', chars: ['adulto'], lines: [L('narr', 'Você tem R$ 30 para comprar itens da lista.'), L('adulto', 'O total deu R$ 34,50.')],
      question: 'O dinheiro não é suficiente. O que faz?', choices: [C('Tirar um item que não é essencial', '➖', true, 'calma', 'Você ficou dentro do orçamento.', 'Priorizar o essencial é uma habilidade importante com dinheiro.'), C('Perguntar se aceitam outra forma de pagamento combinada com a família', '💳', true, 'calma', 'Você resolveu como tinha combinado em casa.', 'Ter um combinado prévio ajuda em imprevistos.'), C('Sair sem falar nada e deixar as compras', '🚶', false, 'surpresa', 'O caixa ficou sem entender o que aconteceu.', 'Explicar a situação é sempre possível: "vou tirar um item".')] },
    { id: 'vt-entrevista', title: 'Entrevista de emprego', place: 'estudio', chars: ['adulto'], lines: [L('adulto', 'Fale um pouco sobre você.'), L('narr', 'Você fica em dúvida sobre o que responder.')],
      question: 'Como responder?', choices: [C('Falar de interesses e pontos fortes, de forma curta', '🌟', true, 'alegria', 'A entrevistadora se interessou pelas suas habilidades.', 'Respostas curtas e verdadeiras sobre o que você faz bem funcionam.'), C('Pedir um instante para pensar', '⏳', true, 'calma', 'Com alguns segundos, você organizou as ideias.', 'Pedir tempo para pensar é aceitável.'), C('Responder "não sei" e ficar em silêncio', '🤐', false, 'tristeza', 'A conversa travou.', 'Preparar algumas respostas antes ajuda bastante.')] },
    { id: 'vt-trabalho', title: 'Ambiente de trabalho', place: 'estudio', chars: ['adulto'], lines: [L('adulto', 'Você pode entregar esse relatório até as 17h?'), L('narr', 'Você já tem outra tarefa urgente.')],
      question: 'O que responder?', choices: [C('Explicar a outra tarefa e perguntar qual é a prioridade', '📋', true, 'calma', 'A chefe ajustou os prazos.', 'Comunicar a carga de trabalho evita atrasos e estresse.'), C('Aceitar tudo e não dar conta', '😰', false, 'tristeza', 'As duas tarefas atrasaram.', 'Dizer o que é possível é mais profissional do que aceitar tudo.'), C('Propor um novo horário de entrega', '🕔', true, 'calma', 'Ficou combinado para as 18h.', 'Negociar prazos é comum e saudável.')] },
    { id: 'vt-relacao', title: 'Relacionamentos e limites', place: 'casa', chars: ['jessye'], lines: [L('jessye', 'Me passa sua senha? Quero ver suas conversas.'), L('narr', 'Vocês estão começando a namorar.')],
      question: 'Como responder?', choices: [C('"Prefiro manter minha senha só comigo"', '🔐', true, 'calma', 'A Jessye entendeu e vocês conversaram sobre confiança.', 'Em relações saudáveis, privacidade é respeitada.'), C('Entregar para evitar briga', '🔓', false, 'tristeza', 'Você ficou desconfortável com a situação.', 'Ceder por medo não é saudável. Você pode dizer não e pedir ajuda se houver pressão.'), C('Conversar sobre o que está gerando insegurança', '💬', true, 'calma', 'Falar abertamente ajudou os dois.', 'Conversar sobre sentimentos fortalece o respeito.')] },
    { id: 'vt-redes', title: 'Uso de redes sociais', place: 'casa', chars: ['bia'], lines: [L('bia', 'Vou postar essa foto da turma!'), L('narr', 'Na foto, você aparece de um jeito que não gostou.')],
      question: 'O que faz?', choices: [C('Pedir com educação para não postar', '🙏', true, 'calma', 'A Bia escolheu outra foto.', 'Cada pessoa pode decidir sobre sua imagem.'), C('Pedir para cortar ou desfocar você', '✂️', true, 'calma', 'A foto foi editada e todos ficaram satisfeitos.', 'Uma solução intermediária também funciona.'), C('Comentar algo ofensivo no post', '💬', false, 'raiva', 'A situação virou briga pública.', 'Conversar em particular resolve melhor.')] },
    { id: 'vt-conflito', title: 'Situação de conflito', place: 'escola', chars: ['teo'], lines: [L('teo', 'Você contou meu segredo para todo mundo!'), L('narr', 'Você não contou, mas ele está muito bravo.')],
      question: 'Como agir?', choices: [C('Manter a calma e explicar o que sabe', '🧘', true, 'calma', 'O Téo foi se acalmando e ouviu você.', 'Responder com calma evita que o conflito aumente.'), C('Sugerir conversar depois, quando ele estiver mais calmo', '⏸️', true, 'calma', 'No dia seguinte, vocês conversaram e esclareceram.', 'Às vezes, uma pausa é o melhor caminho.'), C('Gritar de volta', '📢', false, 'raiva', 'A briga ficou maior.', 'Gritar costuma piorar. Tente respirar e falar devagar.')] }
  ];

  const listFor = p => (Personal.storyBand(p.age || 6) === 'd' ? TEENS : KIDS);

  function list(root) {
    const p = App.profile, done = p.situationsDone || [];
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--at:#dcecfd"><span class="ph-art"><img class="kid" src="${Char3D.src('caio', 'surpresa')}" alt=""></span><div><h2 class="screen-title">Vivendo Situações</h2><p class="screen-sub">Entre na cena e escolha como agir. Não existe erro: dá para tentar de novo.</p></div></div>
      <div class="story-grid" id="sg"></div></section>`;
    const g = U.$('#sg', root);
    listFor(p).forEach((s, i) => {
      const who = s.chars.find(c => c !== 'adulto') || 'teo';
      const b = U.el(`<button class="story-card" style="--i:${i}"><span class="sc-img scene-thumb">${Scenery.svg(s.place, null, { text: sitText(s), setting: s.setting })}<img src="${Char3D.src(who, 'alegria')}" alt=""></span><span class="sc-body"><b>${e(s.title)}</b></span>${done.includes(s.id) ? '<span class="sc-done" aria-label="Concluída">✓</span>' : ''}</button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('situation', { id: s.id }); };
      g.appendChild(b);
    });
    Narrator.say(['Vivendo situações. Escolha uma cena.']);
  }

  function play(root, params) {
    const p = App.profile;
    const s = KIDS.concat(TEENS).find(x => x.id === params.id);
    if (!s) return App.back();
    const start = Date.now();
    let li = 0, tries = 0;
    const charsHtml = emoMain => `<div class="sit-chars">${s.chars.map((c, k) => `<div class="sit-char" data-c="${k}">${Char3D.html(c, k === 0 ? emoMain : 'alegria', { sound: false })}</div>`).join('')}</div>`;
    const frame = (inner, emo = 'alegria') => `<section class="screen story-play sit-play">${ActKit.head(s.title, { sub: 'Vivendo situações' })}
      ${ActKit.body(`<div class="story-scene">${Scenery.svg(s.place, null, { text: sitText(s), setting: s.setting })}${charsHtml(emo)}</div>`, inner)}</section>`;
    const who = w => (w === 'narr' ? '' : Char3D.names(w));
    function dialog() {
      const line = s.lines[li];
      root.innerHTML = frame(`<div class="story-text card"><span class="st-tag">A cena</span>${s.lines.slice(0, li + 1).map(l => `<p class="bubble ${l.who === 'narr' ? 'narr' : ''}">${l.who !== 'narr' ? `<b>${e(who(l.who))}:</b> ` : ''}${e(l.t)}</p>`).join('')}<div class="f-actions"><button class="btn" id="go">Continuar ${Icons.get('arrow')}</button></div></div>`);
      U.$('#go', root).onclick = () => { Audio.sfx('tap'); li++; if (li < s.lines.length) dialog(); else ask(); };
      Narrator.say([line.who === 'narr' ? line.t : `${who(line.who)} diz: ${line.t}`]);
    }
    function ask() {
      root.innerHTML = frame(`${ActKit.prompt(s.question, { tag: 'Sua escolha' })}${ActKit.options(U.shuffle(s.choices.map((c, k) => ({ c, k }))).map(x => ActKit.option({ data: { k: x.k }, icon: x.c.i, text: x.c.t })).join(''))}`);
      U.$('#prompt .speak', root).onclick = () => Narrator.say([s.question, s.choices.map(c => c.t).join('. ')], { force: true });
      U.$$('.option', root).forEach(b => b.onclick = () => result(s.choices[+b.dataset.k]));
      Narrator.say([s.question, s.choices.map(c => c.t).join('. ')]);
    }
    function result(c) {
      tries++;
      Audio.sfx(c.good ? 'expected' : 'other');
      Engine.logEvent(p.id, { module: 12, activityId: 'situacao-' + s.id, questionId: s.id, skill: 'Situação do cotidiano', type: 'question', prompt: s.question, choice: c.t, expected: c.good, attempt: tries, firstTry: tries === 1 });
      const others = s.choices.filter(x => x !== c);
      root.innerHTML = frame(`<div class="story-text card"><span class="st-tag">O que aconteceu</span><p class="sit-out">${e(c.out)}</p>
        <div class="note story-explain">${Icons.get('bulb')} ${e(c.why)}</div>
        <details class="others" open><summary>Outras possibilidades</summary><ul class="list-clean">${others.map(o => `<li><b>${o.i} ${e(o.t)}:</b> ${e(o.out)}</li>`).join('')}</ul></details>
        <div class="f-actions"><button class="btn secondary" id="retry">${Icons.get('replay')} Tentar de novo</button><button class="btn success" id="end">Concluir ${Icons.get('check')}</button></div></div>`, 'surpresa');
      // a consequência aparece no rosto do personagem
      const main = U.$('.sit-char[data-c="0"]', root); if (main) setTimeout(() => Char3D.play(main, c.emo), 350);
      Narrator.say([c.out, c.why]);
      U.$('#retry', root).onclick = () => { Audio.sfx('tap'); ask(); };
      U.$('#end', root).onclick = async () => {
        p.situationsDone = Array.from(new Set((p.situationsDone || []).concat(s.id)));
        const res = await Engine.award(p, { moduleId: 12, activityId: 'situacao-' + s.id, stars: 2, xp: 12, start, questions: tries, firstTry: c.good && tries === 1 ? 1 : 0 });
        App.updateTopbar();
        App.go('reward', { result: Object.assign({ rate: 1, answered: tries, adaptMsg: null, moduleId: 12 }, res), module: 12, again: 'situation', againParams: { id: s.id } }, { replace: true });
      };
    }
    dialog();
  }

  function sitText(s) { return [s.title].concat((s.lines || []).map(l => l.t || l.text || ''), [s.question]).filter(Boolean).join(' '); }
  return { list, play, KIDS, TEENS, listFor };
})();

;
/* ===== js/atividades/calm.js ===== */
/* =========================================================
   calm.js — MEU ESPAÇO DE TRANQUILIDADE
   Abre de qualquer tela (botão de folha no cabeçalho).
   Ambientes calmos, sons opcionais com volume próprio,
   respiração opcional, objetos para tocar, cor e luz,
   "como estou me sentindo" e botões de pausa e ajuda.
   Nada é obrigatório e não há pontuação.
   ========================================================= */
'use strict';

const Calm = (() => {
  const e = U.esc;
  const ENVS = {
    ceu: { name: 'Céu de estrelas', bg: ['#1f2a5a', '#3b3f8f'], item: '⭐', sound: 'vento' },
    mar: { name: 'Praia calma', bg: ['#7fc8f2', '#f3e2b8'], item: '🐚', sound: 'mar' },
    floresta: { name: 'Floresta', bg: ['#a8dba8', '#5c9e6f'], item: '🍃', sound: 'vento' },
    quarto: { name: 'Cantinho aconchegante', bg: ['#f6d9c4', '#d9b8e8'], item: '🫧', sound: 'chuva' }
  };
  const FEEL = [['alegria', 'Bem'], ['calma', '{Calmo|Calma}'], ['tristeza', 'Triste'], ['raiva', '{Bravo|Brava}'], ['medo', 'Com medo'], ['surpresa', '{Confuso|Confusa}']];
  let state = { env: 'mar', sound: 'silencio', vol: .4, hue: 0, light: 1, breathing: false };

  function screen(root) {
    const p = App.profile;
    try { Object.assign(state, JSON.parse(localStorage.getItem('calm-' + (p ? p.id : 0)) || '{}')); } catch (err) { /* segue */ }
    const save = () => { try { localStorage.setItem('calm-' + (p ? p.id : 0), JSON.stringify(state)); } catch (err) { /* segue */ } };
    Audio.stopSpeech();
    if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'visita', skill: 'Espaço de tranquilidade', type: 'calm', choice: 'Visitou' });
    const kid = p && p.avatar && Char3D.KIDS.includes(p.avatar.kid) ? p.avatar.kid : 'jessye';
    root.innerHTML = `<section class="screen calm-screen">
      <div class="calm-stage" id="stage"><div class="calm-float" id="float"></div>
        <div class="breath ${state.breathing ? '' : 'hidden'}" id="breath"><span id="btxt">Inspire</span></div></div>
      <div class="calm-panel card">
        <h2 class="screen-title" style="margin-top:0">Meu espaço de tranquilidade</h2>
        <p class="screen-sub">Fique o tempo que quiser. Tudo aqui é opcional.</p>
        <div class="calm-row"><b>Ambiente</b><div class="chips" id="envs">${Object.entries(ENVS).map(([k, v]) => `<button class="chip-btn ${k === state.env ? 'active' : ''}" data-k="${k}">${e(v.name)}</button>`).join('')}</div></div>
        <div class="calm-row"><b>Som</b><div class="chips" id="snds">${[['silencio', 'Silêncio'], ['chuva', 'Chuva'], ['mar', 'Mar'], ['vento', 'Vento']].map(([k, l]) => `<button class="chip-btn ${k === state.sound ? 'active' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
          <label class="calm-slider">Volume <input type="range" min="0" max="1" step=".05" value="${state.vol}" id="vol" aria-label="Volume do som"></label></div>
        <div class="calm-row"><b>Cor e luz</b><label class="calm-slider">Cor <input type="range" min="0" max="360" value="${state.hue}" id="hue" aria-label="Cor"></label><label class="calm-slider">Luz <input type="range" min=".55" max="1.1" step=".05" value="${state.light}" id="light" aria-label="Luz"></label></div>
        <div class="calm-row"><button class="btn secondary" id="breathe">${state.breathing ? 'Parar respiração' : 'Respirar juntos'}</button></div>
        <div class="calm-row"><b>Como estou me sentindo?</b><div class="feel-grid">${FEEL.map(([k, l]) => `<button class="feel" data-k="${k}">${Char3D.html(kid, k, { mode: 'head', static: true, sound: false })}<span>${U.esc(l)}</span></button>`).join('')}</div></div>
        <div class="calm-actions"><button class="btn" id="pause">⏸️ Preciso de uma pausa</button><button class="btn accent" id="help">🆘 Preciso de ajuda</button></div>
      </div></section>`;
    const stage = U.$('#stage', root), fl = U.$('#float', root);
    const paint = () => {
      const env = ENVS[state.env];
      stage.style.background = `linear-gradient(180deg, ${env.bg[0]}, ${env.bg[1]})`;
      stage.style.filter = `hue-rotate(${state.hue}deg) brightness(${state.light})`;
      const n = document.body.classList.contains('low-stim') ? 5 : 9;
      fl.innerHTML = Array.from({ length: n }, (_, i) => `<button class="calm-obj" aria-label="Objeto para tocar" style="left:${6 + (i * 37) % 86}%;top:${10 + (i * 23) % 60}%;--d:${9 + (i % 4) * 2}s">${env.item}</button>`).join('');
      U.$$('.calm-obj', fl).forEach(b => b.onclick = () => { b.classList.add('glow'); Audio.tone(state.env === 'ceu' ? 'sino' : 'pop'); setTimeout(() => b.classList.remove('glow'), 1500); });
    };
    paint();
    const pick = (sel, key, after) => U.$$(sel + ' .chip-btn', root).forEach(b => b.onclick = () => { state[key] = b.dataset.k; U.$$(sel + ' .chip-btn', root).forEach(x => x.classList.toggle('active', x === b)); save(); after(); });
    pick('#envs', 'env', paint);
    pick('#snds', 'sound', () => Audio.ambient(state.sound, state.vol));
    U.$('#vol', root).oninput = ev => { state.vol = +ev.target.value; Audio.ambientVolume(state.vol); save(); };
    U.$('#hue', root).oninput = ev => { state.hue = +ev.target.value; paint(); save(); };
    U.$('#light', root).oninput = ev => { state.light = +ev.target.value; paint(); save(); };
    if (state.sound !== 'silencio') Audio.ambient(state.sound, state.vol);
    // respiração: 4 s inspirar, 4 s soltar
    let timer = null;
    const breath = U.$('#breath', root), btxt = U.$('#btxt', root);
    const runBreath = () => {
      clearInterval(timer);
      if (!state.breathing) { breath.classList.add('hidden'); return; }
      breath.classList.remove('hidden');
      let inhale = true; btxt.textContent = 'Inspire'; breath.classList.add('in');
      timer = setInterval(() => { if (!breath.isConnected) return clearInterval(timer); inhale = !inhale; btxt.textContent = inhale ? 'Inspire' : 'Solte o ar'; breath.classList.toggle('in', inhale); }, 4000);
    };
    runBreath();
    U.$('#breathe', root).onclick = ev => { state.breathing = !state.breathing; ev.target.textContent = state.breathing ? 'Parar respiração' : 'Respirar juntos'; save(); runBreath(); if (state.breathing) Audio.speak('Vamos respirar juntos. Inspire quando o círculo crescer e solte o ar quando ele diminuir.'); };
    U.$$('.feel', root).forEach(b => b.onclick = () => {
      U.$$('.feel', root).forEach(x => x.classList.toggle('on', x === b));
      const label = Gender.t(FEEL.find(f => f[0] === b.dataset.k)[1]);
      if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'sentimento', skill: 'Identificação de sentimentos', type: 'calm', choice: label });
      Audio.speak(`Você está se sentindo ${label.toLowerCase()}. Que bom que você contou.`);
    });
    U.$('#pause', root).onclick = () => {
      Audio.stopSpeech(); U.toast('Pausa. Fique aqui o tempo que precisar.', 'ok');
      if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'pausa', skill: 'Pedido de pausa', type: 'help', choice: 'Pediu pausa' });
    };
    U.$('#help', root).onclick = async () => {
      if (p) Engine.logEvent(p.id, { module: 0, activityId: 'tranquilidade', questionId: 'ajuda', skill: 'Pedido de ajuda', type: 'help', choice: 'Pediu ajuda' });
      Audio.speak('Eu preciso de ajuda, por favor.', true);
      await U.modal({ title: 'Preciso de ajuda', body: '<p style="font-size:1.6rem;font-weight:700;text-align:center">🆘 Eu preciso de ajuda, por favor.</p><p class="muted" style="text-align:center">Mostre esta tela para um adulto.</p>', buttons: [{ label: 'Ok', value: true }] });
    };
    // ao sair da tela, o som some devagar
    const obs = new MutationObserver(() => { if (!stage.isConnected) { Audio.stopAmbient(); clearInterval(timer); obs.disconnect(); } });
    obs.observe(U.$('#app'), { childList: true });
  }

  return { screen };
})();

;
/* ===== js/atividades/journey.js ===== */
/* =========================================================
   journey.js — MINHA JORNADA DE INDEPENDÊNCIA
   Missões com etapas ilustradas e indicador de conclusão.
   Missões padrão variam pela faixa etária; responsáveis e
   profissionais criam missões próprias no painel.
   ========================================================= */
'use strict';

const Journey = (() => {
  const e = U.esc;
  const S = (t, i) => ({ t, i });
  const DEFAULTS = [
    { id: 'j-escola', ages: [1, 11], title: 'Preparar-se para ir à escola', i: '🎒', steps: [S('Acordar e levantar', '⏰'), S('Ir ao banheiro', '🚽'), S('Vestir a roupa', '👕'), S('Tomar café', '🥣'), S('Escovar os dentes', '🪥'), S('Pegar a mochila', '🎒')] },
    { id: 'j-higiene', ages: [1, 17], title: 'Cuidar da higiene pessoal', i: '🧼', steps: [S('Lavar as mãos', '🧼'), S('Tomar banho', '🚿'), S('Pentear o cabelo', '💇'), S('Escovar os dentes', '🪥'), S('Cortar as unhas (com ajuda, se precisar)', '💅')] },
    { id: 'j-materiais', ages: [5, 17], title: 'Organizar materiais', i: '✏️', steps: [S('Ver a lição do dia', '📓'), S('Guardar lápis no estojo', '✏️'), S('Colocar cadernos na mochila', '🎒'), S('Separar o lanche', '🥪')] },
    { id: 'j-quarto', ages: [3, 11], title: 'Arrumar meu quarto', i: '🛏️', steps: [S('Arrumar a cama', '🛏️'), S('Guardar os brinquedos', '🧸'), S('Roupa suja no cesto', '🧺'), S('Abrir a janela', '🪟')] },
    { id: 'j-lanche', ages: [7, 17], title: 'Preparar um lanche simples', i: '🥪', steps: [S('Lavar as mãos', '🧼'), S('Separar os ingredientes', '🍞'), S('Montar o lanche', '🥪'), S('Guardar o que sobrou', '🧊'), S('Limpar a bancada', '🧽')] },
    { id: 'j-semana', ages: [10, 17], title: 'Organizar compromissos da semana', i: '🗓️', steps: [S('Anotar provas e trabalhos', '📝'), S('Marcar atividades e treinos', '🏃'), S('Separar tempo para descansar', '😌'), S('Conferir a agenda à noite', '🌙')] },
    { id: 'j-compras', ages: [9, 17], title: 'Fazer uma pequena compra', i: '🛒', steps: [S('Fazer a lista', '📝'), S('Conferir quanto dinheiro tenho', '💵'), S('Escolher os itens', '🛒'), S('Pagar e conferir o troco', '🪙'), S('Guardar o comprovante', '🧾')] },
    { id: 'j-dinheiro', ages: [11, 17], title: 'Aprender a usar dinheiro', i: '💰', steps: [S('Saber quanto recebo ou tenho', '💵'), S('Separar o que é essencial', '✅'), S('Guardar uma parte', '🐷'), S('Anotar os gastos', '📒')] },
    { id: 'j-casa', ages: [8, 17], title: 'Responsabilidades da casa', i: '🏠', steps: [S('Levar o lixo', '🗑️'), S('Lavar a louça', '🍽️'), S('Regar as plantas', '🪴'), S('Arrumar a mesa', '🍴')] }
  ];
  const missionsFor = p => DEFAULTS.filter(m => (p.age || 6) >= m.ages[0] && (p.age || 6) <= m.ages[1]).concat((p.missions || []).map(m => Object.assign({ i: '⭐', custom: true }, m)));
  const progressOf = (p, m) => (p.journey && p.journey[m.id]) || { done: [], completed: 0 };

  function list(root) {
    const p = App.profile;
    const ms = missionsFor(p);
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--at:#fde9dc"><span class="ph-art"><img class="kid" src="${Char3D.src('teo', 'alegria')}" alt=""></span><div><h2 class="screen-title">Minha Jornada de Independência</h2><p class="screen-sub">Missões do dia a dia. Marque cada etapa quando fizer.</p></div></div>
      <div class="act-list" id="ml"></div>
      <p class="small muted" style="margin-top:14px">Responsáveis podem criar missões próprias na Área dos responsáveis → Personalizar.</p></section>`;
    const l = U.$('#ml', root);
    ms.forEach((m, k) => {
      const pr = progressOf(p, m), pct = Math.round(pr.done.length / m.steps.length * 100);
      const b = U.el(`<button class="act-card" style="--ac:#f7962c;--at:#fde9dc;--i:${k}"><span class="act-art"><span class="mission-ic">${m.i}</span></span><span class="act-body"><span class="act-title">${e(m.title)}</span><span class="act-desc">${m.steps.length} etapas${m.custom ? ' · criada pelo responsável' : ''}${pr.completed ? ` · concluída ${pr.completed}×` : ''}</span><span class="act-prog"><span class="bar"><i style="width:${pct}%"></i></span><span class="lbl">${pr.done.length}/${m.steps.length}</span></span></span><span class="act-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9.5 6.5 15 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('mission', { id: m.id }); };
      l.appendChild(b);
    });
    Narrator.say(['Minha jornada de independência. Escolha uma missão.']);
  }

  function mission(root, params) {
    const p = App.profile;
    const m = missionsFor(p).find(x => x.id === params.id);
    if (!m) return App.back();
    p.journey = p.journey || {};
    const pr = p.journey[m.id] = p.journey[m.id] || { done: [], completed: 0 };
    const start = Date.now();
    const draw = () => {
      const pct = Math.round(pr.done.length / m.steps.length * 100);
      root.innerHTML = `<section class="screen hub mission">
        <div class="page-head" style="--at:#fde9dc"><span class="ph-art"><span class="mission-ic">${m.i}</span></span><div><h2 class="screen-title">${e(m.title)}</h2><p class="screen-sub">Toque em cada etapa quando terminar.</p></div></div>
        <div class="level-bar"><div class="lb-top"><span>Progresso da missão</span><b>${pr.done.length}/${m.steps.length}</b></div><div class="lb-track"><i style="width:${Math.max(3, pct)}%"></i></div></div>
        <div class="mission-steps">${m.steps.map((s, k) => { const ok = pr.done.includes(k); return `<button class="m-step ${ok ? 'ok' : ''}" data-k="${k}" aria-pressed="${ok}"><span class="ms-n">${k + 1}</span><span class="ms-i">${s.i || '✅'}</span><span class="ms-t">${e(s.t)}</span><span class="ms-c">${ok ? '✓' : ''}</span></button>`; }).join('')}</div>
        <div class="f-actions"><button class="btn secondary" id="reset">Recomeçar</button></div></section>`;
      U.$$('.m-step', root).forEach(b => b.onclick = async () => {
        const k = +b.dataset.k;
        if (pr.done.includes(k)) pr.done = pr.done.filter(x => x !== k);
        else { pr.done.push(k); Audio.sfx('select'); Audio.speak(m.steps[k].t + '. Feito!'); }
        try { await DB.profiles.save(p); } catch (err) { console.error(err); }
        if (pr.done.length === m.steps.length) return finish();
        draw();
      });
      U.$('#reset', root).onclick = async () => { pr.done = []; await DB.profiles.save(p); draw(); };
    };
    async function finish() {
      pr.completed = (pr.completed || 0) + 1; pr.done = []; pr.last = Date.now();
      const res = await Engine.award(p, { moduleId: 13, activityId: 'missao-' + m.id, stars: 3, xp: 20, start, questions: m.steps.length, firstTry: m.steps.length });
      App.updateTopbar();
      App.go('reward', { result: Object.assign({ rate: 1, answered: m.steps.length, adaptMsg: null, moduleId: 13 }, res), module: 13, again: 'journey', againParams: {} }, { replace: true });
    }
    draw();
    Narrator.say([m.title + '. ' + m.steps.map((s, k) => `${k + 1}: ${s.t}`).join('. ')]);
  }

  return { list, mission, DEFAULTS, missionsFor };
})();

;
/* ===== js/atividades/wardrobe.js ===== */
/* =========================================================
   wardrobe.js — LOJA DAS CONQUISTAS e GUARDA-ROUPA
   Biblioteca: assets/characters/<personagem>/<visual>.png
   (lucas, livia, caio, yumi, melissa · 9 visuais + original.png ·
   corpo inteiro, 400 × 500, fundo transparente) — coleção infantil (1–11 anos)
   Coleção adolescente (12–17 anos): assets/characters/teen/<personagem>/<visual>.png
   (casual, streetwear, esportivo, inverno, escolar, explorador, astronauta,
   profissoes, fantasia + original.png). Cada imagem é um
   item individual da loja, ligado a um personagem, com
   categoria, faixa etária, preço ou forma de desbloqueio.
   • Saldo = estrelas ganhas − estrelas gastas (p.starsSpent).
     As estrelas ganhas continuam valendo para níveis e prêmios.
   • Compras ficam em p.closet.owned (nunca cobradas de novo).
   • Visual equipado em p.closet.equipped[personagem] (coleção infantil) e p.closet.equipped['teen:personagem'] (coleção adolescente, 12–17 anos);
     vazio = visual original (original.png).
   ========================================================= */
'use strict';

const Wardrobe = (() => {
  const e = U.esc;
  const DIR = 'assets/characters/';
  const VERSION = 13;
  /* Faixas: a 1–3 · b 4–6 · c 7–11 · d 12–17 */
  const BANDS = { a: '1 a 3 anos', b: '4 a 6 anos', c: '7 a 11 anos', d: '12 a 17 anos' };
  /** Os 5 personagens da personalização e o personagem das emoções que cada um representa */
  const CHARS = {
    lucas: { name: 'Téo', kid: 'teo', g: 'o' },
    livia: { name: 'Bia', kid: 'bia', g: 'a' },
    caio: { name: 'Lucas', kid: 'caio', g: 'o' },
    jessye: { name: 'Jessye', kid: 'jessye', g: 'a' },
    melissa: { name: 'Lia', kid: 'lia', g: 'a' }
  };
  /** personagens cujas roupas já estão no modelo novo (o rosto da roupa vira foto de perfil) */
  const NEW_ART = ['melissa', 'livia', 'lucas', 'caio', 'jessye'];
  /** a coleção do personagem nesta faixa já está no modelo novo? */
  const isNew = (c, band) => NEW_ART.includes(c) || (band === 'd' ? NEW_ART.includes('teen:' + c) : NEW_ART.includes('kid:' + c));
  const CHAR_OF_KID = Object.fromEntries(Object.entries(CHARS).map(([c, v]) => [v.kid, c]));
  const CATS = {
    casual: { name: 'Casual', ages: ['a', 'b', 'c'], unlock: null },
    esportivo: { name: 'Esportivo', ages: ['b', 'c'], unlock: { price: 8 } },
    inverno: { name: 'Inverno', ages: ['a', 'b', 'c'], unlock: { price: 6 } },
    escolar: { name: 'Escolar', ages: ['b', 'c'], unlock: { activities: 5 } },
    explorador: { name: 'Explorador', ages: ['b', 'c'], unlock: { medal: 'explorador' } },
    astronauta: { name: 'Astronauta', ages: ['b', 'c'], unlock: { special: 'novos3' } },
    profissoes: { name: 'Profissões', ages: ['b', 'c'], unlock: { price: 12 } },
    fantasia: { name: 'Fantasia', ages: ['a', 'b', 'c'], unlock: { medal: 'primeira' } },
    pijama: { name: 'Pijama', ages: ['a', 'b', 'c'], unlock: { price: 5 } },
    skate: { name: 'Skate', ages: ['a', 'b', 'c'], unlock: { price: 6 } },
    musica: { name: 'Música', ages: ['b', 'c'], unlock: { medal: 'comunica' } },
    tradicional: { name: 'Tradicional', ages: ['a', 'b', 'c'], unlock: { price: 10 } },
    gamer: { name: 'Gamer', ages: ['a', 'b', 'c'], unlock: { price: 6 } },
    princesa: { name: 'Princesa', ages: ['a', 'b', 'c'], unlock: { price: 10 } },
    detetive: { name: 'Detetive', ages: ['b', 'c'], unlock: { medal: 'historias' } },
    piloto: { name: 'Piloto', ages: ['a', 'b', 'c'], unlock: { price: 12 } }
  };
  /* [visual, nome, descrição] — na ordem da prancha */
  const RAW = {
    lucas: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Camiseta de rock com bateria, jeans e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com espinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, gravata e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho com adesivos coloridos e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Cientista', 'Jaleco, óculos de proteção e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje azul com estrela dourada, capa e botas vermelhas.']],
    livia: [['casual', 'Casual', 'Jaqueta jeans, camiseta rosa de gatinho, calça jeans e tênis.'], ['gamer', 'Gamer', 'Moletom lilás, fone com microfone e controle de videogame.'], ['esportivo', 'Futebol', 'Camisa 10 rosa, short, meião e bola.'], ['skate', 'Skatista', 'Boné, camiseta verde, jeans largo, skate e capacete.'], ['escolar', 'Escolar', 'Suéter rosa, saia pregueada, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta brilhante, saia lilás, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial com detalhes laranja e capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido rosa, asas, coroa de flores e varinha.'], ['princesa', 'Princesa', 'Vestido rosa rodado, coroa dourada e sapatilhas.']],
    caio: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, camiseta azul com estrela, munhequeiras e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Camiseta de rock, jeans e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com capuz de dentinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, moletom com estrela e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com adesivos de dinossauro.'], ['profissoes', 'Cientista', 'Jaleco, óculos de proteção azuis, mochila e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje escuro com lua dourada, capa, máscara e cinto dourado.']],
    jessye: [['gamer', 'Gamer', 'Moletom preto com controle neon roxo, fone com microfone e controle.', null], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['skate', 'Skatista', 'Boné para trás, camiseta de skate, jeans, munhequeiras e skate.'], ['escolar', 'Escolar', 'Colete azul-marinho, saia xadrez, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta roxa brilhante, legging preta, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial branco e rosa com capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, pijama cirúrgico verde-água, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido lilás brilhante, asas, coroa de flores e varinha.'], ['princesa', 'Princesa', 'Vestido rosa brilhante, tiara dourada e sapatilhas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde, pantufas e pelúcia.']],
    melissa: [['casual', 'Gamer', 'Moletom roxo, fone com microfone e controle de videogame.'], ['esportivo', 'Futebol', 'Camisa 10 rosa, short, meião e bola.'], ['skate', 'Skatista', 'Boné para trás, camiseta, jeans largo, skate e capacete.'], ['escolar', 'Escolar', 'Colete rosa, saia xadrez, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta brilhante, saia lilás, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial com detalhes laranja e capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido rosa brilhante, asas, coroa de flores e varinha.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde e pantufas de garra.'], ['tradicional', 'Princesa Asiática', 'Vestido rosa e vermelho bordado com flores de cerejeira.']]
  };
  /** Moldura do rosto (centro x, topo) em cada imagem 400 × 500 */
  const FACE = {};
  /* ---------- COLEÇÃO ADOLESCENTE (12 a 17 anos) ---------- */
  const TEEN_DIR = DIR + 'teen/';
  const TEEN_CATS = {
    casual: { name: 'Casual', unlock: null },
    streetwear: { name: 'Streetwear', unlock: { price: 6 } },
    esportivo: { name: 'Esportivo', unlock: { price: 8 } },
    inverno: { name: 'Inverno', unlock: { price: 6 } },
    escolar: { name: 'Escolar', unlock: { activities: 5 } },
    explorador: { name: 'Explorador', unlock: { medal: 'explorador' } },
    astronauta: { name: 'Astronauta', unlock: { special: 'novos3' } },
    profissoes: { name: 'Profissões', unlock: { price: 12 } },
    fantasia: { name: 'Fantasia', unlock: { price: 15 } },
    pijama: { name: 'Pijama', unlock: { price: 6 } },
    skate: { name: 'Skate', unlock: { price: 6 } },
    musica: { name: 'Música', unlock: { medal: 'comunica' } },
    tradicional: { name: 'Tradicional', unlock: { price: 10 } },
    gamer: { name: 'Gamer', unlock: { price: 6 } },
    princesa: { name: 'Princesa', unlock: { price: 10 } },
    detetive: { name: 'Detetive', unlock: { medal: 'historias' } },
    piloto: { name: 'Piloto', unlock: { price: 12 } }
  };
  const TEEN_RAW = {
    lucas: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, jaqueta preta, camiseta de skate, jeans largo e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Jaqueta preta, camiseta de rock, jeans rasgado e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde-escuro com espinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, gravata e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho número 7 e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Cientista', 'Jaleco, óculos de proteção e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje azul com estrela dourada, capa e botas vermelhas.']],
    livia: [['gamer', 'Gamer', 'Jaqueta preta, camiseta GG Gamer, calça cargo, fone e controle.'], ['skate', 'Skatista', 'Boné para trás, camiseta rosa, short jeans e skate.'], ['esportivo', 'Futebol', 'Uniforme rosa camisa 10, meião, chuteiras e bola.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com luvas e pantufas de garra.'], ['escolar', 'Escolar', 'Blazer azul-marinho, gravata, saia xadrez, mochila e livros.'], ['musica', 'Pop Star', 'Vestido brilhante, botas rosa e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial completo com capacete.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio, camiseta rosa e jeans.'], ['fantasia', 'Fada', 'Vestido longo rosa brilhante, asas, tiara e varinha.'], ['princesa', 'Princesa', 'Vestido longo rosa brilhante, tiara dourada e luvas.']],
    caio: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, camiseta com estrela, mochila, munhequeiras e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Camiseta de rock, jeans e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com espinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, gravata e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho número 7 e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Cientista', 'Jaleco, camisa verde, óculos de proteção e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje azul com estrela dourada, capa vermelha, máscara e botas azuis.']],
    jessye: [['gamer', 'Gamer', 'Moletom preto com controle neon roxo, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, camiseta de skate verde, jeans largo e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião, chuteiras e bola.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde, pantufas e pelúcia.'], ['escolar', 'Escolar', 'Colete azul-marinho, saia xadrez, meias, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta roxa brilhante, legging preta, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial branco e rosa com capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, pijama cirúrgico verde-água, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido lilás brilhante, asas, coroa de flores e varinha.'], ['princesa', 'Princesa', 'Vestido longo rosa brilhante, tiara dourada e sapatilhas.']],
    melissa: [['casual', 'Gamer', 'Moletom rosa de gatinho, fone com microfone e controle.'], ['skate', 'Skatista', 'Boné para trás, camiseta preta grafitada, jeans largo e skate.'], ['esportivo', 'Futebol', 'Uniforme rosa camisa 10, meião, chuteiras e bola.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde e pantufas de garra.'], ['escolar', 'Escolar', 'Blazer rosa, gravata, saia pregueada, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta brilhante, saia pregueada, botas brancas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido longo rosa brilhante, asas, coroa de flores e varinha.'], ['tradicional', 'Princesa Asiática', 'Vestido longo rosa e vermelho bordado com flores douradas.']]
  };
  Object.assign(FACE, {});
  const catLabel = c => (CATS[c] || TEEN_CATS[c] || { name: c }).name;

  /** Catálogo: cada imagem é um produto */
  const ITEMS = Object.entries(RAW).flatMap(([char, list]) => list.map(([slug, name, desc, ov]) => ({
    id: `${char}-${slug}`, char, kid: char, slug, name, desc, cat: slug, catName: CATS[slug].name,
    ages: CATS[slug].ages, unlock: ov !== undefined ? ov : CATS[slug].unlock, file: `${DIR}${char}/${slug}.png`, collection: 'infantil'
  }))).concat(Object.entries(TEEN_RAW).flatMap(([char, list]) => list.map(([slug, name, desc, ov]) => ({
    id: `teen-${char}-${slug}`, char, kid: char, slug, name, desc, cat: slug, catName: TEEN_CATS[slug].name,
    ages: ['d'], unlock: ov !== undefined ? ov : TEEN_CATS[slug].unlock, file: `${TEEN_DIR}${char}/${slug}.png`, collection: 'adolescente'
  }))));
  const ORIGINAL = (c, band) => (band === 'd'
    ? { id: `teen-${c}-original`, char: c, slug: 'original', name: 'Original', file: `${TEEN_DIR}${c}/original.png`, original: true }
    : { id: `${c}-original`, char: c, slug: 'original', name: 'Original', file: `${DIR}${c}/original.png`, original: true });
  Object.assign(FACE, {"melissa-astronauta":[206,44],"melissa-pijama":[193,44],"melissa-profissoes":[211,44],"melissa-escolar":[199,44],"melissa-casual":[198,44],"melissa-original":[198,44],"melissa-esportivo":[199,44],"melissa-fantasia":[198,44],"melissa-tradicional":[193,44],"melissa-skate":[184,44],"melissa-musica":[192,44],"teen-melissa-pijama":[191,25],"teen-melissa-tradicional":[191,25],"teen-melissa-astronauta":[206,25],"teen-melissa-casual":[187,25],"teen-melissa-original":[187,25],"teen-melissa-fantasia":[199,25],"teen-melissa-escolar":[187,25],"teen-melissa-skate":[212,25],"teen-melissa-musica":[207,25],"teen-melissa-esportivo":[181,25],"teen-melissa-profissoes":[171,25]});
  Object.assign(FACE, {"livia-astronauta":[201,45],"livia-casual":[200,45],"livia-escolar":[201,45],"livia-esportivo":[200,45],"livia-fantasia":[200,44],"livia-gamer":[201,45],"livia-musica":[201,45],"livia-original":[200,45],"livia-princesa":[201,44],"livia-profissoes":[201,45],"livia-skate":[202,44],"teen-livia-astronauta":[192,25],"teen-livia-princesa":[197,25],"teen-livia-escolar":[196,26],"teen-livia-esportivo":[200,26],"teen-livia-fantasia":[199,25],"teen-livia-gamer":[200,25],"teen-livia-musica":[199,25],"teen-livia-original":[199,26],"teen-livia-pijama":[196,25],"teen-livia-profissoes":[199,25],"teen-livia-skate":[206,25]});
  Object.assign(FACE, {"teen-lucas-astronauta":[215,26],"teen-lucas-detetive":[206,26],"teen-lucas-esportivo":[193,26],"teen-lucas-fantasia":[196,26],"teen-lucas-gamer":[199,26],"teen-lucas-musica":[195,25],"teen-lucas-original":[199,26],"teen-lucas-pijama":[206,26],"teen-lucas-piloto":[183,25],"teen-lucas-profissoes":[204,26],"teen-lucas-skate":[207,26]});
  Object.assign(FACE, {"lucas-astronauta":[190,45],"lucas-detetive":[207,45],"lucas-esportivo":[194,45],"lucas-fantasia":[199,44],"lucas-gamer":[198,44],"lucas-musica":[199,45],"lucas-original":[198,44],"lucas-pijama":[187,44],"lucas-piloto":[209,45],"lucas-profissoes":[199,44]});
  Object.assign(FACE, {"teen-caio-astronauta":[182,25],"teen-caio-detetive":[206,25],"teen-caio-esportivo":[181,25],"teen-caio-gamer":[201,25],"teen-caio-musica":[197,26],"teen-caio-original":[201,25],"teen-caio-pijama":[189,25],"teen-caio-piloto":[215,25],"teen-caio-profissoes":[201,26],"teen-caio-skate":[216,26],"teen-caio-fantasia":[190,38]});
  Object.assign(FACE, {"caio-astronauta":[182,45],"caio-detetive":[202,44],"caio-esportivo":[183,45],"caio-gamer":[196,45],"caio-musica":[199,45],"caio-original":[196,45],"caio-pijama":[192,45],"caio-piloto":[215,45],"caio-fantasia":[200,44],"caio-profissoes":[200,45],"caio-skate":[207,44]});
  Object.assign(FACE, {"jessye-astronauta":[200,45],"jessye-escolar":[204,45],"jessye-esportivo":[203,45],"jessye-fantasia":[199,45],"jessye-gamer":[197,45],"jessye-musica":[205,46],"jessye-original":[197,45],"jessye-pijama":[203,44],"jessye-princesa":[198,45],"jessye-profissoes":[199,45],"jessye-skate":[199,44]});
  Object.assign(FACE, {"teen-jessye-astronauta":[191,26],"teen-jessye-escolar":[196,27],"teen-jessye-esportivo":[198,26],"teen-jessye-fantasia":[199,27],"teen-jessye-gamer":[197,26],"teen-jessye-musica":[197,26],"teen-jessye-original":[197,26],"teen-jessye-pijama":[196,26],"teen-jessye-princesa":[195,25],"teen-jessye-profissoes":[199,26],"teen-jessye-skate":[208,25]});
  /** Coleções que ainda precisam de imagens */
  const PENDING = [];

  /* ---------- migração da biblioteca anterior (v1 → v2) ---------- */
  const OLD_TO_NEW = { casual: 'casual', esportivo: 'esportivo', basquete: 'esportivo', skatista: 'esportivo', aventura: 'explorador', exploradora: 'explorador', fotografa: 'explorador', astronauta: 'astronauta', cozinheiro: 'profissoes', medico: 'profissoes', medica: 'profissoes', chef: 'profissoes', cientista: 'profissoes', bombeiro: 'profissoes', bombeira: 'profissoes', 'super-heroi': 'fantasia', princesa: 'fantasia', ninja: 'fantasia', vestido: 'fantasia', 'vestido-floral': 'fantasia', danca: 'fantasia', pijama: 'pijama', 'fantasia-dino': 'pijama', 'fantasia-unicornio': 'pijama', 'fantasia-tigre': 'pijama', 'fantasia-gatinha': 'pijama', 'fantasia-coelhinha': 'pijama' };
  const OLD_PRICE = { esportivo: 8, basquete: 8, cozinheiro: 12, medico: 12, medica: 12, chef: 12, cientista: 12, 'super-heroi': 15, princesa: 15, ninja: 15, vestido: 6, 'vestido-floral': 6, danca: 6, pijama: 5 };
  function migrateOld(id) {
    const m = /^(teo|bia|caio|jessye|lia)-(.+)$/.exec(id);
    if (!m || !OLD_TO_NEW[m[2]]) return null;
    return { id: `${CHAR_OF_KID[m[1]]}-${OLD_TO_NEW[m[2]]}`, price: OLD_PRICE[m[2]] || 0 };
  }

  const src = it => `${it.file}?v=${VERSION}`;
  const medalName = id => { const m = Content.MEDALS.find(x => x.id === id); return m ? m.name : id; };
  /** o que fazer para ganhar a medalha, em minúscula para entrar no meio da frase */
  const HOW = { primeira: 'conclua a primeira atividade', emocoes: 'faça 3 atividades de emoções', social: 'faça 3 atividades do dia a dia', comunica: 'faça 3 atividades de comunicação', historias: 'resolva 3 histórias', explorador: 'visite 4 lugares diferentes', persistente: 'tente de novo 10 vezes', todos: 'jogue os 5 módulos', estrelas20: 'junte 20 estrelas', novos3: 'experimente 3 módulos novos' };
  const medalHow = id => (HOW[id] ? `: ${HOW[id]}` : '');

  /* ---------- faixa, carteira e guarda-roupa ---------- */
  const ageOf = p => (p ? (p.visualAge || p.age || 6) : 6);
  const bandOf = p => { const a = ageOf(p); return a <= 3 ? 'a' : a <= 6 ? 'b' : a <= 11 ? 'c' : 'd'; };
  /** personagem da personalização: segue o personagem escolhido no jogo */
  const charOf = p => (p && p.avatar && CHAR_OF_KID[p.avatar.kid]) || null;
  const kidOf = charOf;
  const hasLib = p => { const c = charOf(p); return !!c && isNew(c, bandOf(p)); };
  /** onde fica o visual equipado: separado por coleção (infantil e adolescente) */
  const slotOf = (p, c) => (bandOf(p) === 'd' ? `teen:${c}` : c);
  const balance = p => Math.max(0, (p.stars || 0) - (p.starsSpent || 0));
  function ensure(p) {
    if (!p) return p;
    p.closet = p.closet || { owned: [], equipped: {} };
    const cl = p.closet;
    cl.owned = cl.owned || []; cl.equipped = cl.equipped || {};
    p.starsSpent = p.starsSpent || 0;
    if ((cl.v || 1) < 2) {
      /* Roupas antigas viram a roupa equivalente do mesmo personagem. Se duas roupas antigas
         viram a mesma, as estrelas pagas pela repetida voltam para a carteira. */
      const owned = []; let refund = 0;
      cl.legacy = cl.owned.slice();
      cl.owned.forEach(id => {
        const m = migrateOld(id);
        const nid = m ? m.id : id;
        if (owned.includes(nid)) refund += m ? m.price : 0; else owned.push(nid);
      });
      const eq = {};
      Object.entries(cl.equipped).forEach(([k, id]) => { const m = migrateOld(id); if (m && CHAR_OF_KID[k]) eq[CHAR_OF_KID[k]] = m.id; else if (CHARS[k]) eq[k] = id; });
      cl.owned = owned.filter(id => ITEMS.some(it => it.id === id)); cl.equipped = eq;
      if (refund) { p.starsSpent = Math.max(0, p.starsSpent - refund); cl.refunded = (cl.refunded || 0) + refund; }
      cl.v = 2;
    }
    if (cl.v < 3) {
      /* Lia (v3): visuais que saíram viram os novos, com o mesmo preço ou desbloqueio */
      const MAP3 = { 'melissa-inverno': 'melissa-skate', 'melissa-explorador': 'melissa-musica', 'teen-melissa-streetwear': 'teen-melissa-skate', 'teen-melissa-inverno': 'teen-melissa-pijama', 'teen-melissa-explorador': 'teen-melissa-musica' };
      cl.owned = [...new Set(cl.owned.map(id => MAP3[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP3[cl.equipped[k]]) cl.equipped[k] = MAP3[cl.equipped[k]]; });
      cl.v = 3;
    }
    if (cl.v < 4) {
      /* Bia (v4): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP4 = { 'livia-inverno': 'livia-skate', 'livia-explorador': 'livia-musica', 'livia-pijama': 'livia-gamer', 'teen-livia-streetwear': 'teen-livia-gamer', 'teen-livia-inverno': 'teen-livia-pijama', 'teen-livia-explorador': 'teen-livia-musica' };
      cl.owned = [...new Set(cl.owned.map(id => MAP4[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP4[cl.equipped[k]]) cl.equipped[k] = MAP4[cl.equipped[k]]; });
      cl.v = 4;
    }
    if (cl.v < 5) {
      /* Téo adolescente (v5): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP5 = { 'teen-lucas-casual': 'teen-lucas-gamer', 'teen-lucas-streetwear': 'teen-lucas-skate', 'teen-lucas-inverno': 'teen-lucas-pijama', 'teen-lucas-escolar': 'teen-lucas-musica', 'teen-lucas-explorador': 'teen-lucas-detetive' };
      cl.owned = [...new Set(cl.owned.map(id => MAP5[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP5[cl.equipped[k]]) cl.equipped[k] = MAP5[cl.equipped[k]]; });
      cl.v = 5;
    }
    if (cl.v < 6) {
      /* Téo criança (v6): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP6 = { 'lucas-casual': 'lucas-gamer', 'lucas-inverno': 'lucas-piloto', 'lucas-escolar': 'lucas-musica', 'lucas-explorador': 'lucas-detetive' };
      cl.owned = [...new Set(cl.owned.map(id => MAP6[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP6[cl.equipped[k]]) cl.equipped[k] = MAP6[cl.equipped[k]]; });
      cl.v = 6;
    }
    if (cl.v < 7) {
      /* Lucas adolescente (v7): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP7 = { 'teen-caio-casual': 'teen-caio-gamer', 'teen-caio-streetwear': 'teen-caio-skate', 'teen-caio-inverno': 'teen-caio-pijama', 'teen-caio-escolar': 'teen-caio-musica', 'teen-caio-explorador': 'teen-caio-detetive', 'teen-caio-fantasia': 'teen-caio-piloto' };
      cl.owned = [...new Set(cl.owned.map(id => MAP7[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP7[cl.equipped[k]]) cl.equipped[k] = MAP7[cl.equipped[k]]; });
      cl.v = 7;
    }
    if (cl.v < 8) {
      /* Lucas criança (v8): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP8 = { 'caio-casual': 'caio-gamer', 'caio-inverno': 'caio-skate', 'caio-escolar': 'caio-musica', 'caio-explorador': 'caio-detetive', 'caio-fantasia': 'caio-piloto' };
      cl.owned = [...new Set(cl.owned.map(id => MAP8[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP8[cl.equipped[k]]) cl.equipped[k] = MAP8[cl.equipped[k]]; });
      cl.v = 8;
    }
    ITEMS.filter(it => !it.unlock).forEach(it => { if (!cl.owned.includes(it.id)) cl.owned.push(it.id); });   // casual é grátis
    return p;
  }
  const owns = (p, id) => ensure(p).closet.owned.includes(id);
  const itemsFor = (p, char) => (isNew(char, bandOf(p)) ? ITEMS.filter(it => it.char === char && it.ages.includes(bandOf(p))) : []);
  function status(p, it, stats) {
    if (owns(p, it.id)) return { owned: true };
    const u = it.unlock || {};
    if (u.price != null) return { buy: true, price: u.price, can: balance(p) >= u.price, label: `${u.price} estrelas` };
    if (u.medal) return (p.medals || []).includes(u.medal) ? { free: true, label: `Liberado pela medalha "${medalName(u.medal)}"` } : { locked: true, label: `Ganhe a medalha "${medalName(u.medal)}"${medalHow(u.medal)}` };
    if (u.special) return (p.medals || []).includes(u.special) ? { free: true, label: `Conquista especial "${medalName(u.special)}"` } : { locked: true, label: `Ganhe a medalha "${medalName(u.special)}"${medalHow(u.special)}` };
    if (u.activities) return stats.rounds >= u.activities ? { free: true, label: `Liberado por ${u.activities} atividades` } : { locked: true, label: `Conclua ${u.activities} atividades (já fez ${Math.min(stats.rounds, u.activities)} de ${u.activities})` };
    return { free: true, label: '' };
  }
  /** visual equipado do personagem atual (só se for da faixa do jogador) */
  function equipped(p, charArg) {
    if (!p) return null;
    ensure(p);
    const c = charArg || charOf(p); if (!c || !isNew(c, bandOf(p))) return null;
    const it = ITEMS.find(x => x.id === p.closet.equipped[slotOf(p, c)]);
    return it && it.ages.includes(bandOf(p)) && owns(p, it.id) ? it : null;
  }
  const equippedSrc = p => { const it = equipped(p); return it ? src(it) : null; };
  /** visual que aparece agora: a roupa equipada ou o visual original do personagem */
  const current = p => (hasLib(p) ? (equipped(p) || ORIGINAL(charOf(p), bandOf(p))) : null);

  /* ---------- peças visuais reutilizáveis ---------- */
  /** corpo inteiro do visual (roupa ou original) */
  function figure(p, it, opts = {}) {
    const show = it || current(p);
    if (show) return `<div class="wr-fig body ${opts.cls || ''}"><img src="${src(show)}" alt="${e(opts.label || show.name)}" draggable="false"></div>`;
    const kid = p && p.avatar && p.avatar.kid;
    if (kid && Char3D.KIDS.includes(kid)) return `<div class="wr-fig portrait ${opts.cls || ''}"><img src="${Char3D.src(kid, 'alegria', p.visualAge || p.age)}" alt="${e(opts.label || 'Visual original')}"></div>`;
    return `<div class="wr-fig portrait ${opts.cls || ''}">${Avatar.render(p.avatar)}</div>`;
  }
  /** corpo inteiro para telas que antes mostravam o mascote (ou null na faixa sem biblioteca) */
  const look = (p, opts = {}) => (current(p) ? figure(p, null, opts) : null);
  /** rosto recortado de uma imagem da biblioteca */
  function face(it, title) {
    const [cx, ty] = FACE[it.id] || [200, 50];
    const S = 210;
    return `<span class="kid-thumb outfit-face" role="img" aria-label="${e(title || 'Personagem')}"><img src="${src(it)}" alt="" draggable="false" style="width:${(400 / S * 100).toFixed(1)}%;left:${(-(cx - S / 2) / S * 100).toFixed(1)}%;top:${(-(ty - 6) / S * 100).toFixed(1)}%"></span>`;
  }
  /** retrato do personagem no modelo novo (expressão alegre, criança ou adolescente) */
  const portrait = (kid, age, title) => `<span class="kid-thumb" role="img" aria-label="${e(title || 'Personagem')}"><img src="${Char3D.src(kid, 'alegria', age)}" alt="" draggable="false"></span>`;
  /** foto de perfil: rosto do visual atual; na faixa sem biblioteca, a foto de sempre */
  function photo(p, opt = {}) {
    const it = current(p);
    if (it && isNew(it.char, bandOf(p))) return face(it, opt.title);
    const kid = p && p.avatar && p.avatar.kid;
    if (kid && Char3D.KIDS.includes(kid)) return portrait(kid, p.visualAge || p.age, opt.title);
    return Avatar.render(p.avatar, Object.assign({ age: p.visualAge || p.age }, opt));
  }

  /* ======================= TELA ======================= */
  async function screen(root, params = {}) {
    const p = ensure(App.profile);
    const cur = App.stack[App.stack.length - 1];
    const stats = await Engine.statsFor(p);
    if (App.stack[App.stack.length - 1] !== cur) return;
    const band = bandOf(p);
    let cat = 'todos', trying = null;
    const save = async msg => { try { await DB.profiles.save(p); } catch (err) { console.error(err); U.toast('Não foi possível salvar.', 'err'); return false; } App.updateTopbar(); if (msg) U.toast(msg, 'ok'); return true; };

    const draw = () => {
      const kid = kidOf(p);
      const list = kid ? itemsFor(p, kid) : [];
      const eq = equipped(p);
      const tIt = trying && ITEMS.find(x => x.id === trying);
      const show = tIt || eq;
      const cats = ['todos', 'inventario'].concat([...new Set(list.map(it => it.cat))]);
      const visible = list.filter(it => cat === 'todos' || (cat === 'inventario' ? owns(p, it.id) : it.cat === cat));
      root.innerHTML = `<section class="screen hub wardrobe">
        <div class="page-head" style="--at:#ebe4fc"><span class="ph-art"><img src="assets/ui/trophy.webp" alt=""></span><div><h2 class="screen-title">Loja das Conquistas</h2><p class="screen-sub">${band === 'd' ? 'Coleção adolescente' : 'Coleção infantil'} · ${e(BANDS[band])}. Experimente, compre com estrelas e escolha seu visual.</p></div></div>
        <div class="wr-top">
          <div class="wr-preview card">${figure(p, show)}
            <div class="wr-trying">${tIt ? `<b>Experimentando:</b> ${e(tIt.name)}` : `<b>Visual atual:</b> ${e(eq ? eq.name : 'Original')}`}</div>
            <div class="wr-actions" id="acts"></div>
          </div>
          <div class="wr-side">
            <div class="wr-wallet card"><img src="assets/ui/star.webp?v=2" alt=""><div><b>${balance(p)}</b><span>estrelas para usar</span></div><span class="wr-total">${p.stars || 0} ganhas no total</span></div>
            <div class="card wr-chars"><b>Personagem</b><div class="wr-kids">${Object.keys(CHARS).map(c => `<button class="wr-kid ${c === kid ? 'on' : ''}" data-k="${c}" aria-pressed="${c === kid}" aria-label="${e(CHARS[c].name)}">${portrait(CHARS[c].kid, p.visualAge || p.age, CHARS[c].name)}<span>${e(CHARS[c].name)}</span></button>`).join('')}</div></div>
          </div>
        </div>
        ${list.length ? `<div class="chips wr-cats" role="tablist">${cats.map(c => `<button class="chip-btn ${c === cat ? 'active' : ''}" data-c="${c}">${c === 'todos' ? 'Todos' : c === 'inventario' ? 'Meu inventário' : e(catLabel(c))}</button>`).join('')}</div>
        <div class="wr-grid">${visible.map(it => itemCard(it, status(p, it, stats), eq)).join('') || '<p class="muted">Nada por aqui ainda.</p>'}</div>`
        : `<div class="card note-soon"><h3>Coleção em produção</h3><p>${kid ? `As roupas de corpo inteiro para ${e(BANDS[band])} ainda estão sendo produzidas. Enquanto isso, seu personagem aparece com o visual original e você continua juntando estrelas.` : 'Escolha um dos personagens acima para ver as roupas.'}</p></div>`}
        <p class="small muted" style="margin-top:14px">Itens comprados ficam no inventário e nunca são cobrados de novo.</p>
      </section>`;
      U.$('#acts', root).innerHTML = actions(tIt, eq);
      bind();
    };
    function itemCard(it, st, eq) {
      const on = eq && eq.id === it.id;
      const tag = on ? 'Equipado' : st.owned ? (it.unlock ? 'No inventário' : 'Grátis') : st.buy ? `${st.price} estrelas` : st.free ? 'Liberado' : 'Bloqueado';
      const tagHtml = !on && !st.owned && st.buy ? `<img class="star-ic" src="assets/ui/star.webp?v=2" alt=""> ${st.price}` : e(tag);
      return `<button class="wr-item ${on ? 'equipped' : ''} ${st.locked ? 'locked' : ''}" data-i="${it.id}" aria-label="${e(it.name)}. ${e(tag)}">
        <div class="wr-thumb"><img src="${src(it)}" alt="" loading="lazy"></div><b>${e(it.name)}</b><span class="wr-cat">${e(it.catName)}</span>
        <span class="wr-tag ${st.owned || on ? 'own' : st.locked ? 'lock' : ''}">${tagHtml}</span>${st.locked ? `<span class="wr-how">${e(st.label)}</span>` : ''}</button>`;
    }
    function actions(tIt, eq) {
      if (!tIt) return eq ? `<button class="btn secondary" id="orig">Voltar ao visual original</button>` : '<p class="small muted">Toque em uma roupa para experimentar.</p>';
      const st = status(p, tIt, stats);
      const back = '<button class="btn secondary" id="back">Desfazer prova</button>';
      if (st.owned) return `<button class="btn success" id="equip">Equipar e salvar</button>${back}`;
      if (st.buy) return `<button class="btn accent" id="buy" ${st.can ? '' : 'disabled'}>Comprar por ${st.price} <img class="star-ic" src="assets/ui/star.webp?v=2" alt=""></button>${back}${st.can ? '' : `<p class="small muted">Faltam ${st.price - balance(p)} estrelas. Continue jogando!</p>`}`;
      if (st.free) return `<button class="btn success" id="claim">Pegar e equipar</button>${back}<p class="small muted">${e(st.label)}</p>`;
      return `${back}<p class="small muted">${e(st.label)}</p>`;
    }
    function bind() {
      const kid = kidOf(p);
      U.$$('.wr-cats .chip-btn', root).forEach(b => b.onclick = () => { cat = b.dataset.c; Audio.sfx('tap'); draw(); });
      U.$$('.wr-kid', root).forEach(b => b.onclick = async () => { p.avatar.kid = CHARS[b.dataset.k].kid; trying = null; Audio.sfx('select'); await save(); draw(); });
      U.$$('.wr-item', root).forEach(b => b.onclick = () => {
        const it = ITEMS.find(x => x.id === b.dataset.i); const eq = equipped(p);
        trying = eq && eq.id === it.id ? null : it.id; Audio.sfx('tap');
        Audio.speak(trying ? `Experimentando: ${it.name}.` : `${it.name}. Este é o seu visual.`);
        draw(); U.$('.wr-preview', root).scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      const it = trying && ITEMS.find(x => x.id === trying);
      const b = id => U.$('#' + id, root);
      if (b('back')) b('back').onclick = () => { trying = null; draw(); };
      if (b('orig')) b('orig').onclick = async () => { delete p.closet.equipped[slotOf(p, kid)]; Audio.sfx('select'); await save('Visual original de volta. Suas roupas continuam no inventário.'); draw(); };
      if (b('equip')) b('equip').onclick = async () => { p.closet.equipped[slotOf(p, it.char)] = it.id; trying = null; Audio.sfx('select'); await save('Aparência salva!'); draw(); };
      if (b('claim')) b('claim').onclick = async () => {
        if (!status(p, it, stats).free) return;
        if (!owns(p, it.id)) p.closet.owned.push(it.id);
        p.closet.equipped[slotOf(p, it.char)] = it.id; trying = null;
        Audio.sfx('unlock'); await save(`${it.name} é seu!`); draw();
      };
      if (b('buy')) b('buy').onclick = async () => {
        const st = status(p, it, stats);
        if (st.owned) { U.toast('Você já tem este item.'); return; }
        if (!st.buy || !st.can) return;
        const ok = await U.modal({ title: 'Comprar item', body: `<p>Comprar <b>${e(it.name)}</b> por <b>${st.price} estrelas</b>?</p><p class="small muted">Você tem ${balance(p)} estrelas para usar. Depois da compra, ficarão ${balance(p) - st.price}.</p>`, buttons: [{ label: 'Agora não', value: false, cls: 'secondary' }, { label: 'Comprar', value: true, cls: 'accent' }] });
        if (!ok || owns(p, it.id) || balance(p) < st.price) return;   // protege contra toque duplo e saldo negativo
        p.starsSpent = (p.starsSpent || 0) + st.price;
        p.closet.owned.push(it.id); p.closet.equipped[slotOf(p, it.char)] = it.id; trying = null;
        Engine.logEvent(p.id, { module: 0, activityId: 'loja', questionId: it.id, skill: 'Loja das Conquistas', type: 'shop', choice: `${it.name} (${st.price} estrelas)` });
        Audio.sfx('reward'); await save(`Comprado! ${it.name} já está equipado.`); draw();
      };
    }
    draw();
    Narrator.say([`Loja das conquistas. Você tem ${balance(p)} estrelas para usar.`]);
  }

  return { screen, ITEMS, CATS, TEEN_CATS, CHARS, BANDS, PENDING, slotOf, bandOf, balance, ensure, equipped, equippedSrc, current, look, figure, photo, face, itemsFor, status, charOf, hasLib };
})();

;
/* ===== js/telas/screens.js ===== */
/* =========================================================
   screens.js — telas do jogador
   Cada tela recebe (root, params) e desenha seu conteúdo.
   ========================================================= */
'use strict';

const Screens = (() => {
  const e = U.esc;

  /* ---------- Tela inicial ---------- */
  function splash(root) {
    root.innerHTML = `<section class="screen splash">
      <div class="hello-banner splash-banner">
        <div class="hb-text"><h1>Conexões</h1><p>Desenvolvendo Habilidades<br>No seu ritmo.</p></div>
        <img class="hb-char" src="assets/ui/banner-teo.webp?v=3" alt="Téo sorrindo" draggable="false">
      </div>
      <p class="splash-desc">Descubra emoções, converse, faça amigos e explore novos lugares!</p>
      <div class="splash-friends">
        ${[['bia', 'alegria'], ['caio', 'alegria'], ['jessye', 'alegria'], ['lia', 'alegria']].map(([k, em]) => `<div class="friend">${Char3D.html(k, em, { sound: false, mode: 'head' })}</div>`).join('')}
      </div>
      <div class="splash-actions">
        <button class="btn accent big" id="go-play">${Icons.get('play')} Começar</button>
        <button class="btn secondary" id="go-parent">${Icons.get('pais')} Área dos responsáveis</button>
        <button class="btn secondary" id="go-pro">👩‍⚕️ Área do profissional</button>
      </div>
      ${DB.isMemoryMode() ? '<p class="note" style="margin-top:20px">Atenção: este navegador não permite salvar dados. O progresso será perdido ao fechar.</p>' : ''}
    </section>`;
    Audio.setLast(Narrator.line('splash', { band: 'crianca' }));
    U.$('#go-play', root).onclick = () => { Audio.sfx('tap'); App.go('profiles'); };
    U.$('#go-parent', root).onclick = () => Parent.open();
    U.$('#go-pro', root).onclick = () => Parent.openPro();
  }

  /* ---------- Seleção de perfil ---------- */
  async function profiles(root) {
    let list = [];
    try { list = (await DB.profiles.all()).filter(p => !p.arquivado); } catch (err) { U.toast('Erro ao carregar perfis.', 'err'); }   // arquivado = só anotações do profissional
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Quem vai jogar?</h2>
      <p class="screen-sub">Toque no seu personagem.</p>
      <div class="grid grid-4" id="plist"></div>
    </section>`;
    const grid = U.$('#plist', root);
    list.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0)).forEach(p => {
      const b = U.el(`<button class="profile-card" aria-label="Jogar como ${e(p.name)}">
        <div class="avatar-wrap">${Wardrobe.photo(Wardrobe.ensure(p))}</div>
        <div class="pname">${e(p.name)}</div><div class="muted small"><img class="star-ic" src="assets/ui/star.webp?v=2" alt=""> ${p.stars || 0} · Nível ${p.level}</div></button>`);
      b.onclick = async () => { Audio.sfx('tap'); await App.setProfile(p); App.go('menu', {}, { reset: true }); };
      grid.appendChild(b);
    });
    const add = U.el(`<button class="profile-card add"><span class="plus">＋</span>Novo jogador</button>`);
    add.onclick = () => App.go('newProfile');
    grid.appendChild(add);
    Audio.setLast(Narrator.line('chooseProfile'));
  }

  /* ---------- Cadastro / edição de perfil ---------- */
  function profileForm(root, params = {}) {
    const p = params.profile || null;
    let level = p ? p.level : 2;
    root.innerHTML = `<section class="screen" style="max-width:640px;margin:0 auto">
      <h2 class="screen-title">${p ? 'Editar jogador' : 'Novo jogador'}</h2>
      <p class="screen-sub">${p ? 'Atualize os dados do perfil.' : 'Peça ajuda a um adulto para preencher.'}</p>
      <form class="card" id="pform" novalidate>
        <div class="field"><label for="f-name">Nome ou apelido</label>
          <input id="f-name" maxlength="30" autocomplete="off" value="${p ? e(p.name) : ''}" placeholder="Ex.: Pedro">
          <span class="error" id="err-name"></span></div>
        <div class="field"><label for="f-age">Idade</label>
          <input id="f-age" type="number" inputmode="numeric" min="1" max="17" value="${p ? p.age : ''}" placeholder="1 a 17">
          <span class="error" id="err-age"></span></div>
        <div class="field"><label>Como as frases falam com o jogador</label>
          <span class="hint">Ex.: "Você está preparado?" ou "Você está preparada?". Segue o personagem escolhido, ou fica fixo.</span>
          <div class="seg" id="fgen">${Object.entries(Gender.MODES).map(([v, l]) => `<button type="button" data-g="${v}">${v === 'auto' ? 'Pelo personagem' : l}</button>`).join('')}</div></div>
        ${p ? '' : `<p class="note small">Não é preciso escolher nível: depois de salvar começa uma brincadeira de descoberta, e o jogo ajusta sozinho a dificuldade de cada habilidade.</p>`}
        <div class="field"><label>Como prefere participar</label>
          ${Object.entries(Personal.LEARN).map(([k, l]) => `<label class="chk"><input type="checkbox" data-l="${k}"> ${l}</label>`).join('')}
          <span class="hint">Nenhuma atividade exige fala: dá para responder tocando em imagens, símbolos ou texto.</span></div>
        <div class="row"><button type="button" class="btn secondary" id="cancel">Cancelar</button><span class="spacer"></span>
          <button type="submit" class="btn success">${p ? 'Salvar' : 'Continuar ➜'}</button></div>
      </form></section>`;
    // nível e dificuldade não são escolhidos no cadastro: vêm da idade e da avaliação inicial
    // (o profissional pode ajustar na área dos responsáveis, aba 📈 Níveis)
    const drawLevels = () => { };
    let diff = p ? Personal.difficulty(p) : 2;
    let learn = p && p.learn ? p.learn.slice() : ['imagens', 'texto', 'audio'];
    let gen = p && (p.gender === 'm' || p.gender === 'f') ? p.gender : 'auto';
    const drawGen = () => U.$$('#fgen button', root).forEach(b => { b.classList.toggle('active', b.dataset.g === gen); b.setAttribute('aria-pressed', b.dataset.g === gen); });
    U.$$('#fgen button', root).forEach(b => b.onclick = () => { gen = b.dataset.g; drawGen(); });
    drawGen();
    const drawExtra = () => {
      U.$$('input[data-l]', root).forEach(c => { c.checked = learn.includes(c.dataset.l); });
    };
    U.$$('input[data-l]', root).forEach(c => c.onchange = () => { learn = U.$$('input[data-l]', root).filter(x => x.checked).map(x => x.dataset.l); });
    drawExtra();
    U.$('#f-age', root).addEventListener('change', ev => { const a = parseInt(ev.target.value, 10); if (a >= 1 && a <= 17 && p) { if (p.levelAuto !== false) level = Content.levelForAge(a); return; }
      if (a >= 1 && a <= 17) { level = Content.levelForAge(a); diff = Personal.defaultDifficulty(a); learn = a <= 5 ? ['imagens', 'audio'] : ['imagens', 'texto', 'audio']; drawLevels(); drawExtra(); } });
    U.$('#cancel', root).onclick = () => App.back();
    U.$('#pform', root).onsubmit = async ev => {
      ev.preventDefault();
      const name = U.$('#f-name', root).value.trim();
      const age = parseInt(U.$('#f-age', root).value, 10);
      let ok = true;
      U.$('#err-name', root).textContent = ''; U.$('#err-age', root).textContent = '';
      if (!name || name.length < 1 || name.length > 30) { U.$('#err-name', root).textContent = 'Digite um nome ou apelido (até 30 letras).'; ok = false; }
      if (!Number.isInteger(age) || age < 1 || age > 17) { U.$('#err-age', root).textContent = 'Digite uma idade entre 1 e 17 anos.'; ok = false; }
      if (!ok) return;
      try {
        if (p) {
          Object.assign(p, { name, age, level, learn, gender: gen });
          await DB.profiles.save(p);
          if (App.profile && App.profile.id === p.id) await App.setProfile(p);
          U.toast('Perfil atualizado.', 'ok');
          App.back();
        } else {
          const np = {
            name, age, level, avatar: Object.assign({}, Avatar.DEFAULT, { kid: U.pick(Char3D.KIDS) }), startDate: Date.now(),
            prefs: App.defaultPrefs(level), xp: 0, stars: 0, medals: [], adapt: {}, lastActive: Date.now(),
            difficulty: diff, learn, duration: age <= 3 ? 'curta' : 'media', autoAdapt: true, gender: gen
          };
          np.level = Content.levelForAge(age); np.prefs = App.defaultPrefs(np.level);
          np.difficulty = Personal.defaultDifficulty(age);
          np.id = await DB.profiles.save(np);
          await App.setProfile(np);
          // avaliação inicial automática, direto na primeira pergunta; depois, a escolha do avatar
          App.go('assess', { restart: true, kind: 'inicial', auto: true, then: 'avatar', thenParams: { isNew: true } }, { replace: true });
        }
      } catch (err) { console.error(err); U.toast('Não foi possível salvar o perfil.', 'err'); }
    };
    U.$('#f-name', root).focus();
  }

  /* ---------- Editor de avatar ---------- */
  function avatar(root, params = {}) {
    const p = App.profile;
    const a = Object.assign({}, Avatar.DEFAULT, p.avatar);
    let cat = 0;
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">${params.isNew ? 'Crie seu personagem' : 'Meu personagem'}</h2>
      <p class="screen-sub">Escolha quem vai ser você no jogo. Tudo é salvo automaticamente.</p>
      <div class="avatar-editor">
        <div class="avatar-preview card">
          <div class="big-avatar" id="prev"></div>
          <div class="chips av-emos" id="av-emos" aria-label="Ver as expressões"></div>
          <div class="field" style="margin-top:14px"><label for="av-name">Nome do personagem</label>
            <input id="av-name" maxlength="30" value="${e(a.charName || p.name)}"></div>
          <button class="btn success block" id="done">Pronto! ✓</button>
        </div>
        <div class="card"><div class="tabs" role="tablist" id="tabs"></div><div class="swatches" id="sw"></div></div>
      </div></section>`;
    const prev = U.$('#prev', root), tabs = U.$('#tabs', root), sw = U.$('#sw', root);
    const save = async () => { p.avatar = Object.assign({}, a); try { await DB.profiles.save(p); App.updateTopbar(); } catch (err) { U.toast('Não foi possível salvar o avatar.', 'err'); } };
    if (!a.kid) a.kid = 'desenho';
    if (({ duda: 1, davi: 1 })[a.kid]) a.kid = ({ duda: 'lia', davi: 'teo' })[a.kid];                 // perfis antigos continuam com o desenho que já tinham
    let showEmo = 'alegria';
    const KID_CAT = { key: 'kid', label: 'Personagem' };
    const draw = () => {
      const isKid = a.kid !== 'desenho';
      const cats = isKid ? [KID_CAT] : [KID_CAT].concat(Avatar.CATEGORIES);
      if (cat >= cats.length) cat = 0;
      const key3d = JSON.stringify(a) + showEmo;
      if (prev.dataset.k !== key3d) {
        prev.dataset.k = key3d;
        prev.innerHTML = Char3D.html(Avatar.to3D(a), isKid ? showEmo : (a.expression || 'alegria'), { controls: true, label: 'Seu personagem' });
      }
      const emoRow = U.$('#av-emos', root);
      emoRow.innerHTML = isKid ? Content.EMOTIONS.filter(x => Char3D.has(x.id)).map(x => `<button class="chip-btn ${x.id === showEmo ? 'active' : ''}" data-emo="${x.id}">${e(x.label)}</button>`).join('') : '';
      emoRow.querySelectorAll('.chip-btn').forEach(b => b.onclick = () => {
        showEmo = b.dataset.emo; prev.dataset.k = JSON.stringify(a) + showEmo;
        emoRow.querySelectorAll('.chip-btn').forEach(x => x.classList.toggle('active', x === b));
        Char3D.play(prev, showEmo);
      });
      tabs.innerHTML = '';
      cats.forEach((c, i) => {
        const t = U.el(`<button class="tab ${i === cat ? 'active' : ''}" role="tab" aria-selected="${i === cat}">${e(c.label)}</button>`);
        t.onclick = () => { cat = i; draw(); Audio.sfx('tap'); };
        tabs.appendChild(t);
      });
      const c = cats[cat];
      sw.innerHTML = '';
      sw.classList.toggle('kids', c.key === 'kid');
      if (c.key === 'kid') {
        Char3D.KIDS.concat('desenho').forEach(k => {
          const label = k === 'desenho' ? 'Meu desenho' : Char3D.names(k);
          const visual = k === 'desenho' ? Avatar.render(a, { forceDrawing: true }) : `<span class="kid-thumb"><img src="${Char3D.src(k, 'alegria')}" alt="" draggable="false"></span>`;
          const b = U.el(`<button class="swatch kid-sw ${a.kid === k ? 'selected' : ''}" aria-pressed="${a.kid === k}" aria-label="${e(label)}">${visual}<span>${e(label)}</span></button>`);
          b.onclick = () => { a.kid = k; showEmo = 'alegria'; if (k !== 'desenho') Char3D.preload(k); Audio.sfx('select'); draw(); save(); };
          sw.appendChild(b);
        });
        return;
      }
      c.items.forEach(it => {
        const unlocked = Avatar.isUnlocked(it, p.stars || 0, App.unlockAll);
        let visual;
        if (c.kind === 'color') visual = `<span class="dot" style="background:${it.value}"></span>`;
        else visual = Avatar.render(Object.assign({}, a, { [c.key]: it.id }), Object.assign({ forceDrawing: true }, c.key === 'expression' ? { expression: it.id } : {}));
        const b = U.el(`<button class="swatch ${a[c.key] === it.id ? 'selected' : ''} ${unlocked ? '' : 'locked'}" aria-pressed="${a[c.key] === it.id}" aria-label="${e(it.label)}${unlocked ? '' : ' (bloqueado)'}">
          ${unlocked ? '' : '<span class="lock">🔒</span>'}${visual}<span>${e(it.label)}</span></button>`);
        b.onclick = () => {
          if (!unlocked) { U.toast(`Junte ${it.unlockAt} estrelas para liberar! Você tem ${p.stars || 0}.`); Audio.speak(`Junte ${it.unlockAt} estrelas para liberar.`); return; }
          a[c.key] = it.id;
          Audio.sfx('select'); draw(); save();
        };
        sw.appendChild(b);
      });
    };
    draw();
    U.$('#av-name', root).addEventListener('input', ev => { a.charName = ev.target.value.trim().slice(0, 30); save(); });
    U.$('#done', root).onclick = async () => { await save(); Audio.sfx('reward'); App.go('menu', {}, { replace: params.isNew }); if (params.isNew) U.toast(`Bem-{vindo|vinda}, ${p.name}!`, 'ok'); };
    if (params.isNew) Narrator.say([Narrator.line('avatar')]); else Audio.setLast(Narrator.line('avatar'));
  }

  /* ---------- Introdução do módulo ---------- */
  function module(root, params) {
    const m = Content.MODULES.find(x => x.id === params.id);
    if (!m) return App.go('menu');
    if (m.id === 5) return places(root, m);
    const extra = m.id === 1
      ? `<div class="card" style="margin-top:16px"><h3>Conheça as emoções</h3><p class="muted small">Toque em um rosto para ouvir o nome da emoção.</p><div class="grid grid-4" id="emos"></div></div>`
      : m.id === 3 ? `<button class="btn secondary block" id="to-aac" style="margin-top:14px">${Icons.get('prancha')} Abrir a prancha de comunicação</button>` : '';
    root.innerHTML = `<section class="screen activity">
      <div class="card intro-card" style="--ac:${UI.ACT[m.id].color};--at:${UI.ACT[m.id].tint}">
        <div class="intro-art3d" aria-hidden="true">${UI.art(UI.ACT[m.id].art)}</div>
        <h2 class="screen-title">${e(m.title)}</h2>
        <p class="muted">${e(m.desc)}</p>
        <button class="btn accent big" id="start">${Icons.get('play')} Começar atividade</button>
      </div>${extra}</section>`;
    U.$('#start', root).onclick = () => { Audio.sfx('tap'); App.go('activity', { module: m.id }); };
    // modo automático: o jogo escolhe o nível sozinho (sem pedir escolha à criança)
    if (typeof Adaptive !== 'undefined' && Adaptive.isAuto(App.profile)) {
      U.$('#start', root).insertAdjacentHTML('beforebegin', `<p class="small muted diff-auto" style="margin:4px 0 12px">✨ O nível se ajusta sozinho conforme você joga.</p>`);
    } else {
      const dp = U.el(`<div class="diff-box"><span class="small muted">Nível das atividades (pode mudar quando quiser):</span></div>`);
      dp.appendChild(Personal.diffPicker(App.profile, m.id));
      U.$('#start', root).before(dp);
    }
    if (m.optional) U.$('#start', root).insertAdjacentHTML('afterend', '<p class="small muted" style="margin-top:10px">Este módulo é opcional. Os sons são suaves e você pode ajustar o volume.</p>');
    if (m.id === 3) U.$('#to-aac', root).onclick = () => App.go('aac');
    if (m.id === 1) {
      const g = U.$('#emos', root);
      Content.EMOTIONS.filter(x => x.levels.some(l => l <= App.profile.level + 1)).forEach((em, i) => {
        const b = U.el(`<button class="emo-card" aria-label="${e(em.label)}">${Char3D.has(em.id) ? Char3D.html(Content.NPCS[i % Content.NPCS.length], em.id, { static: true, sound: false, label: em.label }) : `<span class="emo-emoji" aria-hidden="true">${em.emoji}</span>`}<span>${e(em.label)}</span></button>`);
        b.onclick = ev => { if (!ev.target.closest('.c3d')) Char3D.play(b); Narrator.say([`${em.label}.`, Narrator.simplify(em.desc)], { force: true }); };
        g.appendChild(b);
      });
    }
    Narrator.say([Narrator.line('moduleIntro', { title: m.title, desc: m.desc })]);
  }

  /* ---------- Módulo 5: escolha do lugar ---------- */
  function places(root, m) {
    const stars = App.profile.stars || 0;
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">${e(m.title)}</h2><p class="screen-sub">Escolha um lugar para explorar.</p>
      <div class="grid grid-3" id="pl"></div></section>`;
    const g = U.$('#pl', root);
    Content.PLACES.forEach(pl => {
      const open = App.unlockAll || stars >= pl.unlockAt;
      const b = U.el(`<button class="place-card ${open ? '' : 'locked'}" aria-label="${e(pl.name)}${open ? '' : ' (bloqueado)'}">
        ${Scenery.svg(pl.id)}${open ? '' : `<span class="lock">${Icons.get('lock')} ${pl.unlockAt} ${Icons.get('star')}</span>`}<span class="pt">${e(pl.name)}</span></button>`);
      b.onclick = () => {
        if (!open) { U.toast(`Junte ${pl.unlockAt} estrelas para visitar este lugar. Você tem ${stars}.`); Audio.speak(`Junte ${pl.unlockAt} estrelas para visitar este lugar.`); return; }
        Audio.sfx('tap'); App.go('activity', { module: 5, placeId: pl.id });
      };
      g.appendChild(b);
    });
    Narrator.say([Narrator.line('places')]);
  }

  /* ---------- Atividade (rodada de perguntas) ---------- */
  function activity(root, params) {
    const round = Engine.start(App.profile, params.module, { placeId: params.placeId });
    if (!round.questions.length) { U.toast('Não há atividades para este nível ainda.'); return App.back(); }
    const mod = Content.MODULES.find(m => m.id === params.module);

    const renderQ = () => {
      const q = Engine.current();
      if (Games.handles(q)) return Games.render(root, q, { next: goNext });
      const r = Engine.getRound();
      const placeObj = Content.place(q.place || q.scene || params.placeId);
      const chars = (q.visual && q.visual.chars) || [];
      root.innerHTML = `<section class="screen activity">
        ${ActKit.head(mod.title, { index: r.index, total: r.questions.length })}
        ${ActKit.body(q.kind === 'emotion-pick' ? '' : `<div class="scene">${Scenery.svg(placeObj ? placeObj.id : 'estudio', mod.id, { text: q.prompt, setting: q.setting })}
          ${placeObj ? `<span class="scene-tag">${Icons.get('lugares')} ${e(placeObj.name)}</span>` : ''}
          ${q.visual && q.visual.char ? `<div class="scene-chars"><div class="char main">${Char3D.html(q.visual.char, q.visual.emo, { controls: true })}</div></div>` : ''}
          ${chars.length ? `<div class="scene-chars">${chars.map((c, i) => `<div class="char ${chars.length > 2 ? 'sm' : ''}" data-ci="${i}">${Char3D.html(c.npc, q.kind === 'emotion-situation' ? q.emotion : (c.expr || 'neutro'), { controls: chars.length === 1 && q.kind !== 'emotion-situation', sound: i === 0, mystery: q.kind === 'emotion-situation' })}</div>`).join('')}</div>` : ''}
          ${q.visual && q.visual.props ? `<div class="props" aria-hidden="true">${q.visual.props}</div>` : ''}
        </div>`, `
        <div class="watch hidden" id="watch">Observe ${e(Char3D.names(q.visual && q.visual.char) || 'o personagem')}…</div>
        ${ActKit.prompt(q.prompt)}
        ${ActKit.options('', { id: 'opts', cls: q.faceOptions ? 'faces' : q.options.length === 2 ? 'two' : '' })}
        <div id="fb"></div>`)}
      </section>`;
      const opts = U.$('#opts', root);
      let otherCount = 0;
      q.options.forEach((o, i) => {
        const icon = o.char ? Char3D.html(o.char, o.emotionId, { sound: false, label: o.text })
          : o.headEmo ? Char3D.html(q.optChar || 'guia', o.headEmo, { mode: 'head', static: true, sound: false, label: o.text })
          : e(o.icon || '');
        const b = U.el(ActKit.option({ cls: o.char ? 'face-opt' : '', data: { i }, iconHtml: icon, text: o.text, imgText: o.imgText, imgGenero: q.charFemale == null ? null : (q.charFemale ? 'f' : 'm') }));
        b.onclick = () => choose(i, b);
        opts.appendChild(b);
      });
      const optText = q.options.map(o => o.text).join('. ');
      const easy = App.profile && App.profile.level <= 2;
      const isEmoQ = q.kind && q.kind.startsWith('emotion');
      const npcMain = q.visual && q.visual.char;
      const askLine = q.kind === 'emotion-face'
        ? Narrator.line('askFeeling', { name: Char3D.names(npcMain), female: Narrator.isFemale(npcMain), opts: q.options.map(o => o.text.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' ou $1') })
        : q.kind === 'emotion-pick' ? Narrator.line('askWho', { emotion: q.emotion }) : q.prompt;
      U.$('.speak', root).onclick = () => Narrator.say([askLine, optText + '.'], { force: true });
      Audio.setLast(askLine + ' ' + optText + '.');
      // Emoção no rosto: o personagem demonstra por ~3 s e só então o jogo pergunta
      if (q.kind === 'emotion-face' && !document.body.classList.contains('anim-off')) {
        const watch = U.$('#watch', root), pr = U.$('#prompt', root);
        watch.classList.remove('hidden'); pr.classList.add('hidden'); opts.classList.add('hidden');
        let shown = false;
        const reveal = () => { if (shown || !opts.isConnected) return; shown = true; watch.classList.add('hidden'); pr.classList.remove('hidden'); opts.classList.remove('hidden'); Narrator.say([askLine]); };
        // sincronia: a pergunta só vem depois da animação (~3 s) E da fala de abertura
        const animEnd = new Promise(res => { root.addEventListener('c3d-end', res, { once: true }); setTimeout(res, Char3D.DURATION * 1000 / (document.body.classList.contains('anim-slow') ? 0.5 : 1) + 1500); });
        const intro = Narrator.say([Narrator.line('watch', { name: Char3D.names(npcMain), female: Narrator.isFemale(npcMain), emotion: q.emotion })]);
        Promise.all([animEnd, Promise.race([intro, new Promise(r => setTimeout(r, 9000))])]).then(() => setTimeout(reveal, 250));
        watch.onclick = reveal;
      } else {
        const pre = !isEmoQ && r.index > 0 && Math.random() < 0.35 ? Narrator.line('questionIntro') : '';
        // níveis 1 e 2: a narradora também lê as opções, para quem ainda não lê
        const readOpts = easy && q.kind !== 'emotion-face' ? (q.kind === 'emotion-pick' ? '' : 'As opções são: ' + optText + '.') : '';
        Narrator.say([pre, askLine, readOpts]);
      }

      /** Níveis 1 e 2: mostra só a primeira frase do retorno; o resto fica em "Ler mais" (para o adulto) */
      const short = t => {
        t = String(t || '');
        if (!easy) return e(t);
        const parts = t.split(/(?<=[.!?])\s+/);
        if (parts.length < 2) return e(t);
        return `${e(parts[0])} <details class="fb-more"><summary>Ler mais</summary>${e(parts.slice(1).join(' '))}</details>`;
      };
      async function choose(i, btn) {
        const res = await Engine.answer(i);
        if (!res) return;
        if (res.attempt === 1 && App.profile) Hints.update(App.profile.id, q.skill, res.expected);
        const fb = U.$('#fb', root);
        if (res.expected) {
          Audio.sfx('expected');
          btn.classList.add('chosen-expected'); FX.sparkle(btn);
          Char3D.play(btn);   // a emoção escolhida é animada
          U.$$('.option', opts).forEach(b => { b.disabled = true; if (b !== btn) b.classList.add('dim'); });
          // revela a emoção no personagem da situação
          if (q.kind === 'emotion-situation' && chars[0]) {
            const c = U.$('.char', root);
            if (c) setTimeout(() => Char3D.play(c, q.emotion), 250);
          }
          const title = U.pick(Content.MESSAGES_EXPECTED);
          const sitNpc = (chars[0] || {}).npc || (q.visual && q.visual.char);
          const opener = isEmoQ && q.kind !== 'emotion-pick'
            ? Narrator.line('correctEmotion', { name: Char3D.names(sitNpc), female: Narrator.isFemale(sitNpc), emotion: q.emotion })
            : Narrator.line('correct');
          const cheer = r.index === 2 && r.questions.length > 3 ? Narrator.line('encourage') : '';
          fb.innerHTML = `<div class="feedback expected" role="status"><div class="f-icon">${Icons.get('star')}</div><div>
            <div class="f-title">${e(isEmoQ && q.kind !== 'emotion-pick' && sitNpc ? opener : title)}</div><div>${short(res.option.feedback)}</div>
            <div class="f-actions"><button class="btn success" id="next">Continuar ${Icons.get('arrow')}</button></div></div></div>`;
          const fbSpeech = () => Narrator.say([opener, Narrator.simplify(res.option.feedback || ''), cheer]);
          // nas situações, a narradora espera o personagem começar a reagir
          if (q.kind === 'emotion-situation') setTimeout(() => { if (fb.isConnected) fbSpeech(); }, 900); else fbSpeech();
          U.$('#next', root).onclick = goNext;
          U.$('#next', root).focus();
        } else {
          otherCount++;
          Audio.sfx('other');
          btn.classList.add('chosen-other'); btn.disabled = true;
          Char3D.play(btn);
          const hq = { kind: q.kind, module: (Engine.getRound() || {}).moduleId, skill: q.skill };
          const wrongLeft = () => U.$$('.option:not(:disabled)', opts).filter(b => !q.options[+b.dataset.i].expected);
          // 1º erro: dica leve · 2º erro: sobram duas opções + dica forte · depois: mostra a resposta
          const level = otherCount === 1 && wrongLeft().length ? 1 : otherCount === 2 && wrongLeft().length >= 1 ? 2 : 3;
          Engine.markHint(level);
          const showAnswer = level === 3;
          const title = U.pick(Content.MESSAGES_OTHER);
          let extra = '', hintTxt = '';
          if (level === 1 || (level === 3 && otherCount === 1)) hintTxt = await Hints.light(App.profile && App.profile.id, hq);
          else if (level === 3 && otherCount === 2 && !q.options.some((o, j) => !o.expected && U.$(`.option[data-i="${j}"].hint-off`, opts))) hintTxt = Hints.strong(hq);
          if (level === 2) {
            hintTxt = Hints.strong(hq);
            const left = wrongLeft(); const keep = U.pick(left);
            left.forEach(b => { if (b !== keep) { b.disabled = true; b.classList.add('dim', 'hint-off'); } });
          }
          if (showAnswer) {
            const expIdx = q.options.findIndex(o => o.expected);
            const eb = U.$(`.option[data-i="${expIdx}"]`, opts);
            U.$$('.option', opts).forEach(b => { b.disabled = true; });
            if (eb) { eb.classList.add('chosen-expected', 'hint-pulse'); }
            extra = `<div style="margin-top:8px"><b>Uma ideia que pode ajudar:</b> ${e(q.options[expIdx].text)}. ${short(q.options[expIdx].feedback)}</div>`;
          }
          const hintBox = hintTxt ? `<div class="hint-box" style="margin-top:8px"><b>💡 Dica:</b> ${e(hintTxt)}</div>` : '';
          fb.innerHTML = `<div class="feedback other" role="status"><div class="f-icon">${Icons.get('bulb')}</div><div>
            <div class="f-title">${e(isEmoQ && q.kind !== 'emotion-pick' && sitNpc ? opener : title)}</div><div>${short(res.option.feedback)}</div>${hintBox}${extra}
            <div class="f-actions">${showAnswer ? '' : '<button class="btn" id="retry">Tentar novamente</button>'}<button class="btn ${showAnswer ? 'success' : 'secondary'}" id="next">${showAnswer ? 'Continuar' : 'Próxima'} ${Icons.get('arrow')}</button></div></div></div>`;
          const idx = q.options.findIndex(o => o.expected);
          Narrator.say([showAnswer ? Narrator.line('showIdea') : Narrator.line('tryAgain'), Narrator.simplify(res.option.feedback || ''), hintTxt,
            showAnswer ? `${q.options[idx].text}. ${Narrator.simplify(q.options[idx].feedback || '')}` : '']);
          const retry = U.$('#retry', root);
          if (retry) retry.onclick = () => { fb.innerHTML = ''; const first = U.$('.option:not(:disabled)', opts); if (first) first.focus(); Narrator.say([level === 2 ? 'Sobraram duas opções. Escolha uma.' : 'Escolha outra opção.']); };
          U.$('#next', root).onclick = goNext;
        }
      }
    };

    async function goNext() {
      Audio.sfx('tap');
      if (Engine.next()) renderQ();
      else {
        const result = await Engine.finish(App.profile);
        App.updateTopbar();
        App.go('reward', { result, module: params.module, placeId: params.placeId }, { replace: true });
      }
    }
    renderQ();
  }

  /* ---------- Recompensa ---------- */
  function reward(root, params) {
    const r = params.result;
    const msg = r.stars === 3 ? 'Incrível! Você foi demais!' : r.stars === 2 ? 'Muito bem! Você conseguiu!' : 'Parabéns por completar! Você está aprendendo!';
    root.innerHTML = `<section class="screen reward card" style="max-width:640px;margin:0 auto">
      ${Wardrobe.look(App.profile) ? `<div class="reward-look">${Wardrobe.look(App.profile, { label: 'Seu personagem comemorando' })}</div>` : `<div class="reward-3d">${Char3D.html(Avatar.to3D(App.profile.avatar), r.stars === 3 ? 'alegria' : 'orgulho', { controls: true, sound: false, label: 'Seu personagem comemorando' })}</div>`}
      <div class="stars" aria-label="${r.stars} estrelas">${'<span><img src="assets/ui/star.webp?v=2" alt=""></span>'.repeat(r.stars)}</div>
      <h2>${e(msg)}</h2>
      <p class="muted">Você ganhou <b>+${r.stars} estrela(s)</b> e <b>+${r.xp} pontos de experiência</b>.</p>
      <p class="small muted">Você tem ${Wardrobe.balance(App.profile)} estrelas para usar na Loja das Conquistas.</p>
      ${r.adaptMsg ? `<p class="note">${Icons.get('rocket')} ${e(r.adaptMsg)}</p>` : ''}
      ${r.unlocks.length ? `<h3>Novidades liberadas!</h3><div class="unlock-list">${r.unlocks.map(u => `<span class="unlock-chip">${Icons.get('gift')} ${e(u)}</span>`).join('')}</div>` : ''}
      ${r.newMedals.length ? `<h3>Nova medalha!</h3><div class="unlock-list">${r.newMedals.map(m => `<span class="unlock-chip">${m.icon} ${e(m.name)}</span>`).join('')}</div>` : ''}
      <div class="row" style="justify-content:center;margin-top:18px">
        <button class="btn accent" id="again">${Icons.get('replay')} Jogar de novo</button>
        <button class="btn secondary" id="home">${Icons.get('home')} Início</button>
      </div></section>`;
    Audio.sfx('reward'); FX.confetti();
    for (let i = 0; i < r.stars; i++) setTimeout(() => Audio.sfx('star'), 500 + i * 250);
    if (r.unlocks.length) setTimeout(() => Audio.sfx('unlock'), 1400);
    if (r.newMedals.length) setTimeout(() => Audio.sfx('medal'), 2000);
    setTimeout(() => Narrator.say([Narrator.line('roundEnd', { stars: r.stars }), r.newMedals.length ? Narrator.line('medal', { medal: r.newMedals.map(m => m.name).join(' e ') }) : '']), 600);
    U.$('#again', root).onclick = () => params.again ? App.go(params.again, params.againParams || {}, { replace: true }) : App.go('activity', { module: params.module, placeId: params.placeId }, { replace: true });
    U.$('#home', root).onclick = () => App.go('menu', {}, { reset: true });
  }

  /* ---------- Conquistas ---------- */
  async function achievements(root) {
    const p = App.profile, cur = App.stack[App.stack.length - 1];
    const stats = await Engine.statsFor(p);
    if (App.stack[App.stack.length - 1] !== cur) return;
    const items = [];
    Avatar.CATEGORIES.forEach(c => c.items.filter(i => i.unlockAt).forEach(i => items.push({ label: `${c.label}: ${i.label}`, at: i.unlockAt })));
    Content.PLACES.filter(pl => pl.unlockAt).forEach(pl => items.push({ label: `Lugar: ${pl.name}`, at: pl.unlockAt }));
    items.sort((a, b) => a.at - b.at);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Minhas conquistas</h2>
      <p class="screen-sub">${stats.rounds} ${stats.rounds === 1 ? 'atividade concluída' : 'atividades concluídas'} · ${p.xp || 0} pontos de experiência</p>
      ${UI.stats(p)}
      <div class="card ach-look">${Wardrobe.figure(Wardrobe.ensure(p), Wardrobe.equipped(p))}<div><b>${e(Wardrobe.equipped(p) ? 'Meu visual: ' + Wardrobe.equipped(p).name : 'Meu visual original')}</b><p class="small muted">${Wardrobe.balance(p)} estrelas para usar na loja.</p><button class="btn accent" id="to-shop">🛍️ Loja das Conquistas</button></div></div>
      <div class="card"><h3>Medalhas</h3><div class="medal-grid">
        ${Content.MEDALS.map(m => { const has = (p.medals || []).includes(m.id); return `<div class="medal ${has ? '' : 'locked'}"><div class="mi"><img src="assets/ui/medal.webp?v=2" alt=""><span>${m.icon}</span></div><b>${e(m.name)}</b><div class="small muted">${e(m.desc)}</div></div>`; }).join('')}
      </div></div>
      <div class="card" style="margin-top:16px"><h3>Coleção de prêmios</h3><ul class="list-clean">
        ${items.map(i => { const ok = App.unlockAll || (p.stars || 0) >= i.at; return `<li>${ok ? '✅' : '🔒'} ${e(i.label)} <span class="pill ${ok ? 'ok' : ''}">${i.at} <img class="star-ic" src="assets/ui/star.webp?v=2" alt=""></span></li>`; }).join('')}
      </ul></div></section>`;
    U.$('#to-shop', root).onclick = () => App.go('wardrobe');
    Narrator.say([Narrator.line('achievements', { stars: p.stars || 0, medals: (p.medals || []).length })]);
  }

  /* ---------- Cards dos personagens ---------- */
  function characters(root) {
    const lvl = App.profile ? App.profile.level : 4;
    const emos = Content.EMOTIONS.filter(x => Char3D.has(x.id) && x.levels.some(l => l <= lvl + 1));
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Personagens</h2>
      <p class="screen-sub">Toque em uma emoção para ver o personagem demonstrar.</p>
      <div class="grid grid-3" id="cards"></div></section>`;
    const g = U.$('#cards', root);
    Content.NPCS.forEach((k, i) => {
      const card = U.el(`<article class="char-card">
        <div class="studio stage">${Char3D.html(k, 'alegria', { controls: true, sound: false, static: i > 0 })}</div>
        <h3>${e(Char3D.names(k))}</h3><p class="muted small">${e(Char3D.bio(k) || '')}</p>
        <div class="chips">${emos.map(em => `<button class="chip-btn" data-emo="${em.id}">${e(em.label)}</button>`).join('')}</div></article>`);
      card.querySelectorAll('.chip-btn').forEach(b => b.onclick = () => {
        card.querySelectorAll('.chip-btn').forEach(x => x.classList.toggle('active', x === b));
        Char3D.play(U.$('.stage', card), b.dataset.emo);
        const em = Content.emo(b.dataset.emo);
        Narrator.say([`${em.label}.`, Narrator.simplify(em.desc)], { force: true });
      });
      g.appendChild(card);
    });
    Audio.setLast('Toque em uma emoção para ver o personagem demonstrar.');
  }

  /* ---------- Prancha de comunicação alternativa ----------
     Categorias, frases prontas, busca, figuras mais usadas,
     tamanho das figuras e figuras próprias com foto. */
  async function aac(root) {
    const p = App.profile;
    const key = 'aac:' + p.id;
    let store = Object.assign({ custom: [], counts: {}, size: 'm', speakOnTap: true }, await DB.settings.get(key, {}) || {});
    const persist = () => DB.settings.set(key, store).catch(() => U.toast('Não foi possível salvar a prancha.', 'err'));
    let sentence = [], filter = 'principais', query = '', editMode = false;
    const all = () => Content.AAC.concat(store.custom.map(c => Object.assign({ cat: 'minhas' }, c)));
    const pk = App.profile && App.profile.avatar && App.profile.avatar.kid;
    const aacKid = pk && Char3D.KIDS.includes(pk) ? pk : 'teo';
    const pimg = (s) => { const m = window.PRANCHA_IMG; if (!m || s.cat === 'minhas') return null; const r = m[s.cat + '|' + String(s.label).replace(/\{([^|}]*)\|([^}]*)\}/g, '$1/$2')]; return r || null; };
    const sheetIcon = (r) => `<span class="aac-pimg" aria-hidden="true" style="background-image:url('assets/ilustracoes/folhas/${r[0]}');background-position:${(r[1] % 4) * 100 / 3}% ${Math.floor(r[1] / 4) * 100 / 3}%"></span>`;
    const symIcon = (s) => pimg(s) ? sheetIcon(pimg(s)) : s.emo && Char3D.has(s.emo) ? Char3D.html(aacKid, s.emo, { mode: 'head', static: true, sound: false, cls: 'aac-3d', label: s.label }) : s.img ? `<img class="aac-img" src="${s.img}" alt="">` : `<span class="e" aria-hidden="true">${s.e || '🔲'}</span>`;

    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">Prancha de comunicação</h2>
      <p class="screen-sub">Toque nas figuras para montar o que você quer dizer e depois em “Falar”.</p>
      <div class="aac-strip" id="strip" aria-live="polite"></div>
      <div class="row" style="margin-bottom:14px">
        <button class="btn success" id="say">${Icons.get('sound')} Falar</button>
        <button class="btn secondary small" id="undo">⌫ Apagar última</button>
        <button class="btn secondary small" id="clear">🗑️ Limpar</button>
      </div>
      <div class="aac-tools">
        <input type="search" id="q" placeholder="🔎 Procurar figura…" aria-label="Procurar figura">
        <div class="seg" id="size" aria-label="Tamanho das figuras"><button data-v="p">P</button><button data-v="m">M</button><button data-v="g">G</button></div>
        <label class="row small" style="gap:6px"><span class="switch" style="transform:scale(.8)"><input type="checkbox" id="sot" ${store.speakOnTap ? 'checked' : ''} aria-label="Falar ao tocar"><span class="track"></span></span>Falar ao tocar</label>
      </div>
      <div class="tabs" id="cats"></div>
      <div class="aac-grid" id="board"></div></section>`;
    const strip = U.$('#strip', root), board = U.$('#board', root), cats = U.$('#cats', root);

    const drawStrip = () => {
      strip.innerHTML = sentence.length ? sentence.map(s => `<span class="chip">${s.emo || s.img || pimg(s) ? symIcon(s) : `<span class="e">${s.e}</span>`}${e(s.label)}</span>`).join('') : '<span class="placeholder">Sua frase aparece aqui…</span>';
    };
    const tapSymbol = (s) => {
      Audio.sfx('aac');
      const voiced = txt => AacVoice.play(p.id, s).then(ok => { if (!ok) Audio.speak(txt, true); });
      if (s.cat === 'frases') { sentence = [s]; drawStrip(); voiced(s.label); Engine.logAAC(p.id, s.label); return; }
      if (sentence.length < 10) sentence.push(s);
      drawStrip();
      if (store.speakOnTap) voiced(s.say || s.label);
      store.counts[s.label] = (store.counts[s.label] || 0) + 1; persist();
    };
    const listFor = () => {
      const syms = all();
      if (query) { const q = query.toLowerCase(); return syms.filter(s => s.label.toLowerCase().includes(q)); }
      if (filter === 'principais') {
        const core = Content.AAC_CORE.map(l => syms.find(s => s.label === l)).filter(Boolean);
        const frequent = Object.entries(store.counts).sort((a, b) => b[1] - a[1]).map(([l]) => syms.find(s => s.label === l)).filter(s => s && !core.includes(s)).slice(0, 8);
        return core.concat(frequent);
      }
      return syms.filter(s => s.cat === filter);
    };
    const drawBoard = () => {
      cats.innerHTML = '';
      Object.entries(Content.AAC_CATS).forEach(([k, l]) => {
        const t = U.el(`<button class="tab ${filter === k && !query ? 'active' : ''}">${e(l)}</button>`);
        t.onclick = () => { filter = k; query = ''; U.$('#q', root).value = ''; editMode = false; Audio.sfx('tap'); drawBoard(); };
        cats.appendChild(t);
      });
      U.$$('#size button', root).forEach(b => b.classList.toggle('active', b.dataset.v === store.size));
      board.className = 'aac-grid size-' + store.size;
      board.innerHTML = '';
      const list = listFor();
      if (!list.length && filter !== 'minhas') board.innerHTML = '<p class="muted">Nenhuma figura encontrada.</p>';
      list.forEach(s => {
        const b = U.el(`<button class="aac-btn" data-cat="${s.cat}">${symIcon(s)}${e(s.label)}${editMode && s.cat === 'minhas' ? '<span class="del" aria-label="Remover">✕</span>' : ''}</button>`);
        b.onclick = ev => {
          if (editMode && s.cat === 'minhas') { store.custom = store.custom.filter(c => c.id !== s.id); persist(); drawBoard(); return; }
          tapSymbol(s); if (s.emo && !pimg(s)) Char3D.play(b);
        };
        board.appendChild(b);
      });
      if (filter === 'minhas' && !query) {
        const add = U.el(`<button class="aac-btn aac-add"><span class="e">📷</span>Nova figura</button>`);
        add.onclick = addCustom; board.appendChild(add);
        if (store.custom.length) { const ed = U.el(`<button class="aac-btn aac-add"><span class="e">${editMode ? '✅' : '✏️'}</span>${editMode ? 'Concluir' : 'Remover figuras'}</button>`); ed.onclick = () => { editMode = !editMode; drawBoard(); }; board.appendChild(ed); }
      }
    };

    /* Figura própria: foto da câmera/galeria + palavra */
    async function addCustom() {
      const body = U.el(`<div>
        <div class="field"><label for="c-label">Palavra ou frase</label><input id="c-label" maxlength="40" placeholder="Ex.: Meu cachorro Thor"></div>
        <div class="field"><label>Foto (opcional)</label><input type="file" id="c-img" accept="image/*"><span class="hint">Pode tirar uma foto ou escolher da galeria.</span></div>
        <div class="field"><label for="c-emoji">Ou um símbolo (emoji)</label><input id="c-emoji" maxlength="4" placeholder="🐶"></div>
        <img id="c-prev" class="aac-img hidden" style="width:96px;height:96px" alt="Prévia"></div>`);
      let img = null;
      U.$('#c-img', body).onchange = async ev => {
        const f = ev.target.files[0]; if (!f) return;
        try { img = await resizeImage(f, 256); const pv = U.$('#c-prev', body); pv.src = img; pv.classList.remove('hidden'); }
        catch (err) { U.toast('Não foi possível ler a imagem.', 'err'); }
      };
      const res = await U.modal({
        title: 'Nova figura', body,
        buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, {
          label: 'Salvar', cls: 'success',
          validate: back => { const ok = U.$('#c-label', back).value.trim().length > 0; if (!ok) U.toast('Escreva a palavra da figura.'); return ok; },
          value: back => ({ label: U.$('#c-label', back).value.trim().slice(0, 40), e: U.$('#c-emoji', back).value.trim() || (img ? '' : '⭐') })
        }]
      });
      if (!res) return;
      store.custom.push({ id: 'c' + Date.now(), label: res.label, e: res.e, img });
      await persist(); U.toast('Figura adicionada!', 'ok'); drawBoard();
    }

    U.$('#say', root).onclick = () => {
      if (!sentence.length) { Audio.speak('Toque nas figuras para montar sua frase.', true); return; }
      const text = sentence.length === 1 ? (sentence[0].say || sentence[0].label) : sentence.map(s => s.label).join(' ');
      AacVoice.playAll(p.id, sentence).then(ok => { if (!ok) Audio.speak(text, true); });
      if (sentence[0].cat !== 'frases') Engine.logAAC(p.id, text);
      if (!Audio.hasSpeech()) U.toast(text);
    };
    U.$('#undo', root).onclick = () => { sentence.pop(); Audio.sfx('back'); drawStrip(); };
    U.$('#clear', root).onclick = () => { sentence = []; Audio.sfx('back'); drawStrip(); };
    U.$('#q', root).oninput = ev => { query = ev.target.value.trim(); drawBoard(); };
    U.$$('#size button', root).forEach(b => b.onclick = () => { store.size = b.dataset.v; persist(); drawBoard(); });
    U.$('#sot', root).onchange = ev => { store.speakOnTap = ev.target.checked; persist(); };
    drawStrip(); drawBoard();
    Narrator.say([Narrator.line('aac')]);
  }

  function resizeImage(file, max) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('tipo'));
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); resolve(cv.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
      im.src = url;
    });
  }

  /* ---------- Configurações de acessibilidade ---------- */
  function settings(root, params = {}) {
    const p = params.profile || App.profile;
    const prefs = Object.assign(App.defaultPrefs(p.level), p.prefs || {});
    const sw = (key, label, desc) => `<div class="setting"><div><div class="s-label">${label}</div>${desc ? `<div class="s-desc">${desc}</div>` : ''}</div>
      <label class="switch"><input type="checkbox" data-k="${key}" ${prefs[key] ? 'checked' : ''} aria-label="${label}"><span class="track"></span></label></div>`;
    const seg = (key, label, opts) => `<div class="setting"><div class="s-label">${label}</div><div class="seg" data-k="${key}">
      ${opts.map(([v, l]) => `<button data-v="${v}" class="${String(prefs[key]) === String(v) ? 'active' : ''}">${l}</button>`).join('')}</div></div>`;
    root.innerHTML = `<section class="screen" style="max-width:720px;margin:0 auto">
      <h2 class="screen-title">Configurações ${params.profile ? 'de ' + e(p.name) : ''}</h2>
      <p class="screen-sub">Ajuste sons, imagens e animações para ficar confortável.</p>
      <div class="card"><h3>Som</h3>
        <div class="setting"><div class="s-label">Volume geral</div><input type="range" min="0" max="1" step="0.1" value="${prefs.volume}" id="vol" aria-label="Volume geral"></div>
        ${sw('sfx', 'Efeitos sonoros', 'Sons suaves ao tocar, responder e ao ver as emoções')}
      </div>
      <div class="card" style="margin-top:16px"><h3>Música de fundo</h3>
        ${sw('music', 'Tocar música', 'Músicas calmas, criadas no próprio jogo')}
        ${seg('musicTrack', 'Escolha a música', Object.entries(Audio.TRACKS))}
        <div class="setting"><div class="s-label">Volume da música</div><input type="range" min="0" max="1" step="0.05" value="${prefs.musicVolume}" id="mvol" aria-label="Volume da música"></div>
      </div>
      <div class="card" style="margin-top:16px"><h3>Narração</h3>
        ${sw('narration', 'Narração por voz', 'Lê as perguntas e respostas em voz alta')}
        <p class="small" id="voice-status" style="margin:4px 0 8px"></p>
        <div class="setting"><div><div class="s-label">Voz</div><div class="s-desc">O jogo escolhe a voz mais natural do aparelho. Vozes com “Natural”, “Neural” ou “Melhorada” soam menos robóticas.</div></div>
          <select id="voice" aria-label="Voz" style="max-width:220px;min-height:48px;border-radius:12px;border:2px solid var(--border);padding:6px"></select></div>
        ${seg('speechRate', 'Velocidade da voz', [[0.8, 'Lenta'], [0.9, 'Normal'], [1.0, 'Mais rápida']])}
        ${seg('pitch', 'Tom da voz (voz do aparelho)', [[0.95, 'Grave'], [1.05, 'Suave'], [1.15, 'Agudo']])}
        <div class="setting"><div class="s-label">Testar a voz</div><button class="btn small secondary" id="test">▶️ Ouvir</button></div>
        <p class="small muted" style="margin:6px 0 0">Dica: no iPhone/iPad, baixe a voz “Luciana (Melhorada)” em Ajustes › Acessibilidade › Conteúdo Falado › Vozes. No Windows/Android, o navegador Edge oferece a voz “Francisca (Natural)”.</p>
      </div>
      <div class="card" style="margin-top:16px"><h3>Visual</h3>
        ${sw('lowStim', 'Poucos estímulos visuais', 'Cores suaves, sem sombras nem cenários coloridos')}
        ${sw('highContrast', 'Alto contraste', 'Fundo escuro com cores fortes')}
        ${seg('anim', 'Animações', [['normal', 'Normais'], ['slow', 'Lentas'], ['off', 'Desligadas']])}
        ${seg('fontSize', 'Tamanho do texto', [['normal', 'Normal'], ['lg', 'Grande'], ['xl', 'Muito grande']])}
      </div>
      ${params.profile ? `<div class="card" style="margin-top:16px"><h3>Controle do responsável</h3>${sw('lockSettings', 'Proteger configurações com PIN', 'O jogador precisará do PIN para abrir esta tela')}</div>` : ''}
      <div class="row" style="margin-top:16px"><span class="spacer"></span><button class="btn success" id="ok">Pronto ✓</button></div>
    </section>`;
    const persist = async () => {
      p.prefs = Object.assign({}, prefs);
      try { await DB.profiles.save(p); } catch (err) { U.toast('Não foi possível salvar as configurações.', 'err'); }
      if (App.profile && App.profile.id === p.id) { App.profile.prefs = p.prefs; App.applyPrefs(p.prefs); }
    };
    U.$$('input[type=checkbox][data-k]', root).forEach(i => i.onchange = () => { prefs[i.dataset.k] = i.checked; if (i.dataset.k === 'highContrast' && i.checked) prefs.lowStim = false; if (i.dataset.k === 'lowStim' && i.checked) prefs.highContrast = false; persist(); U.$$('input[data-k=lowStim],input[data-k=highContrast]', root).forEach(x => x.checked = prefs[x.dataset.k]); });
    U.$$('.seg', root).forEach(s => s.querySelectorAll('button').forEach(b => b.onclick = () => {
      const v = b.dataset.v; prefs[s.dataset.k] = isNaN(+v) ? v : +v;
      s.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); persist();
    }));
    U.$('#vol', root).oninput = ev => { prefs.volume = +ev.target.value; persist(); };
    U.$('#vol', root).onchange = () => Audio.sfx('tap');
    U.$('#test', root).onclick = () => { if (!Audio.hasSpeech()) return U.toast('Este navegador não oferece narração por voz.'); Voice.speak(Narrator.line('encourage', { band: Voice.bandForAge(p.age) }), { force: true, band: Voice.bandForAge(p.age) }); };
    U.$('#mvol', root).oninput = ev => { prefs.musicVolume = +ev.target.value; persist(); };
    const vsel = U.$('#voice', root);
    const fillVoices = () => {
      const vs = Audio.voices();
      const stars = v => ['★☆☆ básica', '★☆☆ básica', '★★☆ boa', '★★★ natural'][Voice.quality(v)];
      vsel.innerHTML = `<option value="">Automática (melhor disponível)</option>` + vs.map(v => `<option value="${e(v.name)}" ${prefs.voiceName === v.name ? 'selected' : ''}>${e(v.name)} — ${stars(v)}</option>`).join('');
      if (!vs.length) vsel.innerHTML = '<option value="">Nenhuma voz em português encontrada</option>';
    };
    fillVoices();
    if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', fillVoices, { once: true });
    vsel.onchange = () => { prefs.voiceName = vsel.value; persist(); Voice.speak('Esta é a voz escolhida. Olá! Vamos aprender juntos?', { force: true, band: Voice.bandForAge(p.age) }); };
    const vs0 = Audio.voices();
    const st = Voice.status();
    U.$('#voice-status', root).innerHTML = st === 'cloud' ? '✅ Voz neural online ativa (configurada pelo responsável). A voz do aparelho abaixo é usada só sem internet.'
      : st === 'fallback' ? '⚠️ A voz neural online não respondeu agora; usando a voz do aparelho.'
      : (vs0.length && Voice.quality(vs0[0]) >= 3 ? '✅ Usando a voz natural do aparelho.' : `ℹ️ A voz instalada neste aparelho é simples. Para uma voz mais suave e natural: ${e(Voice.upgradeTip())}`);
    U.$('#ok', root).onclick = () => App.back();
    Audio.setLast(Narrator.line('settings'));
  }

  return { characters, splash, profiles, newProfile: profileForm, editProfile: profileForm, avatar, module, activity, reward, achievements, aac, settings };
})();


/* Efeitos visuais de incentivo (respeitam poucos estímulos / animações desligadas) */
const FX = (() => {
  const calm = () => document.body.classList.contains('low-stim') || document.body.classList.contains('anim-off');
  const COLORS = ['#ff8fa8', '#5b7cfa', '#ffd95a', '#58c08a', '#a07ad9', '#ffb86b'];
  function confetti(n = 46) {
    if (calm()) return;
    const root = document.getElementById('fx-root');
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      p.style.cssText = `left:${Math.random() * 100}%;background:${COLORS[i % COLORS.length]};--dx:${(Math.random() - .5) * 160}px;--rot:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * .6}s;animation-duration:${2.2 + Math.random() * 1.4}s;border-radius:${i % 3 ? '2px' : '50%'}`;
      root.appendChild(p);
      setTimeout(() => p.remove(), 4500);
    }
  }
  function sparkle(el) {
    if (calm() || !el) return;
    const r = el.getBoundingClientRect(), root = document.getElementById('fx-root');
    for (let i = 0; i < 8; i++) {
      const p = document.createElement('i');
      const a = i / 8 * Math.PI * 2;
      p.className = 'sparkle';
      p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--tx:${Math.cos(a) * (r.width / 2 + 14)}px;--ty:${Math.sin(a) * (r.height / 2 + 14)}px;background:${COLORS[i % COLORS.length]}`;
      root.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }
  return { confetti, sparkle };
})();

;
/* ===== js/relatorios/pdfreport.js ===== */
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

;
/* ===== js/relatorios/xlsx.js ===== */
/* =========================================================
   xlsx.js — gera planilhas .xlsx (Excel, Google Planilhas,
   Numbers) direto no navegador, sem bibliotecas externas.
   Xlsx.build([{ name, rows: [[...], ...], widths: [..] }]) → Blob
   A primeira linha de cada aba é tratada como cabeçalho (negrito).
   ========================================================= */
'use strict';

const Xlsx = (() => {
  const enc = new TextEncoder();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

  /* ---- CRC32 + ZIP sem compressão (formato aceito por todos os leitores) ---- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const parts = [], central = []; let offset = 0;
    files.forEach(({ name, data }) => {
      const nb = enc.encode(name), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
      parts.push(new Uint8Array(h.buffer), nb, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), nb);
      offset += 30 + nb.length + data.length;
    });
    const size = central.reduce((s, p) => s + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* ---- Planilha ---- */
  function cell(v, r, c, header) {
    const ref = col(c) + (r + 1);
    const s = header ? ' s="1"' : (v instanceof Date ? ' s="2"' : (typeof v === 'number' && !Number.isInteger(v) ? ' s="3"' : ''));
    if (v == null || v === '') return '';
    if (v instanceof Date) return `<c r="${ref}"${s}><v>${(v.getTime() - v.getTimezoneOffset() * 60000) / 864e5 + 25569}</v></c>`;
    if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"${s}><v>${v}</v></c>`;
    if (typeof v === 'boolean') return `<c r="${ref}" t="inlineStr"${s}><is><t>${v ? 'Sim' : 'Não'}</t></is></c>`;
    return `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }
  function sheetXml({ rows, widths }) {
    const cols = widths && widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const data = rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, r, c, r === 0)).join('')}</row>`).join('');
    const last = rows.length && rows[0].length ? `${col(rows[0].length - 1)}${rows.length}` : 'A1';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${data}</sheetData>${rows.length > 1 ? `<autoFilter ref="A1:${last}"/>` : ''}</worksheet>`;
  }

  function build(sheets) {
    const names = sheets.map((s, i) => esc(String(s.name || `Aba ${i + 1}`).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)));
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${(dn => dn ? `<definedNames>${dn}</definedNames>` : '')(sheets.map((s, i) => s.rows.length > 1 ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${names[i]}'!$A$1:$${col(s.rows[0].length - 1)}$${s.rows.length}</definedName>` : '').join(''))}</workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="165" formatCode="0.0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5B7CFA"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf fontId="0"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf fontId="0" numFmtId="164" applyNumberFormat="1"/><xf fontId="0" numFmtId="165" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)])
    ];
    return zip(files.map(([name, xml]) => ({ name, data: enc.encode(xml) })));
  }

  return { build };
})();

;
/* ===== js/conteudo/tips.js ===== */
/* =========================================================
   tips.js — dicas para os pais por habilidade
   32 temas; cada habilidade registrada pelo jogo usa a dica
   do seu tema. Aparecem só na área dos responsáveis.
   Texto revisado e aprovado pela psicóloga responsável (01/12/2026).
   ========================================================= */
'use strict';

const Tips = (() => {
  const T = [
    ['Reconhecer emoções no rosto', ['Emoção:*', 'Identificação de emoções'], 'Ao ver um desenho ou livro, pause e pergunte: "Como ele está se sentindo?"', 'Aponte uma pista do rosto ("a boca está para baixo") antes de dar o nome da emoção.'],
    ['Emoção pela voz', ['Emoção pela voz'], 'Fale a mesma frase com voz alegre e com voz triste e peça para adivinhar.', 'Exagere o tom no começo e vá deixando mais sutil com o tempo.'],
    ['Sensações do corpo', ['Sensações corporais', 'Sinais de que preciso de pausa', 'Identificar necessidades'], 'Nomeie o que o corpo mostra: "Seu rosto está quente, você parece com raiva."', 'Ensine que o corpo avisa antes da emoção crescer e combine um sinal para pedir pausa.'],
    ['Nomear o que sente', ['Celebrar', 'Expressar sentimentos', 'Identificação de sentimentos', 'Diferentes reações'], 'No fim do dia, conte uma emoção sua e pergunte qual foi a dela.', 'Aceite a resposta sem corrigir; todas as emoções são permitidas, os comportamentos têm limites.'],
    ['Acalmar-se', ['Ambientes confortáveis', 'Estratégias de conforto', 'Espaço de tranquilidade', 'Regulação emocional', 'Lidar com frustração', 'Lidar com mudanças'], 'Pratique a respiração ou o cantinho da calma quando a criança já estiver tranquila.', 'Na hora da crise, fale pouco e com voz baixa; converse sobre o que aconteceu só depois.'],
    ['Pontos de vista e empatia', ['Empatia', 'Pontos de vista', 'Perceber necessidade de espaço'], 'Em histórias, pergunte: "O que o outro personagem sabia? Como ele se sentiu?"', 'Valorize quando a criança percebe o outro, mesmo que não saiba o que fazer.'],
    ['Cumprimentar e agradecer', ['Cumprimentar', 'Agradecer', 'Pedir licença'], 'Ao chegar e sair de lugares, faça você primeiro e dê a vez da criança.', 'Aceite formas diferentes: aceno, olhar ou um "oi" baixinho também contam.'],
    ['Esperar a vez', ['Esperar a vez', 'Recreio'], 'Jogos de tabuleiro curtos, dizendo em voz alta "agora é minha vez, depois a sua".', 'Use apoio visual (um cartão ou objeto que passa de mão) e elogie a espera, não só o jogo.'],
    ['Brincar junto', ['Amizades', 'Fazer amizades', 'Brincar juntos', 'Dividir brinquedos', 'Dividir', 'Compartilhar quando desejar', 'Gentileza', 'Participar de brincadeiras', 'Pedir para participar', 'Participar de grupos', 'Incluir outras pessoas'], 'Ensaie a frase "posso brincar?" antes de ir ao parquinho.', 'Comece com uma criança só e brincadeiras que ela já conhece.'],
    ['Conversar', ['Comunicação na escola', 'Conversar', 'Conversar com outras pessoas', 'Iniciar conversas', 'Perceber sinais de conversa', 'Responder perguntas'], 'Escolha um assunto de interesse dela e façam perguntas um ao outro, alternando.', 'Dê tempo para responder: espere até 10 segundos antes de repetir a pergunta.'],
    ['Espaço e limites', ['Consentimento', 'Dizer não', 'Expressar limites', 'Respeitar o espaço pessoal', 'Respeitar limites', 'Limites corporais'], 'Use a "distância de um braço" como regra concreta em filas e conversas.', 'Peça licença antes de tocar a criança: assim ela aprende que o corpo tem dono.'],
    ['Resolver conflitos', ['Assumir responsabilidade', 'Identificar conflitos', 'Resolver conflitos', 'Prevenção ao bullying'], 'Depois de uma briga, já calmos, pensem juntos em duas soluções possíveis.', 'Ajude a separar o que aconteceu, o que sentiu e o que pode fazer na próxima vez.'],
    ['Pedir', ['Pedir', 'Solicitar', 'Solicitar objetos'], 'Deixe um item preferido à vista e fora do alcance, esperando o pedido.', 'Aceite qualquer forma de pedir (palavra, gesto, figura) e atenda logo, para o pedido valer a pena.'],
    ['Pedir ajuda', ['Buscar apoio', 'Como pedir ajuda', 'Pedir ajuda', 'Solicitar ajuda', 'Pedido de ajuda'], 'Combine uma frase ou cartão de "me ajuda" e use em tarefas um pouco difíceis.', 'Espere o pedido antes de ajudar, sem deixar a frustração crescer demais.'],
    ['Pedir pausa e falar do desconforto', ['Pedido de pausa', 'Comunicar desconforto', 'Situações de desconforto'], 'Combine um sinal ou cartão de "pausa" e respeite sempre que for usado.', 'Quando a pausa é respeitada, a criança aprende a pedir em vez de fugir ou explodir.'],
    ['Escolher', ['Comunicar preferências', 'Expressar preferências', 'Escolher entre opções'], 'Ofereça duas opções concretas: "camiseta azul ou verde?"', 'Comece com duas opções e mostre os objetos; aumente para três com o tempo.'],
    ['Entender e completar frases', ['Compreensão da história', 'História social', 'Completar frases', 'Solicitar esclarecimentos'], 'Leia histórias e pare antes da última palavra para a criança completar.', 'Ensine a frase "não entendi" e comemore quando ela usar.'],
    ['Prancha de comunicação', ['Comunicação alternativa (prancha)'], 'Deixe a prancha sempre à mão, não só na hora de jogar.', 'Use a prancha você também ao falar com a criança: ela aprende vendo. A prancha ajuda a fala, não atrapalha.'],
    ['Cuidados pessoais', ['Cuidar da saúde', 'Escovar os dentes', 'Autonomia', 'Vestir-se', 'Tomar banho'], 'Divida a tarefa em passos e faça a criança terminar o último passo sozinha.', 'Ajude cada vez menos: primeiro com a mão, depois apontando, depois só lembrando.'],
    ['Rotina previsível', ['Convivência em casa', 'Rotina em casa', 'Rotina escolar', 'Rotina personalizada', 'Organizar horários', 'Situação do cotidiano'], 'Monte um quadro com figuras da rotina do dia e consultem juntos de manhã.', 'Avise antes das mudanças ("daqui a 5 minutos vamos sair") e mostre no quadro.'],
    ['Organizar coisas', ['Cuidar dos pertences', 'Organizar objetos pessoais', 'Organizar materiais escolares', 'Preparar a mochila'], 'Use uma lista com figuras para conferir a mochila na noite anterior.', 'Elogie o esforço de conferir, mesmo que algo fique faltando.'],
    ['Cozinha e dinheiro', ['Preparar refeições simples', 'Usar dinheiro'], 'Montar um sanduíche ou pagar uma compra pequena na padaria.', 'Escolha momentos sem pressa e deixe errar com segurança.'],
    ['Planejar', ['Planejar tarefas', 'Planejamento', 'Sequenciamento lógico'], 'Antes de uma tarefa, pergunte: "o que vem primeiro? e depois?"', 'Escreva ou desenhe os passos; riscar cada um dá sensação de conquista.'],
    ['Rua e trânsito', ['Atravessar a rua', 'Seguir trajetos'], 'Nos passeios, pare em toda esquina e diga em voz alta: "olho para um lado, para o outro, e espero o sinal".', 'Repita o mesmo trajeto várias vezes antes de mudar; a previsibilidade ajuda a fixar a regra.'],
    ['Situações de perigo', ['Brincar com segurança', 'Emergências', 'Segurança', 'Situações perigosas'], 'Ensine o nome e o telefone de um responsável e onde pedir ajuda num lugar público.', 'Treine com encenações curtas e calmas, sem assustar.'],
    ['Pessoas de confiança e corpo', ['Pessoas de confiança', 'Privacidade pessoal'], 'Façam juntos uma lista com fotos das pessoas de confiança.', 'Ensine as partes íntimas pelo nome correto e a regra "ninguém toca, e se tocar, conte para alguém de confiança".'],
    ['Internet e golpes', ['Segurança na internet', 'Identificação de golpes'], 'Combine as regras: não passar senha, endereço nem fotos para desconhecidos.', 'Diga que ela pode contar qualquer coisa estranha que viu on-line sem perder o celular por isso.'],
    ['Comportamento em público', ['Comportamento em público', 'Lidar com barulho'], 'Antes de sair, conte o que vai acontecer no lugar e quanto tempo vão ficar.', 'Leve fone ou objeto de conforto e combine um sinal para sair por um momento.'],
    ['Atenção e memória', ['Atenção e concentração', 'Memória visual', 'Associação de imagens'], 'Jogo da memória com poucos pares e brincadeiras de "o que sumiu da mesa?".', 'Sessões curtas, de 5 a 10 minutos, param antes do cansaço.'],
    ['Raciocínio e padrões', ['Classificação', 'Completar sequências', 'Raciocínio lógico', 'Identificação de padrões', 'Resolução de problemas', 'Organização de informações'], 'Montar sequências com blocos ou contas coloridas (vermelho, azul, vermelho…).', 'Pergunte "como você descobriu?" para valorizar o caminho, não só a resposta.'],
    ['Sons e texturas', ['Estímulos preferidos', 'Identificação de sons', 'Texturas (representação visual)', 'Reconhecimento de estímulos'], 'Nomeie sons e texturas do dia a dia: "isso é áspero", "ouviu a buzina?".', 'Respeite as recusas sensoriais; ofereça, sem forçar o contato.'],
    ['Coordenação', ['Arrastar e soltar', 'Associar movimentos', 'Coordenação olho-mão', 'Planejamento motor', 'Montar quebra-cabeças'], 'Massinha, recortar, encaixar, quebra-cabeças com poucas peças.', 'Comece pelo que a criança já consegue e aumente a dificuldade aos poucos.']
  ].map(([title, skills, dia, apoio]) => ({ title, skills, dia, apoio }));

  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const MAP = {};
  T.forEach(t => t.skills.forEach(s => { if (!s.endsWith('*')) MAP[norm(s)] = t; }));
  /** Tema da habilidade (ou null quando não há dica) */
  function forSkill(skill) {
    const k = norm(skill);
    if (MAP[k]) return MAP[k];
    if (k.startsWith('emocao:')) return T[0];
    return null;
  }
  /** Até n temas diferentes para uma lista de habilidades, na ordem dada */
  function forSkills(list, n = 3) {
    const out = [];
    list.forEach(s => { const t = forSkill(s); if (t && !out.includes(t) && out.length < n) out.push(t); });
    return out;
  }
  const NOTE = 'Em caso de dúvida, converse com o profissional que acompanha a criança.';
  return { THEMES: T, forSkill, forSkills, NOTE };
})();

;
/* ===== js/midia/aacvoice.js ===== */
/* =========================================================
   aacvoice.js — voz gravada pelos responsáveis na prancha
   Cada perfil guarda suas gravações em settings
   ('aacvoice:<id>' → { '<categoria>|<rótulo>': dataURL }).
   Ficam só no aparelho e entram no backup automaticamente.
   ========================================================= */
'use strict';

const AacVoice = (() => {
  const MAX_MS = 5000;
  const cache = {};
  const key = pid => 'aacvoice:' + pid;
  const symKey = s => `${s.cat}|${s.label}`;
  let current = null;

  async function load(pid) {
    if (!cache[pid]) cache[pid] = (await DB.settings.get(key(pid), {})) || {};
    return cache[pid];
  }
  async function save(pid) { await DB.settings.set(key(pid), cache[pid] || {}); }
  async function has(pid, s) { const m = await load(pid); return !!m[symKey(s)]; }
  async function count(pid) { return Object.keys(await load(pid)).length; }

  /** Toca a gravação do símbolo. Retorna true se havia gravação. */
  async function play(pid, s) {
    if (!pid || !s) return false;
    const m = await load(pid); const url = m[symKey(s)];
    if (!url) return false;
    try {
      if (current) { current.pause(); current = null; }
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
      current = new window.Audio(url); await current.play(); return true;
    } catch (e) { return false; }
  }
  /** Toca uma sequência de símbolos; os sem gravação voltam null (para a voz do aparelho falar o resto). */
  async function playAll(pid, list) {
    const m = await load(pid);
    if (!list.length || !list.every(s => m[symKey(s)])) return false;
    for (const s of list) {
      await new Promise(res => { try { const a = new window.Audio(m[symKey(s)]); a.onended = res; a.onerror = res; a.play().catch(res); } catch (e) { res(); } });
    }
    return true;
  }

  const supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined');
  const blobToUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

  /** Grava até 5 s. Chame stop() para encerrar antes. */
  async function record(onTick) {
    if (!supported()) throw Object.assign(new Error('Este navegador não permite gravar áudio.'), { code: 'unsupported' });
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { throw Object.assign(new Error('O microfone não foi liberado.'), { code: e && e.name === 'NotAllowedError' ? 'denied' : 'nomic' }); }
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    const type = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
    const chunks = [];
    rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    const t0 = Date.now();
    const done = new Promise(res => { rec.onstop = res; });
    rec.start();
    const tick = setInterval(() => { const ms = Date.now() - t0; if (onTick) onTick(ms); if (ms >= MAX_MS && rec.state === 'recording') rec.stop(); }, 100);
    return {
      stop: () => { if (rec.state === 'recording') rec.stop(); },
      result: done.then(async () => {
        clearInterval(tick); stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
        if (blob.size < 800) throw Object.assign(new Error('A gravação ficou vazia. Tente de novo, falando perto do microfone.'), { code: 'empty' });
        return blobToUrl(blob);
      })
    };
  }

  async function set(pid, s, url) { const m = await load(pid); m[symKey(s)] = url; await save(pid); }
  async function remove(pid, s) { const m = await load(pid); delete m[symKey(s)]; await save(pid); }
  function forget(pid) { delete cache[pid]; }

  return { play, playAll, has, count, record, set, remove, load, forget, supported, symKey, MAX_MS };
})();

;
/* ===== js/atividades/hints.js ===== */
/* =========================================================
   hints.js — dicas graduadas no erro
   1º erro: dica leve (uma pista para pensar)
   2º erro: dica forte (sobram só duas opções + pista direta)
   3º erro: a resposta esperada aparece com a explicação
   A ajuda diminui quando a criança acerta seguidas vezes
   a mesma habilidade de primeira (streak ≥ 3 → dica leve vira
   só um incentivo, sem pista).
   ========================================================= */
'use strict';

const Hints = (() => {
  /* pistas por tipo de pergunta: [leve, forte] */
  const BY_KIND = {
    'emotion-face': ['Olhe com calma para o rosto: os olhos, as sobrancelhas e a boca.', 'Repare na boca: está para cima, para baixo ou aberta? E os olhos?'],
    'emotion-pick': ['Pense em como fica o rosto de quem sente essa emoção.', 'Procure o rosto que combina com essa emoção. Sobraram só dois.'],
    'emotion-situation': ['Imagine que isso aconteceu com você. Como você se sentiria?', 'Pense no que aconteceu na história. Foi algo bom, ruim ou inesperado?']
  };
  const BY_MODULE = {
    1: ['Pense em como a pessoa está se sentindo.', 'Qual opção cuida dos sentimentos de todos?'],
    2: ['Pense em como a outra pessoa vai se sentir com a sua resposta.', 'Qual opção é gentil e ajuda todo mundo a ficar bem?'],
    3: ['O que a pessoa perguntou ou pediu? Leia de novo com calma.', 'Qual opção responde direto ao que foi dito?'],
    4: ['Lembre o que aconteceu na história até agora.', 'Qual escolha ajuda a resolver o problema da história?'],
    5: ['Pense no lugar onde você está e no que as pessoas fazem ali.', 'O que é combinado fazer nesse lugar?'],
    6: ['Pense no que vem primeiro e no que vem depois.', 'Qual opção deixa você mais independente e organizado?'],
    7: ['Olhe todas as opções com atenção antes de escolher.', 'Compare as duas que sobraram: qual combina com a pergunta?'],
    8: ['Preste atenção no que você vê ou ouve.', 'Qual opção combina com o que você percebeu?'],
    9: ['Faça com calma, sem pressa.', 'Olhe bem antes de mexer.'],
    10: ['Pense: isso é seguro? Quem pode ajudar?', 'Qual opção protege você e as outras pessoas?']
  };
  const GENERIC = ['Pense mais um pouquinho e tente de novo.', 'Sobraram duas opções. Qual combina mais?'];
  const FADED = 'Você consegue! Tente de novo.';

  const text = (q, level) => {
    const set = BY_KIND[q.kind] || BY_MODULE[q.module] || GENERIC;
    return set[level - 1] || GENERIC[level - 1];
  };

  /* sequência de acertos de primeira por habilidade (ajuda que diminui) */
  const cache = {};
  const key = pid => 'hints:' + pid;
  async function load(pid) { if (!cache[pid]) cache[pid] = (await DB.settings.get(key(pid), {})) || {}; return cache[pid]; }
  async function streak(pid, skill) { const m = await load(pid); return m[skill || '_'] || 0; }
  async function update(pid, skill, firstTryExpected) {
    const m = await load(pid); const k = skill || '_';
    m[k] = firstTryExpected ? Math.min((m[k] || 0) + 1, 9) : 0;
    try { await DB.settings.set(key(pid), m); } catch (e) { /* segue */ }
  }
  /** Dica leve: some a pista quando a criança já domina a habilidade */
  async function light(pid, q) { return (await streak(pid, q.skill)) >= 3 ? FADED : text(q, 1); }
  const strong = q => text(q, 2);

  return { light, strong, update, streak, BY_KIND, BY_MODULE, GENERIC, FADED };
})();

;
/* ===== js/atividades/diary.js ===== */
/* =========================================================
   diary.js — Diário de emoções (termômetro do dia)
   A criança escolhe como está, quanto (pouquinho, médio, muito)
   e, se quiser, o que aconteceu. Um registro por momento;
   fica em settings ('diary:<id>') — só no aparelho, entra no backup.
   ========================================================= */
'use strict';

const Diary = (() => {
  const e = s => U.esc(s);
  const key = pid => 'diary:' + pid;
  const BASIC = ['alegria', 'tristeza', 'raiva', 'medo', 'calma', 'surpresa'];
  const MORE = ['ansiedade', 'frustracao', 'orgulho', 'tedio', 'confusao', 'nojo'];
  const LEVELS = [{ id: 1, t: 'Um pouquinho' }, { id: 2, t: 'Médio' }, { id: 3, t: 'Muito' }];
  const WHY = [
    { id: 'escola', t: 'Escola', i: '🏫' }, { id: 'casa', t: 'Casa', i: '🏠' }, { id: 'amigos', t: 'Amigos', i: '🧒' },
    { id: 'familia', t: 'Família', i: '👨‍👩‍👧' }, { id: 'corpo', t: 'Meu corpo', i: '🤒' }, { id: 'jogo', t: 'Brincadeira', i: '🎮' },
    { id: 'outro', t: 'Outra coisa', i: '💭' }, { id: 'nao-sei', t: 'Não sei', i: '🤷' }
  ];
  const label = id => (Content.emo(id) || {}).label || id;
  /** Tela da criança pergunta "Como você está agora?" → estado concordando com o jogador (Feliz, Frustrada, Ansioso...). */
  const stateLabel = id => (typeof Gender !== 'undefined' && Gender.EMO_STATE[id] ? Gender.emoAnswer(id, 'estado', Gender.female()) : label(id));

  async function all(pid) { return ((await DB.settings.get(key(pid), [])) || []).slice(); }
  async function add(pid, entry) { const list = await all(pid); list.push(entry); await DB.settings.set(key(pid), list.slice(-400)); }
  async function today(pid) { const k = U.dayKey(); return (await all(pid)).filter(x => U.dayKey(new Date(x.ts)) === k); }

  /* ---------- Tela da criança ---------- */
  async function screen(root) {
    const p = App.profile;
    const kid = p.avatar && Char3D.KIDS.includes(p.avatar.kid) ? p.avatar.kid : 'teo';
    const emos = BASIC.concat(p.level >= 3 ? MORE : []).filter(id => Char3D.has(id));
    const st = { emo: null, lvl: null, why: null };
    const draw = () => {
      root.innerHTML = `<section class="screen diary">
        <h2 class="screen-title">Como você está agora?</h2>
        <p class="screen-sub">Toque na carinha que mostra o que você sente. Não existe resposta errada.</p>
        <div class="diary-emos">${emos.map(id => `<button class="diary-emo ${st.emo === id ? 'on' : ''}" data-e="${id}" aria-pressed="${st.emo === id}">
          <img src="${Char3D.src(kid, id)}" alt="" draggable="false"><span>${e(stateLabel(id))}</span></button>`).join('')}</div>
        ${st.emo ? `<h3 class="diary-q">Quanto?</h3>
          <div class="diary-therm">${LEVELS.map(l => `<button class="therm-btn lv${l.id} ${st.lvl === l.id ? 'on' : ''}" data-l="${l.id}" aria-pressed="${st.lvl === l.id}"><span class="therm-bar"><i></i></span>${e(l.t)}</button>`).join('')}</div>` : ''}
        ${st.lvl ? `<h3 class="diary-q">Tem a ver com o quê? <small>(se quiser)</small></h3>
          <div class="diary-why">${WHY.map(w => `<button class="why-btn ${st.why === w.id ? 'on' : ''}" data-w="${w.id}" aria-pressed="${st.why === w.id}"><span aria-hidden="true">${w.i}</span>${e(w.t)}</button>`).join('')}</div>
          <div class="row" style="justify-content:center;margin-top:18px"><button class="btn success" id="dsave">Guardar no meu diário</button></div>` : ''}
      </section>`;
      U.$$('.diary-emo', root).forEach(b => b.onclick = () => { st.emo = b.dataset.e; Audio.sfx('tap'); Audio.speak(stateLabel(st.emo)); draw(); const t = U.$('.diary-therm', root); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      U.$$('.therm-btn', root).forEach(b => b.onclick = () => { st.lvl = +b.dataset.l; Audio.sfx('tap'); Audio.speak(LEVELS[st.lvl - 1].t); draw(); const w = U.$('.diary-why', root); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      U.$$('.why-btn', root).forEach(b => b.onclick = () => { st.why = st.why === b.dataset.w ? null : b.dataset.w; Audio.sfx('tap'); draw(); });
      const sv = U.$('#dsave', root);
      if (sv) sv.onclick = async () => {
        await add(p.id, { ts: Date.now(), emo: st.emo, lvl: st.lvl, why: st.why });
        Audio.sfx('expected');
        const calmHint = ['raiva', 'medo', 'ansiedade', 'frustracao', 'tristeza'].includes(st.emo) && st.lvl >= 2;
        root.innerHTML = `<section class="screen diary card" style="max-width:560px;margin:0 auto;text-align:center">
          <img src="${Char3D.src(kid, st.emo)}" alt="" style="width:160px;height:160px;object-fit:contain">
          <h2>Que bom que você contou!</h2>
          <p>${calmHint ? 'Tudo bem sentir isso. Quer ir para o espaço de tranquilidade respirar um pouco?' : 'Seu sentimento foi guardado no diário.'}</p>
          <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap">
            ${calmHint ? '<button class="btn" id="dcalm">Ir para a tranquilidade</button>' : ''}
            <button class="btn ${calmHint ? 'secondary' : 'success'}" id="dhome">Voltar ao início</button></div></section>`;
        Audio.speak(calmHint ? 'Que bom que você contou. Tudo bem sentir isso. Quer respirar um pouco?' : 'Que bom que você contou!');
        const c = U.$('#dcalm', root); if (c) c.onclick = () => App.go('calm', {}, { replace: true });
        U.$('#dhome', root).onclick = () => App.go('menu', {}, { replace: true });
      };
    };
    draw();
    Audio.speak('Como você está agora? Toque na carinha.');
  }

  /* ---------- Resumo para os responsáveis ---------- */
  async function parentCard(p) {
    const list = (await all(p.id)).filter(x => x.ts > Date.now() - 14 * 864e5);
    if (!list.length) return `<div class="card" style="margin-top:16px"><h3>📔 Diário de emoções</h3><p class="small muted" style="margin:0">${e(p.name)} ainda não registrou emoções no diário. Ele fica no início do jogo, em "Explorar mais".</p></div>`;
    const cnt = {}; list.forEach(x => { cnt[x.emo] = (cnt[x.emo] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const LV = ['', 'pouquinho', 'médio', 'muito'];
    const whyT = id => (WHY.find(w => w.id === id) || {}).t || '';
    const recent = list.slice(-6).reverse();
    return `<div class="card" style="margin-top:16px"><h3>📔 Diário de emoções <small class="muted">(últimos 14 dias)</small></h3>
      <p style="margin:0 0 8px">${list.length} registro(s). Mais frequentes: ${top.map(([id, n]) => `<b>${e(label(id))}</b> (${n})`).join(', ')}.</p>
      <div class="table-wrap"><table class="data"><tr><th>Quando</th><th>Emoção</th><th>Quanto</th><th>Tem a ver com</th></tr>
      ${recent.map(x => `<tr><td>${U.fmtDateTime(x.ts)}</td><td>${e(label(x.emo))}</td><td>${LV[x.lvl] || ''}</td><td>${e(whyT(x.why))}</td></tr>`).join('')}</table></div>
      <p class="small muted" style="margin:8px 0 0">Registro feito pela própria criança. Serve para conversar sobre o que ela sentiu, não como avaliação.</p></div>`;
  }
  /** Linhas para a planilha */
  async function sheetRows(p, inPer) {
    const LV = ['', 'Um pouquinho', 'Médio', 'Muito'];
    const whyT = id => (WHY.find(w => w.id === id) || {}).t || '';
    return [['Data e hora', 'Emoção', 'Intensidade', 'Tem a ver com']].concat((await all(p.id)).filter(x => inPer(x.ts)).map(x => [new Date(x.ts), label(x.emo), LV[x.lvl] || '', whyT(x.why)]));
  }

  return { screen, all, today, parentCard, sheetRows };
})();

;
/* ===== js/atividades/agenda.js ===== */
/* =========================================================
   agenda.js — Agenda visual com horários da rotina
   Os responsáveis montam a rotina (horário, figura, dias da semana);
   a criança vê "Agora" e "Depois", marca o que já fez e ouve a agenda.
   Dados em settings: 'agenda:<id>' (itens) e 'agendaDone:<id>' (feitos por dia).
   ========================================================= */
'use strict';

const Agenda = (() => {
  const e = s => U.esc(s);
  const K = pid => 'agenda:' + pid, KD = pid => 'agendaDone:' + pid;
  const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DAYS_FULL = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const ICONS = ['⏰', '🚿', '🪥', '👕', '🥣', '🍽️', '🍎', '🎒', '🚌', '🚗', '🏫', '📚', '✏️', '🏃', '⚽', '🎨', '🎵', '🧸', '🎮', '📺', '🛁', '🌙', '😴', '💊', '🩺', '🧑‍⚕️', '🛒', '👵', '🙏', '🐶', '🧹', '🌳', '💻', '🎂'];
  const WEEK = [1, 2, 3, 4, 5], ALL = [0, 1, 2, 3, 4, 5, 6];
  const TEMPLATES = {
    escola: { t: 'Dia de escola', items: [['06:30', 'Acordar', '⏰'], ['06:40', 'Escovar os dentes', '🪥'], ['06:50', 'Trocar de roupa', '👕'], ['07:00', 'Tomar café da manhã', '🥣'], ['07:20', 'Ir para a escola', '🎒'], ['12:30', 'Almoçar', '🍽️'], ['14:00', 'Fazer a lição de casa', '📚'], ['16:00', 'Brincar', '🧸'], ['19:00', 'Tomar banho', '🛁'], ['19:30', 'Jantar', '🍽️'], ['20:30', 'Escovar os dentes', '🪥'], ['21:00', 'Dormir', '😴']], days: WEEK },
    fds: { t: 'Fim de semana', items: [['08:00', 'Acordar', '⏰'], ['08:15', 'Tomar café da manhã', '🥣'], ['10:00', 'Passear', '🌳'], ['12:30', 'Almoçar', '🍽️'], ['15:00', 'Brincar', '🧸'], ['19:00', 'Tomar banho', '🛁'], ['19:30', 'Jantar', '🍽️'], ['21:00', 'Dormir', '😴']], days: [0, 6] }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const nowMins = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
  const img = it => { const s = typeof Illu !== 'undefined' && Illu.ready && Illu.ready() ? Illu.get(it.t) : null; return s ? Illu.html(s, it.i) : `<span class="ag-emoji" aria-hidden="true">${it.i || '✅'}</span>`; };
  const inTime = m => { if (m < 1) return 'agora'; if (m < 60) return `daqui a ${m} minuto${m > 1 ? 's' : ''}`; const h = Math.floor(m / 60), r = m % 60; return `daqui a ${h} hora${h > 1 ? 's' : ''}${r ? ` e ${r} minuto${r > 1 ? 's' : ''}` : ''}`; };
  const say = t => t.replace(':', ' e ').replace(/ e 00$/, ' horas');

  async function items(pid) { return ((await DB.settings.get(K(pid), [])) || []).slice().sort((a, b) => mins(a.time) - mins(b.time)); }
  async function saveItems(pid, list) { await DB.settings.set(K(pid), list); }
  async function forDay(pid, d = new Date()) { return (await items(pid)).filter(it => (it.days || ALL).includes(d.getDay())); }
  async function doneSet(pid) { const all = (await DB.settings.get(KD(pid), {})) || {}; return new Set(all[U.dayKey()] || []); }
  async function setDone(pid, id, on) {
    const all = (await DB.settings.get(KD(pid), {})) || {}; const k = U.dayKey();
    const s = new Set(all[k] || []); on ? s.add(id) : s.delete(id); all[k] = [...s];
    Object.keys(all).sort().slice(0, -30).forEach(x => delete all[x]); // guarda só os últimos 30 dias
    await DB.settings.set(KD(pid), all);
  }
  /** Agora / depois do dia (para a tela e para o card do início) */
  function where(list, n = nowMins()) {
    let cur = -1; list.forEach((it, i) => { if (mins(it.time) <= n) cur = i; });
    return { cur, next: cur + 1 < list.length ? cur + 1 : -1 };
  }
  async function summary(pid) {
    const list = await forDay(pid); if (!list.length) return null;
    const w = where(list); const c = list[w.cur], nx = list[w.next];
    if (c) return `Agora: ${c.t}`; if (nx) return `Primeiro: ${nx.t} às ${nx.time}`; return null;
  }

  /* ---------- Tela da criança ---------- */
  let timer = null;
  async function screen(root) {
    const p = App.profile;
    clearInterval(timer);
    const draw = async () => {
      const d = new Date(), list = await forDay(p.id, d), done = await doneSet(p.id);
      const w = where(list), n = nowMins(d);
      const c = list[w.cur], nx = list[w.next];
      root.innerHTML = `<section class="screen agenda">
        <h2 class="screen-title">Minha agenda</h2>
        <p class="screen-sub">Hoje é ${DAYS_FULL[d.getDay()]}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}.</p>
        ${!list.length ? `<div class="card" style="text-align:center"><p style="font-size:2.4em;margin:0">🗓️</p><p>Sua agenda de hoje ainda está vazia.</p><p class="small muted">Peça para um adulto montar a rotina na Área dos responsáveis, na aba “Agenda”.</p></div>` : `
        <div class="ag-now">
          ${c ? `<div class="ag-box now"><small>AGORA</small><div class="ag-pic">${img(c)}</div><b>${e(c.t)}</b></div>` : ''}
          ${nx ? `<div class="ag-arrow" aria-hidden="true">➜</div><div class="ag-box next"><small>DEPOIS · ${e(nx.time)}</small><div class="ag-pic">${img(nx)}</div><b>${e(nx.t)}</b><span class="small">${inTime(mins(nx.time) - n)}</span></div>` : `<div class="ag-box next"><small>DEPOIS</small><div class="ag-pic"><span class="ag-emoji">⭐</span></div><b>Fim da agenda de hoje</b></div>`}
        </div>
        <div class="row" style="justify-content:center;margin:12px 0"><button class="btn secondary" id="agsay">🔊 Ouvir minha agenda</button></div>
        <ol class="ag-list">${list.map((it, i) => { const ok = done.has(it.id); const st = i === w.cur ? 'cur' : i < w.cur ? 'past' : 'fut';
          return `<li><button class="ag-item ${st} ${ok ? 'done' : ''}" data-id="${e(it.id)}" aria-pressed="${ok}">
            <span class="ag-time">${e(it.time)}</span><span class="ag-pic sm">${img(it)}</span><span class="ag-t">${e(it.t)}${i === w.cur ? '<em>agora</em>' : ''}</span>
            <span class="ag-check" aria-label="${ok ? 'Feito' : 'Ainda não feito'}">${ok ? '✔' : ''}</span></button></li>`; }).join('')}</ol>
        <p class="small muted" style="text-align:center">Toque numa atividade quando terminar para marcar como feita.</p>`}
      </section>`;
      U.$$('.ag-item', root).forEach(b => b.onclick = async () => {
        const it = list.find(x => x.id === b.dataset.id); const on = !done.has(it.id);
        await setDone(p.id, it.id, on);
        Audio.sfx(on ? 'expected' : 'tap'); Audio.speak(on ? `${it.t}: feito! Muito bem.` : it.t);
        draw();
      });
      const s = U.$('#agsay', root);
      if (s) s.onclick = () => Audio.speak((c ? `Agora: ${c.t}. ` : '') + (nx ? `Depois: ${nx.t}, às ${say(nx.time)}. ` : '') + 'Minha agenda de hoje: ' + list.map(it => `${say(it.time)}, ${it.t}`).join('. ') + '.');
      return { c, nx };
    };
    const first = await draw();
    if (first && (first.c || first.nx)) Audio.speak((first.c ? `Agora é hora de: ${first.c.t}.` : '') + (first.nx ? ` Depois: ${first.nx.t}.` : ''));
    timer = setInterval(() => { if (!U.$('.agenda', root)) return clearInterval(timer); draw(); }, 60000);
  }

  /* ---------- Aba dos responsáveis ---------- */
  async function parentTab(body, p) {
    let list = await items(p.id);
    const draw = () => {
      body.innerHTML = `<div class="card"><h3>🕒 Agenda visual de ${e(p.name)}</h3>
        <p class="small muted">Monte a rotina com horários e figuras. ${e(p.name)} vê o que está acontecendo <b>agora</b>, o que vem <b>depois</b> e pode marcar o que já fez. Fica em “Explorar mais”, no início do jogo.</p>
        ${list.length ? `<div class="table-wrap"><table class="data"><tr><th>Horário</th><th>Atividade</th><th>Dias</th><th></th></tr>
          ${list.map((it, k) => `<tr><td><b>${e(it.time)}</b></td><td><span style="font-size:1.3em;margin-right:6px">${it.i}</span>${e(it.t)}</td>
            <td class="small">${(it.days || ALL).length === 7 ? 'Todos os dias' : (it.days || []).join() === '1,2,3,4,5' ? 'Seg a Sex' : (it.days || []).join() === '0,6' ? 'Sáb e Dom' : (it.days || []).map(x => DAYS[x]).join(', ')}</td>
            <td><button class="btn small secondary" data-del="${k}" aria-label="Remover ${e(it.t)}">🗑️</button></td></tr>`).join('')}</table></div>`
        : `<p>Nenhuma atividade ainda. Comece por um modelo e ajuste, ou adicione uma por uma.</p>`}
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">${Object.entries(TEMPLATES).map(([k, t]) => `<button class="btn small secondary" data-tpl="${k}">➕ Modelo: ${t.t}</button>`).join('')}
          ${list.length ? '<button class="btn small secondary" id="agclear">Apagar tudo</button>' : ''}</div></div>
      <div class="card" style="margin-top:16px"><h3>Adicionar atividade</h3>
        <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end">
          <div class="field" style="width:150px"><label for="agtime">Horário</label><input id="agtime" type="time" value="08:00"></div>
          <div class="field" style="flex:1;min-width:200px"><label for="agt">Atividade</label><input id="agt" maxlength="40" placeholder="Ex.: Terapia, Natação, Visitar a vovó"></div></div>
        <label class="small" style="display:block;margin:6px 0">Figura</label>
        <div class="ag-icons" role="radiogroup" aria-label="Figura">${ICONS.map((ic, k) => `<button class="ag-ic ${k === 0 ? 'on' : ''}" role="radio" aria-checked="${k === 0}" data-ic="${ic}">${ic}</button>`).join('')}</div>
        <label class="small" style="display:block;margin:10px 0 6px">Dias da semana</label>
        <div class="row" style="gap:6px;flex-wrap:wrap">${DAYS.map((dn, k) => `<label class="ag-day"><input type="checkbox" value="${k}" ${WEEK.includes(k) ? 'checked' : ''}> ${dn}</label>`).join('')}</div>
        <button class="btn" id="agadd" style="margin-top:14px">Adicionar à agenda</button></div>`;
      let icon = ICONS[0];
      U.$$('.ag-ic', body).forEach(b => b.onclick = () => { icon = b.dataset.ic; U.$$('.ag-ic', body).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); });
      U.$$('[data-del]', body).forEach(b => b.onclick = async () => { list.splice(+b.dataset.del, 1); await saveItems(p.id, list); draw(); });
      U.$$('[data-tpl]', body).forEach(b => b.onclick = async () => {
        const t = TEMPLATES[b.dataset.tpl];
        list = list.concat(t.items.map(([time, tt, i]) => ({ id: uid(), time, t: tt, i, days: t.days.slice() })));
        list.sort((a, c) => mins(a.time) - mins(c.time)); await saveItems(p.id, list);
        U.toast(`Modelo "${t.t}" adicionado. Ajuste os horários se precisar.`, 'ok'); draw();
      });
      const cl = U.$('#agclear', body);
      if (cl) cl.onclick = async () => { if (await U.confirm('Apagar agenda', `Apagar todas as atividades da agenda de ${p.name}?`, 'Apagar', 'danger')) { list = []; await saveItems(p.id, list); draw(); } };
      U.$('#agadd', body).onclick = async () => {
        const time = U.$('#agtime', body).value, t = U.$('#agt', body).value.trim();
        const days = U.$$('.ag-day input:checked', body).map(x => +x.value);
        if (!time || !t) return U.toast('Preencha o horário e o nome da atividade.', 'err');
        if (!days.length) return U.toast('Escolha pelo menos um dia da semana.', 'err');
        list.push({ id: uid(), time, t, i: icon, days }); list.sort((a, c) => mins(a.time) - mins(c.time));
        await saveItems(p.id, list); U.toast('Atividade adicionada.', 'ok'); draw();
      };
    };
    draw();
  }

  return { screen, parentTab, items, forDay, summary, where };
})();

;
/* ===== js/atividades/realmissions.js ===== */
/* =========================================================
   realmissions.js — Missões para casa e escola
   Levam o que foi treinado no jogo para a vida real.
   Os responsáveis escolhem as missões da semana; a criança vê
   o que tentar; um adulto (responsável, professor, terapeuta)
   registra como foi. Dados em settings 'realm:<id>'.
   ========================================================= */
'use strict';

const RealMissions = (() => {
  const e = s => U.esc(s);
  const K = pid => 'realm:' + pid;
  // [id, módulo, onde, idade mín, idade máx, figura, texto para a criança, dica para o adulto]
  const RAW = [
    ['r-sentir', 1, 'casa', 4, 17, '💬', 'Contar para alguém da família como você se sentiu hoje.', 'Pergunte no jantar ou antes de dormir. Se precisar, ofereça duas opções: “Você ficou alegre ou triste?”.'],
    ['r-nomear-outro', 1, 'ambos', 5, 17, '👀', 'Perceber como uma pessoa está se sentindo e dizer o nome da emoção.', 'Aproveite um momento real (irmão chorando, colega rindo) e pergunte: “Como você acha que ela está?”.'],
    ['r-calma', 1, 'ambos', 4, 17, '🌬️', 'Quando ficar {bravo|brava} ou {nervoso|nervosa}, respirar fundo 3 vezes.', 'Lembre a estratégia antes da crise, não durante. Respire junto e elogie a tentativa.'],
    ['r-pedir-pausa', 1, 'escola', 6, 17, '✋', 'Pedir uma pausa quando estiver cansado ou incomodado.', 'Combine com a escola um sinal ou cartão de pausa e um lugar calmo para ir.'],
    ['r-cumprimentar', 2, 'escola', 4, 17, '👋', 'Dizer “oi” ou acenar para a professora ao chegar.', 'Pode ser só o aceno. Avise a professora para responder e reforçar.'],
    ['r-tchau', 2, 'ambos', 4, 12, '🙋', 'Dar tchau para alguém ao ir embora.', 'Lembre antes de sair: “Quando a gente for embora, vamos dar tchau para…”.'],
    ['r-vez', 2, 'ambos', 4, 12, '⏳', 'Esperar a sua vez num jogo ou numa fila.', 'Comece com esperas curtas e diga “agora é a vez dele, depois é a sua”.'],
    ['r-brincar', 2, 'escola', 4, 12, '🧸', 'Convidar um colega para brincar.', 'Ensaie a frase em casa: “Quer brincar comigo?”. A professora pode facilitar a aproximação.'],
    ['r-elogiar', 2, 'ambos', 6, 17, '🌟', 'Fazer um elogio para alguém.', 'Dê exemplos simples: “Que desenho legal!”, “Você jogou bem!”.'],
    ['r-conversa', 2, 'escola', 9, 17, '🗨️', 'Perguntar para um colega sobre algo de que ele gosta.', 'Ajude a preparar uma pergunta antes: “Qual é seu jogo favorito?”.'],
    ['r-pedir-ajuda', 3, 'ambos', 4, 17, '🙏', 'Pedir ajuda quando não conseguir fazer algo.', 'Espere alguns segundos antes de ajudar, para dar chance de pedir. Aceite palavras, gestos ou a prancha.'],
    ['r-escolher', 3, 'casa', 4, 12, '🤔', 'Escolher entre duas opções e dizer qual quer (lanche, roupa, brinquedo).', 'Mostre as duas opções de verdade e espere a escolha.'],
    ['r-obrigado', 3, 'ambos', 4, 17, '😊', 'Dizer “{obrigado|obrigada}” quando alguém ajudar ou der algo.', 'Seja modelo: diga obrigado para a criança e para os outros.'],
    ['r-nao', 3, 'ambos', 5, 17, '🙅', 'Dizer “não, {obrigado|obrigada}” de um jeito educado quando não quiser algo.', 'Valorize quando a recusa vier com palavras em vez de choro ou empurrão.'],
    ['r-contar-dia', 3, 'casa', 5, 17, '📅', 'Contar uma coisa que aconteceu na escola.', 'Perguntas fechadas ajudam: “Você brincou no parque hoje?”. Use a agenda do dia como apoio.'],
    ['r-problema', 4, 'ambos', 6, 17, '🧩', 'Quando algo der errado, pensar em uma solução antes de reagir.', 'Depois do momento, relembre juntos: “O que aconteceu? O que você pode fazer da próxima vez?”.'],
    ['r-desculpa', 4, 'ambos', 5, 17, '🤝', 'Pedir desculpas quando machucar ou chatear alguém sem querer.', 'Não force na hora da crise. Retome quando a criança estiver calma.'],
    ['r-mercado', 5, 'casa', 5, 17, '🛒', 'No mercado, ajudar a encontrar um produto da lista.', 'Mostre a figura do produto antes de entrar e combine quanto tempo vão ficar.'],
    ['r-silencio', 5, 'ambos', 5, 17, '🤫', 'Falar baixinho em um lugar de silêncio (biblioteca, consultório).', 'Avise antes de chegar ao lugar e elogie quando conseguir.'],
    ['r-mochila', 6, 'casa', 5, 17, '🎒', 'Arrumar a mochila para o dia seguinte.', 'Use uma lista com figuras na porta do quarto.'],
    ['r-mesa', 6, 'casa', 5, 17, '🍽️', 'Ajudar a arrumar ou tirar a mesa.', 'Dê uma tarefa por vez: “Leve seu prato para a pia”.'],
    ['r-endereco', 10, 'casa', 7, 17, '🏠', 'Falar o próprio nome completo e o nome de um responsável.', 'Treine como brincadeira e reforce para quem pedir ajuda se se perder.'],
    ['r-rua', 10, 'ambos', 5, 17, '🚦', 'Atravessar a rua de mãos dadas, olhando para os dois lados.', 'Narre o que estão fazendo: “Paramos, olhamos, agora atravessamos”.'],
    ['r-tela', 10, 'casa', 9, 17, '📱', 'Avisar um adulto se alguém estranho mandar mensagem no celular ou no jogo.', 'Converse sem bronca: o importante é contar. Elogie sempre que avisar.']
  ];
  const LIST = RAW.map(([id, mod, where, a0, a1, i, t, tip]) => ({ id, mod, where, ages: [a0, a1], i, t, tip }));
  const WHERE = { casa: 'Em casa', escola: 'Na escola', ambos: 'Em casa ou na escola' };
  const WHO = [{ id: 'resp', t: 'Responsável' }, { id: 'prof', t: 'Professor(a)' }, { id: 'ter', t: 'Terapeuta' }, { id: 'outro', t: 'Outra pessoa' }];
  const RES = [
    { id: 'sozinho', t: '{Fez sozinho|Fez sozinha}', i: '🌟', stars: 3 },
    { id: 'ajuda', t: 'Fez com ajuda', i: '🤝', stars: 2 },
    { id: 'tentou', t: 'Tentou', i: '💪', stars: 1 },
    { id: 'sem-op', t: 'Não teve oportunidade', i: '⏸️', stars: 0 }
  ];
  const byId = id => LIST.find(m => m.id === id);
  const forAge = p => LIST.filter(m => (p.age || 6) >= m.ages[0] && (p.age || 6) <= m.ages[1]);
  const txt = (s, p) => (typeof Gender !== 'undefined' && p ? Gender.t(s, p) : s);

  async function load(pid) { return Object.assign({ active: [], log: [] }, (await DB.settings.get(K(pid), {})) || {}); }
  async function save(pid, d) { d.log = (d.log || []).slice(-500); await DB.settings.set(K(pid), d); }
  /** Sugestão: módulos mais praticados no jogo nas últimas semanas */
  async function suggest(p, n = 3) {
    let mods = {};
    try { (await DB.attempts.byProfile(p.id)).filter(a => a.ts > Date.now() - 30 * 864e5).forEach(a => { mods[a.moduleId] = (mods[a.moduleId] || 0) + 1; }); } catch (err) { mods = {}; }
    const pool = forAge(p).sort((a, b) => (mods[b.mod] || 0) - (mods[a.mod] || 0));
    const out = [], seen = new Set();
    pool.forEach(m => { if (out.length < n && !seen.has(m.mod)) { out.push(m.id); seen.add(m.mod); } });
    pool.forEach(m => { if (out.length < n && !out.includes(m.id)) out.push(m.id); });
    return out;
  }

  /* ---------- Portão do adulto (para professor sem PIN) ---------- */
  async function adultGate() {
    const a = 3 + Math.floor(Math.random() * 6), b = 4 + Math.floor(Math.random() * 5);
    const v = await U.modal({ title: 'Registro do adulto',
      body: `<p>Para continuar, responda: quanto é <b>${a} × ${b}</b>?</p><div class="field"><label for="gate">Resposta</label><input id="gate" inputmode="numeric" autocomplete="off"></div>`,
      buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Continuar', value: bk => U.$('#gate', bk).value }] });
    if (v === null || v === undefined) return false;
    if (+v !== a * b) { U.toast('Resposta incorreta.', 'err'); return false; }
    return true;
  }

  /* ---------- Formulário de registro ---------- */
  async function recordForm(p, m, onSave) {
    const st = { who: 'resp', res: null };
    const body = `<p style="margin-top:0">${m.i} ${e(txt(m.t, p))}</p>
      <label class="small">Quem está registrando</label>
      <div class="rm-opts" data-g="who">${WHO.map(w => `<button type="button" class="rm-opt ${w.id === st.who ? 'on' : ''}" data-v="${w.id}">${e(w.t)}</button>`).join('')}</div>
      <label class="small">Resultado</label>
      <div class="rm-opts" data-g="res">${RES.map(r => `<button type="button" class="rm-opt" data-v="${r.id}">${r.i} ${e(r.t)}</button>`).join('')}</div>
      <div class="field"><label for="rmnote">Observação (opcional)</label><textarea id="rmnote" rows="2" maxlength="300" placeholder="Ex.: cumprimentou com aceno, sem falar"></textarea></div>`;
    const note = await U.modal({ title: 'Como foi?', body,
      onOpen: bk => U.$$('.rm-opts', bk).forEach(g => U.$$('.rm-opt', g).forEach(b => b.onclick = () => { st[g.dataset.g] = b.dataset.v; U.$$('.rm-opt', g).forEach(x => x.classList.toggle('on', x === b)); })),
      buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Salvar registro', cls: 'success', validate: () => { if (!st.res) U.toast('Escolha o resultado.', 'err'); return !!st.res; }, value: bk => U.$('#rmnote', bk).value.trim() }] });
    if (note === null || note === undefined) return;
    const d = await load(p.id);
    d.log.push({ ts: Date.now(), id: m.id, who: st.who, res: st.res, note });
    await save(p.id, d);
    const r = RES.find(x => x.id === st.res);
    if (r.stars) { p.stars = (p.stars || 0) + r.stars; try { await DB.profiles.save(p); } catch (err) { console.error(err); } }
    onSave && onSave(r);
  }

  /* ---------- Tela da criança ---------- */
  async function screen(root) {
    const p = App.profile;
    const draw = async () => {
      const d = await load(p.id);
      const act = d.active.map(byId).filter(Boolean);
      const last = id => d.log.filter(x => x.id === id).slice(-1)[0];
      root.innerHTML = `<section class="screen rmiss">
        <h2 class="screen-title">Missões da semana</h2>
        <p class="screen-sub">Desafios para fazer de verdade, em casa ou na escola. Depois, um adulto conta como foi.</p>
        ${!act.length ? `<div class="card" style="text-align:center"><p style="font-size:2.4em;margin:0">🌍</p><p>Ainda não há missões para esta semana.</p><p class="small muted">Peça para um adulto escolher na Área dos responsáveis, aba “Missões”.</p></div>` :
        `<div class="rm-list">${act.map(m => { const l = last(m.id), r = l && RES.find(x => x.id === l.res);
          return `<article class="rm-card"><span class="rm-ic" aria-hidden="true">${m.i}</span><div class="rm-body">
            <span class="rm-where">${WHERE[m.where]}</span><b>${e(txt(m.t, p))}</b>
            ${r ? `<span class="rm-last">${r.i} Último registro: ${e(txt(r.t, p))} · ${U.fmtDate(l.ts)}</span>` : ''}
            <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn small secondary" data-say="${m.id}">🔊 Ouvir</button><button class="btn small" data-rec="${m.id}">✍️ Adulto: registrar</button></div></div></article>`; }).join('')}</div>`}
      </section>`;
      U.$$('[data-say]', root).forEach(b => b.onclick = () => Audio.speak(txt(byId(b.dataset.say).t, p)));
      U.$$('[data-rec]', root).forEach(b => b.onclick = async () => {
        const authed = typeof Parent !== 'undefined' && Parent.isAuthed && Parent.isAuthed();
        if (!authed && !(await adultGate())) return;
        recordForm(p, byId(b.dataset.rec), r => {
          Audio.sfx(r.stars ? 'expected' : 'tap');
          if (r.stars) { U.toast(`Registro salvo! +${r.stars} estrela${r.stars > 1 ? 's' : ''} ⭐`, 'ok'); Audio.speak('Muito bem! Você ganhou estrelas.'); App.updateTopbar && App.updateTopbar(); }
          else U.toast('Registro salvo.', 'ok');
          draw();
        });
      });
      return act;
    };
    const act = await draw();
    Audio.speak(act.length ? 'Missões da semana. ' + act.map(m => txt(m.t, p)).join(' ') : 'Ainda não há missões para esta semana.');
  }

  /* ---------- Aba dos responsáveis ---------- */
  async function parentTab(body, p) {
    let filter = 'todas';
    const draw = async () => {
      const d = await load(p.id);
      const pool = forAge(p).filter(m => filter === 'todas' || m.where === filter || m.where === 'ambos');
      const recent = d.log.slice(-12).reverse();
      body.innerHTML = `<div class="card"><h3>🌍 Missões para casa e escola</h3>
        <p class="small muted">Escolha até 3 missões por semana para ${e(p.name)} praticar fora do jogo. Elas aparecem no início do jogo, em “Missões da semana”. Qualquer adulto pode registrar como foi: responsáveis por aqui, e professores ou terapeutas pela tela da criança (com uma pergunta simples para confirmar que é um adulto).</p>
        <p><b>Ativas agora (${d.active.length}/3):</b> ${d.active.map(byId).filter(Boolean).map(m => `${m.i} ${e(m.t)}`).join(' · ') || '<span class="muted">nenhuma</span>'}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" id="rmsug">✨ Sugerir 3 missões pelo que ${e(p.name)} treinou no jogo</button>${d.active.length ? '<button class="btn small secondary" id="rmclr">Limpar missões ativas</button>' : ''}</div></div>
      <div class="card" style="margin-top:16px"><h3>Escolher missões</h3>
        <div class="tabs">${[['todas', 'Todas'], ['casa', 'Casa'], ['escola', 'Escola']].map(([k, l]) => `<button class="tab ${filter === k ? 'active' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
        <div class="rm-pick">${pool.map(m => { const on = d.active.includes(m.id); const mi = Content.modInfo(m.mod);
          return `<div class="rm-row ${on ? 'on' : ''}"><span class="rm-ic sm">${m.i}</span><div style="flex:1"><b>${e(m.t)}</b><div class="small muted">${WHERE[m.where]} · ${e(mi.short)}</div><div class="small">💡 ${e(m.tip)}</div></div>
            <div class="col" style="gap:6px"><button class="btn small ${on ? 'secondary' : ''}" data-tg="${m.id}">${on ? 'Remover' : 'Ativar'}</button><button class="btn small secondary" data-rr="${m.id}">Registrar</button></div></div>`; }).join('')}</div></div>
      <div class="card" style="margin-top:16px"><h3>Registros recentes</h3>
        ${recent.length ? `<div class="table-wrap"><table class="data"><tr><th>Data</th><th>Missão</th><th>Resultado</th><th>Quem</th><th>Observação</th></tr>
          ${recent.map(x => { const m = byId(x.id) || { t: x.id, i: '' }; const r = RES.find(y => y.id === x.res) || {}; const w = WHO.find(y => y.id === x.who) || {};
            return `<tr><td>${U.fmtDate(x.ts)}</td><td>${m.i} ${e(m.t)}</td><td>${r.i || ''} ${e(r.t || '')}</td><td>${e(w.t || '')}</td><td class="small">${e(x.note || '')}</td></tr>`; }).join('')}</table></div>`
        : '<p class="muted">Nenhum registro ainda.</p>'}</div>`;
      U.$$('.tab[data-f]', body).forEach(t => t.onclick = () => { filter = t.dataset.f; draw(); });
      U.$$('[data-tg]', body).forEach(b => b.onclick = async () => {
        const dd = await load(p.id), id = b.dataset.tg;
        if (dd.active.includes(id)) dd.active = dd.active.filter(x => x !== id);
        else { if (dd.active.length >= 3) return U.toast('Máximo de 3 missões ativas. Remova uma antes.', 'err'); dd.active.push(id); }
        await save(p.id, dd); draw();
      });
      U.$$('[data-rr]', body).forEach(b => b.onclick = () => recordForm(p, byId(b.dataset.rr), () => { U.toast('Registro salvo.', 'ok'); draw(); }));
      U.$('#rmsug', body).onclick = async () => { const dd = await load(p.id); dd.active = await suggest(p); await save(p.id, dd); U.toast('Missões sugeridas e ativadas.', 'ok'); draw(); };
      const c = U.$('#rmclr', body); if (c) c.onclick = async () => { const dd = await load(p.id); dd.active = []; await save(p.id, dd); draw(); };
    };
    await draw();
  }

  /* ---------- Resumo e planilha ---------- */
  async function parentCard(p) {
    const d = await load(p.id); const log = d.log.filter(x => x.ts > Date.now() - 30 * 864e5);
    if (!d.active.length && !log.length) return '';
    const cnt = r => log.filter(x => x.res === r).length;
    return `<div class="card" style="margin-top:16px"><h3>🌍 Missões para casa e escola <small class="muted">(últimos 30 dias)</small></h3>
      <p style="margin:0">${log.length} registro(s): 🌟 ${cnt('sozinho')} sozinho(a) · 🤝 ${cnt('ajuda')} com ajuda · 💪 ${cnt('tentou')} tentou · ⏸️ ${cnt('sem-op')} sem oportunidade.</p>
      <p class="small muted" style="margin:6px 0 0">Ativas: ${d.active.map(byId).filter(Boolean).map(m => e(m.t)).join(' · ') || 'nenhuma'}</p></div>`;
  }
  async function sheetRows(p, inPer) {
    const d = await load(p.id);
    return [['Data', 'Missão', 'Onde', 'Módulo', 'Resultado', 'Quem registrou', 'Observação']].concat(d.log.filter(x => inPer(x.ts)).map(x => {
      const m = byId(x.id) || { t: x.id, where: '', mod: 0 };
      return [new Date(x.ts), m.t, WHERE[m.where] || '', Content.modInfo(m.mod).short, ((RES.find(y => y.id === x.res) || {}).t) || '', ((WHO.find(y => y.id === x.who) || {}).t) || '', x.note || ''];
    }));
  }
  async function summary(pid) { const d = await load(pid); return d.active.length; }

  return { LIST, screen, parentTab, parentCard, sheetRows, summary, suggest };
})();

;
/* ===== js/areas/parent.js ===== */
/* =========================================================
   parent.js — Área dos responsáveis (protegida por PIN):
   painel de acompanhamento, histórico, relatórios mensais,
   gestão de perfis, configurações e backup.
   ========================================================= */
'use strict';

const Parent = (() => {
  const e = U.esc;
  const AUTH_MS = 15 * 60 * 1000;
  let authUntil = 0;
  let aacVoiceCat = null;
  let selectedId = null;
  let tab = 'geral';

  const isAuthed = () => Date.now() < authUntil;

  /* ---------- PIN ---------- */
  function pinPad(title, sub) {
    return new Promise(resolve => {
      let pin = '';
      const body = U.el(`<div style="text-align:center">
        <p class="muted">${e(sub)}</p>
        <div class="pin-dots">${'<span></span>'.repeat(6)}</div>
        <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="del" aria-label="Apagar">⌫</button><button data-n="0">0</button><button data-n="ok" aria-label="Confirmar">✓</button></div>
        <input type="password" inputmode="numeric" maxlength="6" class="sr-only" aria-label="PIN" id="pin-hidden">
        <p class="small muted">PIN de 4 a 6 números.</p></div>`);
      const dots = () => body.querySelectorAll('.pin-dots span').forEach((d, i) => d.classList.toggle('on', i < pin.length));
      U.modal({
        title, body, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Esqueci o PIN', value: 'forgot', cls: 'secondary' }],
        onOpen: back => {
          body.querySelectorAll('.pin-pad button').forEach(b => b.onclick = () => {
            const n = b.dataset.n;
            if (n === 'del') pin = pin.slice(0, -1);
            else if (n === 'ok') { if (pin.length >= 4) { back.remove(); resolve(pin); } else U.toast('O PIN tem de 4 a 6 números.'); return; }
            else if (pin.length < 6) pin += n;
            dots();
          });
          const kb = ev => { if (/^[0-9]$/.test(ev.key) && pin.length < 6) { pin += ev.key; dots(); } else if (ev.key === 'Backspace') { pin = pin.slice(0, -1); dots(); } else if (ev.key === 'Enter' && pin.length >= 4) { document.removeEventListener('keydown', kb); back.remove(); resolve(pin); } };
          document.addEventListener('keydown', kb);
          const obs = new MutationObserver(() => { if (!document.body.contains(back)) { document.removeEventListener('keydown', kb); obs.disconnect(); } });
          obs.observe(document.getElementById('modal-root'), { childList: true });
        }
      }).then(v => resolve(v));
    });
  }

  async function createPin() {
    const a = await pinPad('Criar PIN do responsável', 'Crie um PIN para proteger a área dos responsáveis.');
    if (!a || a === 'forgot') return false;
    const b = await pinPad('Confirmar PIN', 'Digite o mesmo PIN novamente.');
    if (!b || b === 'forgot') return false;
    if (a !== b) { U.toast('Os PINs não são iguais. Tente novamente.', 'err'); return false; }
    await DB.settings.set('pinHash', await U.hash(a));
    U.toast('PIN criado com sucesso.', 'ok');
    return true;
  }

  async function forgot() {
    const x = 6 + Math.floor(Math.random() * 4), y = 7 + Math.floor(Math.random() * 5);
    const ans = await U.modal({
      title: 'Redefinir PIN', body: `<p>Para confirmar que é um adulto, resolva: <b>${x} × ${y} + 13</b></p><div class="field"><input id="adult-ans" inputmode="numeric" aria-label="Resposta"></div>`,
      buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Confirmar', value: back => U.$('#adult-ans', back).value }]
    });
    if (ans == null) return false;
    if (parseInt(ans, 10) !== x * y + 13) { U.toast('Resposta incorreta.', 'err'); return false; }
    return createPin();
  }

  /** Verifica o PIN. Usado para abrir o painel e as configurações protegidas. */
  async function verify() {
    if (isAuthed()) return true;
    const stored = await DB.settings.get('pinHash');
    if (!stored) { const ok = await createPin(); if (ok) authUntil = Date.now() + AUTH_MS; return ok; }
    const pin = await pinPad('Área dos responsáveis', 'Digite o PIN.');
    if (pin === 'forgot') { const ok = await forgot(); if (ok) authUntil = Date.now() + AUTH_MS; return ok; }
    if (!pin) return false;
    if (await U.hash(pin) === stored) { authUntil = Date.now() + AUTH_MS; return true; }
    U.toast('PIN incorreto.', 'err');
    return false;
  }

  async function open() { if (await verify()) App.go('parent'); }
  /** abre a área dos responsáveis já num paciente e numa aba (usado pela área do profissional) */
  function openTab(pid, t) { selectedId = pid; tab = t; App.go('parent'); }
  async function openPro() { if (await verify()) App.go('pro'); }

  /* ---------- Painel ---------- */
  async function screen(root) {
    if (!isAuthed()) { root.innerHTML = ''; if (!(await verify())) return App.back(); }
    let list = [];
    try { list = await DB.profiles.all(); } catch (err) { U.toast('Erro ao carregar dados.', 'err'); }
    if (!selectedId || !list.find(p => p.id === selectedId)) selectedId = (App.profile && App.profile.id) || (list[0] && list[0].id) || null;
    const tabs = [['geral', '📊 Visão geral'], ['dominio', '🏅 Domínio'], ['semanas', '📈 Semanas'], ['sessoes', '🗒️ Sessões'], ['metas', '📋 Metas PEI'], ['avaliacao', '🧭 Avaliação'], ['niveis', '📶 Níveis'], ['historias', '📸 Histórias'], ['historico', '🗓️ Histórico'], ['relatorios', '📄 Relatórios'], ['personalizar', '🎯 Personalizar'], ['perfil', '👤 Perfil e ajustes'], ['voz', '🗣️ Voz'], ['agenda', '🕒 Agenda'], ['missoes', '🌍 Missões'], ['prancha', '🎙️ Voz da prancha'], ['backup', '💾 Backup']];
    if (typeof Nuvem !== 'undefined' && Nuvem.ativa()) tabs.push(['conta', '☁️ Conta']);
    if (tab === 'conta' && !tabs.some(t => t[0] === 'conta')) tab = 'geral';
    const lastBk = await DB.settings.get('lastBackup', 0);
    const bkDays = lastBk ? Math.floor((Date.now() - lastBk) / 864e5) : null;
    const bkDue = list.length && tab !== 'backup' && (bkDays === null || bkDays >= 14);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">🔒 Área dos responsáveis</h2>
      <p class="screen-sub">Acompanhe as atividades registradas. As informações são descritivas e não substituem avaliação profissional.</p>
      <div class="row" style="margin:-4px 0 12px"><button class="btn small secondary" id="gopro">👩‍⚕️ Área do profissional: todos os pacientes</button></div>
      ${list.length ? `<div class="field" style="max-width:360px"><label for="psel">Jogador</label><select id="psel">${list.map(p => `<option value="${p.id}" ${p.id === selectedId ? 'selected' : ''}>${e(p.name)} (${p.age} anos)</option>`).join('')}</select></div>` : ''}
      ${bkDue ? `<div class="card" role="status" style="border-left:4px solid #f2b84b;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px">💾 ${bkDays === null ? 'Você ainda não fez nenhum backup.' : `Último backup há ${bkDays} dias.`} Os dados ficam só neste aparelho: faça um backup para não perder o progresso.</span><button class="btn small" id="bkgo">Fazer backup agora</button></div>` : ''}
      <div class="tabs">${tabs.map(([k, l]) => `<button class="tab ${tab === k ? 'active' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
      <div id="pbody"></div></section>`;
    const sel = U.$('#psel', root);
    if (sel) sel.onchange = () => { selectedId = +sel.value; screen(root); };
    U.$$('.tab[data-t]', root).forEach(t => t.onclick = () => { tab = t.dataset.t; screen(root); });
    U.$('#gopro', root).onclick = () => App.go('pro');
    const bkgo = U.$('#bkgo', root); if (bkgo) bkgo.onclick = () => { tab = 'backup'; screen(root); };
    const body = U.$('#pbody', root);
    const profile = list.find(p => p.id === selectedId);
    if (!profile && tab !== 'backup' && tab !== 'voz' && tab !== 'conta') { body.innerHTML = `<div class="card"><p>Nenhum jogador cadastrado ainda.</p><button class="btn" id="np">Cadastrar jogador</button></div>`; U.$('#np', body).onclick = () => App.go('newProfile'); return; }
    try {
      if (tab === 'geral') await overview(body, profile);
      else if (tab === 'dominio') await masteryTab(body, profile);
      else if (tab === 'semanas') await weeklyTab(body, profile);
      else if (tab === 'metas') await goalsTab(body, profile, root);
      else if (tab === 'sessoes') await Pro.sessionsTab(body, profile, root);
      else if (tab === 'historias') await MyStories.parentTab(body, profile, root);
      else if (tab === 'niveis') await Levels.parentTab(body, profile, root, () => screen(root));
      else if (tab === 'avaliacao') await Assess.parentTab(body, profile, root, { redraw: () => screen(root) });
      else if (tab === 'historico') await history(body, profile);
      else if (tab === 'relatorios') await reports(body, profile);
      else if (tab === 'personalizar') await customizeTab(body, profile, root);
      else if (tab === 'perfil') await profileTab(body, profile, root);
      else if (tab === 'voz') await voiceTab(body, root);
      else if (tab === 'agenda') await Agenda.parentTab(body, profile);
      else if (tab === 'missoes') await RealMissions.parentTab(body, profile);
      else if (tab === 'prancha') await aacVoiceTab(body, profile);
      else if (tab === 'conta') await ContaTela.tab(body, () => screen(root));
      else await backup(body, root);
    } catch (err) { console.error(err); body.innerHTML = `<div class="card"><p>Ocorreu um erro ao montar esta seção.</p></div>`; }
  }

  /** Ajuda do jogo: quantos acertos vieram depois de uma dica, comparando os últimos 30 dias com os 30 anteriores */
  function hintCard(atts) {
    const now = Date.now(), D = 30 * 864e5;
    const rate = (a, b) => { const ok = atts.filter(x => x.expected === true && x.ts >= a && x.ts < b && 'hint' in x); if (ok.length < 5) return null; return { n: ok.length, h: ok.filter(x => x.hint > 0).length }; };
    const cur = rate(now - D, now + 1), prev = rate(now - 2 * D, now - D);
    if (!cur) return '';
    const pc = Math.round(cur.h / cur.n * 100);
    let trend = '';
    if (prev) { const pp = Math.round(prev.h / prev.n * 100); trend = pc < pp ? ` Antes eram ${pp}%: está precisando de menos ajuda.` : pc > pp ? ` Antes eram ${pp}%.` : ''; }
    return `<div class="card" style="margin-top:16px"><h3>💡 Ajuda do jogo</h3>
      <p style="margin:0">Nos últimos 30 dias, <b>${cur.h} de ${cur.n} acertos</b> (${pc}%) vieram depois de uma dica do jogo.${trend}</p>
      <p class="small muted" style="margin:6px 0 0">No erro, o jogo dá uma dica leve, depois deixa só duas opções e, por fim, mostra a resposta. Quanto menor esse número, mais independente a criança está.</p></div>`;
  }

  /** Dicas para casa: temas das habilidades que precisam de mais estímulo (ou as mais praticadas) */
  function tipsCard(all) {
    if (typeof Tips === 'undefined') return '';
    const base = (all.needsMore && all.needsMore.length ? all.needsMore : (all.skills || []).slice().sort((a, b) => b.questions - a.questions)).map(s => s.skill);
    const list = Tips.forSkills(base, 3);
    if (!list.length) return '';
    return `<div class="card" style="margin-top:16px"><h3>🏠 Dicas para praticar em casa</h3>
      <p class="small muted">${all.needsMore && all.needsMore.length ? 'Ligadas às habilidades que precisam de mais estímulo.' : 'Ligadas às habilidades mais praticadas.'}</p>
      <div class="grid grid-2">${list.map(t => `<div class="card" style="box-shadow:none;border:1px solid var(--line, #e3e7f5)"><h4 style="margin:0 0 6px">${e(t.title)}</h4>
        <p class="small" style="margin:0 0 6px"><b>No dia a dia:</b> ${e(t.dia)}</p><p class="small" style="margin:0"><b>Como apoiar:</b> ${e(t.apoio)}</p></div>`).join('')}</div>
      <p class="small muted" style="margin:10px 0 0">${e(Tips.NOTE)}</p></div>`;
  }

  /* ---------- Metas individuais (PEI/PTI) ---------- */
  const PEI_PILL = { andamento: 'info', atingida: 'ok', atrasada: 'warn', pausada: '', futura: '' };
  const pctOrDash = v => v === null ? '—' : v + '%';
  function peiSection(p, atts) {
    const gs = Goals.computeAll(p, atts || []);
    if (!gs.length) return '';
    return `<h2>6. Metas individuais (PEI/PTI)</h2>
      <p>Metas definidas pelo profissional. O progresso conta os dias, desde o início da meta, em que o critério foi cumprido.</p>
      <table><tr><th>Meta</th><th>Critério</th><th>Período</th><th>Linha de base</th><th>Últimos 7 dias</th><th>Progresso</th><th>Situação</th></tr>
      ${gs.map(g => `<tr><td><b>${e(g.title || g.skill)}</b><br>${e(g.skill)}</td><td>${e(Goals.criterion(g))}</td><td>${U.fmtDate(g.start)}${g.deadline ? ' a ' + U.fmtDate(g.deadline) : ''}</td><td>${pctOrDash(g.prog.baseline)}</td><td>${pctOrDash(g.prog.current)}</td><td>${g.prog.good} de ${g.prog.need} dias</td><td>${Goals.STATUS[g.prog.status]}${g.prog.achievedAt ? ' em ' + U.fmtDate(g.prog.achievedAt) : ''}</td></tr>`).join('')}</table>
      ${gs.filter(g => g.notes).map(g => `<p><b>${e(g.title || g.skill)}:</b> ${e(g.notes)}</p>`).join('')}`;
  }
  function peiSheet(p, atts) {
    return { name: 'Metas PEI', widths: [34, 30, 8, 8, 10, 12, 12, 14, 14, 10, 10, 16, 14, 40],
      rows: [['Objetivo', 'Habilidade', 'Critério %', 'Dias', 'Mín. perg./dia', 'Início', 'Prazo', 'Linha de base (%)', 'Últimos 7 dias (%)', 'Dias cumpridos', 'Perguntas', 'Situação', 'Atingida em', 'Observações'],
        ...Goals.computeAll(p, atts).map(g => [g.title || '', g.skill, g.rate, g.days, g.minQ, new Date(g.start), g.deadline ? new Date(g.deadline) : '', g.prog.baseline === null ? '' : g.prog.baseline, g.prog.current === null ? '' : g.prog.current, g.prog.good, g.prog.total, Goals.STATUS[g.prog.status], g.prog.achievedAt ? new Date(g.prog.achievedAt) : '', g.notes || ''])] };
  }

  async function saveGoals(p, goals) {
    p.goals = goals;
    await DB.profiles.save(p);
    if (App.profile && App.profile.id === p.id) App.profile.goals = goals;
    Goals.refresh(p);
  }

  async function goalForm(p, atts, g) {
    const cat = Goals.catalog(p, atts), D = Goals.DEFAULTS, isNew = !g;
    g = g || { rate: D.rate, days: D.days, minQ: D.minQ, start: Date.now(), deadline: Date.now() + D.weeks * 7 * 864e5 };
    const dIn = ts => ts ? U.dayKey(ts) : '';
    const opt = (vals, cur, fmt) => vals.map(v => `<option value="${v}" ${v === cur ? 'selected' : ''}>${fmt(v)}</option>`).join('');
    const body = U.el(`<div>
      <div class="field"><label for="gsk">Habilidade do jogo</label><select id="gsk"><option value="">Escolha…</option>${cat.map(c => `<optgroup label="${e(c.title)}">${c.skills.map(s => `<option ${s === g.skill ? 'selected' : ''}>${e(s)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div class="field"><label for="gti">Objetivo funcional (como no PEI/PTI)</label><input id="gti" maxlength="140" value="${e(g.title || '')}" placeholder="Ex.: Pedir ajuda ao professor quando não entende a tarefa"></div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:120px"><label for="grt">Acertos mínimos</label><select id="grt">${opt([60, 70, 80, 90, 100], g.rate, v => v + '%')}</select></div>
        <div class="field" style="flex:1;min-width:120px"><label for="gdy">Em quantos dias</label><select id="gdy">${opt([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], g.days, v => v + (v > 1 ? ' dias' : ' dia'))}</select></div>
        <div class="field" style="flex:1;min-width:120px"><label for="gmq">Mín. de perguntas/dia</label><select id="gmq">${opt([1, 2, 3, 4, 5], g.minQ, v => String(v))}</select></div>
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:140px"><label for="gst">Início</label><input id="gst" type="date" value="${dIn(g.start)}"></div>
        <div class="field" style="flex:1;min-width:140px"><label for="gdl">Prazo</label><input id="gdl" type="date" value="${dIn(g.deadline)}"></div>
      </div>
      <div class="field"><label for="gno">Observações (opcional)</label><textarea id="gno" rows="2" maxlength="400" placeholder="Ex.: usar dica visual; generalizar na escola com a professora">${e(g.notes || '')}</textarea></div>
      <p class="small muted">Os dias não precisam ser seguidos. A linha de base usa as 2 semanas antes do início.</p></div>`);
    const parseD = v => { if (!v) return null; const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
    const res = await U.modal({ title: isNew ? 'Nova meta' : 'Editar meta', body, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, {
      label: 'Salvar', cls: 'success',
      validate: b => {
        const sk = U.$('#gsk', b).value, st = parseD(U.$('#gst', b).value), dl = parseD(U.$('#gdl', b).value);
        if (!sk) { U.toast('Escolha a habilidade.', 'err'); return false; }
        if (!st) { U.toast('Informe a data de início.', 'err'); return false; }
        if (dl && dl < st) { U.toast('O prazo precisa ser depois do início.', 'err'); return false; }
        return true;
      },
      value: b => ({ skill: U.$('#gsk', b).value, title: U.$('#gti', b).value.trim(), rate: +U.$('#grt', b).value, days: +U.$('#gdy', b).value, minQ: +U.$('#gmq', b).value, start: parseD(U.$('#gst', b).value), deadline: parseD(U.$('#gdl', b).value), notes: U.$('#gno', b).value.trim() })
    }] });
    if (!res) return null;
    const mod = cat.find(c => c.skills.includes(res.skill));
    return Object.assign({}, g, res, { id: g.id || Goals.newId(), module: mod ? mod.module : (g.module || null), createdAt: g.createdAt || Date.now(), updatedAt: Date.now() });
  }

  async function goalsTab(body, p, root) {
    const atts = await DB.attempts.byProfile(p.id);
    const gs = Goals.computeAll(p, atts);
    const order = { andamento: 0, atrasada: 1, futura: 2, pausada: 3, atingida: 4 };
    gs.sort((a, b) => (order[a.prog.status] - order[b.prog.status]) || ((a.deadline || Infinity) - (b.deadline || Infinity)));
    const cnt = k => gs.filter(g => g.prog.status === k).length;
    const dots = g => g.prog.lastDays.map(d => `<span title="${U.fmtDate(d.day)}: ${d.rate}% (${d.q})" class="pill ${d.valid ? 'ok' : d.q < g.minQ ? '' : 'warn'}" style="margin:2px">${new Date(d.day).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · ${d.rate}%</span>`).join('');
    body.innerHTML = `
      <div class="card"><h3>📋 Metas individuais (PEI/PTI)</h3>
        <p class="small muted">Cadastre os objetivos do plano do jogador e ligue cada um a uma habilidade do jogo. O progresso é calculado com as respostas registradas, a partir da data de início. Enquanto a meta está ativa, o jogo traz mais perguntas dessa habilidade nas rodadas.</p>
        <button class="btn success" id="gnew">➕ Nova meta</button></div>
      ${gs.length ? `<div class="kpis" style="margin-top:16px">
        <div class="kpi"><div class="v">${cnt('andamento')}</div><div class="l">Em andamento</div></div>
        <div class="kpi"><div class="v">${cnt('atingida')}</div><div class="l">Atingidas</div></div>
        <div class="kpi"><div class="v">${cnt('atrasada')}</div><div class="l">Prazo vencido</div></div>
        <div class="kpi"><div class="v">${cnt('pausada') + cnt('futura')}</div><div class="l">Pausadas ou futuras</div></div></div>` : ''}
      ${gs.map(g => `<div class="card" style="margin-top:16px" data-g="${g.id}">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">${e(g.title || g.skill)}</h3><span class="pill ${PEI_PILL[g.prog.status]}">${Goals.STATUS[g.prog.status]}${g.prog.achievedAt ? ' em ' + U.fmtDate(g.prog.achievedAt) : ''}</span></div>
        <p class="small muted" style="margin:6px 0">Habilidade: <b>${e(g.skill)}</b> · ${e(Goals.criterion(g))}<br>Período: ${U.fmtDate(g.start)}${g.deadline ? ' a ' + U.fmtDate(g.deadline) : ''}${g.prog.status === 'andamento' && g.prog.daysLeft !== null ? ` · faltam ${g.prog.daysLeft} dia${g.prog.daysLeft === 1 ? '' : 's'}` : ''}</p>
        <div style="background:var(--border);border-radius:8px;height:12px;overflow:hidden;margin:8px 0" role="progressbar" aria-valuenow="${g.prog.pct}" aria-valuemin="0" aria-valuemax="100"><div style="height:100%;width:${g.prog.pct}%;background:var(--success)"></div></div>
        <p style="margin:4px 0"><b>${g.prog.good} de ${g.prog.need}</b> dias com o critério cumprido · Linha de base: <b>${pctOrDash(g.prog.baseline)}</b> · Últimos 7 dias: <b>${pctOrDash(g.prog.current)}</b> · ${g.prog.total} pergunta${g.prog.total === 1 ? '' : 's'} desde o início</p>
        ${g.prog.lastDays.length ? `<div class="small">Últimos dias praticados: ${dots(g)}</div>` : '<p class="small muted">Ainda sem respostas desta habilidade desde o início da meta.</p>'}
        ${g.notes ? `<p class="small" style="margin-top:8px">📝 ${e(g.notes)}</p>` : ''}
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn secondary small" data-a="edit">✏️ Editar</button>
          ${g.prog.status !== 'atingida' ? `<button class="btn secondary small" data-a="pause">${g.paused ? '▶️ Retomar' : '⏸️ Pausar'}</button>` : ''}
          <button class="btn danger small" data-a="del">🗑️ Excluir</button></div></div>`).join('')}
      ${!gs.length ? '<div class="card" style="margin-top:16px"><p class="muted">Nenhuma meta cadastrada. Toque em “Nova meta” para começar.</p></div>' : ''}
      <p class="small muted" style="margin-top:12px">As metas também aparecem no relatório da aba 📈 Semanas (PDF e planilha). Excluir uma meta não apaga as respostas do jogador.</p>`;
    const redraw = () => goalsTab(body, p, root);
    U.$('#gnew', body).onclick = async () => { const g = await goalForm(p, atts); if (g) { await saveGoals(p, Goals.list(p).concat(g)); U.toast('Meta salva.', 'ok'); redraw(); } };
    U.$$('[data-g]', body).forEach(card => card.addEventListener('click', async ev => {
      const btn = ev.target.closest('[data-a]'); if (!btn) return;
      const id = card.dataset.g, cur = Goals.list(p), g = cur.find(x => x.id === id); if (!g) return;
      if (btn.dataset.a === 'edit') { const ng = await goalForm(p, atts, g); if (ng) { await saveGoals(p, cur.map(x => x.id === id ? ng : x)); U.toast('Meta atualizada.', 'ok'); redraw(); } }
      else if (btn.dataset.a === 'pause') { await saveGoals(p, cur.map(x => x.id === id ? Object.assign({}, x, { paused: !x.paused, updatedAt: Date.now() }) : x)); redraw(); }
      else if (btn.dataset.a === 'del') { if (await U.confirm('Excluir meta', `Excluir a meta "${g.title || g.skill}"? As respostas do jogador continuam guardadas.`, 'Excluir', 'danger')) { await saveGoals(p, cur.filter(x => x.id !== id)); U.toast('Meta excluída.', 'ok'); redraw(); } }
    }));
  }

  /* ---------- Evolução por semana + próxima meta ---------- */
  async function weeklyTab(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const wk = Weekly.compute(atts, 8); wk.atts = atts;
    const goals = Weekly.goals(atts, wk, p);
    const ms = Object.fromEntries(Mastery.compute(atts).map(s => [s.skill, s]));
    const cols = wk.weeks.slice(-6), off = wk.weeks.length - cols.length;
    const cell = x => x.rate === null ? '<td class="muted">—</td>' : `<td><span class="pill ${x.rate >= 80 ? 'ok' : x.rate >= 60 ? 'info' : 'warn'}">${x.rate}%</span><div class="small muted">${x.q} perg.</div></td>`;
    const arrow = t => t === null ? '—' : t >= 10 ? `⬆️ +${t}` : t <= -10 ? `⬇️ ${t}` : `➡️ ${t > 0 ? '+' : ''}${t}`;
    const ICON = { pei: '📋', reforco: '🔁', revisao: '📅', dominar: '🎯', apoio: '🤝', novo: '🌱' };
    const tw = wk.weeks[wk.weeks.length - 1], lw = wk.weeks[wk.weeks.length - 2];
    body.innerHTML = `
      <div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:8px"><button class="btn success" id="wpdf">📄 Exportar PDF</button><button class="btn secondary" id="wxlsx">📊 Baixar planilha</button></div>
      <div class="card"><h3>🎯 Próxima meta</h3>
        <ul class="list-clean">${goals.map((g, i) => `<li style="margin-bottom:8px">${ICON[g.kind] || '•'} ${i === 0 ? '<b>' : ''}${e(g.text)}${i === 0 ? '</b>' : ''}</li>`).join('')}</ul>
        <p class="small muted">A meta principal vem primeiro. Ela considera as revisões do domínio por habilidade e o desempenho das últimas 3 semanas.</p></div>
      <div class="kpis" style="margin-top:16px">
        <div class="kpi"><div class="v">${tw.q}</div><div class="l">Perguntas nesta semana</div></div>
        <div class="kpi"><div class="v">${tw.rate === null ? '—' : tw.rate + '%'}</div><div class="l">Acertos na 1ª tentativa (semana)</div></div>
        <div class="kpi"><div class="v">${tw.days}</div><div class="l">Dias com uso (semana)</div></div>
        <div class="kpi"><div class="v">${lw.rate === null ? '—' : lw.rate + '%'}</div><div class="l">Acertos na semana passada</div></div>
      </div>
      <div class="card" style="margin-top:16px"><h3>Evolução das últimas 8 semanas</h3><p class="small muted">Perguntas respondidas e % de acertos na 1ª tentativa, por semana (segunda a domingo)</p><div class="chart-box"><canvas id="c-week"></canvas></div></div>
      <div class="card" style="margin-top:16px"><h3>Por habilidade</h3><p class="small muted">Tendência: última semana com dados comparada com a média das semanas anteriores.</p>
        ${wk.skills.length ? `<div class="table-wrap"><table class="data"><tr><th>Habilidade</th>${cols.map(c => `<th>${c.label}</th>`).join('')}<th>Tendência</th><th>Domínio</th></tr>
        ${wk.skills.slice(0, 25).map(s => `<tr><td>${e(s.skill)}</td>${s.w.slice(off).map(cell).join('')}<td>${arrow(s.trend)}</td><td>${ms[s.skill] ? Mastery.LABEL[ms[s.skill].status] : '—'}</td></tr>`).join('')}
        </table></div>` : '<p class="muted">Ainda não há respostas nas últimas 8 semanas.</p>'}</div>`;
    const chartOpts = { labels: wk.weeks.map(w => w.label.split('–')[0]), series: [{ name: 'Perguntas', values: wk.weeks.map(w => w.q), color: '#5b7cfa' }, { name: '% acertos', values: wk.weeks.map(w => w.rate), color: '#3fa57a' }] };
    Charts.line(U.$('#c-week', body), chartOpts);
    const fname = `evolucao-semanal-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey()}`;
    U.$('#wpdf', body).onclick = () => PdfReport.save(weeklyReportHtml(p, wk, goals, ms, Charts.toImage('line', chartOpts, 640, 240)), fname);
    U.$('#wxlsx', body).onclick = async () => {
      try { if (await U.download(fname + '.xlsx', weeklySheet(p, atts, wk, goals, ms))) U.toast('Planilha gerada.', 'ok'); }
      catch (err) { console.error(err); U.toast('Não foi possível gerar a planilha.', 'err'); }
    };
  }

  const GOAL_KIND = { pei: 'Meta do plano', reforco: 'Reforço', revisao: 'Revisão', dominar: 'Dominar', apoio: 'Mais apoio', novo: 'Novo passo' };
  const trendTxt = t => t === null ? '—' : t >= 10 ? `subiu ${t} p.p.` : t <= -10 ? `caiu ${-t} p.p.` : 'estável';
  const nextTxt = s => !s ? '—' : s.status === 'treino' ? `${s.good} de ${s.need} dias bons` : s.due ? `${s.dueNow ? 'hoje' : U.fmtDate(s.due)} (${s.nextGap} dias)` : '—';

  /** Relatório semanal em HTML (mesmo formato do relatório mensal, para o PDF). */
  function weeklyReportHtml(p, wk, goals, ms, img) {
    // (wk.atts é preenchido em weeklyTab para a seção do PEI)
    const first = wk.weeks[0], last = wk.weeks[wk.weeks.length - 1];
    const cols = wk.weeks.slice(-6), off = wk.weeks.length - cols.length;
    const pct = x => x.rate === null ? '—' : `${x.rate}% (${x.q})`;
    return `<div class="report">
      <h1>Relatório de evolução semanal — Conexões – Desenvolvendo Habilidades</h1>
      <div class="r-meta">Gerado em ${U.fmtDateTime(Date.now())}</div>
      <h2>1. Identificação do jogador</h2>
      <table><tr><th>Nome/apelido</th><td>${e(p.name)}</td><th>Idade</th><td>${e(p.age)} anos</td></tr></table>
      <h2>2. Período analisado</h2>
      <p>Últimas ${wk.weeks.length} semanas, de segunda a domingo (${first.label.split('–')[0]} a ${last.label.split('–')[1]}).</p>
      <h2>3. Próxima meta sugerida</h2>
      <ol>${goals.map(g => `<li><b>${GOAL_KIND[g.kind] || ''}:</b> ${e(g.text)}</li>`).join('')}</ol>
      <h2>4. Evolução por semana</h2>
      <p>Perguntas respondidas e porcentagem de respostas esperadas na 1ª tentativa.</p>
      <img class="chart" src="${img}" alt="Evolução semanal">
      <table><tr><th>Semana</th><th>Perguntas</th><th>Acertos na 1ª tentativa</th><th>Dias com uso</th></tr>
      ${wk.weeks.map(w => `<tr><td>${w.label}</td><td>${w.q}</td><td>${w.rate === null ? '—' : w.rate + '%'}</td><td>${w.days}</td></tr>`).join('')}</table>
      <h2>5. Evolução por habilidade</h2>
      <p>Acertos na 1ª tentativa e, entre parênteses, número de perguntas. A tendência compara a última semana com dados com a média das anteriores.</p>
      ${wk.skills.length ? `<table><tr><th>Habilidade</th>${cols.map(c => `<th>${c.label.split('–')[0]}</th>`).join('')}<th>Tendência</th></tr>
      ${wk.skills.map(s => `<tr><td>${e(s.skill)}</td>${s.w.slice(off).map(x => `<td>${pct(x)}</td>`).join('')}<td>${trendTxt(s.trend)}</td></tr>`).join('')}</table>` : '<p>Sem respostas no período.</p>'}
      ${peiSection(p, wk.atts)}
      <h2>${Goals.list(p).length ? 7 : 6}. Domínio e revisões</h2>
      <p>Dominada: ${Math.round(Mastery.RATE * 100)}% ou mais em ${Mastery.DAYS_TO_MASTER} dias diferentes. Revisões em ${Mastery.CYCLE.concat(Mastery.LONG).join(', ')} dias; se errar, reforço em ${Mastery.RETRY} dias.</p>
      ${wk.skills.length ? `<table><tr><th>Habilidade</th><th>Situação</th><th>Próximo passo</th></tr>
      ${wk.skills.map(s => `<tr><td>${e(s.skill)}</td><td>${ms[s.skill] ? Mastery.LABEL[ms[s.skill].status] : '—'}</td><td>${nextTxt(ms[s.skill])}</td></tr>`).join('')}</table>` : '<p>Sem registros.</p>'}
      ${typeof Assess !== 'undefined' ? Assess.reportSection(p, Goals.list(p).length ? 8 : 7) : ''}
      ${typeof Levels !== 'undefined' ? Levels.reportSection(p, (Goals.list(p).length ? 8 : 7) + (typeof Assess !== 'undefined' && Assess.last(p) ? 1 : 0), wk.atts) : ''}
      <div class="disclaimer">Este relatório foi gerado exclusivamente a partir dos registros feitos durante o uso do jogo neste dispositivo. As metas são sugestões automáticas para orientar a prática e não constituem avaliação, diagnóstico ou laudo. Para interpretação clínica, consulte os profissionais que acompanham o jogador.</div>
    </div>`;
  }

  /** Planilha semanal: Metas, Semanas, Por habilidade (8 semanas) e Domínio. */
  function weeklySheet(p, atts, wk, goals, ms) {
    const mod = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.title : String(id == null ? '' : id); };
    const r = v => v === null ? '' : v;   // % inteiro
    return Xlsx.build([
      { name: 'Metas', widths: [6, 14, 30, 90], rows: [['Ordem', 'Tipo', 'Habilidade', 'Sugestão'], ...goals.map((g, i) => [i + 1, GOAL_KIND[g.kind] || '', g.skill || '', g.text])] },
      { name: 'Semanas', widths: [16, 12, 12, 14, 12], rows: [['Semana', 'Início', 'Perguntas', 'Acertos 1ª tent. (%)', 'Dias com uso'], ...wk.weeks.map(w => [w.label, new Date(w.ws), w.q, r(w.rate), w.days])] },
      { name: 'Por habilidade', widths: [32, 22, ...wk.weeks.map(() => 12), 16], rows: [['Habilidade', 'Módulo', ...wk.weeks.map(w => w.label + ' (%)'), 'Tendência'], ...wk.skills.map(s => [s.skill, mod(s.module), ...s.w.map(x => r(x.rate)), trendTxt(s.trend)])] },
      { name: 'Domínio', widths: [32, 22, 14, 24, 12], rows: [['Habilidade', 'Módulo', 'Situação', 'Próximo passo', 'Perguntas (8 sem.)'], ...wk.skills.map(s => [s.skill, mod(s.module), ms[s.skill] ? Mastery.LABEL[ms[s.skill].status] : '', nextTxt(ms[s.skill]), s.total])] },
      ...(Goals.list(p).length ? [peiSheet(p, atts)] : []),
      ...(typeof Assess !== 'undefined' && Assess.sheet(p) ? [Assess.sheet(p)] : []),
      ...(typeof Levels !== 'undefined' ? Levels.sheets(p) : []),
      { name: 'Jogador', widths: [20, 40], rows: [['Campo', 'Valor'], ['Nome/apelido', p.name], ['Idade', p.age], ['Gerado em', new Date()], ['Observação', 'Taxas = respostas esperadas na 1ª tentativa. Sugestões automáticas; não são avaliação clínica.']] }
    ]);
  }

  /* ---------- Domínio por habilidade (revisão espaçada) ---------- */
  async function masteryTab(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const list = Mastery.compute(atts);
    const ORD = { reforco: 0, dominada: 1, treino: 2, consolidada: 3 };
    list.sort((a, b) => (b.dueNow - a.dueNow) || (ORD[a.status] - ORD[b.status]) || a.skill.localeCompare(b.skill));
    const modName = id => { const m = (Content.MODULES || []).find(x => x.id === id); return m ? m.title : ''; };
    const count = st => list.filter(s => s.status === st).length;
    const due = list.filter(s => s.dueNow);
    const pill = s => `<span class="pill ${s.status === 'treino' ? 'info' : s.status === 'reforco' ? 'warn' : 'ok'}">${Mastery.LABEL[s.status]}</span>`;
    const next = s => {
      if (s.status === 'treino') return `${s.good} de ${s.need} dias com 80% ou mais`;
      const when = s.dueNow ? '<b>hoje</b>' : U.fmtDate(s.due);
      const why = s.status === 'reforco' ? 'revisão de reforço (3 dias)' : `revisão de ${s.nextGap} dias`;
      return `${why}: ${when}`;
    };
    const last = s => s.reviews && s.reviews.length ? s.reviews.slice(-3).map(r => `${U.fmtDate(r.day)} ${r.pass ? '✅' : '🔁'} ${r.rate}%`).join('<br>') : '—';
    body.innerHTML = `
      <div class="card"><h3>🏅 Domínio por habilidade</h3>
        <p class="small muted">Uma habilidade fica <b>dominada</b> quando a criança acerta ${Math.round(Mastery.RATE * 100)}% ou mais na primeira tentativa em ${Mastery.DAYS_TO_MASTER} dias diferentes (com pelo menos ${Mastery.MIN_Q} perguntas no dia). Depois, volta para revisão em ${Mastery.CYCLE.join(', ')} dias. Se ficar abaixo de ${Math.round(Mastery.RATE * 100)}% na revisão, faz um reforço em ${Mastery.RETRY} dias e o ciclo recomeça. Depois da revisão de 30 dias, a habilidade fica <b>consolidada</b> e as revisões passam para ${Mastery.LONG.join(', ')} dias (a de ${Mastery.LONG[Mastery.LONG.length - 1]} se repete). As revisões do dia aparecem primeiro nas rodadas do jogo.</p>
        <div class="kpis">
          <div class="kpi"><div class="v">${count('treino')}</div><div class="l">Em treino</div></div>
          <div class="kpi"><div class="v">${count('dominada')}</div><div class="l">Dominadas</div></div>
          <div class="kpi"><div class="v">${count('consolidada')}</div><div class="l">Consolidadas</div></div>
          <div class="kpi"><div class="v">${count('reforco')}</div><div class="l">Em reforço</div></div>
          <div class="kpi"><div class="v">${due.length}</div><div class="l">Revisões para hoje</div></div>
        </div></div>
      ${list.length ? `<div class="card" style="margin-top:16px"><div class="table-wrap"><table class="data"><tr><th>Habilidade</th><th>Módulo</th><th>Situação</th><th>Próximo passo</th><th>Últimas revisões</th></tr>
        ${list.map(s => `<tr><td>${e(s.skill)}</td><td>${e(modName(s.module))}</td><td>${pill(s)}${s.masteredAt ? `<div class="small muted">desde ${U.fmtDate(s.masteredAt)}</div>` : ''}</td><td>${next(s)}</td><td class="small">${last(s)}</td></tr>`).join('')}
      </table></div></div>` : '<div class="note" style="margin-top:16px">Ainda não há respostas registradas. O domínio aparece aqui depois das primeiras rodadas.</div>'}`;
  }

  async function overview(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const sess = await DB.sessions.byProfile(p.id);
    const all = Analytics.compute(atts, sess);
    const last30 = Analytics.compute(atts, sess, [Date.now() - 30 * 864e5, Date.now() + 1]);
    const lvl = Content.LEVELS.find(l => l.id === p.level);
    const diaryHtml = (typeof Diary !== 'undefined' ? await Diary.parentCard(p) : '') + (typeof RealMissions !== 'undefined' ? await RealMissions.parentCard(p) : '') + (typeof VideoModel !== 'undefined' ? await VideoModel.parentCard(p) : '');
    body.innerHTML = `
      <div class="card" style="margin-bottom:16px"><div class="row">
        <div style="width:90px;height:90px;border-radius:50%;background:var(--primary-soft);overflow:hidden">${Wardrobe.photo(p)}</div>
        <div><h3 style="margin:0">${e(p.name)}</h3>
          <div class="muted small">${p.age} anos · Nível ${p.level} — ${e(lvl ? lvl.name : '')} · Início em ${U.fmtDate(p.startDate)}</div>
          <div class="muted small">Último uso: ${all.lastTs ? U.fmtDateTime(all.lastTs) : '—'} · <img class="star-ic" src="assets/ui/star.webp?v=2" alt=""> ${p.stars || 0} estrelas · ${p.xp || 0} XP · ${(p.medals || []).length} medalhas</div></div>
      </div></div>
      ${!all.questions && !all.aac ? '<div class="note">Ainda não há atividades registradas para este jogador. Os indicadores aparecerão aqui após o primeiro uso.</div>' : ''}
      <div class="kpis">
        <div class="kpi"><div class="v">${all.activities}</div><div class="l">Atividades concluídas</div></div>
        <div class="kpi"><div class="v">${last30.days}</div><div class="l">Dias com uso (30 dias)</div></div>
        <div class="kpi"><div class="v">${U.fmtDuration(all.time)}</div><div class="l">Tempo total</div></div>
        <div class="kpi"><div class="v">${all.questions}</div><div class="l">Perguntas respondidas</div></div>
        <div class="kpi"><div class="v">${all.firstRate == null ? '—' : all.firstRate + '%'}</div><div class="l">Acertos (resposta esperada na 1ª tentativa)</div></div>
        <div class="kpi"><div class="v">${all.answers}</div><div class="l">Número de tentativas</div></div>
        <div class="kpi"><div class="v">${all.aac}</div><div class="l">Frases na prancha</div></div>
      </div>
      <div class="grid grid-2">
        <div class="card"><h3>Evolução por módulo</h3><p class="small muted">Respostas esperadas na 1ª tentativa (%)</p><div class="chart-box"><canvas id="c-mod"></canvas></div></div>
        <div class="card"><h3>Histórico mensal</h3><p class="small muted">Atividades concluídas e % de acertos (6 meses)</p><div class="chart-box"><canvas id="c-month"></canvas></div></div>
        <div class="card"><h3>Frequência de utilização</h3><p class="small muted">Perguntas respondidas por dia (últimos 14 dias)</p><div class="chart-box"><canvas id="c-freq"></canvas></div></div>
        <div class="card"><h3>Habilidades trabalhadas</h3><div class="table-wrap"><table class="data"><tr><th>Habilidade</th><th>Perguntas</th><th>1ª tentativa</th></tr>
          ${all.skills.sort((a, b) => b.questions - a.questions).slice(0, 12).map(s => `<tr><td>${e(s.skill)}</td><td>${s.questions}</td><td>${s.rate}%</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sem registros.</td></tr>'}
        </table></div></div>
        <div class="card"><h3>✅ Atividades com maior facilidade</h3><ul class="list-clean">${all.easiest.map(s => `<li>${e(s.skill)} <span class="pill ok">${s.rate}%</span> <span class="small muted">${s.questions} perguntas</span></li>`).join('') || '<li class="muted">Dados insuficientes (mínimo de 2 perguntas por habilidade).</li>'}</ul></div>
        <div class="card"><h3>🌱 Atividades que necessitam de mais estímulo</h3><ul class="list-clean">${all.needsMore.map(s => `<li>${e(s.skill)} <span class="pill info">${s.rate}%</span> <span class="small muted">média de ${s.avgAttempts} tentativas</span></li>`).join('') || '<li class="muted">Nenhuma habilidade abaixo de 60% com dados suficientes.</li>'}</ul></div>
      </div>
      ${hintCard(atts)}
      ${diaryHtml}
      ${tipsCard(all)}
      <p class="note" style="margin-top:16px">Os números mostram apenas o que foi registrado no jogo. Eles não representam diagnóstico, classificação ou nível clínico.</p>`;
    const mods = Object.values(all.byModule);
    Charts.bar(U.$('#c-mod', body), { labels: mods.map(m => Content.modInfo(m.id).short), values: mods.map(m => m.rate), max: 100, unit: '%', colors: Analytics.MODCOLORS });
    const series = Analytics.monthlySeries(atts, sess, 6);
    Charts.line(U.$('#c-month', body), { labels: series.map(s => U.MONTHS[+s.mk.split('-')[1] - 1].slice(0, 3)), series: [{ name: 'Atividades', values: series.map(s => s.activities), color: '#5b7cfa' }, { name: '% acertos', values: series.map(s => s.firstRate), color: '#3fa57a' }] });
    const days = []; for (let i = 13; i >= 0; i--) days.push(U.dayKey(Date.now() - i * 864e5));
    const counts = days.map(d => atts.filter(a => a.type === 'question' && a.attempt === 1 && U.dayKey(a.ts) === d).length);
    Charts.bar(U.$('#c-freq', body), { labels: days.map(d => d.slice(8)), hideZero: true, values: counts, colors: Array(14).fill('#4a9fd8'), emptyText: 'Sem uso nos últimos 14 dias' });
  }

  /* ---------- Personalizar: níveis, duração, preferências, objetivos, rotinas ---------- */
  async function customizeTab(body, p, root) {
    Personal.ensure(p);
    const atts = await DB.attempts.byProfile(p.id);
    const helps = atts.filter(a => a.type === 'help');
    const bySkill = {};
    atts.filter(a => a.type === 'question' && a.attempt > 1).forEach(a => { bySkill[a.skill || 'Outras'] = (bySkill[a.skill || 'Outras'] || 0) + 1; });
    const needHelp = Object.entries(bySkill).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const vb = Personal.visualBand(p.visualAge || p.age);
    const mods = Content.MODULES;
    const sel = (val, name) => `<select data-k="${name}">${[0, 1, 2, 3].map(d => `<option value="${d}" ${(+val || 0) === d ? 'selected' : ''}>${d ? Personal.DIFF[d].name : 'Nível geral'}</option>`).join('')}</select>`;
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Faixa etária e aparência</h3><p><b>${e(Personal.VISUAL[vb].name)}</b></p>
        <div class="setting"><div><div class="s-label">Faixa visual</div><div class="s-desc">Muda personagens, roupas da loja e aparência, sem alterar a idade real (${p.age} anos).</div></div>
        <select id="vage">${Personal.VISUAL_AGES.map(([v, l]) => `<option value="${v}" ${String(p.visualAge || '') === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></div><p class="muted small">${e(Personal.VISUAL[vb].desc)} A aparência muda automaticamente pela idade cadastrada (${p.age} anos).</p>
        <p class="muted small">A idade define a apresentação inicial. A dificuldade abaixo pode ser ajustada para cada jogador, sem relação obrigatória com a idade.</p>
        <div class="setting"><div><div class="s-label">Concordância das frases</div><div class="s-desc">Frases como "Você está ${Gender.female(p) ? 'preparada' : 'preparado'}?" acompanham o personagem escolhido. Aqui é possível fixar o masculino ou o feminino.</div></div>
        <select id="gend">${Object.entries(Gender.MODES).map(([v, l]) => `<option value="${v}" ${(p.gender || 'auto') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      ${Adaptive.isAuto(p) ? '<div class="card" style="border-left:4px solid #5b7cfa"><p class="small" style="margin:0">✨ O ajuste automático está ligado: o jogo escolhe o nível de cada módulo sozinho. Os níveis abaixo só valem se você desligar o ajuste automático em 👤 Perfil e ajustes.</p></div>' : ''}
      <div class="card"><h3>Nível geral de dificuldade</h3><div class="seg" id="gd">${[1, 2, 3].map(d => `<button data-d="${d}" class="${p.difficulty === d ? 'active' : ''}">${Personal.DIFF[d].name}</button>`).join('')}</div>
        <ul class="list-clean small" style="margin-top:10px">${[1, 2, 3].map(d => `<li><b>${Personal.DIFF[d].name}:</b> ${e(Personal.DIFF[d].desc)}</li>`).join('')}</ul></div>
      <div class="card"><h3>Nível por módulo</h3><p class="muted small">Avançar ou voltar de nível não tira pontos do jogador.</p>
        <div class="mod-diff">${mods.map(m => `<label><span>${m.icon} ${e(m.title)}</span>${sel(p.diffByModule[m.id], m.id)}</label>`).join('')}</div></div>
      <div class="card"><h3>Duração e forma de participar</h3>
        <div class="setting"><div class="s-label">Duração das atividades</div><div class="seg" id="dur">${Object.entries(Personal.DURATION).map(([k, v]) => `<button data-k="${k}" class="${p.duration === k ? 'active' : ''}">${v.name} (${v.q})</button>`).join('')}</div></div>
        <p class="s-label" style="margin:12px 0 6px">Preferências de aprendizagem</p>
        ${Object.entries(Personal.LEARN).map(([k, l]) => `<label class="chk"><input type="checkbox" data-l="${k}" ${p.learn.includes(k) ? 'checked' : ''}> ${e(l)}</label>`).join('')}
        <p class="muted small">Nenhuma atividade exige fala: o jogador sempre pode responder tocando em imagens, símbolos ou texto.</p></div>
      <div class="card"><h3>Objetivos individuais</h3><ul class="list-clean" id="goals">${p.goals.map((g, k) => `<li><label class="chk"><input type="checkbox" data-g="${k}" ${g.done ? 'checked' : ''}> ${e(g.t)}</label> <button class="btn small secondary" data-gdel="${k}">Remover</button></li>`).join('') || '<li class="muted">Nenhum objetivo ainda.</li>'}</ul>
        <div class="row"><input id="gnew" class="inline-input" placeholder="Ex.: pedir ajuda usando a prancha" maxlength="80"><button class="btn small" id="gadd">Adicionar</button></div></div>
      <div class="card"><h3>Rotinas e missões personalizadas</h3><p class="muted small">Aparecem na Jornada de Independência e como atividades de sequência no módulo Autonomia.</p>
        <ul class="list-clean">${p.missions.map((m, k) => `<li><b>${e(m.title)}</b> <span class="small muted">${m.steps.length} etapas</span> <button class="btn small secondary" data-mdel="${k}">Remover</button></li>`).join('') || '<li class="muted">Nenhuma rotina criada.</li>'}</ul>
        <div class="field"><label for="mt">Nome da rotina</label><input id="mt" maxlength="60" placeholder="Ex.: Rotina da noite"></div>
        <div class="field"><label for="ms">Etapas (uma por linha)</label><textarea id="ms" rows="4" placeholder="Tomar banho&#10;Vestir o pijama&#10;Escovar os dentes&#10;Ler uma história"></textarea></div>
        <button class="btn" id="madd">Criar rotina</button></div>
      <div class="card"><h3>Momentos que pediram apoio</h3><p class="muted small">Habilidades com mais de uma tentativa e pedidos de pausa ou ajuda registrados no jogo.</p>
        <ul class="list-clean">${needHelp.map(([s, n]) => `<li>${e(s)} <span class="pill info">${n} ${n === 1 ? 'nova tentativa' : 'novas tentativas'}</span></li>`).join('') || '<li class="muted">Nenhum registro.</li>'}</ul>
        <p class="small"><b>Pedidos de pausa/ajuda:</b> ${helps.length}${helps.length ? ` · último em ${U.fmtDateTime(helps[helps.length - 1].ts)}` : ''}</p></div>
    </div>
    <p class="note" style="margin-top:16px">Desempenho no jogo não é avaliação clínica. Os registros não geram diagnóstico nem indicam evolução terapêutica sem avaliação profissional.</p>`;
    const save = async () => { await DB.profiles.save(p); if (App.profile && App.profile.id === p.id) { if (!('visualAge' in p)) delete App.profile.visualAge; Object.assign(App.profile, p); Personal.apply(App.profile); App.updateTopbar(); } };
    U.$('#gend', body).onchange = async ev => { const v = ev.target.value; if (v === 'm' || v === 'f') p.gender = v; else delete p.gender; await save(); U.toast('Concordância das frases atualizada.', 'ok'); customizeTab(body, p, root); };
    U.$('#vage', body).onchange = async ev => { const v = ev.target.value; if (v) p.visualAge = +v; else delete p.visualAge; await save(); U.toast('Faixa visual atualizada.', 'ok'); customizeTab(body, p, root); };
    U.$$('#gd button', body).forEach(b => b.onclick = async () => { p.difficulty = +b.dataset.d; await save(); U.toast('Nível geral atualizado.', 'ok'); customizeTab(body, p, root); });
    U.$$('select[data-k]', body).forEach(s => s.onchange = async () => { const v = +s.value; if (v) p.diffByModule[s.dataset.k] = v; else delete p.diffByModule[s.dataset.k]; await save(); U.toast('Nível do módulo atualizado.', 'ok'); });
    U.$$('#dur button', body).forEach(b => b.onclick = async () => { p.duration = b.dataset.k; await save(); customizeTab(body, p, root); });
    U.$$('input[data-l]', body).forEach(c => c.onchange = async () => { p.learn = U.$$('input[data-l]', body).filter(x => x.checked).map(x => x.dataset.l); await save(); });
    U.$$('input[data-g]', body).forEach(c => c.onchange = async () => { p.goals[+c.dataset.g].done = c.checked; await save(); });
    U.$$('[data-gdel]', body).forEach(b => b.onclick = async () => { p.goals.splice(+b.dataset.gdel, 1); await save(); customizeTab(body, p, root); });
    U.$('#gadd', body).onclick = async () => { const t = U.$('#gnew', body).value.trim(); if (!t) return; p.goals.push({ t, done: false, created: Date.now() }); await save(); customizeTab(body, p, root); };
    U.$$('[data-mdel]', body).forEach(b => b.onclick = async () => { p.missions.splice(+b.dataset.mdel, 1); await save(); customizeTab(body, p, root); });
    U.$('#madd', body).onclick = async () => {
      const title = U.$('#mt', body).value.trim(), steps = U.$('#ms', body).value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10);
      if (!title || steps.length < 2) return U.toast('Dê um nome e escreva pelo menos 2 etapas.', 'err');
      p.missions.push({ id: 'c' + Date.now(), title, steps: steps.map(t => ({ t, i: '✅' })) });
      await save(); U.toast('Rotina criada.', 'ok'); customizeTab(body, p, root);
    };
  }

  async function history(body, p) {
    const atts = (await DB.attempts.byProfile(p.id)).sort((a, b) => b.ts - a.ts);
    const sess = (await DB.sessions.byProfile(p.id)).sort((a, b) => b.start - a.start);
    const months = Analytics.monthsWithData(atts, sess);
    const modName = id => Content.modInfo(id).title || '—';
    body.innerHTML = `
      <div class="card"><h3>Histórico mensal</h3><div class="table-wrap"><table class="data"><tr><th>Mês</th><th>Dias com uso</th><th>Atividades</th><th>Perguntas</th><th>Acertos 1ª tentativa</th><th>Tempo</th></tr>
        ${months.map(mk => { const c = Analytics.compute(atts, sess, U.monthRange(mk)); return `<tr><td>${e(U.monthLabel(mk))}</td><td>${c.days}</td><td>${c.activities}</td><td>${c.questions}</td><td>${c.firstRate == null ? '—' : c.firstRate + '%'}</td><td>${U.fmtDuration(c.time)}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Sem registros.</td></tr>'}
      </table></div></div>
      <div class="card" style="margin-top:16px"><h3>Atividades realizadas</h3><div class="table-wrap"><table class="data"><tr><th>Data</th><th>Módulo</th><th>Lugar</th><th>Perguntas</th><th>1ª tentativa</th><th>Tempo</th><th>Situação</th></tr>
        ${sess.slice(0, 60).map(s => `<tr><td>${U.fmtDateTime(s.start)}</td><td>${e(modName(s.module))}</td><td>${s.placeId ? e(Content.place(s.placeId).name) : '—'}</td><td>${s.questions}</td><td>${s.firstTryExpected}/${s.questions}</td><td>${U.fmtDuration(s.durationMs)}</td><td>${s.completed ? '<span class="pill ok">Concluída</span>' : '<span class="pill">Interrompida</span>'}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Sem registros.</td></tr>'}
      </table></div></div>
      <div class="card" style="margin-top:16px"><h3>Respostas selecionadas (últimas 80)</h3><div class="table-wrap"><table class="data"><tr><th>Data</th><th>Situação</th><th>Escolha</th><th>Tentativa</th><th>Resultado</th><th>Tempo</th></tr>
        ${atts.slice(0, 80).map(a => `<tr><td>${U.fmtDateTime(a.ts)}</td><td>${e(a.type === 'aac' ? 'Prancha de comunicação' : (a.prompt || a.skill))}</td><td>${e(a.choice)}</td><td>${a.attempt}</td><td>${a.type === 'aac' ? '<span class="pill">Frase</span>' : a.expected ? '<span class="pill ok">Esperada</span>' : '<span class="pill info">Outra resposta</span>'}</td><td>${a.durationMs ? U.fmtDuration(a.durationMs) : '—'}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Sem registros.</td></tr>'}
      </table></div></div>`;
  }

  async function reports(body, p) {
    const atts = await DB.attempts.byProfile(p.id);
    const sess = await DB.sessions.byProfile(p.id);
    const months = Analytics.monthsWithData(atts, sess);
    const cur = U.monthKey();
    if (!months.includes(cur)) months.unshift(cur);
    body.innerHTML = `<div class="card"><h3>Relatórios pedagógicos mensais</h3>
      <p class="small muted">Gerados automaticamente a partir dos registros reais do jogo. Escolha o mês para visualizar e salvar em PDF, no celular ou no computador.</p>
      <div class="row"><div class="field" style="margin:0;min-width:220px"><select id="rmonth" aria-label="Mês">${months.map(mk => `<option value="${mk}">${e(U.monthLabel(mk))}</option>`).join('')}</select></div>
        <button class="btn" id="rgen">Ver relatório</button></div></div>
      <div class="card" style="margin-top:16px"><h3>Planilha de resultados</h3>
        <p class="small muted">Todas as respostas registradas deste jogador em uma planilha (Excel, Google Planilhas ou Numbers), com uma aba de resumo por habilidade. Útil para anexar ao prontuário ou montar gráficos próprios.</p>
        <div class="row"><div class="field" style="margin:0;min-width:220px"><select id="xper" aria-label="Período"><option value="all">Todo o histórico</option>${months.map(mk => `<option value="${mk}">${e(U.monthLabel(mk))}</option>`).join('')}</select></div>
        <button class="btn secondary" id="xlsx">📊 Baixar planilha</button></div></div>
      <div id="rprev" style="margin-top:16px"></div>`;
    const gen = async () => {
      const mk = U.$('#rmonth', body).value;
      const html = await Reports.build(p, mk);
      const name = `relatorio-${p.name.replace(/[^\w-]+/g, '_')}-${mk}`;
      const prev = U.$('#rprev', body);
      prev.innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn success" id="pdf">📄 Exportar PDF</button><button class="btn secondary small" id="html">⬇️ Baixar arquivo</button></div>${html}`;
      U.$('#pdf', prev).onclick = () => PdfReport.save(html, name);
      U.$('#html', prev).onclick = () => Reports.downloadHTML(html, name);
    };
    U.$('#rgen', body).onclick = gen;
    U.$('#xlsx', body).onclick = async () => {
      const per = U.$('#xper', body).value;
      try {
        const blob = await resultsSheet(p, atts, sess, per);
        if (!blob) return U.toast('Ainda não há respostas registradas neste período.');
        const name = `resultados-${p.name.replace(/[^\w-]+/g, '_')}-${per === 'all' ? 'completo' : per}.xlsx`;
        if (await U.download(name, blob)) U.toast('Planilha gerada.', 'ok');
      } catch (err) { console.error(err); U.toast('Não foi possível gerar a planilha.', 'err'); }
    };
    await gen();
  }

  /** Monta a planilha de resultados (abas: Respostas, Resumo por habilidade, Sessões). */
  async function resultsSheet(p, atts, sess, per) {
    const inPer = ts => per === 'all' || U.monthKey(new Date(ts)) === per;
    const mod = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.title : String(id == null ? '' : id); };
    const plain = t => (typeof Gender !== 'undefined' ? Gender.t(String(t == null ? '' : t), p) : String(t == null ? '' : t));
    const rows = atts.filter(a => inPer(a.ts)).sort((a, b) => a.ts - b.ts);
    if (!rows.length) return null;
    const res = a => (a.expected === true ? 'Esperada' : a.expected === false ? 'Outra resposta' : 'Registro');
    const HINT = ['', 'Dica leve', 'Dica forte', 'Resposta mostrada'];
    const answers = [['Data e hora', 'Módulo', 'Habilidade', 'Pergunta ou atividade', 'Resposta escolhida', 'Resultado', 'Tentativa', 'Na 1ª tentativa', 'Tempo (s)', 'Nível', 'Ajuda recebida antes']]
      .concat(rows.map(a => [new Date(a.ts), mod(a.module), plain(a.skill), plain(a.prompt || a.questionId || a.activityId), plain(a.choice), res(a), a.attempt || 1, a.expected == null ? '' : !!(a.firstTry && a.expected), a.durationMs ? Math.round(a.durationMs / 100) / 10 : '', a.level || '', HINT[a.hint || 0] || '']));
    /* resumo: uma linha por habilidade, contando cada pergunta pela 1ª tentativa */
    const by = {};
    rows.filter(a => a.expected != null && (a.attempt || 1) === 1).forEach(a => {
      const k = plain(a.skill) || 'Sem habilidade';
      const o = by[k] || (by[k] = { mod: mod(a.module), n: 0, ok: 0, t: 0, last: 0 });
      o.n++; if (a.expected) o.ok++; o.t += a.durationMs || 0; o.last = Math.max(o.last, a.ts);
    });
    const hinted = {};
    rows.filter(a => a.expected === true && (a.hint || 0) > 0).forEach(a => { const k = plain(a.skill) || 'Sem habilidade'; hinted[k] = (hinted[k] || 0) + 1; });
    const tip = k => (typeof Tips !== 'undefined' ? Tips.forSkill(k) : null);
    const summary = [['Habilidade', 'Módulo', 'Perguntas', 'Acertos na 1ª tentativa', '% na 1ª tentativa', 'Acertos com ajuda do jogo', 'Tempo médio (s)', 'Última vez', 'Dica: no dia a dia', 'Dica: como apoiar']]
      .concat(Object.entries(by).sort((a, b) => a[1].mod.localeCompare(b[1].mod) || a[0].localeCompare(b[0]))
        .map(([k, o]) => [k, o.mod, o.n, o.ok, Math.round(o.ok / o.n * 1000) / 10, hinted[k] || 0, Math.round(o.t / o.n / 100) / 10, new Date(o.last), tip(k) ? tip(k).dia : '', tip(k) ? tip(k).apoio : '']));
    const sessions = [['Início', 'Módulo', 'Duração (min)', 'Perguntas', 'Acertos na 1ª tentativa', 'Estrelas']]
      .concat(sess.filter(s => inPer(s.start)).sort((a, b) => a.start - b.start)
        .map(s => [new Date(s.start), mod(s.module), s.durationMs ? Math.round(s.durationMs / 6000) / 10 : '', s.questions || '', s.firstTryExpected == null ? '' : s.firstTryExpected, s.starsEarned || 0]));
    const diary = typeof Diary !== 'undefined' ? await Diary.sheetRows(p, inPer) : null;
    const rmiss = typeof RealMissions !== 'undefined' ? await RealMissions.sheetRows(p, inPer) : null;
    const info = [['Campo', 'Valor'], ['Jogador', p.name], ['Idade', p.age], ['Período', per === 'all' ? 'Todo o histórico' : U.monthLabel(per)], ['Gerado em', new Date()],
      ['Observação', 'Dados descritivos registrados pelo jogo. Não substituem avaliação profissional.']];
    return Xlsx.build([
      { name: 'Resumo por habilidade', rows: summary, widths: [38, 26, 11, 22, 18, 22, 16, 18, 60, 60] },
      { name: 'Respostas', rows: answers, widths: [18, 26, 32, 48, 34, 16, 10, 15, 10, 8, 20] },
      { name: 'Sessões', rows: sessions, widths: [18, 26, 14, 11, 22, 10] },
      ...(typeof Levels !== 'undefined' ? Levels.sheets(p) : []),
      ...(diary && diary.length > 1 ? [{ name: 'Diário de emoções', rows: diary, widths: [18, 20, 16, 18] }] : []),
      ...(rmiss && rmiss.length > 1 ? [{ name: 'Missões casa e escola', rows: rmiss, widths: [14, 46, 20, 14, 22, 16, 36] }] : []),
      { name: 'Sobre', rows: info, widths: [16, 70] }
    ]);
  }

  async function profileTab(body, p, root) {
    const unlockAll = await DB.settings.get('unlockAll', false);
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Dados do jogador</h3><p class="muted small">Nome, idade e nível das atividades.</p><button class="btn" id="edit">✏️ Editar perfil</button></div>
      <div class="card"><h3>Estímulos e acessibilidade</h3><p class="muted small">Volume, música, narração, animações, contraste e modo com poucos estímulos.</p><button class="btn" id="acc">⚙️ Configurar estímulos</button></div>
      <div class="card"><h3>Dificuldade adaptativa</h3>
        <div class="setting"><div><div class="s-label">Ajuste automático</div><div class="s-desc">O jogo escolhe sozinho o nível de cada habilidade (1 a 5) e muda conforme as respostas: sobe com acertos constantes e desce quando fica difícil. A criança não precisa escolher. Detalhes e ajuste manual na aba 📶 Níveis.</div></div>
          <label class="switch"><input type="checkbox" id="auto" ${Adaptive.isAuto(p) ? 'checked' : ''}><span class="track"></span></label></div>
        ${Adaptive.isAuto(p) ? `<ul class="list-clean">${Adaptive.skillRows(p).map(r => `<li>${r.icon} ${e(r.name)}: <span class="pill">${r.level} · ${e(r.levelName)}${r.manual ? ' (fixado)' : ''}</span></li>`).join('')}</ul>
        ${(p.rungHistory || []).length ? `<details style="margin-top:8px"><summary class="small">Últimas mudanças</summary><ul class="list-clean small">${(p.rungHistory || []).slice(-8).reverse().map(h => `<li>${U.fmtDate(h.ts)} · ${e((Content.modInfo ? Content.modInfo(h.module) : {}).title || h.module)}: ${h.to > h.from ? '⬆️' : h.to < h.from ? '⬇️' : '•'} ${e(Adaptive.label(h.to))} <span class="muted">(${e(h.reason || '')})</span></li>`).join('')}</ul></details>` : ''}`
        : `<p class="muted small">Desligado: vale o nível escolhido na aba 🎯 Personalizar e na entrada de cada módulo.</p><ul class="list-clean">${Content.MODULES.map(m => { const o = (p.adapt || {})[m.id] || 0; return `<li>${m.icon} ${e(m.title)}: <span class="pill">${o > 0 ? 'Mais desafios' : o < 0 ? 'Mais apoio' : 'Padrão'}</span></li>`; }).join('')}</ul>`}
        <button class="btn secondary small" id="reset-adapt" style="margin-top:8px">Voltar ao ponto de partida</button></div>
      <div class="card"><h3>Prêmios</h3><div class="setting"><div><div class="s-label">Liberar todos os cenários e acessórios</div><div class="s-desc">Para todos os jogadores, sem precisar de estrelas.</div></div>
        <label class="switch"><input type="checkbox" id="unl" ${unlockAll ? 'checked' : ''}><span class="track"></span></label></div></div>
      <div class="card"><h3>Segurança</h3><button class="btn secondary" id="pin">🔑 Alterar PIN</button></div>
      <div class="card"><h3>Excluir jogador</h3><p class="muted small">Remove o perfil e todo o histórico deste jogador neste dispositivo. Faça um backup antes.</p><button class="btn danger" id="del">🗑️ Excluir perfil</button></div>
    </div>`;
    if (typeof UseTest !== 'undefined') { const grid = body.querySelector('.grid'); grid.insertBefore(await UseTest.parentCard(p, () => screen(root)), grid.children[3] || null); }
    U.$('#edit', body).onclick = () => App.go('editProfile', { profile: p });
    U.$('#acc', body).onclick = () => App.go('settings', { profile: p });
    U.$('#reset-adapt', body).onclick = async () => {
      const a = typeof Assess !== 'undefined' ? Assess.last(p) : null;
      if (!(await U.confirm('Voltar ao ponto de partida', a ? `Os níveis voltam ao resultado da ${Assess.KIND[a.kind].toLowerCase()} de ${U.fmtDate(a.end)}.` : 'Os níveis voltam ao padrão da idade.', 'Voltar'))) return;
      p.adapt = {}; p.rung = {}; p.adaptLog = {};
      if (a) Object.entries(a.modules).forEach(([m, x]) => Adaptive.setStart(p, +m, x.rung, 'volta ao ponto de partida'));
      p.skillLevel = {}; p.skillManual = {};
      Adaptive.seedSkills(p, a ? a.items : [], 'Volta ao ponto de partida');
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) Object.assign(App.profile, { adapt: p.adapt, rung: p.rung, adaptLog: p.adaptLog, rungHistory: p.rungHistory, skillLevel: p.skillLevel, skillManual: p.skillManual, skillLog: p.skillLog, skillStats: p.skillStats });
      U.toast('Níveis voltaram ao ponto de partida.', 'ok'); screen(root);
    };
    U.$('#auto', body).onchange = async ev => {
      p.autoAdapt = ev.target.checked;
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) App.profile.autoAdapt = p.autoAdapt;
      U.toast(p.autoAdapt ? 'Ajuste automático ligado.' : 'Ajuste automático desligado.', 'ok'); screen(root);
    };
    U.$('#unl', body).onchange = async ev => { await DB.settings.set('unlockAll', ev.target.checked); App.unlockAll = ev.target.checked; U.toast(ev.target.checked ? 'Todos os prêmios liberados.' : 'Prêmios voltam a depender das estrelas.', 'ok'); };
    U.$('#pin', body).onclick = async () => { await createPin(); };
    U.$('#del', body).onclick = async () => {
      const typed = await U.modal({
        title: 'Excluir perfil', body: `<p>Esta ação não pode ser desfeita. Para confirmar, digite o nome <b>${e(p.name)}</b>:</p>${p.nuvem ? '<p class="small">Este perfil está ligado à nuvem. Depois de confirmar o nome, você escolhe se apaga só neste aparelho ou em todos.</p>' : ''}<div class="field"><input id="cname" aria-label="Nome"></div>`,
        buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Excluir', cls: 'danger', value: back => U.$('#cname', back).value }]
      });
      if (typed == null) return;
      if (typed.trim() !== p.name) return U.toast('O nome digitado não confere.', 'err');
      // Ligado à nuvem: pergunta onde apagar (decisão de 19/12/2026).
      let emTodos = false;
      if (p.nuvem && p.nuvem.id && typeof Sinc !== 'undefined') {
        const onde = await U.modal({
          title: 'Apagar onde?',
          body: '<p><b>Só neste aparelho:</b> a cópia da nuvem e os outros aparelhos continuam com o perfil.</p><p><b>Em todos os aparelhos e na nuvem:</b> só quem tem o cadastro pode escolher. O perfil some de todos os aparelhos ligados à conta e de quem foi convidado.</p>',
          buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Só neste aparelho', value: 'aqui', cls: 'secondary' }, { label: 'Em todos', value: 'todos', cls: 'danger' }]
        });
        if (onde == null) return;
        emTodos = onde === 'todos';
      }
      try {
        // apaga o perfil, o histórico, as histórias com fotos, o atendimento e as chaves extras (nada fica para trás)
        if (typeof Sinc !== 'undefined') await Sinc.apagarPerfil(p, emTodos);
        else await Esquema.excluirPerfilCompleto(p.id);
        if (App.profile && App.profile.id === p.id) App.profile = null;
        selectedId = null; U.toast(emTodos ? 'Perfil apagado em todos os aparelhos e na nuvem.' : 'Perfil excluído deste aparelho.', 'ok'); screen(root);
      } catch (err) { U.toast(err && err.message && emTodos ? err.message : 'Não foi possível excluir.', 'err', 5000); }
    };
  }

  /* ---------- Narração: voz neural online e voz do aparelho ---------- */
  async function voiceTab(body, root) {
    const c = Voice.config();
    let prov = c.provider || 'device';
    const cached = await Voice.cacheCount();
    const devs = Voice.deviceVoices();
    const best = devs[0];
    const qLabel = q => ['básica', 'básica', 'boa', 'natural'][q];
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Voz da narradora</h3>
        <p class="small muted">Para uma voz realmente humana, use um serviço de voz neural (precisa de internet e de uma chave de API do serviço escolhido). Sem internet, o jogo usa automaticamente a voz do aparelho.</p>
        <div class="field"><label for="vprov">Serviço</label><select id="vprov">${Object.entries(Voice.PROVIDERS).map(([k, v]) => `<option value="${k}" ${k === prov ? 'selected' : ''}>${e(v.name)}</option>`).join('')}</select></div>
        <div id="vfields"></div>
        <div class="setting"><div><div class="s-label">Proteger o nome do jogador</div><div class="s-desc">Com a voz online, a narradora não fala o nome da criança (o nome não é enviado ao serviço).</div></div>
          <label class="switch"><input type="checkbox" id="vprot" ${c.protectName !== false ? 'checked' : ''}><span class="track"></span></label></div>
        <div class="row" style="margin-top:10px"><button class="btn success" id="vsave">Salvar</button><button class="btn secondary small" id="vtest">▶️ Testar voz online</button></div>
        <p class="small" id="vmsg" style="margin-top:8px"></p>
      </div>
      <div class="card"><h3>Ouvir por faixa etária</h3><p class="small muted">A narradora muda ritmo, tom, pausas e linguagem conforme a idade cadastrada.</p>
        <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px">${Object.entries(Voice.BANDS).map(([k, b]) => `<button class="btn secondary small" data-band="${k}">▶️ ${e(b.label)}</button>`).join('')}</div>
      </div>
      <div class="card"><h3>Voz do aparelho (offline)</h3><ul class="list-clean">
        <li>Melhor voz encontrada: <b>${best ? e(best.name) : 'nenhuma em português'}</b> ${best ? `<span class="pill ${Voice.quality(best) >= 3 ? 'ok' : 'info'}">${qLabel(Voice.quality(best))}</span>` : ''}</li>
        <li>Vozes em português no aparelho: ${devs.length}</li></ul>
        ${best && Voice.quality(best) >= 3 ? '' : `<p class="small muted">As vozes "básicas" soam robóticas. Para uma voz mais suave e natural sem custo: ${U.esc(Voice.upgradeTip())}</p>`}
      </div>
      <div class="card"><h3>Áudios guardados</h3><p class="small muted">Cada frase gerada pela voz online fica guardada neste aparelho: repete sem custo e funciona sem internet depois.</p>
        <p><b>${cached}</b> frase(s) guardada(s).</p><button class="btn secondary small" id="vclear">Apagar áudios guardados</button></div>
    </div>
    <p class="note" style="margin-top:16px">Privacidade: com a voz online ativa, os textos falados pelo jogo são enviados ao serviço escolhido para gerar o áudio. As chaves ficam salvas apenas neste aparelho e não entram no arquivo de backup. Use chaves com limite de gastos.</p>`;
    const fields = U.$('#vfields', body);
    const drawFields = () => {
      const P = Voice.PROVIDERS[prov];
      if (prov === 'device') { fields.innerHTML = '<p class="small muted">Sem serviço online: a narradora usa a melhor voz instalada no aparelho.</p>'; return; }
      const cur = c[prov] || {};
      fields.innerHTML = P.fields.map(([k, l]) => `<div class="field"><label>${e(l)}</label><input data-f="${k}" ${k === 'key' ? 'type="password" autocomplete="off"' : ''} value="${e(cur[k] || '')}"></div>`).join('') +
        (prov !== 'elevenlabs' ? `<div class="field"><label>Voz</label><select id="vvoice">${P.voices.map(v => `<option ${v === (c.voice || P.voices[0]) ? 'selected' : ''}>${e(v)}</option>`).join('')}</select></div>` : '');
    };
    drawFields();
    const collect = () => {
      const o = { provider: prov, protectName: U.$('#vprot', body).checked };
      if (prov !== 'device') {
        o[prov] = Object.assign({}, c[prov]);
        U.$$('input[data-f]', fields).forEach(i => { o[prov][i.dataset.f] = i.value.trim(); });
        const vv = U.$('#vvoice', fields); o.voice = vv ? vv.value : '';
      }
      return o;
    };
    U.$('#vprov', body).onchange = ev => { prov = ev.target.value; c.voice = ''; drawFields(); };
    U.$('#vsave', body).onclick = async () => {
      const o = collect();
      // Item 14: ao ligar um serviço de voz externo, avisa o que é enviado ao provedor.
      if (o.provider && o.provider !== 'device' && o.provider !== (c.provider || 'device')) {
        const ok = await U.confirm('Serviço de voz externo', 'Com este serviço ligado, o texto das atividades e da prancha é enviado ao provedor de voz escolhido para virar áudio. Fotos e gravações deste aparelho continuam só aqui.', 'Ligar o serviço');
        if (!ok) return;
      }
      await Voice.saveConfig(o); Object.assign(c, o); U.toast('Configuração de voz salva.', 'ok');
    };
    U.$('#vtest', body).onclick = async () => {
      const msg = U.$('#vmsg', body); msg.textContent = 'Testando…';
      const r = await Voice.test(collect());
      msg.textContent = r.ok ? '✅ Voz online funcionando.' : `⚠️ Não funcionou: ${r.error}. Verifique a chave, a região/voz e a internet.`;
    };
    U.$$('[data-band]', body).forEach(b => b.onclick = () => {
      const band = b.dataset.band;
      const lines = [Narrator.line('watch', { band, name: 'Lia', female: true, emotion: 'alegria' }), Narrator.line('askFeeling', { band, name: 'Lia', female: true, opts: 'feliz ou triste' }), Narrator.line('correctEmotion', { band, name: 'Lia', female: true, emotion: 'alegria' }), Narrator.line('encourage', { band })];
      Voice.speak(lines.join(' '), { force: true, band });
    });
    U.$('#vclear', body).onclick = async () => { await Voice.clearCache(); U.toast('Áudios apagados.', 'ok'); screen(root); };
  }

  /* ---------- Voz da prancha: gravações dos responsáveis ---------- */
  async function aacVoiceTab(body, p) {
    const store = Object.assign({ custom: [] }, await DB.settings.get('aac:' + p.id, {}) || {});
    const syms = Content.AAC.concat((store.custom || []).map(c => Object.assign({ cat: 'minhas' }, c)));
    const cats = Object.keys(Content.AAC_CATS).filter(c => c !== 'principais' && syms.some(s => s.cat === c));
    let cat = cats.includes(aacVoiceCat) ? aacVoiceCat : cats[0];
    const label = s => (typeof Gender !== 'undefined' ? Gender.t(s.label, p) : s.label);
    const draw = async () => {
      const m = await AacVoice.load(p.id);
      const total = Object.keys(m).length;
      const list = syms.filter(s => s.cat === cat);
      body.innerHTML = `<div class="card"><h3>🎙️ Voz da prancha de ${e(p.name)}</h3>
        <p class="small muted">Grave sua voz falando cada figura. Quando ${e(p.name)} tocar na figura, ouvirá a sua gravação. Figuras sem gravação continuam com a voz do aparelho. Cada gravação tem até 5 segundos e fica só neste aparelho (entra no backup).</p>
        ${AacVoice.supported() ? '' : '<p class="note">Este navegador não permite gravar áudio. Tente pelo Chrome ou Safari atualizado, ou com o jogo instalado na tela inicial.</p>'}
        <p class="small"><b>${total}</b> figura(s) com voz gravada.</p>
        <div class="tabs" style="margin-top:8px">${cats.map(c => `<button class="tab ${c === cat ? 'active' : ''}" data-c="${c}">${e(Content.AAC_CATS[c])}</button>`).join('')}</div>
        <div class="table-wrap"><table class="data"><tr><th>Figura</th><th>Gravação</th></tr>
        ${list.map((s, i) => { const ok = !!m[AacVoice.symKey(s)]; return `<tr data-i="${i}"><td><span style="font-size:1.4em;margin-right:8px">${s.e || '🖼️'}</span>${e(label(s))}</td>
          <td><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small ${ok ? 'secondary' : ''}" data-act="rec">🎙️ ${ok ? 'Regravar' : 'Gravar'}</button>
          ${ok ? '<button class="btn small secondary" data-act="play">▶️ Ouvir</button><button class="btn small secondary" data-act="del" aria-label="Apagar gravação">🗑️</button>' : ''}</div></td></tr>`; }).join('')}
        </table></div></div>`;
      U.$$('.tab[data-c]', body).forEach(t => t.onclick = () => { cat = aacVoiceCat = t.dataset.c; draw(); });
      U.$$('tr[data-i]', body).forEach(tr => {
        const s = list[+tr.dataset.i];
        tr.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
          const act = b.dataset.act;
          if (act === 'play') return AacVoice.play(p.id, s);
          if (act === 'del') { if (await U.confirm('Apagar gravação', `Apagar a gravação de "${label(s)}"? A figura volta a usar a voz do aparelho.`, 'Apagar', 'danger')) { await AacVoice.remove(p.id, s); draw(); } return; }
          try {
            b.disabled = true; b.textContent = '⏺️ Preparando…';
            const session = await AacVoice.record(ms => { b.textContent = `⏹️ Parar (${Math.max(0, Math.ceil((AacVoice.MAX_MS - ms) / 1000))}s)`; });
            b.disabled = false; b.onclick = () => session.stop();
            const url = await session.result;
            await AacVoice.set(p.id, s, url);
            U.toast(`Voz de "${label(s)}" gravada.`, 'ok');
            await draw();
            AacVoice.play(p.id, s);
          } catch (err) {
            const msg = err.code === 'denied' ? 'O microfone foi bloqueado. Libere o microfone nas permissões do navegador e tente de novo.'
              : err.code === 'unsupported' || err.code === 'nomic' ? 'Não foi possível usar o microfone neste aparelho ou nesta página. Com o jogo instalado na tela inicial ou aberto em um site próprio costuma funcionar.'
              : err.message || 'Não foi possível gravar.';
            U.toast(msg, 'err'); draw();
          }
        });
      });
    };
    await draw();
  }

  async function backup(body, root) {
    let persisted = false, est = null;
    try { persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; } catch (err) { }
    try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (err) { }
    const lastBk = await DB.settings.get('lastBackup', 0);
    const lastTxt = lastBk ? `Último backup: ${new Date(lastBk).toLocaleDateString('pt-BR')}` : 'Nenhum backup feito ainda neste aparelho.';
    body.innerHTML = `<div class="grid grid-2">
      <div class="card"><h3>Exportar backup</h3><p class="muted small">Salva todos os perfis, atividades, conquistas, roupas e configurações em um arquivo. Guarde em local seguro (ex.: nuvem ou e-mail). Use o mesmo arquivo para passar o progresso para outro aparelho.</p><p class="small"><b>${lastTxt}</b></p><button class="btn" id="exp">⬇️ Baixar backup</button></div>
      <div class="card"><h3>Importar backup</h3><p class="muted small">Restaura um arquivo de backup. <b>Os dados atuais deste dispositivo serão substituídos.</b></p>
        <input type="file" id="file" accept="application/json,.json" class="hidden"><button class="btn secondary" id="imp">⬆️ Escolher arquivo</button></div>
      <div class="card"><h3>Armazenamento</h3><ul class="list-clean">
        <li>Banco de dados: ${DB.isMemoryMode() ? '<span class="pill info">Indisponível (dados temporários)</span>' : '<span class="pill ok">IndexedDB ativo</span>'}</li>
        <li>Armazenamento persistente: ${persisted ? '<span class="pill ok">Concedido</span>' : '<span class="pill">Não concedido pelo navegador</span>'}</li>
        ${est ? `<li>Espaço usado: ${(est.usage / 1024).toFixed(0)} KB</li>` : ''}</ul>
        ${persisted ? '' : '<p class="small muted">Sem armazenamento persistente, o navegador pode apagar dados se o aparelho ficar sem espaço. Faça backups regulares. Instalar o jogo na tela inicial costuma ajudar.</p>'}
        ${persisted ? '' : '<button class="btn secondary small" id="persist">Solicitar armazenamento persistente</button>'}</div>
    </div>`;
    U.$('#exp', body).onclick = async () => {
      try { const data = await DB.exportAll(); if (await U.download(`desenvolvendo-habilidades-backup-${U.dayKey()}.json`, JSON.stringify(data, null, 1))) { await DB.settings.set('lastBackup', Date.now()); U.toast('Backup gerado.', 'ok'); screen(root); } }
      catch (err) { U.toast('Não foi possível gerar o backup.', 'err'); }
    };
    const file = U.$('#file', body);
    U.$('#imp', body).onclick = () => file.click();
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      if (f.size > 50 * 1024 * 1024) return U.toast('Arquivo muito grande.', 'err');
      let data;
      try { data = JSON.parse(await f.text()); } catch (err) { return U.toast('O arquivo não é um JSON válido.', 'err'); }
      const problem = DB.validateBackup(data);
      if (problem) return U.toast(problem, 'err');
      const ok = await U.confirm('Importar backup', `O backup contém ${data.profiles.length} perfil(is) e ${data.attempts.length} registro(s). Os dados atuais serão substituídos. Continuar?`, 'Importar', 'danger');
      if (!ok) return;
      try {
        await DB.importAll(data);
        App.profile = null; selectedId = null; App.unlockAll = await DB.settings.get('unlockAll', false);
        U.toast('Backup importado com sucesso.', 'ok'); screen(root);
      } catch (err) { console.error(err); U.toast('Falha ao importar: ' + err.message, 'err'); }
    };
    const per = U.$('#persist', body);
    if (per) per.onclick = async () => { const ok = await DB.requestPersistence(); U.toast(ok ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu agora. Tente após usar o jogo por mais tempo ou instalá-lo.', ok ? 'ok' : ''); screen(root); };
  }

  return { open, openPro, openTab, verify, screen, isAuthed };
})();

;
/* ===== js/areas/pro.js ===== */
/* =========================================================
   pro.js — Área do profissional (sem nuvem)
   - Painel com todos os pacientes deste aparelho: próxima sessão,
     uso do jogo nos últimos 7 dias, metas PEI, revisões pendentes
     e última anotação.
   - Aba "🗒️ Sessões" na área dos responsáveis: dados do atendimento,
     registro de sessões (anotações) com o resumo do que a criança
     fez no jogo naquele dia, e exportação em PDF e planilha.
   Tudo fica neste aparelho, protegido pelo PIN da área dos responsáveis:
     settings 'pro:<id>'          dados do atendimento
     settings 'pro-sessoes:<id>'  lista de sessões
   ========================================================= */
'use strict';

const Pro = (() => {
  const e = s => U.esc(s == null ? '' : s);
  const KI = pid => 'pro:' + pid, KS = pid => 'pro-sessoes:' + pid;
  const FREQ = ['Semanal', '2 vezes por semana', 'Quinzenal', 'Mensal', 'Outra'];
  const MODE = ['Presencial', 'Online', 'Domiciliar', 'Escola'];
  const SCALE = ['', 'Muito baixo', 'Baixo', 'Médio', 'Bom', 'Muito bom'];
  const parseD = v => { if (!v) return null; const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  const dIn = ts => ts ? U.dayKey(ts) : '';
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  async function info(pid) { return Object.assign({ resp: '', start: null, freq: '', next: null, notes: '' }, (await DB.settings.get(KI(pid), {})) || {}); }
  async function sessions(pid) { const s = (await DB.settings.get(KS(pid), [])) || []; return s.slice().sort((a, b) => b.date - a.date || b.createdAt - a.createdAt); }
  async function saveInfo(pid, v) { await DB.settings.set(KI(pid), v); }
  async function saveSessions(pid, list) { await DB.settings.set(KS(pid), list); }
  async function removeProfile(pid) { await DB.settings.set(KI(pid), null); await DB.settings.set(KS(pid), []); }

  /** O que a criança fez no jogo num dia: perguntas, acertos na 1ª tentativa e habilidades */
  function daySummary(atts, ts) {
    const k = U.dayKey(ts);
    const day = atts.filter(a => a.type === 'question' && U.dayKey(a.ts) === k && a.attempt === 1);
    const by = {};
    day.forEach(a => { const s = a.skill || 'Outras'; (by[s] = by[s] || { skill: s, module: a.module, n: 0, ok: 0 }); by[s].n++; if (a.expected) by[s].ok++; });
    const skills = Object.values(by).sort((a, b) => b.n - a.n).map(s => Object.assign(s, { rate: Math.round(s.ok / s.n * 100) }));
    const n = day.length, ok = day.filter(a => a.expected).length;
    return { n, rate: n ? Math.round(ok / n * 100) : null, skills };
  }
  const sumTxt = s => s && s.n ? `${s.n} perguntas · ${s.rate}% de acertos na 1ª tentativa` : 'Sem uso do jogo neste dia';

  /* ---------- Painel de pacientes ---------- */
  let query = '';
  async function screen(root) {
    if (!Parent.isAuthed()) { root.innerHTML = ''; if (!(await Parent.verify())) return App.back(); }
    let list = [];
    try { list = await DB.profiles.all(); } catch (err) { U.toast('Erro ao carregar pacientes.', 'err'); }
    const now = Date.now(), today = parseD(U.dayKey()), week = now - 7 * 864e5;
    const rows = await Promise.all(list.map(async p => {
      const [atts, inf, ss] = await Promise.all([DB.attempts.byProfile(p.id), info(p.id), sessions(p.id)]);
      const q7 = atts.filter(a => a.type === 'question' && a.attempt === 1 && a.ts >= week);
      const rate = q7.length ? Math.round(q7.filter(a => a.expected).length / q7.length * 100) : null;
      const last = atts.reduce((m, a) => Math.max(m, a.ts || 0), 0);
      const ms = Mastery.compute(atts), due = ms.filter(s => s.dueNow).length, dom = ms.filter(s => s.status === 'dominada' || s.status === 'consolidada').length;
      const gs = typeof Goals !== 'undefined' ? Goals.computeAll(p, atts) : [];
      const gAct = gs.filter(g => g.prog.status === 'andamento' || g.prog.status === 'atrasada').length, gOk = gs.filter(g => g.prog.status === 'atingida').length, gLate = gs.filter(g => g.prog.status === 'atrasada').length;
      return { p, inf, ss, q7: q7.length, rate, last, due, dom, gAct, gOk, gLate, sessWeek: ss.filter(s => s.date >= week).length };
    }));
    rows.sort((a, b) => (a.inf.next && a.inf.next >= today ? a.inf.next : Infinity) - (b.inf.next && b.inf.next >= today ? b.inf.next : Infinity) || a.p.name.localeCompare(b.p.name, 'pt-BR'));
    const nextTxt = r => { if (!r.inf.next) return 'Próxima sessão não marcada'; const d = Math.round((r.inf.next - today) / 864e5); return d < 0 ? `Última marcada: ${U.fmtDate(r.inf.next)}` : d === 0 ? '<b>Sessão hoje</b>' : d === 1 ? '<b>Sessão amanhã</b>' : `Próxima sessão: ${U.fmtDate(r.inf.next)}`; };
    const lastTxt = ts => { if (!ts) return 'nunca jogou'; const d = Math.floor((now - ts) / 864e5); return d === 0 ? 'jogou hoje' : d === 1 ? 'jogou ontem' : `jogou há ${d} dias`; };
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">👩‍⚕️ Área do profissional</h2>
      <p class="screen-sub">Seus pacientes neste aparelho. As anotações ficam só aqui, protegidas pelo PIN.</p>
      <div class="kpis">
        <div class="kpi"><div class="v">${rows.length}</div><div class="l">Pacientes</div></div>
        <div class="kpi"><div class="v">${rows.filter(r => r.inf.next === today).length}</div><div class="l">Sessões hoje</div></div>
        <div class="kpi"><div class="v">${rows.reduce((s, r) => s + r.sessWeek, 0)}</div><div class="l">Sessões registradas (7 dias)</div></div>
        <div class="kpi"><div class="v">${rows.reduce((s, r) => s + r.due, 0)}</div><div class="l">Revisões para hoje</div></div>
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px">
        <div class="field" style="flex:1;min-width:200px;margin:0"><label for="pq">Buscar paciente</label><input id="pq" type="search" value="${e(query)}" placeholder="Nome ou apelido"></div>
        <button class="btn" id="pnew">➕ Novo paciente</button>
        <button class="btn secondary" id="ppar">🔒 Área dos responsáveis</button>
      </div>
      <div class="pro-list" id="plist"></div></section>`;
    const draw = () => {
      const q = query.trim().toLowerCase(), box = U.$('#plist', root);
      const vis = rows.filter(r => !q || r.p.name.toLowerCase().includes(q));
      box.innerHTML = vis.length ? '' : `<div class="card"><p class="muted">${rows.length ? 'Nenhum paciente com esse nome.' : 'Nenhum paciente cadastrado ainda.'}</p></div>`;
      vis.forEach(r => {
        const p = r.p, ls = r.ss[0];
        const c = U.el(`<article class="card pro-card">
          <div class="pro-head"><div class="pro-av">${Wardrobe.photo(p, { headOnly: true })}</div>
            <div style="flex:1;min-width:0"><h3 style="margin:0">${e(p.name)}${p.arquivado ? ' <span class="pill">Arquivado: só anotações</span>' : ''}</h3><div class="small muted">${p.age} anos${r.inf.freq ? ' · ' + e(r.inf.freq) : ''}${r.inf.resp ? ' · Resp.: ' + e(r.inf.resp) : ''}</div><div class="small">${nextTxt(r)}</div></div></div>
          <div class="pro-stats">
            <span class="pill ${r.q7 ? 'info' : ''}">🎮 ${r.q7} perg. em 7 dias${r.rate === null ? '' : ` · ${r.rate}%`}</span>
            <span class="pill">🕒 ${lastTxt(r.last)}</span>
            ${r.gAct || r.gOk ? `<span class="pill ${r.gLate ? 'warn' : 'ok'}">📋 Metas: ${r.gAct} em andamento${r.gOk ? ` · ${r.gOk} atingida${r.gOk > 1 ? 's' : ''}` : ''}${r.gLate ? ` · ${r.gLate} com prazo vencido` : ''}</span>` : ''}
            <span class="pill">🏅 ${r.dom} habilidade${r.dom === 1 ? '' : 's'} dominada${r.dom === 1 ? '' : 's'}</span>
            ${r.due ? `<span class="pill warn">📅 ${r.due} para revisar hoje</span>` : ''}
          </div>
          <p class="small muted" style="margin:6px 0 10px">${ls ? `Última sessão: ${U.fmtDate(ls.date)}${ls.next ? ` · Próxima meta: ${e(ls.next)}` : ''}` : 'Nenhuma sessão registrada.'}</p>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button class="btn small" data-a="sess">🗒️ Sessões</button>
            <button class="btn small secondary" data-a="sem">📈 Evolução</button>
            <button class="btn small secondary" data-a="metas">📋 Metas PEI</button>
            <button class="btn small success" data-a="play">▶ Jogar agora</button>
          </div></article>`);
        U.$$('[data-a]', c).forEach(b => b.onclick = async () => {
          const a = b.dataset.a;
          if (a === 'play') { await App.setProfile(p); App.go('menu', {}, { reset: true }); return; }
          Parent.openTab(p.id, a === 'sess' ? 'sessoes' : a === 'sem' ? 'semanas' : 'metas');
        });
        box.appendChild(c);
      });
    };
    U.$('#pq', root).oninput = ev => { query = ev.target.value; draw(); };
    U.$('#pnew', root).onclick = () => App.go('newProfile');
    U.$('#ppar', root).onclick = () => App.go('parent');
    draw();
  }

  /* ---------- Aba Sessões (área dos responsáveis) ---------- */
  async function sessionsTab(body, p, root) {
    const [inf, ss, atts] = await Promise.all([info(p.id), sessions(p.id), DB.attempts.byProfile(p.id)]);
    const redraw = () => sessionsTab(body, p, root);
    body.innerHTML = `
      <div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:8px">
        <button class="btn success" id="snew">➕ Registrar sessão</button>
        <button class="btn secondary" id="spdf" ${ss.length ? '' : 'disabled'}>📄 Relatório de sessões (PDF)</button>
        <button class="btn secondary" id="sxlsx" ${ss.length ? '' : 'disabled'}>📊 Planilha</button>
        <button class="btn secondary" id="spro">👩‍⚕️ Todos os pacientes</button>
      </div>
      <div class="card"><h3>Dados do atendimento</h3>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <div class="field" style="flex:2;min-width:180px"><label for="ir">Responsável</label><input id="ir" maxlength="80" value="${e(inf.resp)}" placeholder="Nome de quem acompanha"></div>
          <div class="field" style="flex:1;min-width:140px"><label for="is">Início do atendimento</label><input id="is" type="date" value="${dIn(inf.start)}"></div>
        </div>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <div class="field" style="flex:1;min-width:160px"><label for="if">Frequência</label><select id="if"><option value="">—</option>${FREQ.map(f => `<option ${f === inf.freq ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
          <div class="field" style="flex:1;min-width:140px"><label for="in">Próxima sessão</label><input id="in" type="date" value="${dIn(inf.next)}"></div>
        </div>
        <div class="field"><label for="io">Observações gerais (opcional)</label><textarea id="io" rows="2" maxlength="800" placeholder="Ex.: preferências, o que acalma, combinados com a família">${e(inf.notes)}</textarea></div>
        <button class="btn small" id="isave">Salvar dados</button>
        <p class="small muted" style="margin:8px 0 0">Evite colocar aqui dados que identifiquem a criança além do necessário. Tudo fica só neste aparelho e entra no backup.</p></div>
      <h3 style="margin-top:20px">Sessões registradas (${ss.length})</h3>
      <div id="slist">${ss.length ? '' : '<div class="card"><p class="muted">Nenhuma sessão registrada ainda. Use “Registrar sessão” ao fim do atendimento: o jogo já mostra o que a criança fez naquele dia.</p></div>'}</div>`;
    U.$('#isave', body).onclick = async () => {
      await saveInfo(p.id, { resp: U.$('#ir', body).value.trim(), start: parseD(U.$('#is', body).value), freq: U.$('#if', body).value, next: parseD(U.$('#in', body).value), notes: U.$('#io', body).value.trim() });
      U.toast('Dados salvos.', 'ok');
    };
    U.$('#spro', body).onclick = () => App.go('pro');
    U.$('#snew', body).onclick = async () => { const s = await sessionForm(p, atts); if (s) { const all = (await DB.settings.get(KS(p.id), [])) || []; await saveSessions(p.id, all.concat(s)); await bumpNext(p.id, s); U.toast('Sessão registrada.', 'ok'); redraw(); } };
    const list = U.$('#slist', body);
    ss.forEach(s => {
      const c = U.el(`<article class="card pro-sess">
        <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h4 style="margin:0">${U.fmtDate(s.date)} · ${e(s.mode || '')}${s.dur ? ` · ${s.dur} min` : ''}</h4>
          <div class="row" style="gap:6px"><button class="btn small secondary" data-a="pdf" aria-label="PDF da sessão de ${U.fmtDate(s.date)}">📄 PDF</button><button class="btn small secondary" data-a="ed" aria-label="Editar sessão de ${U.fmtDate(s.date)}">✏️</button><button class="btn small danger" data-a="del" aria-label="Apagar sessão de ${U.fmtDate(s.date)}">🗑️</button></div></div>
        ${s.goals && s.goals.length ? `<p style="margin:8px 0 4px"><b>Trabalhado:</b> ${s.goals.map(e).join(', ')}</p>` : ''}
        <p class="small muted" style="margin:4px 0">🎮 No jogo: ${sumTxt(s.game)}</p>
        ${s.eng || s.reg ? `<p class="small" style="margin:4px 0">${s.eng ? `Engajamento: <b>${SCALE[s.eng]}</b>` : ''}${s.eng && s.reg ? ' · ' : ''}${s.reg ? `Regulação: <b>${SCALE[s.reg]}</b>` : ''}</p>` : ''}
        ${s.obs ? `<p style="margin:6px 0;white-space:pre-wrap">${e(s.obs)}</p>` : ''}
        ${s.home ? `<p class="small" style="margin:4px 0"><b>Para casa:</b> ${e(s.home)}</p>` : ''}
        ${s.next ? `<p class="small" style="margin:4px 0"><b>Próxima meta:</b> ${e(s.next)}</p>` : ''}</article>`);
      U.$('[data-a=pdf]', c).onclick = () => PdfReport.save(reportHtml(p, inf, [s], atts), `sessao-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey(s.date)}`);
      U.$('[data-a=ed]', c).onclick = async () => {
        const ns = await sessionForm(p, atts, s); if (!ns) return;
        const all = (await DB.settings.get(KS(p.id), [])) || [];
        await saveSessions(p.id, all.map(x => x.id === s.id ? ns : x)); await bumpNext(p.id, ns); U.toast('Sessão atualizada.', 'ok'); redraw();
      };
      U.$('[data-a=del]', c).onclick = async () => {
        if (!(await U.confirm('Apagar sessão', `Apagar a anotação da sessão de ${U.fmtDate(s.date)}? Essa ação não pode ser desfeita. As respostas do jogo continuam.`, 'Apagar', 'danger'))) return;
        const all = (await DB.settings.get(KS(p.id), [])) || [];
        await saveSessions(p.id, all.filter(x => x.id !== s.id)); U.toast('Sessão apagada.', 'ok'); redraw();
      };
      list.appendChild(c);
    });
    const fname = `sessoes-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey()}`;
    U.$('#spdf', body).onclick = async () => {
      const period = await U.modal({ title: 'Relatório de sessões', body: '<p>Quais sessões entram no relatório?</p>', buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, { label: 'Últimos 30 dias', value: 30 }, { label: 'Últimos 90 dias', value: 90 }, { label: 'Todas', value: 0, cls: 'success' }] });
      if (period == null) return;
      const from = period ? parseD(U.dayKey(Date.now() - period * 864e5)) : 0, sel = ss.filter(s => s.date >= from);
      if (!sel.length) return U.toast('Nenhuma sessão nesse período.', 'err');
      PdfReport.save(reportHtml(p, inf, sel, atts), fname);
    };
    U.$('#sxlsx', body).onclick = async () => {
      try { if (await U.download(fname + '.xlsx', sheet(p, inf, ss))) U.toast('Planilha gerada.', 'ok'); }
      catch (err) { console.error(err); U.toast('Não foi possível gerar a planilha.', 'err'); }
    };
  }
  /** a data de "próxima sessão" anotada na sessão passa para os dados do atendimento */
  async function bumpNext(pid, s) { if (!s.nextDate) return; const inf = await info(pid); if (!inf.next || s.nextDate > inf.next || inf.next < parseD(U.dayKey())) { inf.next = s.nextDate; await saveInfo(pid, inf); } }

  /** Formulário de sessão. Sugere as habilidades praticadas no jogo naquele dia e as metas PEI. */
  async function sessionForm(p, atts, s) {
    const isNew = !s;
    s = s || { date: parseD(U.dayKey()), dur: 50, mode: 'Presencial', goals: [] };
    const pei = typeof Goals !== 'undefined' ? Goals.list(p).filter(g => !g.paused).map(g => g.skill) : [];
    const sugg = d => { const sum = daySummary(atts, d); return [...new Set(pei.concat(sum.skills.map(x => x.skill)))]; };
    const chips = (d, chosen) => { const opts = [...new Set(sugg(d).concat(chosen.filter(c => sugg(d).includes(c))))]; return opts.length ? opts.map(o => `<label class="chk"><input type="checkbox" value="${e(o)}" ${chosen.includes(o) ? 'checked' : ''}> ${e(o)}</label>`).join('') : '<span class="small muted">Nenhuma habilidade praticada no jogo neste dia nem metas PEI.</span>'; };
    const scale = (id, v, label) => `<fieldset class="field" style="border:0;padding:0;margin:0 0 10px"><legend style="font-weight:600;margin-bottom:4px">${label}</legend><div class="row" style="gap:6px;flex-wrap:wrap">${[1, 2, 3, 4, 5].map(n => `<label class="chk"><input type="radio" name="${id}" value="${n}" ${v === n ? 'checked' : ''}> ${SCALE[n]}</label>`).join('')}</div></fieldset>`;
    const body = U.el(`<div class="pro-form">
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:140px"><label for="sd">Data</label><input id="sd" type="date" value="${dIn(s.date)}"></div>
        <div class="field" style="flex:1;min-width:100px"><label for="sdu">Duração (min)</label><input id="sdu" type="number" min="5" max="240" step="5" value="${s.dur || ''}"></div>
        <div class="field" style="flex:1;min-width:140px"><label for="smo">Modalidade</label><select id="smo">${MODE.map(m => `<option ${m === s.mode ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      </div>
      <p class="small muted" id="sgame" style="margin:0 0 8px">🎮 No jogo neste dia: ${sumTxt(daySummary(atts, s.date))}</p>
      <div class="field"><span style="font-weight:600;display:block;margin-bottom:4px">Habilidades trabalhadas</span><div class="row" id="sgo" style="gap:6px;flex-wrap:wrap">${chips(s.date, s.goals || [])}</div>
        <input id="sgx" maxlength="120" placeholder="Outra (opcional): ex.: tolerar mudança de rotina" style="margin-top:6px" value="${e((s.goals || []).filter(g => !sugg(s.date).includes(g)).join(', '))}"></div>
      ${scale('seng', s.eng, 'Engajamento')}
      ${scale('sreg', s.reg, 'Regulação emocional')}
      <div class="field"><label for="sob">Observações da sessão</label><textarea id="sob" rows="4" maxlength="2000" placeholder="O que foi feito, como a criança respondeu, apoios usados">${e(s.obs || '')}</textarea></div>
      <div class="field"><label for="sho">Combinados para casa (opcional)</label><input id="sho" maxlength="200" value="${e(s.home || '')}" placeholder="Ex.: missão de cumprimentar o porteiro"></div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:2;min-width:180px"><label for="snx">Próxima meta (opcional)</label><input id="snx" maxlength="160" value="${e(s.next || '')}" placeholder="Ex.: pedir ajuda sem dica visual"></div>
        <div class="field" style="flex:1;min-width:140px"><label for="snd">Próxima sessão</label><input id="snd" type="date" value="${dIn(s.nextDate)}"></div>
      </div></div>`);
    U.$('#sd', body).onchange = ev => {
      const d = parseD(ev.target.value); if (!d) return;
      const chosen = U.$$('#sgo input:checked', body).map(i => i.value);
      U.$('#sgo', body).innerHTML = chips(d, chosen);
      U.$('#sgame', body).textContent = '🎮 No jogo neste dia: ' + sumTxt(daySummary(atts, d));
    };
    const res = await U.modal({ title: isNew ? 'Registrar sessão' : 'Editar sessão', body, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, {
      label: 'Salvar', cls: 'success',
      validate: b => { if (!parseD(U.$('#sd', b).value)) { U.toast('Informe a data da sessão.', 'err'); return false; } return true; },
      value: b => {
        const date = parseD(U.$('#sd', b).value), extra = U.$('#sgx', b).value.split(',').map(x => x.trim()).filter(Boolean);
        const rv = n => { const r = U.$(`input[name=${n}]:checked`, b); return r ? +r.value : null; };
        return { date, dur: +U.$('#sdu', b).value || null, mode: U.$('#smo', b).value, goals: [...new Set(U.$$('#sgo input:checked', b).map(i => i.value).concat(extra))],
          eng: rv('seng'), reg: rv('sreg'), obs: U.$('#sob', b).value.trim(), home: U.$('#sho', b).value.trim(), next: U.$('#snx', b).value.trim(), nextDate: parseD(U.$('#snd', b).value) };
      }
    }] });
    if (!res) return null;
    return Object.assign({}, s, res, { id: s.id || newId(), game: daySummary(atts, res.date), createdAt: s.createdAt || Date.now(), updatedAt: Date.now() });
  }

  /* ---------- Relatório (PDF) e planilha ---------- */
  function reportHtml(p, inf, list, atts) {
    const one = list.length === 1, sorted = list.slice().sort((a, b) => a.date - b.date);
    const due = Mastery.compute(atts).filter(s => s.dueNow).map(s => s.skill);
    const gs = typeof Goals !== 'undefined' ? Goals.computeAll(p, atts) : [];
    let n = 1;
    return `<div class="report">
      <h1>${one ? 'Registro de sessão' : 'Relatório de sessões'} — Conexões – Desenvolvendo Habilidades</h1>
      <div class="r-meta">Gerado em ${U.fmtDateTime(Date.now())}</div>
      <h2>${n++}. Identificação</h2>
      <table><tr><th>Nome/apelido</th><td>${e(p.name)}</td><th>Idade</th><td>${e(p.age)} anos</td></tr>
      ${inf.resp || inf.start ? `<tr><th>Responsável</th><td>${e(inf.resp) || '—'}</td><th>Início do atendimento</th><td>${inf.start ? U.fmtDate(inf.start) : '—'}</td></tr>` : ''}
      ${inf.freq || inf.next ? `<tr><th>Frequência</th><td>${e(inf.freq) || '—'}</td><th>Próxima sessão</th><td>${inf.next ? U.fmtDate(inf.next) : '—'}</td></tr>` : ''}</table>
      <h2>${n++}. ${one ? 'Sessão' : `Sessões (${sorted.length}, de ${U.fmtDate(sorted[0].date)} a ${U.fmtDate(sorted[sorted.length - 1].date)})`}</h2>
      ${sorted.map(s => `<div class="r-sess">
        <h3>${U.fmtDate(s.date)} · ${e(s.mode || '')}${s.dur ? ` · ${s.dur} min` : ''}</h3>
        ${s.goals && s.goals.length ? `<p><b>Habilidades trabalhadas:</b> ${s.goals.map(e).join(', ')}</p>` : ''}
        ${s.eng || s.reg ? `<p>${s.eng ? `<b>Engajamento:</b> ${SCALE[s.eng]}` : ''}${s.eng && s.reg ? ' · ' : ''}${s.reg ? `<b>Regulação emocional:</b> ${SCALE[s.reg]}` : ''}</p>` : ''}
        ${s.obs ? `<p style="white-space:pre-wrap">${e(s.obs)}</p>` : ''}
        ${s.home ? `<p><b>Combinados para casa:</b> ${e(s.home)}</p>` : ''}
        ${s.next ? `<p><b>Próxima meta:</b> ${e(s.next)}</p>` : ''}
        <p><b>No jogo neste dia:</b> ${sumTxt(s.game)}</p>
        ${s.game && s.game.skills && s.game.skills.length ? `<table><tr><th>Habilidade</th><th>Perguntas</th><th>Acertos na 1ª tentativa</th></tr>${s.game.skills.map(k => `<tr><td>${e(k.skill)}</td><td>${k.n}</td><td>${k.rate}%</td></tr>`).join('')}</table>` : ''}
      </div>`).join('')}
      ${gs.length ? `<h2>${n++}. Metas PEI/PTI (situação hoje)</h2>
      <table><tr><th>Meta</th><th>Habilidade</th><th>Critério</th><th>Situação</th></tr>${gs.map(g => `<tr><td>${e(g.title || g.skill)}</td><td>${e(g.skill)}</td><td>${g.rate}% em ${g.days} dia${g.days > 1 ? 's' : ''}</td><td>${Goals.STATUS[g.prog.status] || ''}${g.prog.status === 'andamento' ? ` (${g.prog.good} de ${g.days})` : ''}</td></tr>`).join('')}</table>` : ''}
      <h2>${n++}. Revisões pendentes no jogo</h2>
      <p>${due.length ? e(due.join(', ')) : 'Nenhuma revisão pendente hoje.'}</p>
      <div class="disclaimer">As anotações foram feitas pela profissional responsável. Os dados de desempenho vêm apenas dos registros do jogo neste dispositivo e não constituem avaliação, diagnóstico ou laudo.</div>
    </div>`;
  }
  function sheet(p, inf, ss) {
    const sc = v => v ? SCALE[v] : '';
    const sorted = ss.slice().sort((a, b) => a.date - b.date);
    return Xlsx.build([
      { name: 'Sessões', widths: [12, 12, 10, 40, 14, 14, 16, 12, 60, 40, 40, 14], rows: [['Data', 'Modalidade', 'Duração (min)', 'Habilidades trabalhadas', 'Engajamento', 'Regulação', 'Perguntas no jogo', 'Acertos (%)', 'Observações', 'Combinados para casa', 'Próxima meta', 'Próxima sessão'],
        ...sorted.map(s => [new Date(s.date), s.mode || '', s.dur || '', (s.goals || []).join(', '), sc(s.eng), sc(s.reg), s.game ? s.game.n : '', s.game && s.game.rate !== null ? s.game.rate : '', s.obs || '', s.home || '', s.next || '', s.nextDate ? new Date(s.nextDate) : ''])] },
      { name: 'Jogo por sessão', widths: [12, 34, 12, 14], rows: [['Data', 'Habilidade', 'Perguntas', 'Acertos (%)'], ...sorted.flatMap(s => ((s.game && s.game.skills) || []).map(k => [new Date(s.date), k.skill, k.n, k.rate]))] },
      { name: 'Atendimento', widths: [24, 50], rows: [['Campo', 'Valor'], ['Nome/apelido', p.name], ['Idade', p.age], ['Responsável', inf.resp || ''], ['Início do atendimento', inf.start ? new Date(inf.start) : ''], ['Frequência', inf.freq || ''], ['Próxima sessão', inf.next ? new Date(inf.next) : ''], ['Observações gerais', inf.notes || ''], ['Gerado em', new Date()], ['Observação', 'Acertos = respostas esperadas na 1ª tentativa, registradas no jogo no dia da sessão.']] }
    ]);
  }

  return { screen, sessionsTab, removeProfile, daySummary };
})();

;
/* ===== js/atividades/assess.js ===== */
/* =========================================================
   assess.js — avaliação inicial e reavaliação ("Descoberta")
   • 2 perguntas por módulo (cerca de 20), sem dicas e sem mostrar
     certo/errado: só um retorno neutro e gentil.
   • Escada por módulo: a 1ª pergunta vem no nível de partida; se a
     criança acerta, a 2ª é mais difícil; se não, a 2ª é mais fácil.
     O resultado define o degrau de partida da adaptação automática.
   • Pode ser feita em 2 vezes: o progresso fica salvo no perfil.
   • As respostas entram no histórico normal (marcadas como avaliação),
     então nada é apagado e a evolução fica comparável.
   • Sondagem pedagógica do uso do jogo, não é avaliação clínica.
   ========================================================= */
'use strict';

const Assess = (() => {
  const e = U.esc;
  const PER_MODULE = 2;
  const KIND = { inicial: 'Avaliação inicial', reavaliacao: 'Reavaliação' };
  const BAND = { forte: 'Ponto forte', desenvolvimento: 'Em desenvolvimento', apoio: 'Precisa de mais apoio' };
  const BAND_PILL = { forte: 'ok', desenvolvimento: 'info', apoio: 'warn' };

  /** Módulos que entram na avaliação (com perguntas de escolha disponíveis). */
  function modules(p) {
    return (Content.MODULES || []).filter(m => !m.optional).filter(m => {
      try { return (Content.questionsFor(m.id, p) || []).filter(q => !q.game).length >= 2; } catch (err) { return false; }
    });
  }

  const draftOf = p => p && p.assessDraft && p.assessDraft.items ? p.assessDraft : null;
  const history = p => (p && Array.isArray(p.assessments) ? p.assessments : []);
  const last = p => history(p)[history(p).length - 1] || null;

  function newDraft(p, kind) {
    const mods = modules(p).map(m => m.id);
    const r0 = {};
    mods.forEach(m => { r0[m] = kind === 'reavaliacao' ? Adaptive.rung(p, m) : Adaptive.ageRung(p); });
    p.assessDraft = { id: 'a' + Date.now().toString(36), kind, start: Date.now(), mods, r0, items: [] };
    return p.assessDraft;
  }

  /** Próximo passo da escada: { module, step, rung } ou null quando acabou. */
  function nextSlot(d) {
    for (const m of d.mods) {
      const its = d.items.filter(i => i.module === m);
      if (its.length >= PER_MODULE) continue;
      const r0 = d.r0[m];
      if (!its.length) return { module: m, step: 0, rung: r0 };
      return { module: m, step: 1, rung: Adaptive.clamp(its[0].right ? r0 + 2 : r0 - 2) };
    }
    return null;
  }

  /** Escolhe uma pergunta do degrau, evitando repetir pergunta e habilidade. */
  function pickQuestion(p, slot, d) {
    const L = Adaptive.LADDER[slot.rung];
    const offset = L.offset + (L.diff - 2);
    const used = new Set(d.items.map(i => i.qid)), usedSk = new Set(d.items.filter(i => i.module === slot.module).map(i => i.skill));
    let pool = Engine.poolFor(slot.module, p.level, offset, null, p, L.diff).filter(q => !q.game && !used.has(q.id));
    if (!pool.length) pool = (Content.questionsFor(slot.module, p) || []).filter(q => !q.game && !used.has(q.id));
    if (!pool.length) return null;
    const fresh = pool.filter(q => !usedSk.has(q.skill));
    const q = U.pick(fresh.length ? fresh : pool);
    return Engine.prepareQ(q, p.level, offset, L.diff);
  }

  /** Degrau final do módulo a partir das 2 respostas. */
  function moduleRung(r0, a, b) {
    if (a && b) return Adaptive.clamp(r0 + 2);
    if (a && !b) return Adaptive.clamp(r0 + 1);
    if (!a && b) return Adaptive.clamp(r0 - 1);
    return Adaptive.clamp(r0 - 2);
  }
  const bandOf = (r, ref) => r >= ref + 1 ? 'forte' : r >= ref - 1 ? 'desenvolvimento' : 'apoio';

  /** Fecha a avaliação: calcula o resultado, define os pontos de partida e guarda no histórico. */
  function complete(p) {
    const d = draftOf(p); if (!d) return null;
    const ref = Adaptive.ageRung(p);
    const mods = {};
    d.mods.forEach(m => {
      const its = d.items.filter(i => i.module === m);
      if (!its.length) return;
      const r = its.length >= 2 ? moduleRung(d.r0[m], its[0].right, its[1].right) : Adaptive.clamp(its[0].right ? d.r0[m] + 1 : d.r0[m] - 1);
      mods[m] = { r0: d.r0[m], rung: r, right: its.filter(i => i.right).length, total: its.length, band: bandOf(r, ref) };
    });
    const res = { id: d.id, kind: d.kind, start: d.start, end: Date.now(), ageRung: ref, items: d.items, modules: mods,
      right: d.items.filter(i => i.right).length, total: d.items.length };
    p.assessments = history(p).concat(res);
    Object.entries(mods).forEach(([m, x]) => Adaptive.setStart(p, +m, x.rung, KIND[d.kind]));
    if (Adaptive.seedSkills) Adaptive.seedSkills(p, d.items, KIND[d.kind]);   // ponto de partida de cada habilidade (1 a 5)
    delete p.assessDraft;
    return res;
  }

  /** Habilidades sugeridas como metas (as que não saíram na avaliação, dos módulos com mais necessidade). */
  function suggestions(p, res) {
    if (!res) return [];
    const have = new Set((p.goals || []).map(g => g.skill));
    const order = { apoio: 0, desenvolvimento: 1, forte: 2 };
    const wrong = res.items.filter(i => !i.right && !have.has(i.skill));
    const seen = new Set();
    return wrong.sort((a, b) => (order[(res.modules[a.module] || {}).band] - order[(res.modules[b.module] || {}).band]) || (a.rung - b.rung))
      .filter(i => !seen.has(i.skill) && seen.add(i.skill)).slice(0, 3);
  }

  const modTitle = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.title : String(id); };
  const modIcon = id => { const m = Content.modInfo ? Content.modInfo(id) : Content.MODULES.find(x => x.id === id); return m ? m.icon : ''; };

  /* =========================================================
     Tela do jogo (para a criança)
     ========================================================= */
  function screen(root, params = {}) {
    const p = App.profile;
    if (!p) return App.go('profiles');
    let d = draftOf(p);
    if (!d || params.restart) d = newDraft(p, params.kind || (history(p).length ? 'reavaliacao' : 'inicial'));
    const total = d.mods.length * PER_MODULE;
    const isTeen = p.level === 4;
    const save = async () => { try { await DB.profiles.save(p); } catch (err) { console.error(err); } };

    const intro = () => {
      root.innerHTML = `<section class="screen activity"><div class="card intro-card" style="text-align:center;max-width:640px;margin:0 auto">
        <div style="font-size:56px" aria-hidden="true">🧭</div>
        <h2 class="screen-title">${d.items.length ? 'Vamos continuar a descoberta?' : 'Brincadeira de descoberta'}</h2>
        <p>${isTeen ? 'Algumas perguntas rápidas para o jogo conhecer você e ajustar os desafios ao seu ritmo.' : 'Vamos responder algumas perguntas para o jogo conhecer você!'}</p>
        <p class="muted">Não tem certo nem errado. Responda do seu jeito. ${d.items.length ? `Faltam ${total - d.items.length} perguntas.` : `São ${total} perguntas rápidas e dá para fazer em duas vezes.`}</p>
        <button class="btn accent big" id="go">${Icons.get('play')} ${d.items.length ? 'Continuar' : 'Começar'}</button>
        <p class="small muted" style="margin-top:12px">Para o adulto: nesta etapa o jogo não dá dicas nem mostra se a resposta foi a esperada. O resultado aparece na área dos responsáveis, aba 🧭 Avaliação.</p>
      </div></section>`;
      U.$('#go', root).onclick = () => { Audio.sfx('tap'); ask(); };
      Narrator.say([d.items.length ? 'Vamos continuar a descoberta.' : 'Vamos responder algumas perguntas para o jogo conhecer você. Não tem certo nem errado.']);
    };

    const pause = () => {
      root.innerHTML = `<section class="screen activity"><div class="card" style="text-align:center;max-width:560px;margin:0 auto">
        <div style="font-size:52px" aria-hidden="true">⭐</div><h2 class="screen-title">Metade feita!</h2>
        <p>Você já respondeu ${d.items.length} de ${total}. Quer continuar agora ou depois?</p>
        <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap"><button class="btn accent" id="cont">Continuar agora</button><button class="btn secondary" id="later">Continuar depois</button></div></div></section>`;
      U.$('#cont', root).onclick = () => ask(true);
      U.$('#later', root).onclick = () => App.go('menu', {}, { reset: true });
      Narrator.say(['Metade feita! Quer continuar agora ou depois?']);
    };

    const done = async () => {
      const res = complete(p);
      p.stars = (p.stars || 0) + 3;
      await save();
      if (typeof Mastery !== 'undefined') Mastery.refresh(p);
      App.updateTopbar();
      root.innerHTML = `<section class="screen reward card" style="max-width:600px;margin:0 auto;text-align:center">
        <div style="font-size:60px" aria-hidden="true">🎉</div><h2 class="screen-title">Descoberta concluída!</h2>
        <p>Que bom que você respondeu! Agora o jogo vai preparar desafios do seu jeito.</p>
        <p class="note">${Icons.get('star')} Você ganhou 3 estrelas.</p>
        <button class="btn accent big" id="home">${params.then ? 'Continuar ➜' : 'Voltar ao início'}</button></section>`;
      if (typeof FX !== 'undefined') try { FX.confetti(); } catch (err) { }
      U.$('#home', root).onclick = () => params.then ? App.go(params.then, params.thenParams || {}, { replace: true }) : App.go('menu', {}, { reset: true });
      Narrator.say(['Descoberta concluída! Você ganhou três estrelas.']);
      return res;
    };

    function ask(skipPause) {
      const slot = nextSlot(d);
      if (!slot) return done();
      if (!skipPause && d.items.length === Math.floor(total / 2) && !d.pausedOnce) { d.pausedOnce = true; save(); return pause(); }
      const q = pickQuestion(p, slot, d);
      if (!q) { d.items.push({ module: slot.module, step: slot.step, rung: slot.rung, qid: null, skill: '', right: false, skipped: true }); return ask(true); }
      const placeObj = Content.place(q.place || q.scene);
      const chars = (q.visual && q.visual.chars) || [];
      const t0 = Date.now();
      root.innerHTML = `<section class="screen activity">
        ${ActKit.head('Descoberta', { index: d.items.length, total })}
        ${ActKit.body(q.kind === 'emotion-pick' ? '' : `<div class="scene">${Scenery.svg(placeObj ? placeObj.id : 'estudio', slot.module, { text: q.prompt, setting: q.setting })}
          ${q.visual && q.visual.char ? `<div class="scene-chars"><div class="char main">${Char3D.html(q.visual.char, q.visual.emo, { controls: true })}</div></div>` : ''}
          ${chars.length ? `<div class="scene-chars">${chars.map((c, i) => `<div class="char ${chars.length > 2 ? 'sm' : ''}">${Char3D.html(c.npc, q.kind === 'emotion-situation' ? q.emotion : (c.expr || 'neutro'), { sound: i === 0, mystery: q.kind === 'emotion-situation' })}</div>`).join('')}</div>` : ''}
          ${q.visual && q.visual.props ? `<div class="props" aria-hidden="true">${q.visual.props}</div>` : ''}</div>`, `
          ${ActKit.prompt(q.prompt)}
          ${ActKit.options('', { id: 'opts', cls: q.faceOptions ? 'faces' : q.options.length === 2 ? 'two' : '' })}
          <div id="fb"></div>`)}
      </section>`;
      const opts = U.$('#opts', root);
      q.options.forEach((o, i) => {
        const icon = o.char ? Char3D.html(o.char, o.emotionId, { sound: false, label: o.text })
          : o.headEmo ? Char3D.html(q.optChar || 'guia', o.headEmo, { mode: 'head', static: true, sound: false, label: o.text }) : e(o.icon || '');
        const b = U.el(ActKit.option({ cls: o.char ? 'face-opt' : '', data: { i }, iconHtml: icon, text: o.text, imgText: o.imgText, imgGenero: q.charFemale == null ? null : (q.charFemale ? 'f' : 'm') }));
        b.onclick = () => choose(i, b);
        opts.appendChild(b);
      });
      const optText = q.options.map(o => o.text).join('. ');
      U.$('.speak', root).onclick = () => Narrator.say([q.prompt, optText + '.'], { force: true });
      Audio.setLast(q.prompt + ' ' + optText + '.');
      Narrator.say([q.prompt, p.level <= 2 && q.kind !== 'emotion-pick' ? 'As opções são: ' + optText + '.' : '']);

      async function choose(i, btn) {
        const opt = q.options[i];
        U.$$('.option', opts).forEach(b => { b.disabled = true; if (b !== btn) b.classList.add('dim'); });
        btn.classList.add('chosen-neutral');
        Audio.sfx('select');
        const right = !!opt.expected;
        d.items.push({ module: slot.module, step: slot.step, rung: slot.rung, qid: q.id, skill: q.skill, right, ms: Date.now() - t0 });
        try {
          await DB.attempts.add({ profileId: p.id, module: slot.module, activityId: 'avaliacao', questionId: q.id, skill: q.skill, prompt: q.prompt, choice: opt.record || opt.text,
            expected: right, attempt: 1, firstTry: true, durationMs: Date.now() - t0, ts: Date.now(), type: 'question', level: p.level, hint: 0, rung: slot.rung, assessment: d.kind, area: Adaptive.areaOf(q, slot.module), skillLevel: Adaptive.rungToLevel(slot.rung) });
        } catch (err) { console.error(err); }
        await save();
        const msg = U.pick(['Valeu! Vamos para a próxima.', 'Anotado! Próxima pergunta.', 'Muito bem por responder!', 'Legal! Vamos continuar.']);
        U.$('#fb', root).innerHTML = `<div class="feedback neutral" role="status" style="background:#eef3ff;border-color:#c9d6ff"><div class="f-icon">${Icons.get('star')}</div><div><div class="f-title">${e(msg)}</div>
          <div class="f-actions"><button class="btn" id="next">Continuar ${Icons.get('arrow')}</button></div></div></div>`;
        Narrator.say([msg]);
        U.$('#next', root).onclick = () => { Audio.sfx('tap'); ask(); };
        U.$('#next', root).focus();
      }
    }

    save();
    // logo depois do cadastro: vai direto para a primeira pergunta (sem tela de escolha)
    if (params.auto && !d.items.length) { Narrator.say(['Vamos brincar de descoberta! Não tem certo nem errado.']); ask(true); }
    else intro();
  }

  /* =========================================================
     Área dos responsáveis
     ========================================================= */
  async function parentTab(body, p, root, ctx) {
    const hist = history(p), cur = last(p), first = hist[0] || null, d = draftOf(p);
    const ref = Adaptive.ageRung(p);
    const auto = Adaptive.isAuto(p);
    const sug = suggestions(p, cur);
    const rows = cur ? Object.entries(cur.modules).map(([m, x]) => ({ m: +m, ...x })) : [];
    const cmp = first && cur && first !== cur;
    body.innerHTML = `
      <div class="card"><h3>🧭 Avaliação inicial e reavaliação</h3>
        <p class="small muted">Uma "brincadeira de descoberta" com 2 perguntas por módulo (cerca de ${modules(p).length * PER_MODULE} no total), sem dicas e sem mostrar se a resposta foi a esperada. Se a criança acerta, a próxima pergunta do módulo é mais difícil; se não, é mais fácil. O resultado define o ponto de partida de cada módulo, e depois disso o jogo continua se ajustando sozinho a cada rodada.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${d ? `<button class="btn success" id="acont">▶️ Continuar ${KIND[d.kind].toLowerCase()} (${d.items.length} de ${d.mods.length * PER_MODULE})</button><button class="btn secondary small" id="arestart">Recomeçar</button>`
            : `<button class="btn success" id="anew">${hist.length ? '🔁 Fazer reavaliação' : '▶️ Fazer avaliação inicial'}</button>`}
        </div>
        <p class="small muted" style="margin-top:8px">O botão abre a descoberta no jogo de ${e(p.name)}. Sugestão: faça a reavaliação a cada 2 ou 3 meses.</p></div>
      ${cur ? `
      <div class="kpis" style="margin-top:16px">
        <div class="kpi"><div class="v">${U.fmtDate(cur.end)}</div><div class="l">${KIND[cur.kind]}</div></div>
        <div class="kpi"><div class="v">${cur.right}/${cur.total}</div><div class="l">Respostas esperadas</div></div>
        <div class="kpi"><div class="v">${rows.filter(r => r.band === 'forte').length}</div><div class="l">Pontos fortes</div></div>
        <div class="kpi"><div class="v">${rows.filter(r => r.band === 'apoio').length}</div><div class="l">Precisam de mais apoio</div></div></div>
      <div class="card" style="margin-top:16px"><h3>Resultado por módulo</h3>
        <p class="small muted">Comparado com o esperado para a idade (${e(Adaptive.label(ref))}). O "nível agora" é onde a adaptação automática está hoje.</p>
        <div class="table-wrap"><table class="data"><tr><th>Módulo</th><th>Respostas</th><th>Resultado</th><th>Ponto de partida</th>${cmp ? '<th>1ª avaliação</th>' : ''}<th>Nível agora</th></tr>
        ${rows.map(r => `<tr><td>${modIcon(r.m)} ${e(modTitle(r.m))}</td><td>${r.right} de ${r.total}</td><td><span class="pill ${BAND_PILL[r.band]}">${BAND[r.band]}</span></td><td>${e(Adaptive.label(r.rung))}</td>${cmp ? `<td>${first.modules[r.m] ? e(Adaptive.label(first.modules[r.m].rung)) : '—'}</td>` : ''}<td>${e(Adaptive.levelName(p, r.m))}</td></tr>`).join('')}
        </table></div></div>
      <div class="card" style="margin-top:16px"><h3>Respostas de cada pergunta</h3>
        <div class="table-wrap"><table class="data"><tr><th>Módulo</th><th>Habilidade</th><th>Nível da pergunta</th><th>Resposta</th></tr>
        ${cur.items.filter(i => !i.skipped).map(i => `<tr><td>${e(modTitle(i.module))}</td><td>${e(i.skill)}</td><td>${e(Adaptive.label(i.rung))}</td><td>${i.right ? '<span class="pill ok">Esperada</span>' : '<span class="pill warn">Outra resposta</span>'}</td></tr>`).join('')}
        </table></div></div>
      <div class="card" style="margin-top:16px"><h3>📋 Sugestões de metas (PEI/PTI)</h3>
        ${sug.length ? `<p class="small muted">Habilidades em que a resposta esperada não apareceu, começando pelos módulos que precisam de mais apoio. Toque para criar a meta com o critério padrão (80% em 3 dias); depois você pode editar na aba 📋 Metas PEI.</p>
          <ul class="list-clean">${sug.map((s, k) => `<li style="margin-bottom:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:180px"><b>${e(s.skill)}</b> <span class="small muted">· ${e(modTitle(s.module))}</span></span><button class="btn secondary small" data-sg="${k}">➕ Criar meta</button></li>`).join('')}</ul>`
          : '<p class="muted">Sem sugestões novas: as habilidades avaliadas já apareceram ou já têm meta.</p>'}</div>
      ${hist.length > 1 ? `<div class="card" style="margin-top:16px"><h3>Histórico</h3><table class="data"><tr><th>Data</th><th>Tipo</th><th>Respostas esperadas</th></tr>${hist.slice().reverse().map(h => `<tr><td>${U.fmtDate(h.end)}</td><td>${KIND[h.kind]}</td><td>${h.right} de ${h.total}</td></tr>`).join('')}</table></div>` : ''}`
      : '<div class="card" style="margin-top:16px"><p class="muted">Ainda não há avaliação concluída para este jogador.</p></div>'}
      <p class="small muted" style="margin-top:12px">${auto ? '✨ Adaptação automática ligada.' : '⚠️ Adaptação automática desligada: o resultado fica registrado, mas o nível segue o que foi escolhido manualmente (aba 👤 Perfil e ajustes).'} Esta é uma sondagem pedagógica do uso do jogo e não substitui avaliação profissional.</p>`;

    const play = async (restart, kind) => {
      if (restart) { newDraft(p, kind || (history(p).length ? 'reavaliacao' : 'inicial')); await DB.profiles.save(p); }
      if (!App.profile || App.profile.id !== p.id) await App.setProfile(p);
      else Object.assign(App.profile, { assessDraft: p.assessDraft });
      App.go('assess', {});
    };
    const bn = U.$('#anew', body); if (bn) bn.onclick = () => play(true);
    const bc = U.$('#acont', body); if (bc) bc.onclick = () => play(false);
    const br = U.$('#arestart', body); if (br) br.onclick = async () => { if (await U.confirm('Recomeçar', 'Recomeçar a descoberta do início? As respostas já dadas continuam no histórico.', 'Recomeçar')) play(true, d.kind); };
    U.$$('[data-sg]', body).forEach(b => b.onclick = async () => {
      const s = sug[+b.dataset.sg]; if (!s) return;
      const D = Goals.DEFAULTS;
      const g = { id: Goals.newId(), skill: s.skill, title: '', rate: D.rate, days: D.days, minQ: D.minQ, start: Date.now(), deadline: Date.now() + D.weeks * 7 * 864e5, notes: `Sugerida pela ${KIND[cur.kind].toLowerCase()} de ${U.fmtDate(cur.end)}.`, module: s.module, createdAt: Date.now(), updatedAt: Date.now() };
      p.goals = Goals.list(p).concat(g);
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) App.profile.goals = p.goals;
      Goals.refresh(p);
      U.toast('Meta criada. Veja na aba 📋 Metas PEI.', 'ok');
      if (ctx && ctx.redraw) ctx.redraw();
    });
  }

  /* ---- Relatórios ---- */
  function reportSection(p, n) {
    const cur = last(p); if (!cur) return '';
    const first = history(p)[0], cmp = first !== cur;
    return `<h2>${n}. Avaliação (${e(KIND[cur.kind].toLowerCase())} de ${U.fmtDate(cur.end)})</h2>
      <p>Sondagem com ${cur.total} perguntas, sem dicas. Respostas esperadas: ${cur.right} de ${cur.total}. Referência para a idade: ${e(Adaptive.label(cur.ageRung))}.</p>
      <table><tr><th>Módulo</th><th>Respostas</th><th>Resultado</th><th>Ponto de partida</th>${cmp ? '<th>1ª avaliação</th>' : ''}<th>Nível agora</th></tr>
      ${Object.entries(cur.modules).map(([m, x]) => `<tr><td>${e(modTitle(+m))}</td><td>${x.right} de ${x.total}</td><td>${BAND[x.band]}</td><td>${e(Adaptive.label(x.rung))}</td>${cmp ? `<td>${first.modules[m] ? e(Adaptive.label(first.modules[m].rung)) : '—'}</td>` : ''}<td>${e(Adaptive.levelName(p, +m))}</td></tr>`).join('')}</table>`;
  }
  function sheet(p) {
    const hist = history(p); if (!hist.length) return null;
    const rows = [['Data', 'Tipo', 'Módulo', 'Respostas esperadas', 'Perguntas', 'Resultado', 'Ponto de partida', 'Nível agora']];
    hist.forEach(h => Object.entries(h.modules).forEach(([m, x]) => rows.push([new Date(h.end), KIND[h.kind], modTitle(+m), x.right, x.total, BAND[x.band], Adaptive.label(x.rung), Adaptive.levelName(p, +m)])));
    return { name: 'Avaliações', widths: [16, 18, 30, 12, 10, 22, 30, 30], rows };
  }

  return { screen, parentTab, modules, newDraft, nextSlot, moduleRung, complete, suggestions, reportSection, sheet, history, last, draftOf, KIND, BAND };
})();

;
/* ===== js/atividades/mystories.js ===== */
/* =========================================================
   mystories.js — CRIADOR DE HISTÓRIAS COM FOTOS
   Tipos (o que ainda não existia no jogo: histórias montadas pela
   família/terapeuta ou pela própria criança, com fotos reais):
   • História social          • Antecipação / roteiro visual (TEACCH)
   • Regulação emocional e resolução de problemas
   • Narrativa interativa com escolhas
   Privacidade:
   • Fotos e áudios ficam só neste aparelho, num banco separado
     ('dh-historias'), fora do backup comum. Nada vai para servidor.
   • As fotos são reduzidas e regravadas (sai GPS, data e modelo).
   • Foto só com consentimento do responsável, registrado com data.
   • Backup das histórias só quando o adulto escolher, com aviso.
   ========================================================= */
'use strict';

const MyStories = (() => {
  const e = U.esc;
  const DBNAME = 'dh-historias' + (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.dbSuffix ? window.CONEXOES_ENV.dbSuffix : '');
  let dbp = null;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- Banco separado (fora do backup comum) ---------- */
  const mem = {};
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(res => {
      try {
        const r = indexedDB.open(DBNAME, 1);
        r.onupgradeneeded = () => { const s = r.result.createObjectStore('stories', { keyPath: 'id' }); s.createIndex('profileId', 'profileId'); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (err) { res(null); }
    });
    return dbp;
  }
  const wrap = q => new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  async function store(mode) { const d = await db(); return d ? d.transaction('stories', mode).objectStore('stories') : null; }
  async function all(pid) {
    const s = await store('readonly');
    const list = s ? await wrap(s.index('profileId').getAll(pid)) : Object.values(mem).filter(x => x.profileId === pid);
    return list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }
  async function everything() { const s = await store('readonly'); return s ? wrap(s.getAll()) : Object.values(mem); }
  async function get(id) { const s = await store('readonly'); return s ? wrap(s.get(id)) : mem[id]; }
  async function put(st) { st.updatedAt = Date.now(); const s = await store('readwrite'); if (s) await wrap(s.put(st)); else mem[st.id] = st; return st; }
  async function del(id) { const s = await store('readwrite'); if (s) await wrap(s.delete(id)); else delete mem[id]; }
  async function removeProfile(pid) { for (const st of await all(pid)) await del(st.id); try { await DB.settings.set('photoConsent:' + pid, null); } catch (err) { } }

  /* ---------- Consentimento ---------- */
  const consent = async pid => { try { return await DB.settings.get('photoConsent:' + pid, null); } catch (err) { return null; } };
  async function askConsent(p) {
    const body = U.el(`<div>
      <p>Para usar fotos nas histórias de <b>${e(p.name)}</b>, confirme:</p>
      <ul class="small">
        <li>As fotos ficam guardadas <b>somente neste aparelho</b>. Não são enviadas para servidores, nuvem ou inteligência artificial.</li>
        <li>As fotos são reduzidas e as informações escondidas do arquivo (localização, data, modelo do celular) são apagadas.</li>
        <li>O uso é só para o acompanhamento e as atividades do jogador.</li>
        <li>Prefira fotos de lugares e objetos. Fotos de outras pessoas (professora, colegas, familiares) só com a autorização delas.</li>
        <li>O backup das histórias com fotos só é feito se você escolher. Você pode retirar este consentimento quando quiser e apagar as fotos.</li>
      </ul>
      <div class="field"><label for="cby">Nome de quem autoriza (responsável legal ou profissional com autorização da família)</label><input id="cby" maxlength="80"></div>
      <label class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="cok" style="margin-top:3px"> Sou responsável legal pela criança ou tenho a autorização dela para usar as imagens desta forma.</label></div>`);
    const r = await U.modal({ title: 'Autorização para usar fotos', body, buttons: [{ label: 'Agora não', value: null, cls: 'secondary' }, {
      label: 'Autorizar', cls: 'success',
      validate: b => { if (!U.$('#cby', b).value.trim()) { U.toast('Escreva o nome de quem autoriza.', 'err'); return false; } if (!U.$('#cok', b).checked) { U.toast('Marque a confirmação.', 'err'); return false; } return true; },
      value: b => U.$('#cby', b).value.trim() }] });
    if (!r) return null;
    const c = { ts: Date.now(), by: r, version: 1 };
    await DB.settings.set('photoConsent:' + p.id, c);
    return c;
  }

  /* ---------- Fotos e voz ---------- */
  /** Reduz e regrava a foto em JPEG (o canvas descarta EXIF: GPS, data, aparelho). */
  function photoFrom(file, max = 1024) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('tipo'));
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); resolve(cv.toDataURL('image/jpeg', 0.8));
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
      im.src = url;
    });
  }
  const pickFile = () => new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => res(inp.files && inp.files[0]); inp.click();
  });
  const recSupported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined');
  async function recordVoice(maxMs = 20000) {
    if (!recSupported()) { U.toast('Este navegador não permite gravar áudio.', 'err'); return null; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (err) { U.toast('O microfone não foi liberado.', 'err'); return null; }
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    const type = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
    const chunks = []; rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    const done = new Promise(r => { rec.onstop = r; });
    const body = U.el(`<div style="text-align:center"><p style="font-size:40px;margin:0">🎙️</p><p>Gravando… fale a frase da página.</p><p class="small muted" id="rt">0 s de ${maxMs / 1000} s</p></div>`);
    rec.start(); const t0 = Date.now();
    const tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); const el = U.$('#rt', body); if (el) el.textContent = `${s} s de ${maxMs / 1000} s`; if (Date.now() - t0 >= maxMs && rec.state === 'recording') rec.stop(); }, 250);
    const modalP = U.modal({ title: 'Gravar voz', body, buttons: [{ label: 'Cancelar', value: false, cls: 'secondary' }, { label: 'Parar e salvar', value: true, cls: 'success' }] });
    const ok = await Promise.race([modalP, done.then(() => true)]);
    if (rec.state === 'recording') rec.stop();
    await done; clearInterval(tick); stream.getTracks().forEach(t => t.stop());
    const mr = document.querySelector('.modal-backdrop:last-child'); if (mr && mr.contains(body)) mr.remove();
    if (!ok) return null;
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
    if (blob.size < 800) { U.toast('A gravação ficou vazia. Tente de novo.', 'err'); return null; }
    return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  }
  let playing = null;
  function playPage(pg) {
    try { if (playing) { playing.pause(); playing = null; } } catch (err) { }
    Audio.stopSpeech && Audio.stopSpeech();
    if (pg.audio) { try { playing = new window.Audio(pg.audio); playing.play().catch(() => Audio.speak(pageSpeech(pg), true)); return; } catch (err) { } }
    Audio.speak(pageSpeech(pg), true);
  }

  /* ---------- Tipos, estratégias e modelos ---------- */
  const TYPES = {
    social: { name: 'História social', icon: '📘', desc: 'Explica uma situação, o que as pessoas sentem e o que eu posso fazer.' },
    antecipacao: { name: 'Antecipação / roteiro visual', icon: '🗓️', desc: 'Mostra passo a passo o que vai acontecer: primeiro, depois, por último.' },
    regulacao: { name: 'Regulação emocional e resolução de problemas', icon: '🌈', desc: 'O que acontece, o que eu sinto e o que posso fazer para me acalmar e resolver.' },
    interativa: { name: 'Narrativa interativa com escolhas', icon: '🔀', desc: 'A história para numa pergunta e a criança escolhe o que fazer.' }
  };
  const STRATS = [['respirar', 'Respirar fundo devagar', '🌬️'], ['contar', 'Contar até 10', '🔢'], ['ajuda', 'Pedir ajuda a um adulto', '🙋'], ['apertar', 'Apertar uma almofada', '🧸'], ['calma', 'Ir ao cantinho calmo', '🍃'],
    ['fones', 'Usar fones de ouvido', '🎧'], ['agua', 'Beber água', '💧'], ['desenhar', 'Desenhar ou rabiscar', '✏️'], ['abraco', 'Pedir um abraço', '🤗'], ['falar', 'Dizer como me sinto', '🗣️'], ['pausa', 'Pedir uma pausa', '✋'], ['mover', 'Mexer o corpo / pular', '🤸']];
  const T = (text, emoji, extra) => Object.assign({ kind: 'texto', text, emoji: emoji || '' }, extra || {});
  const S = (text, emoji) => ({ kind: 'passo', text, emoji: emoji || '' });
  const TEMPLATES = {
    social: [
      { title: 'Ir ao dentista', pages: [T('Às vezes eu vou ao dentista para cuidar dos meus dentes.', '🦷'), T('A sala tem uma cadeira grande que deita e uma luz forte.', '💺'), T('O dentista usa luvas e máscara. Ele pode usar um espelhinho e uma escova que faz barulho.', '🪥'), T('Muitas crianças sentem um pouco de medo no dentista. Tudo bem sentir isso.', '😟'), T('Eu posso segurar um brinquedo, respirar devagar e levantar a mão se precisar de uma pausa.', '✋'), T('Quando termina, meus dentes ficam limpos e eu posso ficar {orgulhoso|orgulhosa} de mim.', '⭐')] },
      { title: 'Cortar o cabelo', pages: [T('Quando meu cabelo fica grande, eu vou cortar o cabelo.', '💇'), T('A pessoa coloca uma capa em mim para os cabelinhos não caírem na roupa.', '🧥'), T('A tesoura faz "tec, tec" e a máquina pode fazer um barulho de zumbido.', '✂️'), T('Os cabelinhos podem fazer cócegas. Eu posso pedir para limpar.', '🪶'), T('Eu posso ficar {sentado|sentada}, olhar meu brinquedo ou ouvir uma música.', '🎵'), T('Quando acaba, eu me olho no espelho com meu cabelo novo.', '🪞')] },
      { title: 'Tomar vacina', pages: [T('Às vezes eu preciso tomar vacina para proteger meu corpo.', '💉'), T('A enfermeira limpa um pedacinho do meu braço. Fica geladinho.', '🧴'), T('A picada é rápida e pode doer um pouquinho.', '🩹'), T('Eu posso apertar a mão de quem está comigo e contar até 3.', '🤝'), T('Depois, eu ganho um curativo e o adulto fica orgulhoso de mim.', '⭐')] },
      { title: 'Barulhos fortes em casa', pages: [T('Em casa, alguns aparelhos fazem barulho forte, como o liquidificador, o secador e o aspirador.', '🔊'), T('O barulho pode incomodar meus ouvidos.', '👂'), T('O barulho não machuca e termina logo.', '⏱️'), T('Eu posso pedir para avisarem antes, usar fones ou ir para outro cômodo.', '🎧'), T('Quando o aparelho desliga, a casa fica calma de novo.', '🏠')] }
    ],
    antecipacao: [
      { title: 'Viagem de carro', pages: [S('Primeiro, eu arrumo minha mochila com brinquedos e lanche.', '🎒'), S('Depois, eu entro no carro e coloco o cinto.', '🚗'), S('A viagem demora. Eu posso ouvir música, olhar a janela ou brincar.', '🎵'), S('Podemos parar para ir ao banheiro e comer.', '🚻'), S('Por último, chegamos ao lugar da viagem.', '🏁')] },
      { title: 'Passeio da escola', pages: [S('Hoje o dia na escola vai ser diferente: tem passeio!', '🚌'), S('Primeiro, eu chego na escola e encontro minha turma.', '🏫'), S('Depois, entramos no ônibus com a professora.', '🚌'), S('No passeio, eu fico perto do grupo e da professora.', '🧑‍🏫'), S('Por último, voltamos para a escola e alguém vem me buscar.', '🏠')] },
      { title: 'Consulta médica', pages: [S('Primeiro, eu chego e espero na sala de espera.', '🪑'), S('Depois, chamam meu nome e eu entro na sala.', '🚪'), S('O médico pode medir minha altura, meu peso e escutar meu coração.', '🩺'), S('Eu posso fazer perguntas e dizer se alguma coisa dói.', '🗣️'), S('Por último, a consulta acaba e eu volto para casa.', '🏠')] },
      { title: 'Dormir fora de casa', pages: [S('Hoje eu vou dormir em outra casa.', '🌙'), S('Primeiro, eu levo meu pijama, minha escova e meu objeto preferido.', '🧸'), S('Depois do jantar, eu tomo banho e escovo os dentes.', '🪥'), S('A cama e o quarto vão ser diferentes. Tudo bem estranhar.', '🛏️'), S('Por último, eu durmo e amanhã volto para casa.', '☀️')] }
    ],
    regulacao: [
      { title: 'Quando eu perco no jogo', pages: [T('Às vezes eu perco no jogo.', '🎲'), { kind: 'emocao', text: 'Eu posso sentir raiva ou tristeza.', emotion: 'raiva', emoji: '' }, T('Meu corpo pode ficar quente e minhas mãos podem apertar.', '🔥'), { kind: 'estrategias', text: 'Eu posso escolher o que fazer para me acalmar:', strategies: ['respirar', 'contar', 'apertar', 'falar'], emoji: '' }, T('Perder faz parte. Na próxima rodada eu posso tentar de novo.', '🔁'), T('Quando eu me acalmo, a brincadeira continua legal.', '😊')] },
      { title: 'Quando o barulho incomoda', pages: [T('Às vezes tem muito barulho perto de mim.', '🔊'), { kind: 'emocao', text: 'Eu posso sentir medo ou ficar {nervoso|nervosa}.', emotion: 'medo', emoji: '' }, { kind: 'estrategias', text: 'Eu posso:', strategies: ['fones', 'pausa', 'calma', 'ajuda'], emoji: '' }, T('Quando o barulho diminui, eu me sinto melhor.', '😌')] },
      { title: 'Quando algo quebra', pages: [T('Às vezes um brinquedo ou objeto quebra.', '💔'), { kind: 'emocao', text: 'Eu posso sentir tristeza ou raiva.', emotion: 'tristeza', emoji: '' }, { kind: 'estrategias', text: 'Primeiro eu me acalmo:', strategies: ['respirar', 'abraco', 'falar'], emoji: '' }, T('Depois eu posso pedir ajuda para consertar ou guardar com cuidado.', '🛠️'), T('Nem tudo dá para consertar, e tudo bem ficar triste um pouquinho.', '🫶')] }
    ],
    interativa: [
      { title: 'Um colega pegou meu brinquedo', pages: [T('Eu estava brincando com meu carrinho.', '🚗'), T('Um colega chegou e pegou o carrinho da minha mão.', '✋'),
        { kind: 'escolha', text: 'O que eu posso fazer?', emoji: '', options: [{ t: 'Dizer: "Eu estava brincando. Pode devolver?"', i: '🗣️', good: true, out: 'O colega devolveu e disse que queria brincar também.' }, { t: 'Puxar o carrinho com força', i: '💥', good: false, out: 'O carrinho caiu e os dois ficaram chateados.' }, { t: 'Pedir ajuda a um adulto', i: '🙋', good: true, out: 'O adulto ajudou vocês a combinarem a vez de cada um.' }] },
        T('Combinar a vez ajuda todo mundo a brincar.', '🤝')] },
      { title: 'A fila do lanche', pages: [T('Na hora do lanche, tem uma fila.', '🍎'), T('Eu estou com muita fome.', '😋'),
        { kind: 'escolha', text: 'O que eu faço?', emoji: '', options: [{ t: 'Esperar no fim da fila', i: '🧍', good: true, out: 'Logo chegou a minha vez e eu peguei meu lanche.' }, { t: 'Passar na frente de todos', i: '🏃', good: false, out: 'Os colegas reclamaram e a professora pediu para eu voltar.' }, { t: 'Dizer à professora que estou com muita fome', i: '🗣️', good: true, out: 'A professora explicou que falta pouco e me ajudou a esperar.' }] }] }
    ]
  };

  const pageSpeech = pg => {
    if (pg.kind === 'emocao') { const em = Content.emo(pg.emotion); return [pg.text, em ? em.label + '.' : ''].join(' '); }
    if (pg.kind === 'estrategias') return [pg.text, ...(pg.strategies || []).map(id => (STRATS.find(s => s[0] === id) || [])[1]).filter(Boolean)].join(' ');
    if (pg.kind === 'escolha') return [pg.text, ...(pg.options || []).map(o => o.t)].join(' ');
    return pg.text || '';
  };
  const blank = (type, by, pid) => ({ id: 's' + uid(), profileId: pid, type, title: '', pages: [], createdBy: by, createdAt: Date.now(), reads: 0 });
  const fromTemplate = (type, tpl, by, pid) => Object.assign(blank(type, by, pid), { title: tpl.title, pages: JSON.parse(JSON.stringify(tpl.pages)).map(p => Object.assign({ id: 'p' + uid(), photo: null, audio: null }, p)) });
  const EMOS = () => Content.EMOTIONS.filter(x => Char3D.has(x.id));

  /* =========================================================
     Editor (adulto e criança)
     ========================================================= */
  async function editor(container, p, st, opts = {}) {
    const child = opts.mode === 'child';
    const hasConsent = !!(await consent(p.id));
    const ty = TYPES[st.type];
    const addKinds = st.type === 'regulacao' ? [['texto', '➕ Página'], ['emocao', '😊 Emoção'], ['estrategias', '🧰 Estratégias']]
      : st.type === 'interativa' ? [['texto', '➕ Página'], ['escolha', '🔀 Pergunta de escolha']]
      : st.type === 'antecipacao' ? [['passo', '➕ Passo']] : [['texto', '➕ Página']];
    const thumb = pg => pg.photo ? `<img src="${pg.photo}" alt="Foto da página" style="width:100%;max-height:180px;object-fit:cover;border-radius:12px">` : `<div style="font-size:54px;text-align:center;padding:8px;background:var(--border);border-radius:12px">${e(pg.emoji || (pg.kind === 'emocao' ? (Content.emo(pg.emotion) || {}).emoji || '🙂' : '🖼️'))}</div>`;
    const kindExtra = (pg, i) => {
      if (pg.kind === 'emocao') return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${EMOS().map(em => `<button class="pill ${pg.emotion === em.id ? 'ok' : ''}" data-emo="${em.id}" data-i="${i}" style="cursor:pointer">${em.emoji} ${e(em.label)}</button>`).join('')}</div>`;
      if (pg.kind === 'estrategias') return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${STRATS.map(s => `<button class="pill ${(pg.strategies || []).includes(s[0]) ? 'ok' : ''}" data-st="${s[0]}" data-i="${i}" style="cursor:pointer">${s[2]} ${e(s[1])}</button>`).join('')}</div>`;
      if (pg.kind === 'escolha') return `<div style="margin-top:6px">${(pg.options || []).map((o, k) => `<div class="card" style="padding:10px;margin:6px 0">
          <div class="row" style="gap:6px"><input data-oe="${k}" data-i="${i}" value="${e(o.i || '')}" maxlength="4" style="width:52px" aria-label="Emoji da opção"><input data-ot="${k}" data-i="${i}" value="${e(o.t || '')}" maxlength="90" placeholder="Opção ${k + 1}" style="flex:1"></div>
          <input data-oo="${k}" data-i="${i}" value="${e(o.out || '')}" maxlength="160" placeholder="O que acontece depois desta escolha" style="width:100%;margin-top:6px">
          <label class="small" style="display:flex;gap:6px;margin-top:4px"><input type="checkbox" data-og="${k}" data-i="${i}" ${o.good ? 'checked' : ''}> ${child ? 'Boa escolha' : 'Escolha esperada'}</label>
          ${(pg.options || []).length > 2 ? `<button class="btn secondary small" data-odel="${k}" data-i="${i}">Remover opção</button>` : ''}</div>`).join('')}
          ${(pg.options || []).length < 3 ? `<button class="btn secondary small" data-oadd="${i}">➕ Opção</button>` : ''}</div>`;
      return '';
    };
    const draw = () => {
      container.innerHTML = `<section class="${child ? 'screen' : ''}">
        <div class="card"><h3>${ty.icon} ${e(ty.name)}</h3><p class="small muted">${e(ty.desc)}</p>
          <div class="field"><label for="stt">Título</label><input id="stt" maxlength="70" value="${e(st.title)}" placeholder="Ex.: Ir ao dentista"></div>
          ${hasConsent ? '<p class="small muted">🔒 As fotos ficam só neste aparelho e são salvas sem localização nem dados do celular.</p>' : `<p class="small muted">📷 ${child ? 'Para usar fotos, peça a um adulto para liberar na área dos responsáveis. Você pode usar emojis.' : 'Fotos ainda não autorizadas para este jogador. Ao tocar em "Foto", o jogo pede a autorização.'}</p>`}</div>
        ${st.pages.map((pg, i) => `<div class="card" style="margin-top:12px" data-pg="${i}">
          <div class="row" style="justify-content:space-between;align-items:center"><b>${st.type === 'antecipacao' ? `Passo ${i + 1}` : `Página ${i + 1}`}${pg.kind === 'emocao' ? ' · emoção' : pg.kind === 'estrategias' ? ' · estratégias' : pg.kind === 'escolha' ? ' · escolha' : ''}</b>
            <span class="row" style="gap:4px"><button class="btn secondary small" data-a="up" ${i === 0 ? 'disabled' : ''} aria-label="Subir">⬆️</button><button class="btn secondary small" data-a="down" ${i === st.pages.length - 1 ? 'disabled' : ''} aria-label="Descer">⬇️</button><button class="btn danger small" data-a="del" aria-label="Apagar página">🗑️</button></span></div>
          <div style="margin:8px 0">${thumb(pg)}</div>
          <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn secondary small" data-a="photo">📷 Foto</button>${pg.photo ? '<button class="btn secondary small" data-a="nophoto">Remover foto</button>' : ''}<input data-emoji="${i}" value="${e(pg.emoji || '')}" maxlength="4" placeholder="Emoji" style="width:70px" aria-label="Emoji da página">
            <button class="btn secondary small" data-a="rec">🎙️ ${pg.audio ? 'Gravar de novo' : 'Gravar voz'}</button>${pg.audio ? '<button class="btn secondary small" data-a="play">▶️ Ouvir</button><button class="btn secondary small" data-a="noaudio">Apagar voz</button>' : ''}</div>
          <textarea data-text="${i}" rows="2" maxlength="220" style="width:100%;margin-top:8px" placeholder="${pg.kind === 'escolha' ? 'Pergunta (ex.: O que eu posso fazer?)' : 'Frase curta da página'}">${e(pg.text || '')}</textarea>
          ${kindExtra(pg, i)}</div>`).join('')}
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">${addKinds.map(([k, l]) => `<button class="btn secondary" data-add="${k}">${l}</button>`).join('')}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:16px"><button class="btn success" id="ssave">💾 Salvar</button><button class="btn secondary" id="sprev">👀 Ver como a criança vê</button><button class="btn secondary" id="scancel">Cancelar</button></div>
      </section>`;
      bind();
    };
    const sync = () => {
      const t = U.$('#stt', container); if (t) st.title = t.value.trim();
      U.$$('[data-text]', container).forEach(x => { st.pages[+x.dataset.text].text = x.value.trim(); });
      U.$$('[data-emoji]', container).forEach(x => { st.pages[+x.dataset.emoji].emoji = x.value.trim(); });
      U.$$('[data-ot]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.ot].t = x.value.trim(); });
      U.$$('[data-oe]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.oe].i = x.value.trim(); });
      U.$$('[data-oo]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.oo].out = x.value.trim(); });
      U.$$('[data-og]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.og].good = x.checked; });
    };
    function bind() {
      U.$$('[data-add]', container).forEach(b => b.onclick = () => {
        sync(); const k = b.dataset.add;
        const pg = { id: 'p' + uid(), kind: k, text: '', emoji: '', photo: null, audio: null };
        if (k === 'emocao') { pg.emotion = 'alegria'; pg.text = 'Eu posso sentir…'; }
        if (k === 'estrategias') { pg.strategies = []; pg.text = 'Eu posso:'; }
        if (k === 'escolha') { pg.text = 'O que eu posso fazer?'; pg.options = [{ t: '', i: '', good: true, out: '' }, { t: '', i: '', good: false, out: '' }]; }
        st.pages.push(pg); draw();
        const last = container.querySelector(`[data-pg="${st.pages.length - 1}"]`); if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      U.$$('[data-emo]', container).forEach(b => b.onclick = () => { sync(); st.pages[+b.dataset.i].emotion = b.dataset.emo; draw(); });
      U.$$('[data-st]', container).forEach(b => b.onclick = () => { sync(); const pg = st.pages[+b.dataset.i]; pg.strategies = pg.strategies || []; const k = pg.strategies.indexOf(b.dataset.st); if (k >= 0) pg.strategies.splice(k, 1); else pg.strategies.push(b.dataset.st); draw(); });
      U.$$('[data-oadd]', container).forEach(b => b.onclick = () => { sync(); st.pages[+b.dataset.oadd].options.push({ t: '', i: '', good: false, out: '' }); draw(); });
      U.$$('[data-odel]', container).forEach(b => b.onclick = () => { sync(); st.pages[+b.dataset.i].options.splice(+b.dataset.odel, 1); draw(); });
      U.$$('[data-pg]', container).forEach(card => card.addEventListener('click', async ev => {
        const b = ev.target.closest('[data-a]'); if (!b) return;
        sync(); const i = +card.dataset.pg, pg = st.pages[i];
        if (b.dataset.a === 'up' && i > 0) { [st.pages[i - 1], st.pages[i]] = [st.pages[i], st.pages[i - 1]]; draw(); }
        else if (b.dataset.a === 'down' && i < st.pages.length - 1) { [st.pages[i + 1], st.pages[i]] = [st.pages[i], st.pages[i + 1]]; draw(); }
        else if (b.dataset.a === 'del') { if (await U.confirm('Apagar página', 'Apagar esta página (com a foto e a voz dela)?', 'Apagar', 'danger')) { st.pages.splice(i, 1); draw(); } }
        else if (b.dataset.a === 'photo') {
          let c = await consent(p.id);
          if (!c) { if (child) return U.toast('Peça a um adulto para liberar as fotos na área dos responsáveis.'); c = await askConsent(p); if (!c) return; }
          const f = await pickFile(); if (!f) return;
          try { pg.photo = await photoFrom(f); draw(); } catch (err) { U.toast('Não foi possível ler a imagem.', 'err'); }
        }
        else if (b.dataset.a === 'nophoto') { pg.photo = null; draw(); }
        else if (b.dataset.a === 'rec') { const a = await recordVoice(); if (a) { pg.audio = a; draw(); } }
        else if (b.dataset.a === 'play') playPage(pg);
        else if (b.dataset.a === 'noaudio') { pg.audio = null; draw(); }
      }));
      U.$('#ssave', container).onclick = async () => {
        sync();
        if (!st.title) return U.toast('Escreva o título da história.', 'err');
        if (!st.pages.length) return U.toast('Adicione pelo menos uma página.', 'err');
        const badChoice = st.pages.find(pg => pg.kind === 'escolha' && (pg.options.filter(o => o.t).length < 2));
        if (badChoice) return U.toast('Cada pergunta de escolha precisa de pelo menos 2 opções.', 'err');
        st.pages.forEach(pg => { if (pg.kind === 'escolha') pg.options = pg.options.filter(o => o.t); });
        try { await put(st); U.toast('História salva.', 'ok'); if (opts.onDone) opts.onDone(st); }
        catch (err) { console.error(err); U.toast('Não foi possível salvar. O aparelho pode estar sem espaço.', 'err'); }
      };
      U.$('#sprev', container).onclick = () => { sync(); if (!st.pages.length) return U.toast('Adicione uma página primeiro.'); preview(p, st); };
      U.$('#scancel', container).onclick = () => { if (opts.onDone) opts.onDone(null); };
    }
    draw();
  }

  /* =========================================================
     Leitura (criança)
     ========================================================= */
  function viewerHtml() { return '<div class="mys-view"></div>'; }
  function viewer(container, p, st, opts = {}) {
    let i = 0;
    const done = new Set();
    const stepIdx = idx => st.pages.slice(0, idx + 1).filter(x => x.kind === 'passo').length;
    const nSteps = st.pages.filter(x => x.kind === 'passo').length;
    const stepLabel = idx => { const n = stepIdx(idx); return n === 1 ? 'Primeiro' : n === nSteps ? 'Por último' : 'Depois'; };
    const end = async () => {
      container.innerHTML = `<div class="card" style="text-align:center;max-width:600px;margin:0 auto"><div style="font-size:60px" aria-hidden="true">⭐</div><h2 class="screen-title">Fim da história!</h2>
        <p>${e(st.title)}</p><div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap"><button class="btn accent" id="again">🔁 Ler de novo</button><button class="btn secondary" id="out">Sair</button></div></div>`;
      U.$('#again', container).onclick = () => { i = 0; done.clear(); draw(); };
      U.$('#out', container).onclick = () => opts.onExit && opts.onExit();
      Audio.speak('Fim da história!', true);
      if (!opts.preview) {
        try { const cur = await get(st.id); if (cur) { cur.reads = (cur.reads || 0) + 1; cur.lastRead = Date.now(); await put(cur); } } catch (err) { }
        Engine.logEvent(p.id, { type: 'mystory', module: 14, activityId: 'mystory-' + st.id, skill: 'História personalizada', prompt: st.title, choice: TYPES[st.type].name });
      }
    };
    function draw() {
      const pg = st.pages[i];
      if (!pg) return end();
      const em = pg.kind === 'emocao' ? Content.emo(pg.emotion) : null;
      const media = pg.photo ? `<img src="${pg.photo}" alt="" style="width:100%;max-height:46vh;object-fit:contain;border-radius:18px;background:#fff">`
        : em && Char3D.has(em.id) ? `<div style="display:flex;justify-content:center">${Char3D.html('guia', em.id, { controls: true, label: em.label })}</div>`
        : `<div style="font-size:110px;text-align:center;line-height:1.2" aria-hidden="true">${e(pg.emoji || (em ? em.emoji : pg.kind === 'estrategias' ? '🧰' : pg.kind === 'escolha' ? '🤔' : '📖'))}</div>`;
      container.innerHTML = `<div class="card" style="max-width:760px;margin:0 auto">
        ${ActKit.head(st.title, { index: i, total: st.pages.length })}
        ${media}
        ${pg.kind === 'passo' ? `<p class="pr-tag" style="margin-top:10px">${stepLabel(i)}</p>` : ''}
        <div class="prompt" style="margin-top:10px"><div class="pr-body"><p class="pr-q" style="font-size:1.25em">${e(pg.text || '')}</p>${em ? `<p class="pr-sit">${em.emoji} ${e(em.label)}</p>` : ''}</div><button class="icon-btn speak" aria-label="Ouvir">${Icons.get('sound')}</button></div>
        ${pg.kind === 'estrategias' ? `<p class="small muted">Toque no que você quer fazer:</p><div class="options" id="strs">${(pg.strategies || []).map(id => { const s = STRATS.find(x => x[0] === id); return s ? ActKit.option({ data: { s: id }, icon: s[2], text: s[1] }) : ''; }).join('')}</div>` : ''}
        ${pg.kind === 'escolha' ? `<div class="options" id="chs">${pg.options.map((o, k) => ActKit.option({ data: { k }, icon: o.i, text: o.t })).join('')}</div><div id="fb"></div>` : ''}
        ${pg.kind === 'passo' ? `<button class="btn ${done.has(i) ? 'success' : 'secondary'}" id="stepok" style="margin-top:10px">${done.has(i) ? '✔ Feito' : 'Marcar como feito'}</button>` : ''}
        <div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn secondary" id="prev" ${i === 0 ? 'disabled' : ''}>⬅️ Voltar</button><button class="btn accent" id="next" ${pg.kind === 'escolha' ? 'disabled' : ''}>${i === st.pages.length - 1 ? 'Terminar' : 'Avançar'} ➡️</button></div></div>`;
      U.$('.speak', container).onclick = () => playPage(pg);
      U.$('#prev', container).onclick = () => { if (i > 0) { i--; draw(); } };
      U.$('#next', container).onclick = () => { Audio.sfx('tap'); i++; draw(); };
      const so = U.$('#stepok', container); if (so) so.onclick = () => { if (done.has(i)) done.delete(i); else { done.add(i); Audio.sfx('expected'); } draw(); };
      U.$$('#strs .option', container).forEach(b => b.onclick = () => {
        U.$$('#strs .option', container).forEach(x => x.classList.toggle('chosen-expected', x === b));
        const s = STRATS.find(x => x[0] === b.dataset.s); Audio.sfx('select'); Audio.speak(`Boa escolha: ${s[1]}.`, true);
        if (!opts.preview) Engine.logEvent(p.id, { type: 'mystory-choice', module: 14, activityId: 'mystory-' + st.id, skill: 'Estratégia de regulação', prompt: st.title, choice: s[1] });
      });
      U.$$('#chs .option', container).forEach(b => b.onclick = () => {
        const o = pg.options[+b.dataset.k];
        b.classList.add(o.good ? 'chosen-expected' : 'chosen-other');
        Audio.sfx(o.good ? 'expected' : 'other');
        U.$('#fb', container).innerHTML = `<div class="feedback ${o.good ? 'expected' : 'other'}" role="status"><div class="f-icon">${Icons.get(o.good ? 'star' : 'bulb')}</div><div><div>${e(o.out || (o.good ? 'Boa escolha!' : 'Vamos pensar em outra ideia?'))}</div>${o.good ? '' : '<div class="f-actions"><button class="btn small" id="otra">Tentar outra</button></div>'}</div></div>`;
        Audio.speak(o.out || '', true);
        U.$('#next', container).disabled = false;
        const ot = U.$('#otra', container); if (ot) ot.onclick = () => { U.$('#fb', container).innerHTML = ''; b.disabled = true; b.classList.add('dim'); };
        if (!opts.preview) Engine.logEvent(p.id, { type: 'mystory-choice', module: 14, activityId: 'mystory-' + st.id, skill: 'Escolha em história personalizada', prompt: `${st.title}: ${pg.text}`, choice: o.t, expected: !!o.good });
      });
      if (!document.hidden) setTimeout(() => { if (container.isConnected) playPage(pg); }, 250);
    }
    draw();
  }
  function preview(p, st) {
    const box = U.el('<div></div>');
    const m = U.modal({ title: 'Prévia', body: box, buttons: [{ label: 'Fechar', value: true, cls: 'secondary' }] });
    viewer(box, p, st, { preview: true, onExit: () => { const bd = box.closest('.modal-backdrop'); if (bd) bd.remove(); } });
    return m;
  }

  /* =========================================================
     Tela da criança: "Minhas histórias"
     ========================================================= */
  async function screen(root, params = {}) {
    const p = App.profile; if (!p) return App.go('profiles');
    if (params.read) { const st = await get(params.read); if (st && st.profileId === p.id) { root.innerHTML = '<section class="screen" id="mv"></section>'; return viewer(U.$('#mv', root), p, st, { onExit: () => App.back() }); } }
    if (params.create) {
      const tp = params.create;
      root.innerHTML = '<div id="ed"></div>';
      return editor(U.$('#ed', root), p, blank(tp, 'crianca', p.id), { mode: 'child', onDone: () => App.go('mystories', {}, { replace: true }) });
    }
    const list = await all(p.id);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">📸 Minhas histórias</h2>
      <p class="screen-sub">Histórias feitas para você, com fotos dos seus lugares. Você também pode criar as suas!</p>
      <div class="act-list" id="ml"></div>
      <div class="card" style="margin-top:16px"><h3>Criar uma história</h3><div class="grid grid-2" id="mc">${Object.entries(TYPES).map(([k, t]) => `<button class="btn secondary" data-t="${k}" style="text-align:left;white-space:normal">${t.icon} ${e(t.name)}</button>`).join('')}</div></div>
    </section>`;
    const ml = U.$('#ml', root);
    if (!list.length) ml.innerHTML = '<div class="card"><p class="muted">Ainda não tem histórias aqui. Peça para um adulto criar uma ou crie a sua!</p></div>';
    list.forEach(st => {
      const pg = st.pages.find(x => x.photo) || st.pages[0] || {};
      const b = U.el(`<div class="card" style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
        ${pg.photo ? `<img src="${pg.photo}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:12px">` : `<span style="font-size:44px;width:72px;text-align:center" aria-hidden="true">${e(pg.emoji || TYPES[st.type].icon)}</span>`}
        <span style="flex:1;min-width:0"><b>${e(st.title)}</b><br><span class="small muted">${TYPES[st.type].icon} ${e(TYPES[st.type].name)}${st.createdBy === 'crianca' ? ' · feita por você' : ''}</span></span>
        <span class="row" style="gap:6px"><button class="btn accent small" data-r>Ler</button>${st.createdBy === 'crianca' ? '<button class="btn secondary small" data-e aria-label="Editar">✏️</button><button class="btn danger small" data-d aria-label="Apagar">🗑️</button>' : ''}</span></div>`);
      U.$('[data-r]', b).onclick = () => App.go('mystories', { read: st.id });
      const be = U.$('[data-e]', b); if (be) be.onclick = () => { root.innerHTML = '<div id="ed"></div>'; editor(U.$('#ed', root), p, st, { mode: 'child', onDone: () => screen(root) }); };
      const bd = U.$('[data-d]', b); if (bd) bd.onclick = async () => { if (await U.confirm('Apagar história', `Apagar "${st.title}"? As fotos dela também serão apagadas.`, 'Apagar', 'danger')) { await del(st.id); screen(root); } };
      ml.appendChild(b);
    });
    U.$$('#mc [data-t]', root).forEach(b => b.onclick = () => App.go('mystories', { create: b.dataset.t }));
    Narrator.say(['Minhas histórias.']);
  }

  /* =========================================================
     Área dos responsáveis
     ========================================================= */
  async function parentTab(body, p, root) {
    const c = await consent(p.id);
    const list = await all(p.id);
    const redraw = () => parentTab(body, p, root);
    body.innerHTML = `
      <div class="card"><h3>📸 Histórias com fotos</h3>
        <p class="small muted">Monte histórias personalizadas com fotos reais da rotina de ${e(p.name)}. Elas aparecem para a criança em "Minhas histórias", com narração ou com a sua voz gravada. A criança também pode criar as próprias histórias.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">${Object.entries(TYPES).map(([k, t]) => `<button class="btn secondary" data-new="${k}">${t.icon} ${e(t.name)}</button>`).join('')}</div></div>
      <div class="card" style="margin-top:16px;border-left:4px solid ${c ? '#3fa57a' : '#f2b84b'}"><h3>🔒 Privacidade das fotos</h3>
        ${c ? `<p class="small">Fotos autorizadas por <b>${e(c.by)}</b> em ${U.fmtDate(c.ts)}.</p>` : '<p class="small">Fotos ainda não autorizadas para este jogador. O jogo pede a autorização na primeira foto.</p>'}
        <ul class="small muted"><li>Fotos e gravações ficam só neste aparelho, num espaço separado do backup comum.</li><li>Ao salvar, a foto é reduzida e perde localização, data e dados do celular.</li><li>Apagar uma história apaga as fotos dela. Excluir o perfil apaga todas as histórias do jogador.</li></ul>
        <div class="row" style="gap:8px;flex-wrap:wrap">${c ? '<button class="btn secondary small" id="crevoke">Retirar autorização</button>' : '<button class="btn secondary small" id="cgive">Autorizar fotos</button>'}</div></div>
      ${list.length ? list.map(st => `<div class="card" style="margin-top:12px" data-s="${st.id}">
        <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${TYPES[st.type].icon} ${e(st.title)}</b><span class="small muted">${st.pages.length} página${st.pages.length === 1 ? '' : 's'} · ${st.pages.filter(x => x.photo).length} foto(s) · lida ${st.reads || 0} vez(es)${st.lastRead ? ' · última em ' + U.fmtDate(st.lastRead) : ''}${st.createdBy === 'crianca' ? ' · criada pela criança' : ''}</span></div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn secondary small" data-a="view">👀 Ver</button><button class="btn secondary small" data-a="edit">✏️ Editar</button><button class="btn secondary small" data-a="dup">📄 Duplicar</button><button class="btn secondary small" data-a="pdf">🖨️ PDF</button><button class="btn danger small" data-a="del">🗑️ Excluir</button></div></div>`).join('')
        : '<div class="card" style="margin-top:12px"><p class="muted">Nenhuma história criada ainda.</p></div>'}
      <div class="card" style="margin-top:16px"><h3>💾 Backup das histórias (opcional)</h3>
        <p class="small muted">O backup comum do jogo <b>não</b> leva as fotos. Se quiser guardar ou levar as histórias para outro aparelho, gere este arquivo separado. Atenção: ele contém fotos e gravações da criança; guarde em local seguro e não compartilhe.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn secondary small" id="sbk">⬇️ Baixar histórias deste jogador</button><input type="file" id="sfile" accept="application/json,.json" class="hidden"><button class="btn secondary small" id="simp">⬆️ Restaurar histórias</button></div></div>`;

    U.$$('[data-new]', body).forEach(b => b.onclick = () => chooseTemplate(body, p, b.dataset.new, redraw));
    const cg = U.$('#cgive', body); if (cg) cg.onclick = async () => { if (await askConsent(p)) redraw(); };
    const cr = U.$('#crevoke', body); if (cr) cr.onclick = async () => {
      const n = list.reduce((a, st) => a + st.pages.filter(x => x.photo).length, 0);
      const r = await U.modal({ title: 'Retirar autorização', body: `<p>Novas fotos deixarão de ser aceitas.</p>${n ? `<p>Existem <b>${n} foto(s)</b> nas histórias deste jogador. Deseja apagá-las também? (Os textos e as histórias continuam.)</p>` : ''}`,
        buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, ...(n ? [{ label: 'Retirar e manter fotos', value: 'keep', cls: 'secondary' }, { label: 'Retirar e apagar fotos', value: 'wipe', cls: 'danger' }] : [{ label: 'Retirar', value: 'keep', cls: 'danger' }])] });
      if (!r) return;
      await DB.settings.set('photoConsent:' + p.id, null);
      if (r === 'wipe') for (const st of list) { st.pages.forEach(x => { x.photo = null; }); await put(st); }
      U.toast('Autorização retirada.', 'ok'); redraw();
    };
    U.$$('[data-s]', body).forEach(card => card.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-a]'); if (!b) return;
      const st = await get(card.dataset.s); if (!st) return;
      if (b.dataset.a === 'view') preview(p, st);
      else if (b.dataset.a === 'edit') editor(body, p, st, { onDone: redraw });
      else if (b.dataset.a === 'dup') { const cp = JSON.parse(JSON.stringify(st)); Object.assign(cp, { id: 's' + uid(), title: st.title + ' (cópia)', reads: 0, lastRead: null, createdAt: Date.now(), createdBy: 'adulto' }); await put(cp); redraw(); }
      else if (b.dataset.a === 'pdf') exportPdf(p, st);
      else if (b.dataset.a === 'del') { if (await U.confirm('Excluir história', `Excluir "${st.title}"? As fotos e gravações dela serão apagadas deste aparelho.`, 'Excluir', 'danger')) { await del(st.id); U.toast('História excluída.', 'ok'); redraw(); } }
    }));
    U.$('#sbk', body).onclick = async () => {
      if (!list.length) return U.toast('Não há histórias para salvar.');
      if (!(await U.confirm('Backup com fotos', 'Este arquivo contém fotos e gravações da criança. Guarde em local seguro e não compartilhe em grupos. Continuar?', 'Baixar'))) return;
      const data = { app: 'desenvolvendo-habilidades', kind: 'historias', version: 1, exportedAt: new Date().toISOString(), profileName: p.name, stories: list };
      if (await U.download(`historias-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey()}.json`, JSON.stringify(data))) U.toast('Backup das histórias gerado.', 'ok');
    };
    U.$('#simp', body).onclick = () => U.$('#sfile', body).click();
    U.$('#sfile', body).onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data || data.kind !== 'historias' || !Array.isArray(data.stories)) throw new Error('arquivo');
        if (!(await U.confirm('Restaurar histórias', `Adicionar ${data.stories.length} história(s) para ${p.name}? As histórias atuais continuam.`, 'Restaurar'))) return;
        for (const st of data.stories) { if (!TYPES[st.type] || !Array.isArray(st.pages)) continue; await put(Object.assign({}, st, { id: (await get(st.id)) ? 's' + uid() : st.id, profileId: p.id })); }
        U.toast('Histórias restauradas.', 'ok'); redraw();
      } catch (err) { U.toast('Este arquivo não é um backup de histórias válido.', 'err'); }
    };
  }

  async function chooseTemplate(body, p, type, redraw) {
    const tpls = TEMPLATES[type] || [];
    const box = U.el(`<div><p class="small muted">Comece por um modelo (você pode mudar tudo) ou em branco.</p>
      <div class="options">${tpls.map((t, k) => ActKit.option({ data: { k }, icon: (t.pages.find(x => x.emoji) || {}).emoji || TYPES[type].icon, text: t.title })).join('')}${ActKit.option({ data: { k: 'blank' }, icon: '➕', text: 'Em branco' })}</div></div>`);
    let pick = null;
    const m = U.modal({ title: TYPES[type].name, body: box, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }] });
    U.$$('.option', box).forEach(b => b.onclick = () => { pick = b.dataset.k; const bd = box.closest('.modal-backdrop'); if (bd) bd.remove(); open(); });
    const open = () => {
      const st = pick === 'blank' ? blank(type, 'adulto', p.id) : fromTemplate(type, tpls[+pick], 'adulto', p.id);
      if (pick === 'blank') st.pages.push({ id: 'p' + uid(), kind: type === 'antecipacao' ? 'passo' : 'texto', text: '', emoji: '', photo: null, audio: null });
      editor(body, p, st, { onDone: redraw });
    };
    await m;
  }

  /* ---------- PDF ---------- */
  async function exportPdf(p, st) {
    if (st.pages.some(x => x.photo) && !(await U.confirm('PDF com fotos', 'O PDF vai conter as fotos desta história. Envie só para quem acompanha a criança (família, escola, equipe).', 'Gerar PDF'))) return;
    const html = `<div class="report"><h1>${e(st.title)}</h1><div class="r-meta">${e(TYPES[st.type].name)} · ${e(p.name)} · ${U.fmtDate(Date.now())}</div>
      ${st.pages.map((pg, i) => {
        const em = pg.kind === 'emocao' ? Content.emo(pg.emotion) : null;
        const lab = st.type === 'antecipacao' ? `Passo ${i + 1}` : `Página ${i + 1}`;
        return `<h3>${lab}</h3>${pg.photo ? `<img src="${pg.photo}" alt="">` : ''}<p>${e(pg.text || '')}${em ? ` (${e(em.label)})` : ''}</p>
          ${pg.kind === 'estrategias' ? `<ul>${(pg.strategies || []).map(id => { const s = STRATS.find(x => x[0] === id); return s ? `<li>${e(s[1])}</li>` : ''; }).join('')}</ul>` : ''}
          ${pg.kind === 'escolha' ? `<ul>${pg.options.map(o => `<li><b>${e(o.t)}</b>${o.out ? ' — ' + e(o.out) : ''}</li>`).join('')}</ul>` : ''}`;
      }).join('')}
      <div class="disclaimer">História personalizada criada no jogo Conexões – Desenvolvendo Habilidades. Contém imagens de uso restrito ao acompanhamento da criança; não compartilhe publicamente.</div></div>`;
    PdfReport.save(html, `historia-${st.title}`);
  }

  return { screen, parentTab, all, get, put, del, removeProfile, everything, consent, TYPES, TEMPLATES, STRATS, viewer, editor, photoFrom };
})();

;
/* ===== js/conteudo/videos-data.js ===== */
/* Gerado por ferramentas/videos/preparar-videos.py — não editar à mão. */
window.VIDEO_LIB = {"VM01": {"k": {"f": "assets/videos/vm01-k-8c971a41.mp4", "seg": [[0.0, 4.29], [4.29, 7.19], [7.19, 9.98]], "w": 1280, "h": 720}}, "VM02": {"k": {"f": "assets/videos/vm02-k-2221a879.mp4", "seg": [[0.0, 2.5], [2.5, 5.2], [5.2, 9.99]], "w": 1280, "h": 720}}, "VM03": {"k": {"f": "assets/videos/vm03-k-96242a75.mp4", "seg": [[0.0, 2.08], [2.08, 4.48], [4.48, 7.48]], "w": 406, "h": 720}}, "VM04": {"k": {"f": "assets/videos/vm04-k-101356d4.mp4", "seg": [[0.0, 3.2], [3.2, 5.4], [5.4, 8.98]], "w": 406, "h": 720}}, "VM05": {"k": {"f": "assets/videos/vm05-k-40669cac.mp4", "seg": [[0.0, 4.0], [4.0, 7.2], [7.2, 9.99]], "w": 1280, "h": 720}}, "VM06": {"k": {"f": "assets/videos/vm06-k-e522d8a0.mp4", "seg": [[0.0, 4.2], [4.2, 7.4], [7.4, 9.98]], "w": 1280, "h": 720}}, "VM07": {"k": {"f": "assets/videos/vm07-k-8dd36d65.mp4", "seg": [[0.0, 2.79], [2.79, 6.99], [6.99, 9.99]], "w": 1280, "h": 720}}, "VM08": {"k": {"f": "assets/videos/vm08-k-581ffba1.mp4", "seg": [[0.0, 3.0], [3.0, 7.0], [7.0, 9.98]], "w": 1280, "h": 720}}, "VM09": {"k": {"f": "assets/videos/vm09-k-1b72894c.mp4", "seg": [[0.0, 4.0], [4.0, 7.4], [7.4, 9.98]], "w": 1280, "h": 720}}, "VM10": {"k": {"f": "assets/videos/vm10-k-fc52423c.mp4", "seg": [[0.0, 1.79], [1.79, 5.79], [5.79, 10.0]], "w": 1280, "h": 720}}};
window.VIDEO_FRAMES = {"atlas": {"f": "assets/videos/quadros-b4663143.webp", "cols": 8, "rows": 4}, "idx": {"VM01-k-1": 0, "VM01-k-2": 1, "VM01-k-3": 2, "VM02-k-1": 3, "VM02-k-2": 4, "VM02-k-3": 5, "VM03-k-1": 6, "VM03-k-2": 7, "VM03-k-3": 8, "VM04-k-1": 9, "VM04-k-2": 10, "VM04-k-3": 11, "VM05-k-1": 12, "VM05-k-2": 13, "VM05-k-3": 14, "VM06-k-1": 15, "VM06-k-2": 16, "VM06-k-3": 17, "VM07-k-1": 18, "VM07-k-2": 19, "VM07-k-3": 20, "VM08-k-1": 21, "VM08-k-2": 22, "VM08-k-3": 23, "VM09-k-1": 24, "VM09-k-2": 25, "VM09-k-3": 26, "VM10-k-1": 27, "VM10-k-2": 28, "VM10-k-3": 29}};

;
/* ===== js/atividades/videomodel.js ===== */
/* =========================================================
   videomodel.js — Modelagem em vídeo ("Veja e faça")
   A criança assiste a um vídeo curto de um personagem fazendo
   a habilidade passo a passo, conta a ordem dos passos e o que
   o personagem fez, e é convidada a fazer na vida real.
   Só aparecem as lições cujos vídeos já foram instalados
   (js/videos-data.js, gerado por ferramentas/videos/).
   Respostas entram em DB.attempts (type 'question'), então
   contam para domínio, metas PEI e relatório semanal.
   Lições vistas: settings 'vm:<id>'.
   ========================================================= */
'use strict';

const VideoModel = (() => {
  const e = s => U.esc(s);
  const MOD = 15;
  const K = pid => 'vm:' + pid;
  const LESSONS = [
    { id: 'VM01', mod: 2, skill: 'Cumprimentar', title: 'Dizer oi', kid: 'teo', where: 'Na escola',
      steps: ['O Téo chega na sala e vê a professora.', 'Ele olha para ela e acena.', 'A professora acena de volta. Os dois sorriem.'],
      q: { p: 'O que o Téo fez quando viu a professora?', ok: ['Acenou para ela', '👋'], bad: [['Fingiu que não viu', '🙈'], ['Saiu correndo', '🏃']] },
      mission: 'r-cumprimentar', tip: 'Ao chegar a algum lugar, lembre: “Vamos dar oi igual ao Téo?”. Pode ser só o aceno.' },
    { id: 'VM02', mod: 2, skill: 'Esperar a vez', title: 'Esperar a vez', kid: 'bia', where: 'Na escola',
      steps: ['A Bia chega no bebedouro e tem um amigo bebendo água.', 'Ela fica parada atrás dele, esperando.', 'Chegou a vez dela! A Bia bebe água feliz.'],
      q: { p: 'O que a Bia fez quando o amigo estava bebendo água?', ok: ['Esperou a vez dela', '⏳'], bad: [['Empurrou o amigo', '🫸'], ['Foi embora chorando', '😢']] },
      mission: 'r-vez', tip: 'Diga em voz alta: “Agora é a vez dele, depois é a sua”. Comece com esperas bem curtas.' },
    { id: 'VM03', mod: 2, skill: 'Pedir ajuda', title: 'Pedir ajuda', kid: 'caio', where: 'Em casa',
      steps: ['O Lucas tenta abrir o pote, mas não consegue.', 'Ele leva o pote até um adulto e pede ajuda.', 'O adulto abre o pote e o Lucas fica contente.'],
      q: { p: 'O que o Lucas fez quando não conseguiu abrir o pote?', ok: ['Pediu ajuda a um adulto', '🙏'], bad: [['Jogou o pote no chão', '💥'], ['Desistiu e ficou bravo', '😠']] },
      mission: 'r-pedir-ajuda', tip: 'Espere alguns segundos antes de ajudar, para dar chance de pedir. Aceite palavras, gestos ou a prancha.' },
    { id: 'VM04', mod: 2, skill: 'Participar de brincadeiras', title: 'Chamar para brincar', kid: 'lia', where: 'No parque',
      steps: ['A Lia vê uma amiga sozinha no parque.', 'Ela chega perto e mostra a bola, chamando para brincar.', 'As duas brincam juntas de bola.'],
      q: { p: 'Como a Lia chamou a amiga para brincar?', ok: ['Chegou perto e mostrou a bola', '⚽'], bad: [['Gritou de longe', '📢'], ['Puxou o braço dela', '✋']] },
      mission: 'r-brincar', tip: 'Ensaie a frase em casa: “Quer brincar comigo?”, mostrando um brinquedo.' },
    { id: 'VM05', mod: 4, skill: 'Dividir', title: 'Emprestar', kid: 'jessye', where: 'Na escola',
      steps: ['A amiga da Jessye está sem lápis de cor.', 'A Jessye oferece um dos lápis dela.', 'As duas desenham juntas.'],
      q: { p: 'O que a Jessye fez quando a amiga ficou sem lápis?', ok: ['Emprestou um lápis', '🖍️'], bad: [['Escondeu os lápis', '🙈'], ['Riu da amiga', '😆']] },
      mission: null, tip: 'Brinque de emprestar em casa: “Me empresta o vermelho? Depois eu te devolvo”. Devolva sempre, para criar confiança.' },
    { id: 'VM06', mod: 1, skill: 'Regulação emocional', title: 'Respirar para se acalmar', kid: 'teo', where: 'Em casa',
      steps: ['A torre de blocos do Téo cai e ele fica bravo.', 'Ele para, põe a mão na barriga e respira fundo.', 'Já calmo, o Téo monta a torre de novo.'],
      q: { p: 'O que o Téo fez quando ficou bravo?', ok: ['Respirou fundo', '🌬️'], bad: [['Chutou os blocos', '🦶'], ['Gritou com todo mundo', '😡']] },
      mission: 'r-calma', tip: 'Treine a respiração quando a criança estiver calma, não durante a crise. Respire junto.' },
    { id: 'VM07', mod: 4, skill: 'Pedir desculpas', title: 'Pedir desculpas', kid: 'bia', where: 'Na escola',
      steps: ['A Bia esbarra sem querer e o desenho do amigo cai.', 'Ela pega o desenho do chão e pede desculpas.', 'O amigo sorri e os dois ficam bem.'],
      q: { p: 'O que a Bia fez depois de derrubar o desenho?', ok: ['Pegou e pediu desculpas', '🤝'], bad: [['Fingiu que não foi ela', '🙈'], ['Pisou no desenho', '🦶']] },
      mission: 'r-desculpa', tip: 'Não force o pedido de desculpas na hora da crise. Retome quando a criança estiver calma.' },
    { id: 'VM08', mod: 2, skill: 'Agradecer', title: 'Dizer obrigado', kid: 'caio', where: 'Em casa',
      steps: ['Um adulto entrega um lanche para o Lucas.', 'O Lucas sorri e diz obrigado.', 'O adulto sorri de volta.'],
      q: { p: 'O que o Lucas fez quando ganhou o lanche?', ok: ['Disse obrigado', '😊'], bad: [['Pegou sem olhar', '🫳'], ['Reclamou do lanche', '😒']] },
      mission: 'r-obrigado', tip: 'Seja modelo: agradeça a criança e as outras pessoas na frente dela.' },
    { id: 'VM09', mod: 6, skill: 'Lavar as mãos', title: 'Lavar as mãos', kid: 'lia', where: 'No banheiro',
      steps: ['A Lia abre a torneira e molha as mãos.', 'Ela passa sabonete e esfrega bem as mãos.', 'Ela enxágua e seca as mãos na toalha.'],
      q: { p: 'O que a Lia fez depois de molhar as mãos?', ok: ['Passou sabonete e esfregou', '🧼'], bad: [['Secou na roupa', '👕'], ['Foi brincar com a água', '💦']] },
      mission: null, tip: 'Cole as figuras dos passos perto da pia e diga cada passo em voz alta junto com a criança.' },
    { id: 'VM10', mod: 10, skill: 'Atravessar a rua', title: 'Atravessar a rua', kid: 'jessye', where: 'Na rua',
      steps: ['A Jessye para na calçada, de mãos dadas com um adulto.', 'Ela olha para um lado e para o outro.', 'Os dois atravessam juntos na faixa.'],
      q: { p: 'O que a Jessye fez antes de atravessar?', ok: ['Parou e olhou para os dois lados', '👀'], bad: [['Correu sem olhar', '🏃'], ['Soltou a mão do adulto', '✋']] },
      mission: 'r-rua', tip: 'Narre o que estão fazendo: “Paramos, olhamos, agora atravessamos”.' }
  ];
  const LIB = () => window.VIDEO_LIB || {};
  const FR = () => window.VIDEO_FRAMES || { atlas: null, idx: {} };
  const name = k => (typeof Char3D !== 'undefined' && Char3D.names(k)) || k;
  const art = k => (k === 'bia' || k === 'lia' || k === 'jessye') ? 'a' : 'o';
  const isTeen = p => typeof Char3D !== 'undefined' && Char3D.isTeen(p && p.age);
  /** vídeo da lição para este jogador (versão adolescente se houver; senão a infantil) */
  function media(L, p) { const v = LIB()[L.id]; if (!v) return null; const band = isTeen(p) && v.t ? 't' : 'k'; return v[band] ? Object.assign({ band }, v[band]) : v.k ? Object.assign({ band: 'k' }, v.k) : null; }
  const available = p => LESSONS.filter(L => { const m = media(L, p); return m && m.seg.length === L.steps.length; });
  const count = p => available(p).length;
  function thumb(L, band, step, cls = '') {
    const f = FR(), i = f.idx[`${L.id}-${band}-${step}`];
    if (!f.atlas || i === undefined) return `<span class="vm-thumb ${cls}" aria-hidden="true"></span>`;
    const c = f.atlas.cols, r = f.atlas.rows, x = i % c, y = Math.floor(i / c);
    return `<span class="vm-thumb ${cls}" aria-hidden="true" style="background-image:url('${f.atlas.f}');background-size:${c * 100}% ${r * 100}%;background-position:${c > 1 ? x / (c - 1) * 100 : 0}% ${r > 1 ? y / (r - 1) * 100 : 0}%"></span>`;
  }
  async function load(pid) { return Object.assign({ done: {} }, (await DB.settings.get(K(pid), {})) || {}); }
  async function markDone(pid, id) { const d = await load(pid); d.done[id] = Date.now(); await DB.settings.set(K(pid), d); }
  async function missionActive(pid, mid) { if (!mid) return false; try { const d = (await DB.settings.get('realm:' + pid, {})) || {}; return (d.active || []).includes(mid); } catch (err) { return false; } }

  /* ---------- Lista ---------- */
  async function screen(root, params = {}) {
    const p = App.profile; if (!p) return App.go('profiles');
    if (params.id) { const L = LESSONS.find(x => x.id === params.id); if (L && media(L, p)) return play(root, p, L); }
    const list = available(p), st = await load(p.id);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">🎬 Veja e faça</h2>
      <p class="screen-sub">Assista como os amigos fazem. Depois, é a sua vez!</p>
      <div class="vm-grid" id="vl"></div></section>`;
    const vl = U.$('#vl', root);
    if (!list.length) vl.innerHTML = '<div class="card"><p class="muted">Os vídeos ainda estão sendo preparados.</p></div>';
    list.forEach((L, i) => {
      const m = media(L, p), done = !!st.done[L.id];
      const b = U.el(`<button class="vm-card" style="--i:${i}" aria-label="${e(L.title)}. Com ${e(name(L.kid))}. ${e(L.where)}.${done ? ' Já assistido.' : ''}">
        ${thumb(L, m.band, 2)}<span class="vm-play" aria-hidden="true">▶</span>
        <span class="vm-cap"><b>${e(L.title)}</b><span class="small muted">${e(name(L.kid))} · ${e(L.where)}</span></span>${done ? '<span class="vm-done" aria-hidden="true">✅</span>' : ''}</button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('vmodel', { id: L.id }); };
      vl.appendChild(b);
    });
    Narrator.say(['Veja e faça. Escolha um vídeo.']);
  }

  /* ---------- Assistir ---------- */
  async function play(root, p, L) {
    const m = media(L, p), seg = m.seg, start = Date.now();
    const slowDefault = false;   // começa sempre na velocidade normal; o botão 🐢 deixa mais devagar
    root.innerHTML = `<section class="screen vm-player">
      <h2 class="screen-title">${e(L.title)}</h2>
      <div class="vm-stage" style="aspect-ratio:${m.w || 1} / ${m.h || 1};width:min(100%, calc(58vh * ${(m.w || 1) / (m.h || 1)}))"><video id="vv" playsinline preload="auto" aria-label="Vídeo: ${e(L.title)}"></video>
        <div class="vm-loading" id="vload">Carregando o vídeo…</div></div>
      <p class="vm-caption" id="vcap" aria-live="polite">Veja como ${art(L.kid)} ${e(name(L.kid))} faz.</p>
      <div class="vm-steps" id="vsteps">${L.steps.map((s, i) => `<button class="vm-step" data-s="${i}" aria-label="Ver o passo ${i + 1}: ${e(s)}">${thumb(L, m.band, i + 1)}<span>${i + 1}</span></button>`).join('')}</div>
      <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap;margin-top:12px">
        <button class="btn secondary" id="vagain">🔁 Ver de novo</button>
        <button class="btn secondary" id="vslow" aria-pressed="${slowDefault}">🐢 Devagar</button>
        <button class="btn success hidden" id="vnext">Agora é a sua vez ➜</button>
      </div></section>`;
    const v = U.$('#vv', root), cap = U.$('#vcap', root), nextB = U.$('#vnext', root);
    let slow = slowDefault, cur = -1, stopAt = null, watched = false, url = null;
    const rate = () => { v.playbackRate = slow ? 0.65 : 1; };
    const segOf = t => { for (let i = seg.length - 1; i >= 0; i--) if (t >= seg[i][0] - 0.05) return i; return 0; };
    const show = i => {   // só troca a legenda: o som é o do próprio vídeo
      cur = i; cap.textContent = `${i + 1} de ${seg.length}: ${L.steps[i]}`;
      U.$$('.vm-step', root).forEach((b, j) => b.classList.toggle('on', j === i));
    };
    const finishWatch = () => { watched = true; nextB.classList.remove('hidden'); cap.textContent = 'Muito bem! Agora é a sua vez.'; setTimeout(() => Audio.speak('Agora é a sua vez!'), 300); U.$$('.vm-step', root).forEach(b => b.classList.remove('on')); };
    v.addEventListener('timeupdate', () => {
      const t = v.currentTime, i = segOf(t);
      if (stopAt !== null && t >= stopAt - 0.08) { v.pause(); stopAt = null; return; }
      if (i !== cur) show(i);
    });
    v.addEventListener('ended', () => { if (stopAt === null) finishWatch(); });
    const go = (from, to = null) => { stopAt = to; v.currentTime = from + 0.01; cur = -1; rate(); v.play().catch(() => {}); };
    U.$('#vagain', root).onclick = () => { Audio.sfx('tap'); go(0); };
    U.$('#vslow', root).onclick = ev => { slow = !slow; ev.currentTarget.setAttribute('aria-pressed', slow); rate(); Audio.speak(slow ? 'Devagar.' : 'Velocidade normal.'); };
    U.$$('.vm-step', root).forEach(b => b.onclick = () => { const i = +b.dataset.s; Audio.sfx('tap'); go(seg[i][0], seg[i][1]); });
    nextB.onclick = () => { cleanup(); practice(root, p, L, m, start); };
    const cleanup = () => { try { v.pause(); } catch (err) { } if (url) URL.revokeObjectURL(url); url = null; Audio.resumeMusic(); };
    // som do vídeo no volume do jogo; a música de fundo para enquanto o vídeo está na tela
    const vol = (p.prefs && p.prefs.volume != null) ? p.prefs.volume : 0.6; v.volume = Math.max(0, Math.min(1, vol / 0.6));   // 60% no jogo (padrão) = volume cheio do vídeo
    Audio.stopSpeech(); Audio.stopMusic();
    App._vmCleanup = cleanup;
    // baixa o vídeo inteiro (fica guardado para usar sem internet e evita problemas de streaming no iPhone)
    try { const r = await fetch(m.f); if (!r.ok) throw new Error(r.status); url = URL.createObjectURL(await r.blob()); v.src = url; }
    catch (err) { v.src = m.f; }
    if (!root.contains(v)) return cleanup();
    v.addEventListener('playing', () => { const l = U.$('#vload', root); if (l) l.remove(); });
    v.addEventListener('error', () => { const l = U.$('#vload', root); if (l) l.textContent = 'Não foi possível abrir o vídeo. Verifique a internet e tente de novo.'; }, { once: true });
    // alguns celulares (iPhone) só tocam vídeo com som depois de um toque: aí aparece o botão ▶
    rate(); v.play().catch(() => {
      let l = U.$('#vload', root);
      if (!l) { l = U.el('<div class="vm-loading" id="vload"></div>'); U.$('.vm-stage', root).appendChild(l); }
      l.innerHTML = '<button class="btn big">▶ Assistir</button>'; l.style.background = 'rgba(255,255,255,.6)';
      l.querySelector('button').onclick = () => { l.remove(); go(0); };
    });
    load(p.id).then(st => { if (st.done[L.id] && !watched) nextB.classList.remove('hidden'); }).catch(() => {});
  }

  /* ---------- Praticar: ordem dos passos + o que o personagem fez ---------- */
  async function record(p, L, qid, prompt, choice, ok, attempt, t0) {
    try {
      await DB.attempts.add({ profileId: p.id, module: L.mod, activityId: 'video-' + L.id, questionId: L.id + '-' + qid, skill: L.skill, prompt, choice, expected: ok,
        attempt, firstTry: attempt === 1, durationMs: Date.now() - t0, ts: Date.now(), type: 'question', level: p.level });
    } catch (err) { console.error(err); }
  }
  function practice(root, p, L, m, start) {
    const n = L.steps.length, res = { order: false, q: false };
    let order = U.shuffle([...Array(n).keys()]);
    while (order.every((x, i) => x === i)) order = U.shuffle(order);
    let picked = [], tries = 0; const t0 = Date.now();
    const promptO = 'Toque nas cenas na ordem em que aconteceram.';
    const drawOrder = msg => {
      root.innerHTML = `<section class="screen vm-practice">
        <h2 class="screen-title">O que aconteceu primeiro?</h2>
        <p class="screen-sub">${e(promptO)}</p>
        <div class="vm-order">${order.map(s => { const k = picked.indexOf(s); return `<button class="vm-ord ${k >= 0 ? 'on' : ''}" data-s="${s}" aria-label="${e(L.steps[s])}${k >= 0 ? '. Escolhida como ' + (k + 1) : ''}">${thumb(L, m.band, s + 1)}${k >= 0 ? `<b class="vm-num">${k + 1}</b>` : ''}</button>`; }).join('')}</div>
        <p class="vm-msg" aria-live="polite">${msg ? e(msg) : ''}</p>
        <div class="row" style="justify-content:center;margin-top:10px">${picked.length ? '<button class="btn secondary small" id="vundo">↩ Desfazer</button>' : ''}</div></section>`;
      U.$$('.vm-ord', root).forEach(b => b.onclick = () => {
        const s = +b.dataset.s; if (picked.includes(s)) return;
        picked.push(s); Audio.sfx('tap'); Audio.speak(L.steps[s]);
        if (picked.length < n) return drawOrder();
        tries++;
        const ok = picked.every((x, i) => x === i);
        record(p, L, 'ordem', promptO, picked.map(x => x + 1).join('-'), ok, tries, t0);
        if (ok) { res.order = tries === 1; Audio.sfx('expected'); Audio.speak('Isso! Primeiro, depois, por último.'); drawOrderDone(); }
        else if (tries < 2) { Audio.sfx('other'); picked = []; drawOrder('Quase! Lembre do vídeo e tente de novo.'); Audio.speak('Quase! Lembre do vídeo e tente de novo.'); }
        else { picked = [...Array(n).keys()]; Audio.speak('Veja a ordem certa.'); drawOrderDone(true); }
      });
      const u = U.$('#vundo', root); if (u) u.onclick = () => { picked.pop(); drawOrder(); };
    };
    const drawOrderDone = shown => {
      root.innerHTML = `<section class="screen vm-practice">
        <h2 class="screen-title">${shown ? 'A ordem certa é esta' : 'Muito bem!'}</h2>
        <ol class="vm-seq">${L.steps.map((s, i) => `<li>${thumb(L, m.band, i + 1)}<span><b>${i + 1}.</b> ${e(s)}</span></li>`).join('')}</ol>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn success" id="vgo">Continuar ➜</button></div></section>`;
      U.$('#vgo', root).onclick = () => { Audio.sfx('tap'); ask(); };
    };
    const ask = () => {
      const opts = U.shuffle([{ t: L.q.ok[0], i: L.q.ok[1], ok: true }].concat(L.q.bad.map(([t, i]) => ({ t, i, ok: false }))));
      let qt = 0; const tq = Date.now();
      root.innerHTML = `<section class="screen vm-practice">
        <h2 class="screen-title">${e(L.q.p)}</h2>
        <div class="vm-opts">${opts.map((o, i) => `<button class="btn secondary vm-opt" data-i="${i}"><span aria-hidden="true">${o.i}</span> ${e(o.t)}</button>`).join('')}</div>
        <p class="vm-msg" aria-live="polite"></p></section>`;
      Audio.speak(L.q.p);
      U.$$('.vm-opt', root).forEach(b => b.onclick = async () => {
        const o = opts[+b.dataset.i]; qt++;
        record(p, L, 'acao', L.q.p, o.t, o.ok, qt, tq);
        if (!o.ok) { Audio.sfx('other'); b.disabled = true; b.classList.add('off'); const msg = 'Hum, não foi isso. O que aconteceu no vídeo?'; U.$('.vm-msg', root).textContent = msg; Audio.speak(msg); return; }
        res.q = qt === 1; Audio.sfx('expected'); b.classList.add('ok');
        U.$$('.vm-opt', root).forEach(x => x.disabled = true);
        setTimeout(() => end(), 700);
      });
    };
    const end = async () => {
      const act = await missionActive(p.id, L.mission);
      const say = `Agora tente fazer igual ${art(L.kid)} ${name(L.kid)}, de verdade! ${act ? 'Essa é uma das suas missões da semana.' : 'Conte para um adulto quando conseguir.'}`;
      root.innerHTML = `<section class="screen vm-practice card" style="max-width:560px;margin:0 auto;text-align:center">
        <img src="${Char3D.src(L.kid, 'orgulho', p.age)}" alt="" style="width:150px;height:150px;object-fit:contain">
        <h2>Agora é com você!</h2><p>${e(say)}</p>
        <div class="row" style="justify-content:center"><button class="btn success" id="vfin">Pegar minhas estrelas ⭐</button></div></section>`;
      Audio.speak(say);
      U.$('#vfin', root).onclick = async () => {
        await markDone(p.id, L.id);
        const first = (res.order ? 1 : 0) + (res.q ? 1 : 0);
        const r = await Engine.award(p, { moduleId: MOD, activityId: 'video-' + L.id, stars: first === 2 ? 3 : 2, xp: 12, start, questions: 2, firstTry: first });
        App.go('reward', { result: Object.assign({ rate: first / 2, answered: 2, adaptMsg: null, moduleId: MOD }, r), module: MOD, again: 'vmodel', againParams: { id: L.id } }, { replace: true });
      };
    };
    drawOrder();
    Audio.speak(promptO);
  }

  /* ---------- Área dos responsáveis ---------- */
  async function parentCard(p) {
    const list = available(p), st = await load(p.id);
    if (!list.length) return '';
    return `<div class="card"><h3>🎬 Veja e faça (modelagem em vídeo)</h3>
      <p class="small muted">Vídeos curtos dos personagens fazendo a habilidade, passo a passo. Depois de assistir, a criança põe as cenas em ordem e responde o que o personagem fez. As respostas entram no domínio por habilidade e nas metas.</p>
      <table class="data"><thead><tr><th>Vídeo</th><th>Habilidade</th><th>Visto</th><th>Dica para a vida real</th></tr></thead><tbody>
      ${list.map(L => `<tr><td>${e(L.title)}</td><td>${e(L.skill)}</td><td>${st.done[L.id] ? U.fmtDate(st.done[L.id]) : '—'}</td><td class="small">${e(L.tip)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  return { LESSONS, screen, count, available, parentCard, cleanup: () => { if (App._vmCleanup) { App._vmCleanup(); App._vmCleanup = null; } } };
})();

;
/* ===== js/app.js ===== */
/* =========================================================
   app.js — inicialização, navegação entre telas, perfil
   ativo e aplicação das preferências de acessibilidade.
   ========================================================= */
'use strict';

const App = {
  profile: null,
  stack: [],
  unlockAll: false,
  _greeted: false,

  routes: {
    splash: (r, p) => Screens.splash(r, p),
    profiles: (r, p) => Screens.profiles(r, p),
    newProfile: (r, p) => Screens.newProfile(r, p),
    editProfile: (r, p) => Screens.editProfile(r, p),
    avatar: (r, p) => Screens.avatar(r, p),
    menu: (r, p) => UI.home(r, p),
    activities: (r, p) => UI.activities(r, p),
    challenges: (r, p) => UI.challenges(r, p),
    progress: (r, p) => UI.progress(r, p),
    profile: (r, p) => UI.profile(r, p),
    stories: (r, p) => Stories.list(r, p),
    story: (r, p) => Stories.play(r, p),
    situations: (r, p) => Situations.list(r, p),
    situation: (r, p) => Situations.play(r, p),
    journey: (r, p) => Journey.list(r, p),
    mission: (r, p) => Journey.mission(r, p),
    calm: (r, p) => Calm.screen(r, p),
    diary: (r, p) => Diary.screen(r, p),
    agenda: (r, p) => Agenda.screen(r, p),
    realm: (r, p) => RealMissions.screen(r, p),
    wardrobe: (r, p) => Wardrobe.screen(r, p),
    module: (r, p) => Screens.module(r, p),
    activity: (r, p) => Screens.activity(r, p),
    reward: (r, p) => Screens.reward(r, p),
    assess: (r, p) => Assess.screen(r, p),
    mystories: (r, p) => MyStories.screen(r, p),
    vmodel: (r, p) => VideoModel.screen(r, p),
    achievements: (r, p) => Screens.achievements(r, p),
    aac: (r, p) => Screens.aac(r, p),
    characters: (r, p) => Screens.characters(r, p),
    settings: (r, p) => Screens.settings(r, p),
    parent: (r, p) => Parent.screen(r, p),
    pro: (r, p) => Pro.screen(r, p),
    acesso: (r, p) => AssinaturaTela.screen(r, p)
  },
  /* Telas que exigem um jogador selecionado */
  needsProfile: ['characters', 'menu', 'activities', 'challenges', 'progress', 'profile', 'stories', 'story', 'situations', 'situation', 'journey', 'mission', 'calm', 'wardrobe', 'module', 'activity', 'reward', 'assess', 'mystories', 'vmodel', 'achievements', 'aac', 'avatar'],

  defaultPrefs(level) {
    return { volume: 0.6, music: true, musicTrack: level === 4 ? 'lofi' : level === 1 ? 'caixinha' : 'piano', musicVolume: 0.3, sfx: true, narration: level <= 3, voiceName: '', pitch: 1.05, speechRate: level === 1 ? 0.8 : 0.9, anim: 'normal', lowStim: false, highContrast: false, fontSize: level === 1 ? 'lg' : 'normal', lockSettings: false };
  },

  async init() {
    window.addEventListener('error', ev => { console.error(ev.error || ev.message); });
    window.addEventListener('unhandledrejection', ev => { console.error(ev.reason); U.toast('Algo não saiu como esperado. Tente novamente.', 'err'); });
    const ok = await DB.open();
    if (!ok) U.toast('Não foi possível usar o armazenamento local. O progresso não será salvo.', 'err', 6000);
    DB.requestPersistence();
    try { this.unlockAll = await DB.settings.get('unlockAll', false); } catch (e) { }
    if (typeof ContaTela !== 'undefined' && Nuvem.ativa()) {
      ContaTela.aoAbrir();          // volta do link do e-mail (não bloqueia a abertura)
      AssinaturaTela.aoAbrir();     // volta da página de pagamento
      await Assinatura.carregar();  // última confirmação guardada (vale 7 dias sem internet)
      Assinatura.atualizar().catch(() => { });
      if (typeof Sinc !== 'undefined') Sinc.ligar();   // sincronização automática (Etapa 7)
      setTimeout(() => ContaTela.conferirAceites(), 2500);   // novo aceite quando os textos mudam
    }
    await Voice.loadConfig();
    await Illu.load();
    U.$('#btn-back').innerHTML = Icons.get('back'); U.$('#btn-repeat').innerHTML = Icons.get('sound'); U.$('#btn-settings').innerHTML = Icons.get('settings'); U.$('#btn-calm').innerHTML = Icons.get('leaf');
    U.$('#btn-calm').onclick = () => { const c = this.stack[this.stack.length - 1]; if (c && c.name !== 'calm') this.go('calm'); };
    U.$('#backdrop').innerHTML = '<span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span>';
    UI.initNav();
    U.$('#btn-back').onclick = () => this.back();
    U.$('#btn-repeat').onclick = () => Audio.repeat();
    U.$('#btn-settings').onclick = () => this.openSettings();
    // Botão "voltar" do aparelho/navegador volta uma tela dentro do jogo
    try { history.pushState({ g: 1 }, ''); } catch (e) { }
    window.addEventListener('popstate', () => { this.back(); try { history.pushState({ g: 1 }, ''); } catch (e) { } });
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker não registrado', err));
    }
    this.go('splash', {}, { reset: true });
  },

  /** Navega para uma tela. opts: { replace, reset } */
  async go(name, params = {}, opts = {}) {
    if (!this.routes[name]) name = 'splash';
    if (this.needsProfile.includes(name) && !this.profile) name = 'profiles';
    // Sem versão gratuita: onde há conta na nuvem, jogar exige plano ou convite (a Área dos responsáveis fica sempre aberta)
    if (typeof Assinatura !== 'undefined' && Nuvem.ativa() && !['splash', 'parent', 'acesso'].includes(name)) {
      const criar = name === 'newProfile';
      const perfil = this.needsProfile.includes(name) ? this.profile : null;
      if (!Assinatura.permitidoAgora(perfil, { criar })) name = 'acesso';
    }
    const cur = this.stack[this.stack.length - 1];
    if (cur && cur.name === 'activity' && name !== 'reward') await Engine.abort();
    if (opts.reset) this.stack = [];
    else if (opts.replace) this.stack.pop();
    this.stack.push({ name, params });
    Audio.stopSpeech();
    Audio.sfx('whoosh');
    this.render();
  },

  back() {
    const cur = this.stack[this.stack.length - 1];
    if (cur && cur.name === 'activity') Engine.abort();
    Audio.sfx('back');
    if (this.stack.length > 1) this.stack.pop();
    else if (!cur || cur.name !== 'splash') this.stack = [{ name: 'splash', params: {} }];
    Audio.stopSpeech();
    this.render();
  },

  render() {
    const { name, params } = this.stack[this.stack.length - 1];
    if (typeof VideoModel !== 'undefined') VideoModel.cleanup();
    const root = U.$('#app');
    root.innerHTML = '';
    U.$('#topbar').classList.toggle('hidden', name === 'splash');
    document.body.dataset.screen = name;
    U.$('#btn-settings').classList.toggle('hidden', !this.profile || name === 'parent' || name === 'pro');
    U.$('#btn-back').classList.toggle('hidden', UI.ROOTS.includes(name) && !!this.profile);
    U.$('#btn-calm').classList.toggle('hidden', !this.profile || name === 'parent' || name === 'pro' || name === 'calm');
    UI.updateNav(name);
    this.updateTopbar();
    window.scrollTo(0, 0);
    try {
      const r = this.routes[name](root, params);
      if (r && r.catch) r.catch(err => { console.error(err); U.toast('Erro ao abrir a tela.', 'err'); });
    } catch (err) { console.error(err); U.toast('Erro ao abrir a tela.', 'err'); }
    root.focus({ preventScroll: true });
  },

  async setProfile(p) {
    p.prefs = Object.assign(this.defaultPrefs(p.level), p.prefs || {});
    Personal.ensure(p);
    Wardrobe.ensure(p);
    p.lastActive = Date.now();
    this.profile = p;
    if (typeof Mastery !== 'undefined') Mastery.refresh(p);
    if (typeof Goals !== 'undefined') Goals.refresh(p);
    this._greeted = false;
    this.applyPrefs(p.prefs);
    document.body.classList.toggle('teen', p.level === 4);
    document.body.classList.toggle('lvl1', p.level === 1);
    Personal.apply(p);
    Voice.setBand(Voice.bandForAge(p.age));
    try { await DB.profiles.save(p); } catch (e) { }
    this.updateTopbar();
  },

  applyPrefs(prefs) {
    const b = document.body.classList;
    b.toggle('low-stim', !!prefs.lowStim);
    b.toggle('high-contrast', !!prefs.highContrast);
    b.toggle('anim-slow', prefs.anim === 'slow');
    b.toggle('anim-off', prefs.anim === 'off');
    b.toggle('anim-force', prefs.anim === 'normal' || prefs.anim === 'slow');
    b.toggle('font-lg', prefs.fontSize === 'lg');
    b.toggle('font-xl', prefs.fontSize === 'xl');
    Audio.setPrefs(prefs);
  },

  updateTopbar() {
    const el = U.$('#topbar-player');
    const p = this.profile;
    const cur = this.stack[this.stack.length - 1];
    if (cur && cur.name === 'parent') { el.innerHTML = '<span class="name">Área dos responsáveis</span>'; return; }
    if (cur && cur.name === 'pro') { el.innerHTML = '<span class="name">Área do profissional</span>'; return; }
    const sub = cur && cur.name === 'menu' ? 'Que bom ver você!' : `Nível ${p ? Engine.playerLevel(p.xp) : 1} · ${p ? p.stars || 0 : 0} estrelas`;
    el.innerHTML = p
      ? `<div class="mini-avatar">${Wardrobe.photo(p, { headOnly: true })}<span class="online" aria-hidden="true"></span></div><div style="min-width:0"><div class="name">${U.esc(p.avatar.charName || p.name)}</div><div class="stats">${sub}</div></div>`
      : '<span class="name">Conexões</span>';
  },

  async openSettings() {
    if (!this.profile) return;
    if (this.profile.prefs && this.profile.prefs.lockSettings && !(await Parent.verify())) return;
    this.go('settings');
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());

;
/* ===== js/areas/usetest.js ===== */
/* =========================================================
   usetest.js — MODO DE TESTE DE USO
   Ligado por perfil na área dos responsáveis (👤 Perfil e ajustes).
   Enquanto ligado, registra só no aparelho:
   • cada tela aberta e quanto tempo ficou nela;
   • toques "sem efeito" (fora de botões e opções), com a posição;
   • uso do botão voltar, rodadas abandonadas, dicas e respostas.
   Nada é enviado para fora. O relatório sai como planilha.
   ========================================================= */
'use strict';

const UseTest = (() => {
  const KEY = pid => 'usetest:' + pid;
  const MAX = 4000;
  const NAMES = {
    splash: 'Abertura', profiles: 'Escolher jogador', menu: 'Início', activities: 'Atividades', challenges: 'Desafios', progress: 'Progresso', profile: 'Perfil',
    stories: 'Histórias e Momentos (lista)', story: 'Histórias e Momentos (história)', situations: 'Vivendo Situações (lista)', situation: 'Vivendo Situações (cena)',
    journey: 'Minha Jornada', mission: 'Missão da jornada', calm: 'Espaço de tranquilidade', diary: 'Diário de emoções', agenda: 'Agenda', realm: 'Missões da semana',
    wardrobe: 'Roupas do personagem', module: 'Entrada do módulo', activity: 'Rodada de perguntas', reward: 'Recompensa', assess: 'Descoberta (avaliação)',
    mystories: 'Minhas histórias', achievements: 'Conquistas', aac: 'Prancha de comunicação', characters: 'Personagens', settings: 'Configurações', parent: 'Área dos responsáveis',
    avatar: 'Avatar', newProfile: 'Novo jogador', editProfile: 'Editar jogador'
  };
  const label = n => NAMES[n] || n;
  let buf = [], cur = null, timer = null, activeId = null;

  const on = () => !!(App.profile && App.profile.usabilityTest);
  async function load(pid) { try { return (await DB.settings.get(KEY(pid), [])) || []; } catch (e) { return []; } }
  async function flush() {
    timer = null;
    if (!buf.length || !activeId) return;
    const pid = activeId, add = buf; buf = [];
    const list = (await load(pid)).concat(add).slice(-MAX);
    try { await DB.settings.set(KEY(pid), list); } catch (e) { console.error(e); }
  }
  function log(ev) {
    if (!on()) return;
    if (activeId !== App.profile.id) { if (buf.length) flush(); activeId = App.profile.id; }
    buf.push(Object.assign({ ts: Date.now(), screen: cur ? cur.name : null }, ev));
    if (!timer) timer = setTimeout(flush, 1500);
  }

  /* ---- telas ---- */
  function screenStart(name) {
    const now = Date.now();
    if (cur && on()) log({ t: 'saiu', screen: cur.name, ms: now - cur.ts, deadTaps: cur.dead });
    cur = { name, ts: now, dead: 0 };
    log({ t: 'tela', screen: name });
  }

  /* ---- toques sem efeito ---- */
  const INTERACTIVE = 'button, a, input, select, textarea, label, summary, [role="button"], [role="slider"], [tabindex]:not(#app):not([tabindex="-1"]), .option, .act-card, .feature-card, .c3d, .emo-card, .aac-btn, [draggable="true"], canvas, .pill[data-emo], .pill[data-st]';
  function onTap(ev) {
    if (!on()) return;
    const t = ev.target;
    if (!(t instanceof Element) || t.closest(INTERACTIVE)) return;
    if (cur && (cur.name === 'parent' || cur.name === 'pro')) return;   // toques do adulto na área dos responsáveis não contam
    if (cur) cur.dead++;
    const vw = Math.max(1, window.innerWidth), vh = Math.max(1, window.innerHeight);
    const what = (t.className && typeof t.className === 'string' ? '.' + t.className.trim().split(/\s+/).slice(0, 2).join('.') : '') || t.tagName.toLowerCase();
    log({ t: 'toque-sem-efeito', x: Math.round(100 * ev.clientX / vw), y: Math.round(100 * ev.clientY / vh), el: what, txt: (t.textContent || '').trim().slice(0, 40) });
  }

  /* ---- ganchos no jogo (sem mudar o comportamento) ---- */
  function hook() {
    const render = App.render.bind(App);
    App.render = function () { const top = this.stack[this.stack.length - 1]; screenStart(top ? top.name : '?'); return render(); };
    const back = App.back.bind(App);
    App.back = function () { log({ t: 'voltar' }); return back(); };
    const abort = Engine.abort;
    Engine.abort = async function () { const r = Engine.getRound(); if (r) log({ t: 'abandonou-rodada', module: r.moduleId, done: r.index, total: r.questions.length }); return abort.apply(this, arguments); };
    const markHint = Engine.markHint;
    Engine.markHint = function (level) { log({ t: 'dica', level }); return markHint.apply(this, arguments); };
    const answer = Engine.answer;
    Engine.answer = async function () { const q = Engine.current(); const res = await answer.apply(this, arguments); if (res) log({ t: 'resposta', module: (Engine.getRound() || {}).moduleId, skill: q && q.skill, expected: res.expected, attempt: res.attempt }); return res; };
    document.addEventListener('click', onTap, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { log({ t: 'app-em-segundo-plano' }); flush(); } else log({ t: 'app-voltou' }); });
    window.addEventListener('pagehide', flush);
  }

  /* ---- relatório ---- */
  function sessions(evs) {
    const out = []; let s = null;
    evs.forEach(e => { if (!s || e.ts - s.end > 30 * 60000) { s = { start: e.ts, end: e.ts, evs: [] }; out.push(s); } s.end = e.ts; s.evs.push(e); });
    return out;
  }
  async function summary(pid) {
    const evs = await load(pid);
    const ss = sessions(evs);
    return { events: evs.length, sessions: ss.length, dead: evs.filter(e => e.t === 'toque-sem-efeito').length, aband: evs.filter(e => e.t === 'abandonou-rodada').length, last: evs.length ? evs[evs.length - 1].ts : null };
  }
  async function report(p) {
    await flush();
    const evs = await load(p.id);
    if (!evs.length) return null;
    const ss = sessions(evs);
    const modName = id => { const m = Content.modInfo ? Content.modInfo(id) : null; return m ? m.title : (id == null ? '' : String(id)); };
    const visits = [];
    ss.forEach((s, k) => {
      let open = null;
      s.evs.forEach(e => {
        if (e.t === 'tela') { open = { sess: k + 1, start: e.ts, screen: e.screen, ms: null, dead: 0, back: 0, hints: 0, answers: 0, ok: 0, aband: '' }; visits.push(open); }
        else if (!open) return;
        else if (e.t === 'saiu') open.ms = e.ms;
        else if (e.t === 'toque-sem-efeito') open.dead++;
        else if (e.t === 'voltar') open.back++;
        else if (e.t === 'dica') open.hints++;
        else if (e.t === 'resposta' && e.attempt === 1) { open.answers++; if (e.expected) open.ok++; }
        else if (e.t === 'abandonou-rodada') open.aband = `Sim (${e.done} de ${e.total})`;
      });
    });
    const byScreen = {};
    visits.forEach(v => { const b = (byScreen[v.screen] = byScreen[v.screen] || { n: 0, ms: 0, msN: 0, dead: 0, back: 0, aband: 0 }); b.n++; if (v.ms != null) { b.ms += v.ms; b.msN++; } b.dead += v.dead; b.back += v.back; if (v.aband) b.aband++; });
    const sec = ms => ms == null ? '' : Math.round(ms / 100) / 10;
    const EV = { tela: 'Abriu a tela', saiu: 'Saiu da tela', 'toque-sem-efeito': 'Toque sem efeito', voltar: 'Botão voltar', 'abandonou-rodada': 'Abandonou a rodada', dica: 'Recebeu dica', resposta: 'Respondeu', 'app-em-segundo-plano': 'Saiu do app', 'app-voltou': 'Voltou ao app' };
    return Xlsx.build([
      { name: 'Resumo por tela', widths: [34, 10, 16, 18, 14, 16], rows: [['Tela', 'Visitas', 'Tempo médio (s)', 'Toques sem efeito', 'Voltar', 'Rodadas abandonadas'],
        ...Object.entries(byScreen).sort((a, b) => b[1].dead - a[1].dead || b[1].n - a[1].n).map(([s, b]) => [label(s), b.n, b.msN ? Math.round(b.ms / b.msN / 100) / 10 : '', b.dead, b.back, b.aband])] },
      { name: 'Telas visitadas', widths: [8, 18, 34, 12, 16, 8, 8, 18, 14, 18], rows: [['Sessão', 'Início', 'Tela', 'Tempo (s)', 'Toques sem efeito', 'Voltar', 'Dicas', 'Respostas (1ª tentativa)', 'Esperadas', 'Abandonou a rodada?'],
        ...visits.map(v => [v.sess, new Date(v.start), label(v.screen), sec(v.ms), v.dead, v.back, v.hints, v.answers, v.ok, v.aband])] },
      { name: 'Eventos', widths: [18, 30, 22, 50], rows: [['Quando', 'Tela', 'Evento', 'Detalhe'],
        ...evs.map(e => [new Date(e.ts), label(e.screen), EV[e.t] || e.t,
          e.t === 'toque-sem-efeito' ? `posição ${e.x}% × ${e.y}% · ${e.el}${e.txt ? ' · "' + e.txt + '"' : ''}`
          : e.t === 'saiu' ? `${sec(e.ms)} s · ${e.deadTaps || 0} toque(s) sem efeito`
          : e.t === 'abandonou-rodada' ? `${modName(e.module)}: ${e.done} de ${e.total} perguntas`
          : e.t === 'resposta' ? `${e.skill || ''} · ${e.expected ? 'esperada' : 'outra'} · tentativa ${e.attempt}`
          : e.t === 'dica' ? `nível ${e.level}` : ''])] },
      { name: 'Sobre', widths: [24, 70], rows: [['Campo', 'Valor'], ['Jogador', p.name], ['Idade', p.age], ['Sessões', ss.length], ['Gerado em', new Date()],
        ['Toque sem efeito', 'Toque fora de botões, opções e personagens: pode indicar que a criança achou que algo era clicável.'],
        ['Sessão', 'Uso contínuo; mais de 30 minutos parado começa uma nova sessão.']] }
    ]);
  }
  async function clear(pid) { buf = []; await DB.settings.set(KEY(pid), []); }

  /** Cartão na aba Perfil e ajustes. */
  async function parentCard(p, onChange) {
    const s = await summary(p.id);
    const el = U.el(`<div class="card"><h3>🧪 Modo de teste de uso</h3>
      <div class="setting"><div><div class="s-label">Registrar o uso deste jogador</div><div class="s-desc">Para o teste com crianças: registra, só neste aparelho, o tempo em cada tela, toques fora dos botões, uso do voltar e rodadas abandonadas. Desligue no fim da sessão.</div></div>
        <label class="switch"><input type="checkbox" id="ut-on" ${p.usabilityTest ? 'checked' : ''}><span class="track"></span></label></div>
      <p class="small muted">${s.events ? `${s.sessions} sessão(ões) registrada(s) · ${s.dead} toque(s) sem efeito · ${s.aband} rodada(s) abandonada(s) · último registro em ${U.fmtDateTime(s.last)}` : 'Nenhum registro de teste ainda.'}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn secondary small" id="ut-dl" ${s.events ? '' : 'disabled'}>📊 Baixar relatório do teste</button><button class="btn secondary small" id="ut-clr" ${s.events ? '' : 'disabled'}>Apagar registros do teste</button></div></div>`);
    U.$('#ut-on', el).onchange = async ev => {
      p.usabilityTest = ev.target.checked;
      await DB.profiles.save(p);
      if (App.profile && App.profile.id === p.id) App.profile.usabilityTest = p.usabilityTest;
      U.toast(p.usabilityTest ? 'Modo de teste ligado para ' + p.name + '.' : 'Modo de teste desligado.', 'ok');
      if (onChange) onChange();
    };
    U.$('#ut-dl', el).onclick = async () => {
      try { const blob = await report(p); if (!blob) return U.toast('Sem registros.'); if (await U.download(`teste-de-uso-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey()}.xlsx`, blob)) U.toast('Relatório gerado.', 'ok'); }
      catch (err) { console.error(err); U.toast('Não foi possível gerar o relatório.', 'err'); }
    };
    U.$('#ut-clr', el).onclick = async () => { if (await U.confirm('Apagar registros', `Apagar os registros do teste de uso de ${p.name}? As respostas do jogo continuam.`, 'Apagar', 'danger')) { await clear(p.id); U.toast('Registros apagados.', 'ok'); if (onChange) onChange(); } };
    return el;
  }

  hook();
  return { log, report, summary, clear, parentCard, flush, label };
})();

;
