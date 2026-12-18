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
