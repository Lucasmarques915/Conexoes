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
