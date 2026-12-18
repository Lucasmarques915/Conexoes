/* =========================================================
   hints.js — dicas graduadas no erro
   1º erro: dica leve (uma pista para pensar)
   2º erro: dica forte (sobram só duas opções + pista direta)
   3º erro: a resposta esperada aparece com a explicação
   A ajuda diminui quando a criança acerta seguidas vezes
   a mesma habilidade de primeira (streak ≥ 3 → dica leve vira
   só um incentivo, sem pista).
   ========================================================= */
'use strict';

const Hints = (() => {
  /* pistas por tipo de pergunta: [leve, forte] */
  const BY_KIND = {
    'emotion-face': ['Olhe com calma para o rosto: os olhos, as sobrancelhas e a boca.', 'Repare na boca: está para cima, para baixo ou aberta? E os olhos?'],
    'emotion-pick': ['Pense em como fica o rosto de quem sente essa emoção.', 'Procure o rosto que combina com essa emoção. Sobraram só dois.'],
    'emotion-situation': ['Imagine que isso aconteceu com você. Como você se sentiria?', 'Pense no que aconteceu na história. Foi algo bom, ruim ou inesperado?']
  };
  const BY_MODULE = {
    1: ['Pense em como a pessoa está se sentindo.', 'Qual opção cuida dos sentimentos de todos?'],
    2: ['Pense em como a outra pessoa vai se sentir com a sua resposta.', 'Qual opção é gentil e ajuda todo mundo a ficar bem?'],
    3: ['O que a pessoa perguntou ou pediu? Leia de novo com calma.', 'Qual opção responde direto ao que foi dito?'],
    4: ['Lembre o que aconteceu na história até agora.', 'Qual escolha ajuda a resolver o problema da história?'],
    5: ['Pense no lugar onde você está e no que as pessoas fazem ali.', 'O que é combinado fazer nesse lugar?'],
    6: ['Pense no que vem primeiro e no que vem depois.', 'Qual opção deixa você mais independente e organizado?'],
    7: ['Olhe todas as opções com atenção antes de escolher.', 'Compare as duas que sobraram: qual combina com a pergunta?'],
    8: ['Preste atenção no que você vê ou ouve.', 'Qual opção combina com o que você percebeu?'],
    9: ['Faça com calma, sem pressa.', 'Olhe bem antes de mexer.'],
    10: ['Pense: isso é seguro? Quem pode ajudar?', 'Qual opção protege você e as outras pessoas?']
  };
  const GENERIC = ['Pense mais um pouquinho e tente de novo.', 'Sobraram duas opções. Qual combina mais?'];
  const FADED = 'Você consegue! Tente de novo.';

  const text = (q, level) => {
    const set = BY_KIND[q.kind] || BY_MODULE[q.module] || GENERIC;
    return set[level - 1] || GENERIC[level - 1];
  };

  /* sequência de acertos de primeira por habilidade (ajuda que diminui) */
  const cache = {};
  const key = pid => 'hints:' + pid;
  async function load(pid) { if (!cache[pid]) cache[pid] = (await DB.settings.get(key(pid), {})) || {}; return cache[pid]; }
  async function streak(pid, skill) { const m = await load(pid); return m[skill || '_'] || 0; }
  async function update(pid, skill, firstTryExpected) {
    const m = await load(pid); const k = skill || '_';
    m[k] = firstTryExpected ? Math.min((m[k] || 0) + 1, 9) : 0;
    try { await DB.settings.set(key(pid), m); } catch (e) { /* segue */ }
  }
  /** Dica leve: some a pista quando a criança já domina a habilidade */
  async function light(pid, q) { return (await streak(pid, q.skill)) >= 3 ? FADED : text(q, 1); }
  const strong = q => text(q, 2);

  return { light, strong, update, streak, BY_KIND, BY_MODULE, GENERIC, FADED };
})();
