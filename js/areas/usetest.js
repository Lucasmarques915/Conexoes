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
