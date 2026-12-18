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
