/* =========================================================
   narrator.js — roteiro da narradora
   Falas contextualizadas e adaptadas a cada faixa etária:
     bebe (1–4)   linguagem muito simples, frases curtas, carinho
     crianca (5–8) alegre, divertida, com perguntas interativas
     pre (9–12)   natural, descontraída, objetiva
     teen (13–17) madura e respeitosa, sem infantilizar
   ========================================================= */
'use strict';

const Narrator = (() => {
  const L = {
    splash: {
      bebe: ['Oi! Vamos brincar? Toque no botão laranja.'],
      crianca: ['Olá! Que bom ter você aqui. Vamos brincar e aprender juntos? Toque em começar!'],
      pre: ['Oi! Boas-vindas ao jogo Conexões. Toque em começar.'],
      teen: ['Olá! Boas-vindas ao jogo Conexões. Toque em começar quando quiser.']
    },
    chooseProfile: { all: ['Quem vai jogar agora? Toque no seu personagem.'] },
    avatar: {
      bebe: ['Vamos escolher como você é? Toque nas cores.'],
      crianca: ['Hora de criar o seu personagem! Escolha o cabelo, as cores e a roupa que você mais gostar.'],
      pre: ['Monte o seu personagem do jeito que preferir. Tudo é salvo automaticamente.'],
      teen: ['Personalize o seu personagem como quiser. As mudanças são salvas automaticamente.']
    },
    menuGreet: {
      bebe: ['Oi, {name}! Vamos brincar?', 'Oi, {name}! Que bom te ver!'],
      crianca: ['Olá, {name}! O que vamos aprender hoje?', 'Oba, {name}! Escolha uma aventura!'],
      pre: ['E aí, {name}! Escolha uma atividade.', 'Oi, {name}! Por onde vamos começar hoje?'],
      teen: ['Oi, {name}. Escolha por onde quer começar.', 'Olá, {name}. Qual atividade você quer fazer hoje?']
    },
    moduleIntro: {
      bebe: ['{title}! Toque no botão para começar.'],
      crianca: ['{title}! {desc} Vamos lá? Toque em começar!'],
      pre: ['{title}. {desc} Toque em começar quando quiser.'],
      teen: ['{title}. {desc} Toque em começar quando estiver {pronto|pronta}.']
    },
    places: {
      bebe: ['Para onde vamos? Toque em um lugar.'],
      crianca: ['Para onde vamos passear hoje? Escolha um lugar!'],
      pre: ['Escolha um lugar para explorar.'],
      teen: ['Escolha um ambiente para explorar.']
    },
    watch: {
      bebe: ['Olha! Olha {o} {name}. {cue}'],
      crianca: ['Olha só! Vamos observar {o} {name}. {cue}', 'Preste atenção no rosto {d} {name}.'],
      pre: ['Observe {o} {name} com atenção: rosto e corpo.'],
      teen: ['Observe a expressão e a postura {d} {name}.']
    },
    askFeeling: {
      bebe: ['{Ele} está {opts}?'],
      crianca: ['Como você acha que {ele} está se sentindo?', 'E aí, como {o} {name} está se sentindo?'],
      pre: ['Como {o} {name} parece estar se sentindo?'],
      teen: ['Como {o} {name} parece estar se sentindo?']
    },
    askWho: {
      bebe: ['Quem está sentindo {emo}? Toque no amigo.'],
      crianca: ['Quem será que está sentindo {emo}? Observe todos os amigos!'],
      pre: ['Quem está demonstrando {emo}?'],
      teen: ['Quem demonstra {emo}?']
    },
    questionIntro: {
      crianca: ['Vamos pensar juntos.', 'Hora de um novo desafio!', 'Escute com atenção.'],
      pre: ['Próxima situação.']
    },
    correct: {
      bebe: ['Isso! Muito bem!', 'Eba! Você conseguiu!'],
      crianca: ['Muito bem! Você conseguiu!', 'Excelente escolha!', 'Uau, que ideia boa!', 'Isso mesmo!'],
      pre: ['Boa escolha!', 'Mandou bem!', 'Isso mesmo.'],
      teen: ['Boa escolha.', 'Faz sentido.', 'Ótima leitura da situação.']
    },
    correctEmotion: {
      bebe: ['Isso! {Ele} está {adj}!'],
      crianca: ['Muito bem! Você percebeu que {ele} está {adj}!', 'Isso mesmo! {O} {name} está {adj}!'],
      pre: ['Boa! {O} {name} está {adj} mesmo.'],
      teen: ['Exato. {O} {name} está {adj}.']
    },
    tryAgain: {
      bebe: ['Tudo bem! Vamos tentar de novo?'],
      crianca: ['Não tem problema errar. Vamos tentar novamente?', 'Quase! Vamos pensar juntos?'],
      pre: ['Sem problema, vamos pensar de novo.', 'Boa tentativa! Dá para tentar outra vez.'],
      teen: ['Tudo bem, faz parte. Vale considerar outra possibilidade.', 'Entendo a escolha. Vale olhar por outro ângulo.']
    },
    showIdea: {
      bebe: ['Olha esta ideia:'],
      crianca: ['Tudo bem! Olha esta ideia:', 'Vamos descobrir juntos. Uma ideia que ajuda:'],
      pre: ['Uma ideia que pode ajudar:'],
      teen: ['Uma alternativa que costuma funcionar:']
    },
    encourage: {
      bebe: ['Você está indo muito bem!'],
      crianca: ['Você está indo muito bem! Cada desafio é uma nova oportunidade de aprender.'],
      pre: ['Você está mandando bem. Continue assim!'],
      teen: ['Bom ritmo. Continue assim.']
    },
    roundEnd: {
      bebe: ['Eba! Acabou! Você ganhou estrelas!'],
      crianca: ['Parabéns! Você completou a atividade e ganhou {stars} estrelas!', 'Que legal! Mais {stars} estrelas para a sua coleção!'],
      pre: ['Atividade concluída! Você ganhou {stars} estrelas.'],
      teen: ['Atividade concluída. Mais {stars} estrelas.']
    },
    medal: { all: ['E você ganhou uma nova medalha: {medal}!'] },
    aac: {
      bebe: ['Toque nas figuras para falar.'],
      crianca: ['Toque nas figuras para montar o que você quer dizer. Depois, toque em falar.'],
      pre: ['Monte sua frase tocando nas figuras e depois toque em falar.'],
      teen: ['Monte sua mensagem com as figuras e toque em falar.']
    },
    settings: { all: ['Aqui você ajusta sons, voz, imagens e animações para ficar confortável.'] },
    achievements: { all: ['Você tem {stars} estrelas e {medals} medalhas. Continue explorando!'] }
  };

  /* Pistas visuais para os pequenos (como no exemplo "nosso amigo está sorrindo") */
  const CUE = {
    alegria: 'Ele está sorrindo!', tristeza: 'Ele está com a boca para baixo.', raiva: 'Ele juntou as sobrancelhas.', medo: 'Ele ficou com os olhos bem abertos.',
    surpresa: 'Ele abriu a boca.', calma: 'Ele fechou os olhos e respira devagar.', frustracao: 'Ele levantou os ombros.', nojo: 'Ele colocou a língua para fora.',
    confusao: 'Ele está coçando a cabeça.', orgulho: 'Ele colocou as mãos na cintura.', ansiedade: 'Ele está com as mãos juntinhas.', tedio: 'Ele apoiou o rosto na mão.', empatia: 'Ele colocou a mão no coração.'
  };
  // estados emocionais e gênero dos personagens vêm do mecanismo central (gender.js)
  const ADJ = Gender.EMO_STATE;

  let lastPick = {};
  function pickLine(ctx, band) {
    const set = L[ctx]; if (!set) return '';
    const list = set[band] || set.all || set.crianca || [];
    if (!list.length) return '';
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && lastPick[ctx] === i) i = (i + 1) % list.length;
    lastPick[ctx] = i;
    return list[i];
  }
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  /** Preenche {variáveis}; ajusta gênero e remove o nome se não puder ser enviado. */
  function fill(t, v = {}) {
    const f = v.female;
    const map = Object.assign({ ele: f ? 'ela' : 'ele', o: f ? 'a' : 'o', d: f ? 'da' : 'do' }, v);
    if (v.emotion) {
      const a = ADJ[v.emotion] || ['', ''];
      map.adj = a[f ? 1 : 0]; map.adjAny = a[0] === a[1] ? a[0] : `${a[0]}`;
      map.emo = (Content.emo(v.emotion) || {}).label ? Content.emo(v.emotion).label.toLowerCase() : '';
      map.cue = v.band === 'bebe' || (v.band === 'crianca' && Math.random() < 0.5) ? (CUE[v.emotion] || '').replace(/^Ele/, f ? 'Ela' : 'Ele') : '';
    }
    if (!map.name) t = t.replace(/,?\s*\{[oOd]\}\s*\{name\}/g, f ? ' ela' : ' ele').replace(/,?\s*\{name\}/g, '');
    let out = t.replace(/\{(\w+)\}/g, (m, k) => {
      if (map[k] != null) return map[k];
      const low = k.charAt(0).toLowerCase() + k.slice(1);
      if (map[low] != null) return cap(String(map[low]));
      return '';
    });
    return out.replace(/\s+([!?.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  }

  const band = () => (typeof Voice !== 'undefined' ? Voice.band() : 'crianca');

  /** Texto da fala para um contexto. */
  function line(ctx, vars = {}) { const b = vars.band || band(); return fill(pickLine(ctx, b), Object.assign({ band: b }, vars)); }

  /** Fala uma ou mais partes (contextos ou textos), com pausas. Devolve Promise. */
  function say(parts, opts = {}) {
    const text = parts.filter(Boolean).join(' ');
    return Audio.speak(text, opts.force) || Promise.resolve();
  }

  /** Para os pequenos, encurta textos longos de explicação (só a primeira frase). */
  function simplify(text) {
    if (band() !== 'bebe' || !text) return text;
    const first = String(text).split(/(?<=[.!?])\s+/)[0];
    return first;
  }

  /** Nome de personagem que pode ser falado (respeita a proteção do nome do jogador). */
  function playerName(p) { return (typeof Voice === 'undefined' || Voice.canSayName()) ? (p.avatar && p.avatar.charName) || p.name : ''; }
  const isFemale = npc => Gender.charFemale(npc);

  return { line, say, simplify, playerName, isFemale, fill, ADJ };
})();
