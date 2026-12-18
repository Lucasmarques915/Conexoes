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
