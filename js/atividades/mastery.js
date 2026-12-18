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
