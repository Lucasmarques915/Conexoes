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
