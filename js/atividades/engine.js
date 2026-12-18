/* =========================================================
   engine.js — lógica do jogo: montagem das rodadas,
   dificuldade adaptativa, registro de respostas,
   pontuação, estrelas, medalhas e desbloqueios.
   ========================================================= */
'use strict';

const Engine = (() => {
  const ROUND_SIZE = 5;
  let round = null;

  /* ---------- Dificuldade ---------- */
  function optionCount(level, offset, isEmotion) {
    let base = isEmotion ? [0, 2, 3, 4, 4][level] : [0, 2, 3, 3, 3][level];
    return Math.max(2, Math.min(isEmotion ? 4 : 3, base + offset));
  }

  /** Seleciona perguntas do nível; com desempenho alto inclui o nível seguinte. */
  function poolFor(moduleId, level, offset, placeId, profile, diff, qp) {
    let all = Content.questionsFor(moduleId, profile);
    if (placeId) all = all.filter(q => q.place === placeId);
    // itens marcados com "d" só aparecem a partir daquele nível de dificuldade
    // (com qp, cada pergunta usa o nível da própria habilidade)
    const dOf = q => (qp ? qp(q).diff : diff) || 2, oOf = q => (qp ? qp(q).offset : offset);
    const byDiff = all.filter(q => !q.d || q.d <= dOf(q));
    if (byDiff.length >= 2) all = byDiff;
    let pool = all.filter(q => q.levels.includes(level));
    if (level < 4) pool = pool.concat(all.filter(q => oOf(q) > 0 && q.levels.includes(level + 1) && !pool.includes(q)));
    if (pool.length < 2) pool = pool.concat(all.filter(q => !pool.includes(q) && (q.levels.includes(level - 1) || q.levels.includes(level + 1))));
    if (!pool.length) pool = all;
    return pool;
  }

  function emotionsFor(level) { return Content.EMOTIONS.filter(e => e.levels.some(l => l <= level)); }

  /** Outra criança do mesmo gênero da personagem da pergunta, para os rostos das opções combinarem com ela. */
  const isFem = k => (typeof Char3D !== 'undefined' && Char3D.isFemale ? Char3D.isFemale(k) : ['bia', 'jessye', 'lia'].includes(k));
  function sameGender(npc) {
    const f = isFem(npc);
    const pool = Content.NPCS.filter(k => k !== npc && isFem(k) === f);
    return U.pick(pool.length ? pool : Content.NPCS.filter(k => k !== npc));
  }

  /** Transforma a pergunta do conteúdo em pergunta pronta (opções resolvidas). */
  /* ---------- Variação de personagens ----------
     A mesma situação aparece com outro personagem do mesmo gênero (os pronomes continuam certos),
     para a criança reconhecer a habilidade em pessoas diferentes e não decorar a imagem.
     Dentro da rodada, prefere quem apareceu menos. */
  let usedInRound = {};
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function varyCast(q) {
    const cast = ((q.visual && q.visual.chars) || []).map(c => c.npc).filter(n => Content.NPCS.includes(n));
    if (!cast.length || q.fixedCast || Math.random() < 0.35) { cast.forEach(n => { usedInRound[n] = (usedInRound[n] || 0) + 1; }); return q; }
    const map = {}; const taken = new Set();
    cast.forEach(n => {
      if (map[n]) return;
      const pool = U.shuffle(Content.NPCS.filter(k => isFem(k) === isFem(n) && !taken.has(k) && !cast.some(c => c !== n && c === k)));
      pool.sort((a, b) => (usedInRound[a] || 0) - (usedInRound[b] || 0));
      const to = pool[0] || n; map[n] = to; taken.add(to);
      usedInRound[to] = (usedInRound[to] || 0) + 1;
    });
    if (cast.every(n => map[n] === n)) return q;
    const pairs = Object.entries(map).filter(([a, b]) => a !== b).map(([a, b]) => [Char3D.names(a), Char3D.names(b)]);
    const re = new RegExp(`(^|[^\\wÀ-ú])(${pairs.map(([a]) => esc(a)).join('|')})(?=$|[^\\wÀ-ú])`, 'g');
    const swap = t => (typeof t === 'string' ? t.replace(re, (m, pre, name) => pre + pairs.find(([a]) => a === name)[1]) : t);
    const v = Object.assign({}, q, { prompt: swap(q.prompt), narration: swap(q.narration) });
    v.visual = Object.assign({}, q.visual, { chars: q.visual.chars.map(c => Object.assign({}, c, { npc: map[c.npc] || c.npc })) });
    if (q.options) v.options = q.options.map(o => Object.assign({}, o, { text: swap(o.text), imgText: o.imgText || o.text, feedback: swap(o.feedback), record: o.record }));
    return v;
  }

  function prepare(q0, level, offset, diff) {
    const q = q0.game ? q0 : varyCast(q0);
    const p = Object.assign({}, q);
    p.diff = diff || 2;
    // concordância com o personagem principal da cena ({@masc|fem}), pelo cadastro do personagem
    if (typeof Gender !== 'undefined') {
      const who = Gender.mainChar(q);
      ['prompt', 'narration', 'explain'].forEach(k => { if (typeof p[k] === 'string') p[k] = Gender.charText(p[k], who); });
      if (q.options) p.options = q.options.map(o => Object.assign({}, o, { text: Gender.charText(o.text, who), feedback: Gender.charText(o.feedback, who) }));
    }
    if (q.game) return p;   // minijogos montam a própria interação (games.js)
    const isEmotion = q.kind && q.kind.startsWith('emotion');
    const n = optionCount(level, offset, isEmotion);
    if (isEmotion) {
      const target = Content.emo(q.emotion);
      const clash = (x, y) => Content.CONFUSABLE.some(([m, n]) => (m === x && n === y) || (m === y && n === x));
      // em perguntas de reconhecer rostos só entram emoções que têm imagem própria
      const needFace = q.kind !== 'emotion-situation';
      let candidates = U.shuffle(emotionsFor(level).filter(e => e.id !== target.id && !clash(e.id, target.id) && (!needFace || Char3D.has(e.id))));
      const distract = [];
      candidates.forEach(c => { if (distract.length < n - 1 && !distract.some(d => clash(d.id, c.id))) distract.push(c); });
      const set = U.shuffle([target, ...distract]);
      if (q.kind === 'emotion-pick') {
        const npcs = U.shuffle(Content.NPCS);
        p.options = set.map((e, i) => {
          const who = Char3D.names(npcs[i]);
          return {
            text: who, char: npcs[i], emotionId: e.id, record: `${who} (${e.label})`, expected: e.id === target.id,
            feedback: e.id === target.id ? `Isso! ${who} mostra ${target.label.toLowerCase()}. ${target.desc}` : `${who} está mostrando ${e.label.toLowerCase()}. Procure quem mostra ${target.label.toLowerCase()}: ${target.desc}`
          };
        });
        p.faceOptions = true;
      } else {
        if (q.kind === 'emotion-face') {
          const npc = U.shuffle(Content.NPCS).sort((a, b) => (usedInRound[a] || 0) - (usedInRound[b] || 0))[0];
          usedInRound[npc] = (usedInRound[npc] || 0) + 1;
          p.visual = { char: npc, emo: target.id };
          p.prompt = `Como você acha que ${Char3D.names(npc)} está se sentindo?`;
          p.optChar = sameGender(npc);   // rostos das opções: outra criança do mesmo gênero (Lucas → Téo; Bia → Jessye ou Lia)
        } else {
          const sit = ((q.visual && q.visual.chars) || [])[0];
          p.optChar = sit ? sameGender(sit.npc) : U.pick(Content.NPCS);
        }
        // forma da alternativa pela pergunta: "Como X está se sentindo?" → estado (Frustrada); "Qual emoção?" → nome (Frustração)
        const who = q.kind === 'emotion-face' ? p.visual.char : ((q.visual && q.visual.chars) || [])[0] && q.visual.chars[0].npc;
        const fem = typeof Gender !== 'undefined' && Gender.charFemale(who);
        const form = typeof Gender !== 'undefined' ? Gender.formOf(p) : 'emocao';
        p.answerForm = form; p.charFemale = fem; p.mainChar = who || null;
        const txt = id => (typeof Gender !== 'undefined' ? Gender.emoAnswer(id, form, fem) : Content.emo(id).label);
        const rightTxt = target.desc;   // a frase com concordância ("ela está frustrada") vem do Narrator (correctEmotion)
        p.options = set.map(e => ({
          text: txt(e.id), imgText: e.label, headEmo: Char3D.has(e.id) ? e.id : null, icon: e.emoji, emotionId: e.id, expected: e.id === target.id,
          feedback: e.id === target.id ? rightTxt : (q.kind === 'emotion-situation'
            ? `As pessoas podem sentir coisas diferentes, e tudo bem. Nessa situação, muitas pessoas sentiriam ${target.label.toLowerCase()}. ${target.desc}`
            : `Observe as sobrancelhas, os olhos, a boca e o corpo. ${target.desc}`)
        }));
      }
    } else {
      const exp = U.shuffle(q.options.filter(o => o.expected));
      const oth = U.shuffle(q.options.filter(o => !o.expected));
      const take = [exp[0]];
      const rest = U.shuffle(exp.slice(1).concat(oth));
      // garante ao menos uma alternativa diferente
      if (oth.length && n >= 2) { take.push(oth[0]); rest.splice(rest.indexOf(oth[0]), 1); }
      while (take.length < n && rest.length) take.push(rest.shift());
      p.options = U.shuffle(take);
    }
    return p;
  }

  /* ---------- Rodada ---------- */
  function start(profile, moduleId, opts = {}) {
    const level = profile.level;
    // dificuldade: automática (adaptive.js) ou a escolhida pelos responsáveis
    const ap = typeof Adaptive !== 'undefined' ? Adaptive.params(profile, moduleId) : null;
    const diff = ap ? ap.diff : (typeof Personal !== 'undefined' ? Personal.difficulty(profile, moduleId) : 2);
    const offset = ap ? ap.offset : ((profile.adapt && profile.adapt[moduleId]) || 0) + (diff - 2);
    usedInRound = {};
    // nível por habilidade: cada pergunta usa o nível da habilidade dela (adaptive.js)
    const qpCache = new Map();
    const qp = (ap && ap.auto && Adaptive.qParams) ? (q => { if (!qpCache.has(q)) qpCache.set(q, Adaptive.qParams(profile, q, moduleId)); return qpCache.get(q); }) : null;
    const pool = U.shuffle(poolFor(moduleId, level, offset, opts.placeId, profile, diff, qp));
    // revisão espaçada e metas do PEI/PTI: essas habilidades vêm primeiro (até metade da rodada)
    if (typeof Mastery !== 'undefined' || typeof Goals !== 'undefined') {
      const due = new Set([...(typeof Mastery !== 'undefined' ? Mastery.cached(profile) : []), ...(typeof Goals !== 'undefined' ? Goals.cached(profile) : [])]);
      if (due.size) {
        const rev = pool.filter(q => due.has(q.skill)), rest = pool.filter(q => !due.has(q.skill));
        const cap = Math.max(1, Math.ceil(((typeof Personal !== 'undefined' ? Personal.roundSize(profile) : ROUND_SIZE)) / 2));
        pool.splice(0, pool.length, ...rev.slice(0, cap), ...rest, ...rev.slice(cap));
      }
    }
    const want = typeof Personal !== 'undefined' ? Personal.roundSize(profile) : ROUND_SIZE;
    const size = opts.placeId ? Math.min(pool.length, 4) : Math.min(want, pool.length);
    round = {
      profileId: profile.id, moduleId, placeId: opts.placeId || null, level, offset,
      activityId: opts.placeId ? `m${moduleId}-${opts.placeId}` : `m${moduleId}-rodada`,
      diff, rung: ap ? ap.rung : null, auto: !!(ap && ap.auto), raw: pool.slice(0, size), live: 0, streak: [],
      qp: pool.slice(0, size).map(q => qp ? qp(q) : { diff, offset, level: null, area: typeof Adaptive !== 'undefined' && Adaptive.areaOf ? Adaptive.areaOf(q, moduleId) : null }),
      questions: pool.slice(0, size).map(q => { const x = qp ? qp(q) : null; return prepare(q, level, x ? x.offset : offset, x ? x.diff : diff); }),
      index: 0, start: Date.now(), qStart: Date.now(), attemptsOnQ: 0,
      results: [] // {questionId, firstTryExpected, attempts}
    };
    return round;
  }

  function current() { return round && round.questions[round.index]; }
  /** Habilidade e nível da pergunta atual. */
  function qInfo() { return (round && round.qp && round.qp[round.index]) || { area: null, level: null }; }

  /** Adaptação dentro da rodada: muda o número de opções das próximas perguntas. */
  function liveAdapt(firstTryOk) {
    if (!round || !round.auto || typeof Adaptive === 'undefined') return;
    round.streak.push(firstTryOk ? 1 : 0);
    const shift = Adaptive.liveShift(round.streak);
    if (!shift) return;
    const live = Math.max(-1, Math.min(1, round.live + shift));
    round.streak = [];
    if (live === round.live) return;
    round.live = live;
    for (let i = round.index + 1; i < round.questions.length; i++) {
      if (round.raw[i] && !round.raw[i].game) round.questions[i] = prepare(round.raw[i], round.level, round.qp[i].offset + live, round.qp[i].diff);
    }
  }

  /** Registra a resposta escolhida. Retorna { expected, option }. */
  async function answer(optIndex) {
    const q = current(); if (!q) return null;
    const opt = q.options[optIndex];
    round.attemptsOnQ++;
    const rec = {
      profileId: round.profileId, module: round.moduleId, activityId: round.activityId, questionId: q.id, skill: q.skill,
      prompt: q.prompt, choice: opt.record || opt.text, expected: !!opt.expected, attempt: round.attemptsOnQ,
      firstTry: round.attemptsOnQ === 1, durationMs: Date.now() - round.qStart, ts: Date.now(), type: 'question', level: round.level, hint: round.hintOnQ || 0,
      rung: round.rung, options: q.options ? q.options.length : null, area: qInfo().area, skillLevel: qInfo().level
    };
    if (round.attemptsOnQ === 1) liveAdapt(!!opt.expected);
    try { await DB.attempts.add(rec); } catch (e) { console.error(e); U.toast('Não foi possível salvar a resposta.', 'err'); }
    let r = round.results.find(x => x.questionId === q.id);
    if (!r) { r = { questionId: q.id, skill: q.skill, area: qInfo().area, firstTryExpected: !!opt.expected, attempts: 0, reached: false, hint: round.hintOnQ || 0, ms: rec.durationMs }; round.results.push(r); }
    r.attempts = round.attemptsOnQ;
    if (opt.expected) r.reached = true;
    return { expected: !!opt.expected, option: opt, attempt: round.attemptsOnQ };
  }

  /** Registra o resultado de um minijogo (arrastar, memória, sequência...). */
  async function answerResult(res) {
    const q = current(); if (!q) return null;
    round.attemptsOnQ++;
    const rec = {
      profileId: round.profileId, module: round.moduleId, activityId: round.activityId, questionId: q.id, skill: q.skill,
      prompt: q.prompt, choice: res.choice || (res.expected ? 'Concluiu' : 'Tentou'), expected: !!res.expected, attempt: round.attemptsOnQ,
      firstTry: round.attemptsOnQ === 1, durationMs: Date.now() - round.qStart, ts: Date.now(), type: 'question', level: round.level, game: q.game || null, rung: round.rung,
      hint: round.hintOnQ || 0, area: qInfo().area, skillLevel: qInfo().level
    };
    if (round.attemptsOnQ === 1) liveAdapt(!!res.expected);
    try { await DB.attempts.add(rec); } catch (e) { console.error(e); }
    let r = round.results.find(x => x.questionId === q.id);
    if (!r) { r = { questionId: q.id, skill: q.skill, area: qInfo().area, firstTryExpected: !!res.expected && round.attemptsOnQ === 1, attempts: 0, reached: false, hint: round.hintOnQ || 0, ms: rec.durationMs }; round.results.push(r); }
    r.attempts = round.attemptsOnQ;
    if (res.expected) r.reached = true;
    return { expected: !!res.expected, attempt: round.attemptsOnQ };
  }

  /** Registra uma experiência fora das rodadas (histórias, situações, missões) e dá a recompensa. */
  async function award(profile, o) {
    const oldStars = profile.stars || 0;
    const stars = o.stars || 1, xp = o.xp || 10;
    profile.xp = (profile.xp || 0) + xp;
    profile.stars = oldStars + stars;
    profile.lastActive = Date.now();
    try {
      await DB.sessions.add({
        profileId: profile.id, module: o.moduleId, activityId: o.activityId, placeId: null, level: profile.level,
        start: o.start || Date.now(), end: Date.now(), durationMs: Date.now() - (o.start || Date.now()), questions: o.questions || 0,
        firstTryExpected: o.firstTry || 0, starsEarned: stars, xpEarned: xp, completed: true, day: U.dayKey()
      });
    } catch (e) { console.error(e); }
    const stats = await statsFor(profile);
    profile.medals = profile.medals || [];
    const newMedals = Content.MEDALS.filter(m => !profile.medals.includes(m.id) && m.test(stats));
    newMedals.forEach(m => profile.medals.push(m.id));
    try { await DB.profiles.save(profile); } catch (e) { console.error(e); }
    return { xp, stars, newMedals, unlocks: unlockedBetween(oldStars, profile.stars) };
  }

  /** Registra um evento simples (pedido de ajuda, pausa, sentimento escolhido). */
  async function logEvent(profileId, o) {
    try { await DB.attempts.add(Object.assign({ profileId, attempt: 1, firstTry: true, durationMs: 0, ts: Date.now(), expected: null }, o)); } catch (e) { console.error(e); }
  }

  function next() {
    // garante resultado mesmo se a pergunta foi pulada sem resposta
    const q = current();
    if (q && !round.results.find(x => x.questionId === q.id)) round.results.push({ questionId: q.id, skill: q.skill, area: qInfo().area, firstTryExpected: false, attempts: 0, reached: false, skipped: true });
    round.index++; round.attemptsOnQ = 0; round.hintOnQ = 0; round.qStart = Date.now();
    return round.index < round.questions.length;
  }

  /* ---------- Estatísticas para medalhas ---------- */
  async function statsFor(profile) {
    const sess = (await DB.sessions.byProfile(profile.id)).filter(s => s.completed);
    const atts = await DB.attempts.byProfile(profile.id);
    const byModule = {};
    sess.forEach(s => { byModule[s.module] = (byModule[s.module] || 0) + 1; });
    return {
      rounds: sess.length, byModule, stars: profile.stars,
      newModules: [6, 7, 8, 9, 10].filter(m => byModule[m]).length,
      missions: Object.values(profile.journey || {}).reduce((a, j) => a + (j.completed || 0), 0),
      calm: atts.filter(a => a.type === 'calm').length,
      places: new Set(sess.filter(s => s.placeId).map(s => s.placeId)).size,
      retries: atts.filter(a => a.type === 'question' && a.attempt > 1).length
    };
  }

  function unlockedBetween(oldStars, newStars) {
    const list = [];
    Avatar.CATEGORIES.forEach(c => c.items.forEach(it => { if (it.unlockAt && it.unlockAt > oldStars && it.unlockAt <= newStars) list.push(`${c.label}: ${it.label}`); }));
    Content.PLACES.forEach(p => { if (p.unlockAt && p.unlockAt > oldStars && p.unlockAt <= newStars) list.push(`Lugar: ${p.name}`); });
    return list;
  }

  /** Encerra a rodada concluída: XP, estrelas, adaptação, medalhas. */
  async function finish(profile) {
    if (typeof Mastery !== 'undefined') setTimeout(() => Mastery.refresh(profile), 0);
    if (typeof Goals !== 'undefined') setTimeout(() => Goals.refresh(profile), 0);   // atualiza as revisões depois da rodada
    const r = round; round = null;
    const answered = r.results.filter(x => !x.skipped);
    const firstTry = answered.filter(x => x.firstTryExpected).length;
    const rate = answered.length ? firstTry / answered.length : 0;
    let xp = 0;
    answered.forEach(x => { xp += x.firstTryExpected ? 10 : x.reached ? 6 : 3; });
    const stars = 1 + (rate >= 0.5 ? 1 : 0) + (rate >= 0.8 ? 1 : 0);

    const oldStars = profile.stars || 0;
    profile.xp = (profile.xp || 0) + xp;
    profile.stars = oldStars + stars;
    profile.adapt = profile.adapt || {};
    let adaptMsg = null;
    if (typeof Adaptive !== 'undefined' && Adaptive.isAuto(profile)) {
      Adaptive.afterRound(profile, r.moduleId, r.results);   // degrau do módulo (continuidade dos relatórios)
      const ch = Adaptive.afterRoundSkills(profile, r.results, r.moduleId);   // nível de cada habilidade: sobe ou desce, sem escolha da criança
      if (ch.some(c => c.to > c.from)) adaptMsg = 'Novos desafios liberados!';
    } else {
      if (typeof Adaptive !== 'undefined') { Adaptive.afterRound(profile, r.moduleId, r.results); Adaptive.afterRoundSkills(profile, r.results, r.moduleId); }   // só registra
      const prevOffset = profile.adapt[r.moduleId] || 0;
      if (answered.length >= 3 && rate >= 0.8 && prevOffset < 1) { profile.adapt[r.moduleId] = prevOffset + 1; adaptMsg = 'Novos desafios liberados neste módulo!'; }
      else if (answered.length >= 3 && rate <= 0.4 && prevOffset > -1) { profile.adapt[r.moduleId] = prevOffset - 1; }
    }
    profile.lastActive = Date.now();

    const session = {
      profileId: profile.id, module: r.moduleId, activityId: r.activityId, placeId: r.placeId, level: r.level,
      start: r.start, end: Date.now(), durationMs: Date.now() - r.start, questions: answered.length,
      firstTryExpected: firstTry, starsEarned: stars, xpEarned: xp, completed: true, day: U.dayKey()
    };
    try { await DB.sessions.add(session); } catch (e) { console.error(e); }

    const stats = await statsFor(profile);
    profile.medals = profile.medals || [];
    const newMedals = Content.MEDALS.filter(m => !profile.medals.includes(m.id) && m.test(stats));
    newMedals.forEach(m => profile.medals.push(m.id));
    try { await DB.profiles.save(profile); } catch (e) { console.error(e); U.toast('Não foi possível salvar o progresso.', 'err'); }

    return { xp, stars, rate, answered: answered.length, newMedals, unlocks: unlockedBetween(oldStars, profile.stars), adaptMsg, moduleId: r.moduleId, placeId: r.placeId };
  }

  /** Registra uma rodada interrompida (respostas já foram salvas). */
  async function abort() {
    if (!round) return;
    const r = round; round = null;
    const answered = r.results.filter(x => !x.skipped);
    if (!answered.length) return;
    try {
      await DB.sessions.add({
        profileId: r.profileId, module: r.moduleId, activityId: r.activityId, placeId: r.placeId, level: r.level,
        start: r.start, end: Date.now(), durationMs: Date.now() - r.start, questions: answered.length,
        firstTryExpected: answered.filter(x => x.firstTryExpected).length, starsEarned: 0, xpEarned: 0, completed: false, day: U.dayKey()
      });
    } catch (e) { console.error(e); }
  }

  /** Registra uso da prancha de comunicação. */
  async function logAAC(profileId, sentence) {
    try {
      await DB.attempts.add({ profileId, module: 3, activityId: 'm3-prancha', questionId: 'prancha', skill: 'Comunicação alternativa (prancha)', choice: sentence, expected: null, attempt: 1, firstTry: true, durationMs: 0, ts: Date.now(), type: 'aac' });
    } catch (e) { console.error(e); }
  }

  const playerLevel = xp => Math.floor((xp || 0) / 100) + 1;
  const xpInLevel = xp => (xp || 0) % 100;

  /** Nível de dica já mostrado nesta pergunta (1 leve, 2 forte, 3 resposta) */
  function markHint(level) { if (round) round.hintOnQ = Math.max(round.hintOnQ || 0, level); }

  return { start, current, answer, markHint, answerResult, award, logEvent, next, finish, abort, logAAC, getRound: () => round, prepareQ: prepare, poolFor, playerLevel, xpInLevel, statsFor };
})();
