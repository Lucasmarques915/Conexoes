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
