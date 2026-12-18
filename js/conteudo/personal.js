/* =========================================================
   personal.js — sistema central de personalização
   A idade define a apresentação inicial (faixa visual, linguagem,
   narração). O nível de dificuldade (Fácil, Intermediário,
   Avançado) e a duração podem ser ajustados por responsáveis
   e profissionais, por módulo, sem penalizar o jogador.
   ========================================================= */
'use strict';

const Personal = (() => {
  /* Faixas para histórias: a 1–3, b 4–6, c 7–11, d 12–17 */
  const storyBand = age => age <= 3 ? 'a' : age <= 6 ? 'b' : age <= 11 ? 'c' : 'd';
  /* Faixas visuais: 1 (1–6), 2 (7–11), 3 (12–17) */
  const visualBand = age => age <= 6 ? 1 : age <= 11 ? 2 : 3;
  const VISUAL = {
    1: { name: 'Faixa 1 · 1 a 6 anos', desc: 'Visual lúdico, botões maiores, poucas informações por tela.' },
    2: { name: 'Faixa 2 · 7 a 11 anos', desc: 'Missões e desafios, cenários de escola, família e amigos.' },
    3: { name: 'Faixa 3 · 12 a 17 anos', desc: 'Visual moderno e discreto, situações reais e independência.' }
  };
  const DIFF = [
    null,
    { id: 1, name: 'Fácil', desc: 'Reconhecimento, associação e escolhas simples.' },
    { id: 2, name: 'Intermediário', desc: 'Interpretação, sequência e resolução de situações.' },
    { id: 3, name: 'Avançado', desc: 'Tomada de decisões, situações complexas e aplicação prática.' }
  ];
  const DURATION = { curta: { name: 'Curta', q: 3 }, media: { name: 'Média', q: 5 }, longa: { name: 'Longa', q: 7 } };
  const LEARN = { imagens: 'Imagens e símbolos', texto: 'Texto', audio: 'Áudio e narração' };

  /** Dificuldade sugerida pela idade (apenas ponto de partida). */
  const defaultDifficulty = age => age <= 5 ? 1 : age <= 11 ? 2 : 3;

  /** Dificuldade em uso para um módulo (ajuste do módulo > ajuste geral > idade). */
  function difficulty(p, moduleId) {
    if (!p) return 2;
    const m = moduleId && p.diffByModule && p.diffByModule[moduleId];
    return m || p.difficulty || defaultDifficulty(p.age || 6);
  }
  const roundSize = p => (DURATION[(p && p.duration) || 'media'] || DURATION.media).q;

  /** Garante os campos novos em perfis antigos (sem apagar nada). */
  function ensure(p) {
    if (!p) return p;
    if (!p.difficulty) p.difficulty = defaultDifficulty(p.age || 6);
    if (!p.duration) p.duration = (p.age || 6) <= 3 ? 'curta' : 'media';
    if (!p.learn) p.learn = (p.age || 6) <= 5 ? ['imagens', 'audio'] : ['imagens', 'texto', 'audio'];
    p.diffByModule = p.diffByModule || {};
    p.goals = p.goals || [];
    p.missions = p.missions || [];
    p.journey = p.journey || {};
    return p;
  }

  /** Aplica a aparência da faixa etária e as preferências de aprendizagem. */
  function apply(p) {
    const b = document.body.classList;
    [1, 2, 3].forEach(n => b.remove('faixa' + n));
    ['pref-imagens', 'pref-texto', 'pref-audio'].forEach(c => b.remove(c));
    if (!p) return;
    b.add('faixa' + visualBand(p.visualAge || p.age || 6));
    (p.learn || []).forEach(l => b.add('pref-' + l));
  }

  /** Muda o nível de um módulo (avançar/voltar), sem penalidade. */
  async function setModuleDifficulty(p, moduleId, d) {
    p.diffByModule = p.diffByModule || {};
    p.diffByModule[moduleId] = d;
    try { await DB.profiles.save(p); } catch (e) { console.error(e); }
  }

  /** Seletor de nível usado na introdução dos módulos. */
  function diffPicker(p, moduleId, onChange) {
    const cur = difficulty(p, moduleId);
    const el = U.el(`<div class="diff-pick" role="group" aria-label="Nível de dificuldade">${[1, 2, 3].map(d => `<button type="button" class="diff-btn ${d === cur ? 'active' : ''}" data-d="${d}" aria-pressed="${d === cur}"><b>${DIFF[d].name}</b></button>`).join('')}</div>`);
    el.querySelectorAll('.diff-btn').forEach(b => b.onclick = async () => {
      const d = +b.dataset.d;
      await setModuleDifficulty(p, moduleId, d);
      el.querySelectorAll('.diff-btn').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
      Audio.sfx('select');
      Audio.speak(`Nível ${DIFF[d].name}. ${DIFF[d].desc}`);
      if (onChange) onChange(d);
    });
    return el;
  }

  /** Linguagem: escolhe o texto adequado à faixa (aceita string ou {kid, teen, small}). */
  function text(t, p) {
    if (t == null || typeof t === 'string') return t || '';
    const band = storyBand((p && p.age) || 6);
    if (band === 'd' && t.teen) return t.teen;
    if (band === 'a' && t.small) return t.small;
    return t.kid || t.teen || t.small || '';
  }

  /* Faixa visual ajustada pelos responsáveis (não muda a idade real) */
  const VISUAL_AGES = [['', 'Automática (pela idade)'], [2, '1 a 3 anos'], [5, '4 a 6 anos'], [9, '7 a 11 anos'], [13, '12 a 14 anos'], [16, '15 a 17 anos']];
  return { VISUAL_AGES, storyBand, visualBand, VISUAL, DIFF, DURATION, LEARN, defaultDifficulty, difficulty, roundSize, ensure, apply, setModuleDifficulty, diffPicker, text };
})();
