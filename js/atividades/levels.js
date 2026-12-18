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
