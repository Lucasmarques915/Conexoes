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
