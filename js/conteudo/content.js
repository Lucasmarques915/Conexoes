/* =========================================================
   content.js — conteúdo pedagógico dos módulos
   ---------------------------------------------------------
   Para adicionar atividades, inclua novos objetos nos
   arrays abaixo seguindo o mesmo formato:
   {
     id: 'único', levels: [1,2,3,4], skill: 'Habilidade',
     scene: 'escola' (opcional), visual: { chars:[{npc,expr}], emoji, props },
     prompt: 'Pergunta', options: [{ text, icon | face:{npc,expr}, expected:true|false, feedback }]
   }
   "expected" marca a resposta esperada; as demais recebem
   explicação acolhedora (nunca punição).
   ========================================================= */
'use strict';

const Content = (() => {
  const LEVELS = [
    { id: 1, name: 'Primeiros estímulos', ages: '1 a 3 anos', desc: 'Imagens grandes, duas opções, narração.', minAge: 1, maxAge: 3 },
    { id: 2, name: 'Aprendizado inicial', ages: '4 a 7 anos', desc: 'Situações simples do dia a dia.', minAge: 4, maxAge: 7 },
    { id: 3, name: 'Desenvolvimento social', ages: '8 a 12 anos', desc: 'Mais opções e histórias curtas.', minAge: 8, maxAge: 12 },
    { id: 4, name: 'Interação e autonomia', ages: '13 a 17 anos', desc: 'Situações de escola, grupos e autonomia.', minAge: 13, maxAge: 17 }
  ];
  const levelForAge = age => (LEVELS.find(l => age >= l.minAge && age <= l.maxAge) || LEVELS[1]).id;

  const EMOTIONS = [
    { id: 'alegria', label: 'Alegria', emoji: '😊', levels: [1, 2, 3, 4], desc: 'Quando algo bom acontece, sentimos alegria. O rosto costuma sorrir.' },
    { id: 'tristeza', label: 'Tristeza', emoji: '😢', levels: [1, 2, 3, 4], desc: 'Quando perdemos algo ou algo não sai como queríamos, podemos sentir tristeza. A boca fica para baixo.' },
    { id: 'raiva', label: 'Raiva', emoji: '😠', levels: [1, 2, 3, 4], desc: 'Quando algo parece injusto, podemos sentir raiva. As sobrancelhas descem e o rosto fica tenso.' },
    { id: 'medo', label: 'Medo', emoji: '😨', levels: [1, 2, 3, 4], desc: 'Quando algo parece perigoso ou novo demais, sentimos medo. Os olhos ficam bem abertos.' },
    { id: 'surpresa', label: 'Surpresa', emoji: '😮', levels: [2, 3, 4], desc: 'Quando algo inesperado acontece, sentimos surpresa. A boca e os olhos se abrem.' },
    { id: 'calma', label: 'Calma', emoji: '😌', levels: [2, 3, 4], desc: 'Quando estamos tranquilos e seguros, sentimos calma. O rosto fica relaxado.' },
    { id: 'frustracao', label: 'Frustração', emoji: '😣', levels: [3, 4], desc: 'Quando tentamos algo e não conseguimos ainda, podemos sentir frustração. É normal e passa.' },
    { id: 'nojo', label: 'Nojo', emoji: '🤢', levels: [2, 3, 4], desc: 'Quando algo tem cheiro, gosto ou aparência muito ruim, podemos sentir nojo. O nariz franze e o rosto se afasta.' },
    { id: 'confusao', label: 'Confusão', emoji: '😕', levels: [3, 4], desc: 'Quando não entendemos algo, sentimos confusão. Podemos coçar a cabeça ou franzir a testa. Perguntar ajuda!' },
    { id: 'orgulho', label: 'Orgulho', emoji: '🏅', levels: [3, 4], desc: 'Quando conseguimos algo com esforço, sentimos orgulho e satisfação. O rosto sorri e o corpo fica mais firme.' },
    { id: 'ansiedade', label: 'Ansiedade', emoji: '😟', levels: [3, 4], desc: 'Quando nos preocupamos com algo que vai acontecer, podemos sentir ansiedade. O coração acelera e podemos ficar inquietos.' },
    { id: 'tedio', label: 'Tédio', emoji: '🥱', levels: [3, 4], desc: 'Quando não há nada interessante para fazer, sentimos tédio. O rosto fica sem energia e apoiamos a cabeça nas mãos.' },
    { id: 'empatia', label: 'Empatia', emoji: '🤗', levels: [3, 4], desc: 'Quando percebemos o que o outro sente e queremos ajudar ou consolar, sentimos empatia. Um abraço ou uma palavra gentil mostram isso.' }
  ];
  /* Pares parecidos não aparecem juntos como opções */
  const CONFUSABLE = [['medo', 'ansiedade'], ['raiva', 'frustracao'], ['alegria', 'orgulho'], ['calma', 'tedio'], ['alegria', 'empatia'], ['tristeza', 'tedio'], ['surpresa', 'confusao'], ['tristeza', 'empatia']];
  const emo = id => EMOTIONS.find(e => e.id === id);
  const NPCS = ['teo', 'bia', 'caio', 'jessye', 'lia'];

  const MODULES = [
    { id: 1, short: 'Emoções', key: 'emocoes', title: 'Inteligência emocional', icon: '😊', color: '#f2b84b', desc: 'Expressões, sentimentos, voz, corpo e jeitos de se acalmar.', skills: ['Reconhecimento de emoções'] },
    { id: 2, short: 'Social', key: 'situacoes', title: 'Interação social', icon: '🤝', color: '#3fa57a', desc: 'Esperar a vez, brincar junto, dizer não e fazer amigos.', skills: ['Habilidades sociais'] },
    { id: 3, short: 'Comunicação', key: 'comunicacao', title: 'Comunicação e linguagem', icon: '💬', color: '#5b7cfa', desc: 'Pedir, escolher, completar frases e conversar.', skills: ['Comunicação funcional'] },
    { id: 4, short: 'Histórias', key: 'historias', title: 'Histórias para resolver', icon: '📖', color: '#a07ad9', desc: 'Escolha o que fazer e veja o que acontece.', skills: ['Resolução de situações'] },
    { id: 5, short: 'Lugares', key: 'lugares', title: 'Lugares e ambientes', icon: '🗺️', color: '#4a9fd8', desc: 'Escola, parque, mercado, festa e outros lugares.', skills: ['Compreensão de ambientes'] }
  ];

  /* ---------- Módulo 1: perguntas geradas + situações ---------- */
  function emotionFaceQuestions() {
    const qs = [];
    EMOTIONS.filter(e => Char3D.has(e.id)).forEach(e => {
      qs.push({
        id: `m1-rosto-${e.id}`, levels: e.levels, skill: `Emoção: ${e.label}`, kind: 'emotion-face', emotion: e.id,
        prompt: 'Como você acha que esta pessoa está se sentindo?', explain: e.desc
      });
      qs.push({
        id: `m1-qual-${e.id}`, levels: e.levels.filter(l => l >= 2), skill: `Emoção: ${e.label}`, kind: 'emotion-pick', emotion: e.id,
        prompt: `Quem está sentindo ${e.label.toLowerCase()}?`, explain: e.desc
      });
    });
    return qs.filter(q => q.levels.length);
  }

  const M1_SITUATIONS = [
    { id: 'm1-sit-presente', levels: [1, 2, 3], emotion: 'alegria', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🎁' }, prompt: 'Téo ganhou um presente que queria muito. Como ele pode se sentir?' },
    { id: 'm1-sit-sorvete', levels: [1, 2, 3], emotion: 'tristeza', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '🍦⬇️' }, prompt: 'O sorvete da Jessye caiu no chão. Como ela pode se sentir?' },
    { id: 'm1-sit-trovao', levels: [1, 2, 3], emotion: 'medo', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '⛈️' }, prompt: 'Fez um barulho alto de trovão. Como Téo pode se sentir?' },
    { id: 'm1-sit-festa', levels: [2, 3, 4], emotion: 'surpresa', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🎉' }, prompt: 'Lia abriu a porta e encontrou uma festa surpresa! Como ela pode se sentir?' },
    { id: 'm1-sit-rede', levels: [2, 3, 4], emotion: 'calma', visual: { chars: [{ npc: 'caio', expr: 'neutro' }], props: '🌳🎧' }, prompt: 'Lucas está deitado na rede ouvindo sua música preferida. Como ele pode se sentir?' },
    { id: 'm1-sit-torre', levels: [2, 3], emotion: 'raiva', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🧱💥' }, prompt: 'Alguém derrubou a torre de blocos da Lia sem querer. Como ela pode se sentir?' },
    { id: 'm1-sit-quebra', levels: [3, 4], emotion: 'frustracao', visual: { chars: [{ npc: 'bia', expr: 'neutro' }], props: '🧩❓' }, prompt: 'Bia tentou várias vezes montar o quebra-cabeça e ainda não conseguiu. Como ela pode se sentir?' },
    { id: 'm1-sit-prova', levels: [3, 4], emotion: 'medo', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '📝' }, prompt: 'Téo vai apresentar um trabalho para a turma pela primeira vez. Como ele pode se sentir?' },
    { id: 'm1-sit-mensagem', levels: [4], emotion: 'alegria', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '📱💬' }, prompt: 'Jessye recebeu uma mensagem de um colega convidando para o grupo de estudos. Como ela pode se sentir?' },
    { id: 'm1-sit-senha', levels: [4], emotion: 'frustracao', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '💻🔒' }, prompt: 'Téo esqueceu a senha e o computador bloqueou na hora de entregar a tarefa. Como ele pode se sentir?' },
    { id: 'm1-sit-pista', levels: [3, 4], emotion: 'tristeza', visual: { chars: [{ npc: 'caio', expr: 'neutro' }], props: '🐶🏠' }, prompt: 'O melhor amigo de Lucas se mudou para outra cidade. Como ele pode se sentir?' },
    { id: 'm1-sit-lixo', levels: [2, 3, 4], emotion: 'nojo', visual: { chars: [{ npc: 'bia', expr: 'neutro' }], props: '🗑️💨' }, prompt: 'Bia sentiu o cheiro do lixo que ficou dias sem ser recolhido. Como ela pode se sentir?' },
    { id: 'm1-sit-regras', levels: [3, 4], emotion: 'confusao', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '📋❓' }, prompt: 'O professor explicou as regras de um jogo novo muito rápido e Téo não entendeu. Como ele pode se sentir?' },
    { id: 'm1-sit-medalha', levels: [3, 4], emotion: 'orgulho', visual: { chars: [{ npc: 'caio', expr: 'neutro' }], props: '🏃🏅' }, prompt: 'Lucas treinou muito e ganhou uma medalha na corrida da escola. Como ele pode se sentir?' },
    { id: 'm1-sit-escola-nova', levels: [3, 4], emotion: 'ansiedade', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '🏫🌙' }, prompt: 'Amanhã é o primeiro dia de Jessye numa escola nova e ela não para de pensar nisso. Como ela pode se sentir?' },
    { id: 'm1-sit-espera', levels: [3, 4], emotion: 'tedio', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🪑⏳' }, prompt: 'Téo está esperando há muito tempo sentado, sem nada para fazer. Como ele pode se sentir?' },
    { id: 'm1-sit-amigo-caiu', levels: [3, 4], emotion: 'empatia', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🤕🤝' }, prompt: 'Lia viu um colega cair e chorar. Ela sente vontade de ajudar e consolar. O que ela está sentindo?' }
  ].map(q => Object.assign({ kind: 'emotion-situation', skill: `Emoção: ${emo(q.emotion).label}`, explain: emo(q.emotion).desc }, q));

  /* ---------- Módulo 2: situações sociais ---------- */
  const M2 = [
    { id: 'm2-oi', levels: [1, 2], skill: 'Cumprimentar', scene: 'escola', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🏫' },
      prompt: 'Você chegou na escola e a professora diz "Bom dia!". O que você pode fazer?',
      options: [
        { text: 'Acenar ou dizer "Bom dia!"', icon: '👋', expected: true, feedback: 'Acenar ou responder mostra que você viu a pessoa. Ela fica feliz!' },
        { text: 'Ir direto para a mesa', icon: '🪑', feedback: 'Tudo bem se for difícil falar. Um aceno com a mão também é uma ótima forma de cumprimentar.' },
        { text: 'Esconder o rosto', icon: '🙈', feedback: 'Às vezes chegar é muita coisa ao mesmo tempo. Quando se sentir {pronto|pronta}, um aceno já diz "oi".' }
      ] },
    { id: 'm2-tchau', levels: [1, 2], skill: 'Cumprimentar', scene: 'casa', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '🚪' },
      prompt: 'A amiga Bia está indo embora. Como você pode se despedir?',
      options: [
        { text: 'Dar tchau com a mão', icon: '👋', expected: true, feedback: 'Isso! Dar tchau mostra que você gostou de brincar com ela.' },
        { text: 'Continuar brincando sem olhar', icon: '🧸', feedback: 'É gostoso continuar brincando! Dar um tchauzinho rápido ajuda a amiga a saber que você se importa.' }
      ] },
    { id: 'm2-ajuda-pote', levels: [1, 2, 3], skill: 'Pedir ajuda', scene: 'casa', visual: { chars: [{ npc: 'teo', expr: 'frustracao' }], props: '🫙' },
      prompt: 'Você não consegue abrir o pote de biscoitos. O que pode fazer?',
      options: [
        { text: 'Pedir: "Me ajuda, por favor?"', icon: '🙋', expected: true, feedback: 'Pedir ajuda é uma atitude esperta! Todo mundo precisa de ajuda às vezes.' },
        { text: 'Jogar o pote no chão', icon: '💥', feedback: 'Ficar {chateado|chateada} quando algo não dá certo é normal. Pedir ajuda resolve mais rápido e o biscoito não quebra.' },
        { text: 'Desistir do biscoito', icon: '😔', feedback: 'Você pode tentar outra vez! Mostrar o pote para um adulto ou apontar também é pedir ajuda.' }
      ] },
    { id: 'm2-dividir', levels: [1, 2, 3], skill: 'Dividir brinquedos', scene: 'parque', visual: { chars: [{ npc: 'lia', expr: 'tristeza' }], props: '🚗🚙🚕' },
      prompt: 'Você tem muitos carrinhos e a Lia não tem nenhum. O que você pode fazer?',
      options: [
        { text: 'Emprestar um carrinho', icon: '🤲', expected: true, feedback: 'Que legal! Dividir faz a brincadeira ficar mais divertida para os dois.' },
        { text: 'Guardar todos para mim', icon: '📦', feedback: 'Às vezes queremos tudo por perto, e tudo bem sentir isso. Emprestar um só já pode deixar a Lia feliz.' },
        { text: 'Brincar longe dela', icon: '🚶', feedback: 'Brincar {sozinho|sozinha} também é bom. Se quiser companhia, emprestar um carrinho é um ótimo começo.' }
      ] },
    { id: 'm2-vez-escorrega', levels: [1, 2, 3], skill: 'Esperar a vez', scene: 'parque', visual: { chars: [{ npc: 'teo', expr: 'calma' }, { npc: 'jessye', expr: 'alegria' }], props: '🛝' },
      prompt: 'Tem uma fila para o escorregador. O que você pode fazer?',
      options: [
        { text: 'Esperar na fila', icon: '🧍', expected: true, feedback: 'Isso! Esperando a vez, todo mundo consegue brincar. Contar até 10 ajuda a esperar.' },
        { text: 'Passar na frente', icon: '🏃', feedback: 'Dá vontade de ir logo, né? Quando cada um espera sua vez, ninguém fica chateado.' },
        { text: 'Ir embora do parque', icon: '🚪', feedback: 'Esperar pode ser difícil. Você pode brincar no balanço enquanto a fila diminui.' }
      ] },
    { id: 'm2-obrigado', levels: [1, 2], skill: 'Agradecer', scene: 'casa', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🥤' },
      prompt: 'Alguém trouxe um copo de suco para você. O que você pode dizer?',
      options: [
        { text: '"{Obrigado|Obrigada}!"', icon: '🙏', expected: true, feedback: 'Muito bem! Agradecer mostra que você gostou do que fizeram por você.' },
        { text: 'Pegar o copo sem falar', icon: '🥤', feedback: 'Você pode agradecer falando, sorrindo ou fazendo um joinha 👍. Todas essas formas valem!' }
      ] },
    { id: 'm2-licenca', levels: [2, 3], skill: 'Pedir licença', scene: 'escola', visual: { chars: [{ npc: 'caio', expr: 'neutro' }, { npc: 'lia', expr: 'neutro' }], props: '🚪' },
      prompt: 'Dois colegas estão parados na porta e você precisa passar. O que você pode fazer?',
      options: [
        { text: 'Dizer "Com licença"', icon: '🗣️', expected: true, feedback: 'Excelente! "Com licença" avisa os colegas, e eles abrem espaço.' },
        { text: 'Empurrar para passar', icon: '✋', feedback: 'Empurrar pode assustar ou machucar. Falar "com licença" ou tocar levemente no ombro funciona melhor.' },
        { text: 'Esperar sem falar nada', icon: '⏳', feedback: 'Esperar é calmo e respeitoso. Se demorar, dizer "com licença" ajuda os colegas a perceberem você.' }
      ] },
    { id: 'm2-amizade', levels: [2, 3], skill: 'Fazer amizades', scene: 'escola', visual: { chars: [{ npc: 'lia', expr: 'calma' }], props: '🎨' },
      prompt: 'Uma criança nova está desenhando sozinha. Você quer conhecê-la. O que pode fazer?',
      options: [
        { text: 'Dizer "Oi, posso desenhar com você?"', icon: '😊', expected: true, feedback: 'Ótima ideia! Perguntar se pode participar é um jeito gentil de começar uma amizade.' },
        { text: 'Pegar os lápis dela', icon: '✏️', feedback: 'Pegar sem pedir pode deixar a pessoa chateada. Perguntar primeiro ajuda a fazer amizade.' },
        { text: 'Ficar olhando de longe', icon: '👀', feedback: 'Observar primeiro é um bom começo! Quando se sentir {pronto|pronta}, um "oi" pode abrir a conversa.' }
      ] },
    { id: 'm2-brincadeira', levels: [2, 3], skill: 'Participar de brincadeiras', scene: 'parque', visual: { chars: [{ npc: 'teo', expr: 'alegria' }, { npc: 'bia', expr: 'alegria' }], props: '⚽' },
      prompt: 'Alguns amigos estão jogando bola. Você quer jogar também. O que pode fazer?',
      options: [
        { text: 'Perguntar: "Posso jogar?"', icon: '🙋', expected: true, feedback: 'Isso mesmo! Perguntar é a melhor forma de entrar na brincadeira.' },
        { text: 'Pegar a bola e sair correndo', icon: '🏃', feedback: 'Os amigos podem achar que você quer acabar com o jogo. Perguntar ajuda eles a entenderem que você quer jogar junto.' },
        { text: 'Esperar o jogo acabar', icon: '⏳', feedback: 'Esperar também funciona! Você pode avisar que quer jogar na próxima partida.' }
      ] },
    { id: 'm2-espaco', levels: [2, 3, 4], skill: 'Respeitar o espaço pessoal', scene: 'escola', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '📏' },
      prompt: 'Você quer mostrar seu desenho para a Jessye. Qual é a melhor distância?',
      options: [
        { text: 'Ficar a um braço de distância', icon: '🙆', expected: true, feedback: 'Perfeito! Um braço de distância deixa todo mundo confortável.' },
        { text: 'Colocar o desenho bem no rosto dela', icon: '🖼️', feedback: 'Muito perto pode incomodar, mesmo sem querer. Um pouquinho de espaço ajuda a pessoa a ver melhor.' },
        { text: 'Mostrar do outro lado da sala', icon: '↔️', feedback: 'De longe fica difícil de ver! Chegar mais perto, mas não demais, é o ideal.' }
      ] },
    { id: 'm2-conversa', levels: [3, 4], skill: 'Conversar com outras pessoas', scene: 'escola', visual: { chars: [{ npc: 'teo', expr: 'alegria' }], props: '🦖' },
      prompt: 'Téo está contando sobre o fim de semana dele. O que você pode fazer?',
      options: [
        { text: 'Ouvir e depois perguntar algo sobre o que ele contou', icon: '👂', expected: true, feedback: 'Excelente! Fazer uma pergunta mostra que você prestou atenção.' },
        { text: 'Começar a falar só sobre dinossauros', icon: '🦕', feedback: 'É ótimo ter um assunto favorito! Ouvir o Téo primeiro e depois contar sobre dinossauros deixa a conversa equilibrada.' },
        { text: 'Sair no meio da conversa', icon: '🚶', feedback: 'Se precisar sair, tudo bem! Dizer "preciso ir, depois você me conta" ajuda o Téo a entender.' }
      ] },
    { id: 'm2-obrigado-presente', levels: [3, 4], skill: 'Agradecer', scene: 'festa', visual: { chars: [{ npc: 'lia', expr: 'alegria' }], props: '🎁' },
      prompt: 'Você ganhou um presente que não era bem o que queria. O que você pode fazer?',
      options: [
        { text: 'Agradecer pelo carinho', icon: '🙏', expected: true, feedback: 'Isso! Agradecer valoriza a intenção de quem lembrou de você.' },
        { text: 'Dizer "Não gostei"', icon: '👎', feedback: 'Ser sincero é importante, mas a pessoa pode ficar triste. Agradecer pelo carinho e conversar depois com um adulto é uma opção.' },
        { text: 'Deixar o presente de lado sem falar', icon: '📦', feedback: 'Tudo bem não ter gostado. Um "{obrigado|obrigada}" já mostra que você percebeu o gesto.' }
      ] },
    { id: 'm2-grupo-trabalho', levels: [4], skill: 'Participar de grupos', scene: 'escola', visual: { chars: [{ npc: 'teo', expr: 'neutro' }, { npc: 'lia', expr: 'neutro' }, { npc: 'caio', expr: 'neutro' }], props: '📚' },
      prompt: 'O professor pediu trabalho em grupo e você ainda não tem grupo. O que pode fazer?',
      options: [
        { text: 'Perguntar a um grupo se pode entrar', icon: '🙋', expected: true, feedback: 'Boa! Perguntar diretamente costuma funcionar e mostra iniciativa.' },
        { text: 'Pedir ajuda ao professor para encontrar um grupo', icon: '🧑‍🏫', expected: true, feedback: 'Também é uma ótima escolha! O professor pode ajudar a organizar os grupos.' },
        { text: 'Fazer {sozinho|sozinha} sem avisar', icon: '🧍', feedback: 'Trabalhar {sozinho|sozinha} pode ser mais confortável, mas é importante avisar o professor para combinar o que é possível.' }
      ] },
    { id: 'm2-grupo-mensagem', levels: [4], skill: 'Conversar com outras pessoas', visual: { chars: [{ npc: 'jessye', expr: 'neutro' }], props: '📱' },
      prompt: 'No grupo de mensagens da turma, todos estão combinando um passeio. O que você pode fazer?',
      options: [
        { text: 'Responder se quer ir ou fazer uma pergunta', icon: '💬', expected: true, feedback: 'Isso! Responder mostra que você está participando, mesmo com uma mensagem curta.' },
        { text: 'Mandar muitas mensagens seguidas', icon: '📨', feedback: 'É bom querer participar! Mensagens curtas e uma de cada vez ajudam todos a acompanharem.' },
        { text: 'Não responder', icon: '🔕', feedback: 'Às vezes é cansativo conversar por mensagem. Um emoji 👍 já pode mostrar que você leu.' }
      ] },
    { id: 'm2-elogio', levels: [3, 4], skill: 'Agradecer', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '⭐' },
      prompt: 'Uma colega elogiou seu desenho: "Ficou incrível!". O que você pode responder?',
      options: [
        { text: '"{Obrigado|Obrigada}! Fico feliz que gostou."', icon: '😊', expected: true, feedback: 'Excelente! Aceitar o elogio com um {obrigado|obrigada} é gentil e simples.' },
        { text: '"Não ficou bom, não."', icon: '😶', feedback: 'Às vezes é estranho receber elogios. Um "{obrigado|obrigada}" é suficiente e deixa a colega feliz por ter elogiado.' },
        { text: 'Ficar em silêncio', icon: '🤐', feedback: 'Tudo bem se for difícil responder na hora. Um sorriso ou joinha também agradece.' }
      ] }
  ];

  /* ---------- Módulo 3: comunicação funcional ---------- */
  const M3 = [
    { id: 'm3-sede', levels: [1, 2], skill: 'Identificar necessidades', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '☀️🥵' },
      prompt: 'Está muito calor e sua boca está seca. O que você precisa?',
      options: [{ text: 'Água', icon: '💧', expected: true, feedback: 'Isso! Quando a boca está seca, podemos pedir água.' }, { text: 'Brinquedo', icon: '🧸', feedback: 'O brinquedo é legal, mas quando sentimos sede, a água ajuda.' }, { text: 'Cobertor', icon: '🛏️', feedback: 'O cobertor esquenta. Com calor e boca seca, a água é melhor.' }] },
    { id: 'm3-fome', levels: [1, 2], skill: 'Identificar necessidades', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🫃💭' },
      prompt: 'A barriga está roncando. O que você pode pedir?',
      options: [{ text: 'Comida', icon: '🍎', expected: true, feedback: 'Muito bem! Barriga roncando é sinal de fome.' }, { text: 'Sapato', icon: '👟', feedback: 'O sapato serve para sair. Quando a barriga ronca, pedimos comida.' }] },
    { id: 'm3-banheiro', levels: [1, 2, 3], skill: 'Solicitar', visual: { chars: [{ npc: 'teo', expr: 'medo' }], props: '🚻' },
      prompt: 'Você precisa ir ao banheiro durante a aula. Como pode avisar?',
      options: [{ text: 'Mostrar o cartão do banheiro ou dizer "Posso ir ao banheiro?"', icon: '🚻', expected: true, feedback: 'Perfeito! Avisar com palavras ou com o cartão funciona muito bem.' }, { text: 'Esperar até não aguentar', icon: '😖', feedback: 'Esperar demais pode ser desconfortável. Você sempre pode avisar, do jeito que for mais fácil para você.' }, { text: 'Sair sem avisar', icon: '🚪', feedback: 'Os adultos podem ficar preocupados sem saber onde você está. Avisar, mesmo apontando o cartão, ajuda.' }] },
    { id: 'm3-cansado', levels: [1, 2], skill: 'Identificar necessidades', visual: { chars: [{ npc: 'caio', expr: 'calma' }], props: '🥱🌙' },
      prompt: 'Você está bocejando e os olhos estão pesados. O que você precisa?',
      options: [{ text: 'Dormir', icon: '😴', expected: true, feedback: 'Isso! Bocejar é sinal de sono. Descansar faz bem.' }, { text: 'Correr', icon: '🏃', feedback: 'Correr dá mais energia para o corpo cansar. Com sono, descansar é melhor.' }] },
    { id: 'm3-brincar', levels: [1, 2], skill: 'Solicitar objetos', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '🧩🎈🧸' },
      prompt: 'Você quer a bola que está na prateleira alta. O que pode fazer?',
      options: [{ text: 'Apontar e dizer "Bola, por favor"', icon: '👉', expected: true, feedback: 'Ótimo! Apontar e falar ajuda o adulto a entender o que você quer.' }, { text: 'Chorar sem mostrar o que quer', icon: '😭', feedback: 'Ficar {chateado|chateada} é normal. Mostrar o que você quer ajuda o adulto a entender mais rápido.' }] },
    { id: 'm3-barulho', levels: [2, 3, 4], skill: 'Comunicar desconforto', visual: { chars: [{ npc: 'jessye', expr: 'frustracao' }], props: '🔊📢' },
      prompt: 'O barulho na sala está muito alto e está incomodando você. O que você pode fazer?',
      options: [{ text: 'Avisar: "Está muito barulho, preciso de uma pausa"', icon: '✋', expected: true, feedback: 'Excelente! Contar o que incomoda ajuda os adultos a ajudarem você.' }, { text: 'Usar fones ou pedir para ir a um lugar calmo', icon: '🎧', expected: true, feedback: 'Ótima estratégia! Cuidar do seu conforto é muito importante.' }, { text: 'Gritar mais alto que todos', icon: '📣', feedback: 'Quando o barulho incomoda, dá vontade de gritar. Avisar ou usar fones costuma ajudar mais.' }] },
    { id: 'm3-sentimento', levels: [2, 3], skill: 'Expressar sentimentos', visual: { chars: [{ npc: 'teo', expr: 'tristeza' }], props: '🧸💔' },
      prompt: 'Seu brinquedo favorito quebrou e você está triste. O que pode fazer?',
      options: [{ text: 'Contar a um adulto: "Estou triste"', icon: '🗣️', expected: true, feedback: 'Muito bem! Falar o que sentimos ajuda as pessoas a nos apoiarem.' }, { text: 'Mostrar o cartão da tristeza', icon: '😢', expected: true, feedback: 'Isso também é comunicar! Cartões e imagens são formas valiosas de se expressar.' }, { text: 'Guardar só para mim', icon: '🤐', feedback: 'Às vezes queremos ficar quietos, e tudo bem. Quando quiser, contar para alguém pode aliviar.' }] },
    { id: 'm3-escolha', levels: [1, 2, 3], skill: 'Escolher entre opções', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🍌❓🍇' },
      prompt: 'A professora pergunta: "Você quer banana ou uva?". Como você pode responder?',
      options: [{ text: 'Dizer ou apontar a fruta que quer', icon: '👉', expected: true, feedback: 'Isso! Escolher e mostrar sua escolha é se comunicar. Qualquer fruta vale!' }, { text: 'Não responder', icon: '😶', feedback: 'Se for difícil falar, apontar para a fruta já é uma resposta. A professora vai entender.' }] },
    { id: 'm3-pergunta-nome', levels: [2, 3], skill: 'Responder perguntas', visual: { chars: [{ npc: 'lia', expr: 'alegria' }], props: '❓' },
      prompt: 'Uma criança pergunta: "Qual é o seu nome?". O que você pode responder?',
      options: [{ text: 'Dizer seu nome', icon: '🗣️', expected: true, feedback: 'Isso mesmo! Você também pode perguntar: "E o seu?"' }, { text: 'Falar sobre outro assunto', icon: '🔀', feedback: 'Responder a pergunta primeiro ajuda a conversa a continuar.' }, { text: 'Mostrar um crachá ou cartão com o nome', icon: '🪪', expected: true, feedback: 'Ótima alternativa! Mostrar o nome por escrito também é comunicar.' }] },
    { id: 'm3-quer-conversar', levels: [3, 4], skill: 'Perceber sinais de conversa', visual: { chars: [{ npc: 'bia', expr: 'alegria' }], props: '👋💬' },
      prompt: 'Uma colega chega perto, sorri e diz seu nome. O que isso pode significar?',
      options: [{ text: 'Ela quer conversar com você', icon: '💬', expected: true, feedback: 'Isso! Chegar perto, sorrir e chamar pelo nome são sinais de que alguém quer conversar.' }, { text: 'Ela está brava', icon: '😠', feedback: 'O sorriso costuma indicar que a pessoa está amigável. Se ficar em dúvida, pode perguntar: "Oi, tudo bem?"' }, { text: 'Ela quer que você vá embora', icon: '🚪', feedback: 'Quando alguém quer espaço, geralmente se afasta. Chegar perto sorrindo é um convite para conversar.' }] },
    { id: 'm3-precisa-espaco', levels: [3, 4], skill: 'Perceber necessidade de espaço', visual: { chars: [{ npc: 'caio', expr: 'tristeza' }], props: '🎧🪑' },
      prompt: 'Lucas está de fones, de costas, e responde baixinho "agora não". O que isso pode significar?',
      options: [{ text: 'Ele precisa de um tempo sozinho agora', icon: '🫧', expected: true, feedback: 'Isso! Respeitar o espaço dele é uma forma de cuidado. Você pode tentar conversar mais tarde.' }, { text: 'Ele quer que você fale mais alto', icon: '📢', feedback: '"Agora não" e os fones mostram que ele precisa de um tempo. Falar mais alto pode incomodar.' }, { text: 'Ele não gosta de você', icon: '💔', feedback: 'Precisar de espaço não quer dizer que ele não gosta de você. Todo mundo precisa de um tempo às vezes.' }] },
    { id: 'm3-dor', levels: [2, 3, 4], skill: 'Comunicar desconforto', visual: { chars: [{ npc: 'lia', expr: 'tristeza' }], props: '🤕' },
      prompt: 'Você caiu e o joelho está doendo. O que pode fazer?',
      options: [{ text: 'Avisar um adulto e mostrar onde dói', icon: '🩹', expected: true, feedback: 'Muito bem! Mostrar onde dói ajuda o adulto a cuidar de você.' }, { text: 'Esconder o machucado', icon: '🙈', feedback: 'Às vezes temos vergonha, mas avisar é importante para cuidar do machucado.' }, { text: 'Usar a prancha: "dor" + "joelho"', icon: '🗂️', expected: true, feedback: 'Excelente! A prancha de comunicação é uma ótima forma de avisar.' }] },
    { id: 'm3-recusar', levels: [3, 4], skill: 'Expressar preferências', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🍕🙅' },
      prompt: 'Oferecem uma comida que você não quer. Como você pode recusar?',
      options: [{ text: '"Não, {obrigado|obrigada}."', icon: '🙅', expected: true, feedback: 'Perfeito! Recusar com educação é um direito seu.' }, { text: 'Empurrar o prato com força', icon: '💥', feedback: 'Dá para entender que você não quer. Um "não, {obrigado|obrigada}" comunica isso de um jeito mais tranquilo.' }, { text: 'Comer mesmo sem querer', icon: '😖', feedback: 'Você não precisa aceitar o que não quer. Dizer "não, {obrigado|obrigada}" é uma ótima opção.' }] },
    { id: 'm3-teen-ajuda', levels: [4], skill: 'Solicitar ajuda', visual: { chars: [{ npc: 'lia', expr: 'frustracao' }], props: '📐📚' },
      prompt: 'Você não entendeu a explicação de matemática. O que pode fazer?',
      options: [{ text: 'Perguntar ao professor depois da aula ou por mensagem', icon: '✉️', expected: true, feedback: 'Ótimo! Escolher o momento que é mais confortável para perguntar funciona muito bem.' }, { text: 'Pedir para um colega explicar de novo', icon: '🧑‍🤝‍🧑', expected: true, feedback: 'Boa! Colegas muitas vezes explicam com outras palavras.' }, { text: 'Fingir que entendeu', icon: '🙂', feedback: 'É comum ficar com vergonha de perguntar. Mas tirar a dúvida ajuda muito nas próximas aulas.' }] }
  ];

  /* ---------- Módulo 4: histórias com consequências ---------- */
  const M4 = [
    { id: 'm4-participar', levels: [1, 2, 3], skill: 'Incluir outras pessoas', scene: 'parque', visual: { chars: [{ npc: 'lia', expr: 'alegria' }, { npc: 'teo', expr: 'neutro' }], props: '🏰' },
      prompt: 'Você está brincando de castelo de areia e o Téo quer participar. O que você pode fazer?',
      options: [
        { text: 'Convidar: "Vem! Você faz a torre"', icon: '🤝', expected: true, feedback: 'O Téo fica feliz e o castelo fica ainda maior com a ajuda dele!' },
        { text: 'Dizer "Agora não, quero brincar {sozinho|sozinha}"', icon: '🧍', feedback: 'Tudo bem querer brincar {sozinho|sozinha} às vezes! O Téo entende e vocês podem brincar juntos mais tarde.' },
        { text: 'Virar de costas sem responder', icon: '🔄', feedback: 'O Téo fica sem saber o que você quer e pode ficar confuso. Responder, mesmo que seja "agora não", ajuda.' }
      ] },
    { id: 'm4-quebrou', levels: [2, 3], skill: 'Assumir responsabilidade', scene: 'casa', visual: { chars: [{ npc: 'jessye', expr: 'medo' }], props: '🏺💔' },
      prompt: 'Sem querer, você esbarrou e o vaso quebrou. O que você pode fazer?',
      options: [
        { text: 'Contar para um adulto o que aconteceu', icon: '🗣️', expected: true, feedback: 'O adulto agradece a sinceridade, recolhe os cacos com segurança e diz que acidentes acontecem.' },
        { text: 'Esconder os pedaços', icon: '🙈', feedback: 'Alguém pode se machucar com os cacos. Sentir medo é normal, mas contar é mais seguro.' },
        { text: 'Dizer que foi o gato', icon: '🐱', feedback: 'O adulto pode ficar confuso depois. Contar a verdade ajuda a resolver mais rápido.' }
      ] },
    { id: 'm4-perdeu-jogo', levels: [2, 3, 4], skill: 'Lidar com frustração', visual: { chars: [{ npc: 'teo', expr: 'frustracao' }], props: '🎲🏁' },
      prompt: 'Você perdeu no jogo de tabuleiro e está se sentindo {frustrado|frustrada}. O que você pode fazer?',
      options: [
        { text: 'Respirar fundo e dizer "Vamos jogar de novo?"', icon: '🌬️', expected: true, feedback: 'Respirar ajuda a frustração a passar. Na nova partida, todos se divertem!' },
        { text: 'Pedir uma pausa para se acalmar', icon: '⏸️', expected: true, feedback: 'Ótima ideia! Uma pausa ajuda a se sentir melhor, e depois dá para voltar ao jogo.' },
        { text: 'Jogar as peças longe', icon: '💥', feedback: 'Sentir frustração é natural. Mas as peças podem se perder e o jogo acaba. Uma pausa ajuda mais.' }
      ] },
    { id: 'm4-lanche', levels: [1, 2, 3], skill: 'Dividir', scene: 'escola', visual: { chars: [{ npc: 'caio', expr: 'tristeza' }], props: '🍪🍪🍪' },
      prompt: 'Lucas esqueceu o lanche dele. Você tem três biscoitos. O que pode fazer?',
      options: [
        { text: 'Oferecer um biscoito', icon: '🍪', expected: true, feedback: 'O Lucas sorri e agradece. Vocês lancham juntos!' },
        { text: 'Avisar a professora que o Lucas está sem lanche', icon: '🧑‍🏫', expected: true, feedback: 'Também ajuda! A professora encontra um lanche para o Lucas.' },
        { text: 'Comer tudo rapidinho', icon: '😋', feedback: 'Seu lanche é seu, e tudo bem. O Lucas fica com fome; avisar a professora pode ajudar ele.' }
      ] },
    { id: 'm4-mudanca', levels: [2, 3, 4], skill: 'Lidar com mudanças', scene: 'escola', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '📅🔄' },
      prompt: 'Hoje a aula de educação física foi trocada por aula de música. O que você pode fazer?',
      options: [
        { text: 'Perguntar: "Quando vai ter educação física?"', icon: '❓', expected: true, feedback: 'A professora explica que será amanhã. Saber o novo horário traz tranquilidade.' },
        { text: 'Olhar a rotina visual para entender a mudança', icon: '🗓️', expected: true, feedback: 'Ótimo! A rotina ajuda a se organizar quando algo muda.' },
        { text: 'Ficar muito {chateado|chateada} e sair da sala', icon: '🚪', feedback: 'Mudanças podem ser difíceis, e é normal ficar {chateado|chateada}. Pedir para entender o que mudou costuma ajudar.' }
      ] },
    { id: 'm4-provocacao', levels: [3, 4], skill: 'Buscar apoio', scene: 'escola', visual: { chars: [{ npc: 'bia', expr: 'tristeza' }], props: '💬😞' },
      prompt: 'Um colega fica fazendo piadas que deixam você desconfortável. O que você pode fazer?',
      options: [
        { text: 'Dizer com firmeza: "Não gosto disso, pare."', icon: '✋', expected: true, feedback: 'Falar com firmeza mostra seus limites. Se continuar, procure um adulto.' },
        { text: 'Contar para um adulto de confiança', icon: '🧑‍🏫', expected: true, feedback: 'Excelente! Adultos podem ajudar a resolver. Pedir ajuda é sinal de força.' },
        { text: 'Guardar segredo e ficar triste {sozinho|sozinha}', icon: '🤐', feedback: 'Você não precisa enfrentar isso {sozinho|sozinha}. Contar para alguém de confiança pode ajudar muito.' }
      ] },
    { id: 'm4-amigo-triste', levels: [2, 3, 4], skill: 'Empatia', visual: { chars: [{ npc: 'lia', expr: 'tristeza' }], props: '🌧️' },
      prompt: 'Sua amiga Lia está quietinha e com cara de tristeza. O que você pode fazer?',
      options: [
        { text: 'Perguntar: "Você está bem? Quer ajuda?"', icon: '💛', expected: true, feedback: 'Lia conta que está com saudade da avó. Ela se sente acolhida com sua pergunta.' },
        { text: 'Sentar perto dela em silêncio', icon: '🪑', expected: true, feedback: 'Estar perto também é uma forma de apoio! Às vezes, companhia é o que a pessoa precisa.' },
        { text: 'Rir para ela ficar feliz', icon: '😂', feedback: 'Querer animar é gentil! Mas rir pode parecer que você não percebeu a tristeza. Perguntar como ela está ajuda mais.' }
      ] },
    { id: 'm4-fila-mercado', levels: [3, 4], skill: 'Autonomia', scene: 'supermercado', visual: { chars: [{ npc: 'teo', expr: 'neutro' }], props: '🛒🧾' },
      prompt: 'No caixa do mercado, a moça diz um valor diferente do que você esperava. O que você pode fazer?',
      options: [
        { text: 'Perguntar com calma: "Pode conferir, por favor?"', icon: '🧾', expected: true, feedback: 'Ela confere e percebe que um produto passou duas vezes. Problema resolvido!' },
        { text: 'Pagar sem falar nada', icon: '💸', feedback: 'Pode dar certo, mas você pode pagar a mais. Perguntar é seu direito e é comum.' },
        { text: 'Sair sem as compras', icon: '🚶', feedback: 'Situações inesperadas podem ser estressantes. Pedir para conferir resolve sem perder as compras.' }
      ] },
    { id: 'm4-teen-convite', levels: [4], skill: 'Expressar limites', visual: { chars: [{ npc: 'caio', expr: 'neutro' }, { npc: 'teo', expr: 'alegria' }], props: '🎤🔊' },
      prompt: 'Seus colegas convidam você para um show muito barulhento. Você não se sente confortável com barulho. O que pode fazer?',
      options: [
        { text: 'Agradecer e sugerir outro programa juntos', icon: '🎬', expected: true, feedback: 'Os colegas aceitam ir ao cinema no fim de semana. Todos se divertem!' },
        { text: 'Ir com protetor auricular e combinar uma pausa', icon: '🎧', expected: true, feedback: 'Ótima adaptação! Planejar ajuda você a aproveitar do seu jeito.' },
        { text: 'Ir sem dizer nada e passar mal', icon: '😖', feedback: 'Você não precisa aguentar desconforto para fazer parte. Falar sobre o que precisa é importante.' }
      ] },
    { id: 'm4-teen-discordar', levels: [4], skill: 'Resolver conflitos', scene: 'escola', visual: { chars: [{ npc: 'jessye', expr: 'raiva' }, { npc: 'teo', expr: 'neutro' }], props: '📊' },
      prompt: 'No trabalho em grupo, você discorda da ideia de uma colega. O que você pode fazer?',
      options: [
        { text: 'Dizer: "Tenho outra ideia, posso explicar?"', icon: '💡', expected: true, feedback: 'O grupo escuta e decide juntar as duas ideias. Discordar com respeito ajuda o trabalho.' },
        { text: 'Dizer que a ideia dela é ruim', icon: '👎', feedback: 'Sua opinião é importante! Falar da sua ideia sem criticar a dela deixa a conversa mais tranquila.' },
        { text: 'Aceitar tudo sem falar nada', icon: '🤐', feedback: 'Às vezes é difícil discordar. Suas ideias também têm valor e merecem ser ouvidas.' }
      ] }
  ];

  /* ---------- Módulo 5: lugares ---------- */
  const PLACES = [
    { id: 'casa', name: 'Casa', emoji: '🏠', bg: 'linear-gradient(160deg,#fff4e0,#ffe2c2)', unlockAt: 0 },
    { id: 'escola', name: 'Escola', emoji: '🏫', bg: 'linear-gradient(160deg,#e6f0ff,#cfe0ff)', unlockAt: 0 },
    { id: 'parque', name: 'Parque', emoji: '🌳', bg: 'linear-gradient(160deg,#e4f7e8,#c8edd2)', unlockAt: 0 },
    { id: 'supermercado', name: 'Supermercado', emoji: '🛒', bg: 'linear-gradient(160deg,#fff7d6,#ffe9a8)', unlockAt: 0 },
    { id: 'festa', name: 'Festa de aniversário', emoji: '🎂', bg: 'linear-gradient(160deg,#ffe6ef,#ffd0e0)', unlockAt: 2 },
    { id: 'restaurante', name: 'Restaurante', emoji: '🍽️', bg: 'linear-gradient(160deg,#f3eaff,#e2d2ff)', unlockAt: 4 },
    { id: 'consultorio', name: 'Consultório', emoji: '🩺', bg: 'linear-gradient(160deg,#e0f7f7,#c3eeee)', unlockAt: 6 },
    { id: 'transporte', name: 'Transporte público', emoji: '🚌', bg: 'linear-gradient(160deg,#eef1f5,#d9e0ea)', unlockAt: 8 }
  ];
  const place = id => PLACES.find(p => p.id === id);

  const M5 = [
    // Casa
    { id: 'm5-casa-1', place: 'casa', levels: [1, 2], skill: 'Rotina em casa', visual: { props: '🪥🦷' }, prompt: 'Acordou de manhã! O que fazemos depois do café?',
      options: [{ text: 'Escovar os dentes', icon: '🪥', expected: true, feedback: 'Isso! Escovar os dentes depois de comer deixa o sorriso limpinho.' }, { text: 'Dormir de novo', icon: '😴', feedback: 'Às vezes dá vontade! Mas depois do café é hora de escovar os dentes.' }] },
    { id: 'm5-casa-2', place: 'casa', levels: [2, 3], skill: 'Convivência em casa', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '📞' }, prompt: 'Um adulto está ao telefone e você quer contar uma novidade. O que pode fazer?',
      options: [{ text: 'Esperar a ligação terminar', icon: '⏳', expected: true, feedback: 'Muito bem! Esperar mostra respeito. Logo ele vai poder te ouvir.' }, { text: 'Tocar no braço e esperar ele olhar', icon: '👆', expected: true, feedback: 'Boa! Um toque leve avisa que você precisa falar, sem interromper.' }, { text: 'Falar bem alto por cima', icon: '📢', feedback: 'Sua novidade é importante! Mas fica difícil para ele ouvir as duas pessoas. Esperar um pouquinho ajuda.' }] },
    { id: 'm5-casa-3', place: 'casa', levels: [3, 4], skill: 'Autonomia', visual: { props: '👕🧺' }, prompt: 'Sua roupa preferida está suja e você quer usar amanhã. O que você pode fazer?',
      options: [{ text: 'Colocar no cesto e combinar quando será lavada', icon: '🧺', expected: true, feedback: 'Excelente! Planejar ajuda a ter a roupa limpa quando precisar.' }, { text: 'Escolher outra roupa para amanhã', icon: '👚', expected: true, feedback: 'Boa solução! Ter uma segunda opção ajuda quando algo muda.' }, { text: 'Usar suja mesmo', icon: '🤢', feedback: 'É compreensível querer a roupa preferida! Mas roupa limpa é mais confortável e higiênica.' }] },
    // Escola
    { id: 'm5-escola-1', place: 'escola', levels: [1, 2], skill: 'Rotina escolar', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🎒' }, prompt: 'Chegou na sala de aula. Onde você guarda a mochila?',
      options: [{ text: 'No lugar das mochilas', icon: '🎒', expected: true, feedback: 'Isso! Cada coisa no seu lugar deixa a sala organizada.' }, { text: 'No meio do chão', icon: '⬇️', feedback: 'Alguém pode tropeçar! O lugar das mochilas é mais seguro.' }] },
    { id: 'm5-escola-2', place: 'escola', levels: [2, 3], skill: 'Comunicação na escola', visual: { chars: [{ npc: 'adulto', expr: 'neutro' }], props: '✋📚' }, prompt: 'Você quer fazer uma pergunta durante a aula. O que pode fazer?',
      options: [{ text: 'Levantar a mão e esperar', icon: '✋', expected: true, feedback: 'Perfeito! Levantar a mão avisa a professora que você quer falar.' }, { text: 'Falar alto na hora', icon: '🗣️', feedback: 'Sua pergunta é importante! Levantar a mão ajuda a professora a ouvir cada um na sua vez.' }, { text: 'Desistir de perguntar', icon: '🤐', feedback: 'Perguntas ajudam a aprender! Você também pode perguntar no fim da aula.' }] },
    { id: 'm5-escola-3', place: 'escola', levels: [3, 4], skill: 'Recreio', visual: { chars: [{ npc: 'teo', expr: 'alegria' }, { npc: 'bia', expr: 'alegria' }], props: '🔔' }, prompt: 'O recreio está muito cheio e barulhento para você. O que pode fazer?',
      options: [{ text: 'Ir a um lugar mais calmo, como a biblioteca, com permissão', icon: '📚', expected: true, feedback: 'Ótima estratégia! Escolher um lugar tranquilo ajuda a recarregar as energias.' }, { text: 'Conversar com um amigo num canto mais tranquilo', icon: '🧑‍🤝‍🧑', expected: true, feedback: 'Muito bom! Dá para aproveitar o recreio do seu jeito.' }, { text: 'Ficar no meio do barulho sem avisar ninguém', icon: '😣', feedback: 'Você não precisa aguentar o desconforto. Avisar um adulto ou procurar um lugar calmo ajuda.' }] },
    // Parque
    { id: 'm5-parque-1', place: 'parque', levels: [1, 2], skill: 'Brincar com segurança', visual: { props: '🛝🧒' }, prompt: 'Como descemos no escorregador?',
      options: [{ text: '{Sentado|Sentada}, um de cada vez', icon: '🛝', expected: true, feedback: 'Isso! {Sentado|Sentada} e um de cada vez é seguro e divertido.' }, { text: 'Todos juntos de pé', icon: '🤸', feedback: 'Assim alguém pode cair. Sentado e um de cada vez é mais seguro.' }] },
    { id: 'm5-parque-2', place: 'parque', levels: [2, 3], skill: 'Brincar juntos', visual: { chars: [{ npc: 'lia', expr: 'neutro' }], props: '🪁' }, prompt: 'Você está no balanço há bastante tempo e a Lia está esperando. O que pode fazer?',
      options: [{ text: 'Balançar mais um pouco e dar a vez', icon: '🔁', expected: true, feedback: 'Muito bem! Revezar deixa todo mundo brincar.' }, { text: 'Combinar: "Mais 5 balançadas e é sua vez"', icon: '🖐️', expected: true, feedback: 'Excelente! Combinar deixa claro quando vai ser a vez dela.' }, { text: 'Ficar o dia todo no balanço', icon: '⏰', feedback: 'O balanço é muito bom! Mas a Lia também quer brincar. Combinar um tempo ajuda.' }] },
    { id: 'm5-parque-3', place: 'parque', levels: [3, 4], skill: 'Segurança', visual: { props: '🧍❓' }, prompt: 'Você se afastou e não encontra quem estava com você no parque. O que pode fazer?',
      options: [{ text: 'Ficar parado e pedir ajuda a um funcionário ou segurança', icon: '👮', expected: true, feedback: 'Isso! Ficar em um lugar e pedir ajuda a quem trabalha ali é o mais seguro.' }, { text: 'Ligar ou mandar mensagem para o responsável', icon: '📱', expected: true, feedback: 'Ótimo! Se tiver celular, avisar o responsável é uma excelente escolha.' }, { text: 'Sair andando para casa {sozinho|sozinha}', icon: '🚶', feedback: 'É normal sentir medo nessa hora. Ficar parado e pedir ajuda é mais seguro do que sair andando.' }] },
    // Supermercado
    { id: 'm5-mercado-1', place: 'supermercado', levels: [1, 2], skill: 'Comportamento em público', visual: { props: '🛒🍎' }, prompt: 'No mercado, onde colocamos as frutas que vamos comprar?',
      options: [{ text: 'No carrinho', icon: '🛒', expected: true, feedback: 'Isso! As compras vão no carrinho até o caixa.' }, { text: 'No bolso', icon: '👖', feedback: 'No bolso as frutas podem amassar. O carrinho é o lugar certo.' }] },
    { id: 'm5-mercado-2', place: 'supermercado', levels: [2, 3], skill: 'Esperar a vez', visual: { chars: [{ npc: 'adulto', expr: 'neutro' }], props: '🧾🧍🧍' }, prompt: 'A fila do caixa está grande. O que você pode fazer enquanto espera?',
      options: [{ text: 'Esperar com calma, contando os produtos', icon: '🔢', expected: true, feedback: 'Ótima ideia! Contar ajuda o tempo a passar.' }, { text: 'Pedir ao adulto algo para segurar', icon: '🤲', expected: true, feedback: 'Boa! Ajudar o adulto deixa a espera mais tranquila.' }, { text: 'Correr pelos corredores', icon: '🏃', feedback: 'Esperar cansa, é verdade! Mas correndo você pode se perder. Ficar perto do adulto é mais seguro.' }] },
    { id: 'm5-mercado-3', place: 'supermercado', levels: [3, 4], skill: 'Autonomia', visual: { props: '📝🥛' }, prompt: 'Você foi comprar leite e não encontra no corredor. O que pode fazer?',
      options: [{ text: 'Perguntar a um funcionário onde fica o leite', icon: '🙋', expected: true, feedback: 'Excelente! Funcionários do mercado estão ali para ajudar.' }, { text: 'Olhar as placas no alto dos corredores', icon: '🪧', expected: true, feedback: 'Ótima estratégia! As placas mostram o que tem em cada corredor.' }, { text: 'Ir embora sem o leite', icon: '🚶', feedback: 'Pode ser difícil procurar, mas pedir ajuda resolve rápido.' }] },
    // Festa
    { id: 'm5-festa-1', place: 'festa', levels: [1, 2], skill: 'Celebrar', visual: { chars: [{ npc: 'jessye', expr: 'alegria' }], props: '🎂🎈' }, prompt: 'É aniversário da Jessye! O que podemos dizer para ela?',
      options: [{ text: '"Parabéns, Jessye!"', icon: '🎉', expected: true, feedback: 'Isso! A Jessye fica muito feliz com seu parabéns.' }, { text: '"Quero o bolo agora!"', icon: '🍰', feedback: 'O bolo parece delicioso! Primeiro damos parabéns, depois vem o bolo.' }] },
    { id: 'm5-festa-2', place: 'festa', levels: [2, 3], skill: 'Lidar com barulho', visual: { chars: [{ npc: 'teo', expr: 'medo' }], props: '🎈💥' }, prompt: 'Na festa, os balões estouram e o barulho incomoda você. O que pode fazer?',
      options: [{ text: 'Tapar os ouvidos ou usar fones', icon: '🎧', expected: true, feedback: 'Muito bem! Proteger os ouvidos é cuidar de você.' }, { text: 'Pedir para ir a um lugar mais calmo', icon: '🚪', expected: true, feedback: 'Ótima ideia! Uma pausa num lugar tranquilo ajuda a voltar para a festa depois.' }, { text: 'Ficar perto dos balões aguentando', icon: '😖', feedback: 'Você não precisa aguentar o que incomoda. Avisar um adulto ou usar fones ajuda.' }] },
    { id: 'm5-festa-3', place: 'festa', levels: [3, 4], skill: 'Conversar', visual: { chars: [{ npc: 'lia', expr: 'neutro' }, { npc: 'caio', expr: 'neutro' }], props: '🥤' }, prompt: 'Na festa, você não conhece quase ninguém. O que você pode fazer?',
      options: [{ text: 'Se apresentar para uma pessoa: "Oi, sou {amigo|amiga} da Jessye"', icon: '👋', expected: true, feedback: 'Ótimo! Falar de quem vocês conhecem em comum é um bom começo de conversa.' }, { text: 'Ficar perto do aniversariante ou de quem você conhece', icon: '🧑‍🤝‍🧑', expected: true, feedback: 'Boa! Ficar com alguém conhecido traz segurança.' }, { text: 'Ir embora sem se despedir', icon: '🚪', feedback: 'Lugares novos podem cansar. Se quiser ir embora, avisar e se despedir é importante.' }] },
    // Restaurante
    { id: 'm5-rest-1', place: 'restaurante', levels: [1, 2], skill: 'Comportamento em público', visual: { props: '🍽️🍝' }, prompt: 'No restaurante, como esperamos a comida chegar?',
      options: [{ text: '{Sentado|Sentada} à mesa', icon: '🪑', expected: true, feedback: 'Isso! {Sentado|Sentada} à mesa, o garçom consegue trazer a comida.' }, { text: 'Correndo entre as mesas', icon: '🏃', feedback: 'O garçom pode tropeçar com os pratos. Esperar sentado é mais seguro. Desenhar ajuda a passar o tempo!' }] },
    { id: 'm5-rest-2', place: 'restaurante', levels: [2, 3, 4], skill: 'Pedir', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '📋' }, prompt: 'O garçom pergunta o que você quer comer. O que você pode fazer?',
      options: [{ text: 'Dizer ou apontar no cardápio o que quer', icon: '👉', expected: true, feedback: 'Excelente! Apontar no cardápio também é uma forma ótima de pedir.' }, { text: 'Pedir para o adulto ajudar a escolher', icon: '🤝', expected: true, feedback: 'Boa! Pedir ajuda para escolher é totalmente válido.' }, { text: 'Não responder', icon: '😶', feedback: 'Às vezes é difícil falar com quem não conhecemos. Apontar no cardápio pode ajudar.' }] },
    { id: 'm5-rest-3', place: 'restaurante', levels: [4], skill: 'Autonomia', visual: { props: '🧾💳' }, prompt: 'A comida veio diferente do que você pediu. O que você pode fazer?',
      options: [{ text: 'Chamar o garçom e explicar com calma', icon: '🙋', expected: true, feedback: 'O garçom pede desculpas e traz o prato certo. Falar resolveu!' }, { text: 'Comer mesmo assim, se não se importar', icon: '🍽️', expected: true, feedback: 'Também vale, se você estiver confortável! A escolha é sua.' }, { text: 'Reclamar muito alto', icon: '📢', feedback: 'É chato quando vem errado! Explicar com calma costuma resolver mais rápido.' }] },
    // Consultório
    { id: 'm5-cons-1', place: 'consultorio', levels: [1, 2], skill: 'Cuidar da saúde', visual: { chars: [{ npc: 'adulto', expr: 'alegria' }], props: '🩺' }, prompt: 'A médica quer ouvir seu coração com o estetoscópio. O que acontece?',
      options: [{ text: 'Ela encosta o aparelho no peito, e não dói', icon: '💓', expected: true, feedback: 'Isso! O estetoscópio é geladinho, mas não dói.' }, { text: 'Vai doer muito', icon: '😨', feedback: 'É normal sentir medo do que não conhecemos. O estetoscópio só escuta, não dói.' }] },
    { id: 'm5-cons-2', place: 'consultorio', levels: [2, 3, 4], skill: 'Comunicar desconforto', visual: { chars: [{ npc: 'teo', expr: 'medo' }], props: '🏥⏳' }, prompt: 'Na sala de espera, você está {nervoso|nervosa}. O que pode ajudar?',
      options: [{ text: 'Respirar devagar, contando até 4', icon: '🌬️', expected: true, feedback: 'Respirar devagar acalma o corpo. Ótima escolha!' }, { text: 'Usar um objeto preferido ou fones', icon: '🧸', expected: true, feedback: 'Objetos preferidos trazem conforto. Muito bem!' }, { text: 'Contar ao adulto: "Estou {nervoso|nervosa}"', icon: '🗣️', expected: true, feedback: 'Falar o que sente ajuda o adulto a te apoiar.' }] },
    { id: 'm5-cons-3', place: 'consultorio', levels: [3, 4], skill: 'Autonomia', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '📋❓' }, prompt: 'O médico explicou algo que você não entendeu. O que pode fazer?',
      options: [{ text: 'Pedir: "Pode explicar de outro jeito?"', icon: '❓', expected: true, feedback: 'Excelente! É seu direito entender o que acontece com sua saúde.' }, { text: 'Pedir para escrever ou desenhar', icon: '📝', expected: true, feedback: 'Boa! Ver escrito ajuda muitas pessoas a entender.' }, { text: 'Concordar sem entender', icon: '🙂', feedback: 'É comum ficar sem jeito de perguntar. Mas o médico gosta quando você tira dúvidas.' }] },
    // Transporte
    { id: 'm5-transp-1', place: 'transporte', levels: [1, 2], skill: 'Segurança', visual: { props: '🚌💺' }, prompt: 'Dentro do ônibus, como ficamos seguros?',
      options: [{ text: '{Sentado|Sentada} ou segurando na barra', icon: '💺', expected: true, feedback: 'Isso! Assim você não cai quando o ônibus freia.' }, { text: 'Pulando no corredor', icon: '🤸', feedback: 'O ônibus balança e você pode cair. {Sentado|Sentada} ou segurando é mais seguro.' }] },
    { id: 'm5-transp-2', place: 'transporte', levels: [2, 3, 4], skill: 'Gentileza', visual: { chars: [{ npc: 'adulto', expr: 'neutro' }], props: '🚇👵' }, prompt: 'Você está {sentado|sentada} e entra uma senhora idosa. Não há lugares livres. O que pode fazer?',
      options: [{ text: 'Oferecer o lugar a ela', icon: '💺', expected: true, feedback: 'Que gentil! A senhora agradece e viaja mais segura.' }, { text: 'Continuar {sentado|sentada} sem perceber', icon: '📱', feedback: 'Às vezes não percebemos quem entra. Olhar em volta de vez em quando ajuda a notar quem precisa.' }] },
    { id: 'm5-transp-3', place: 'transporte', levels: [3, 4], skill: 'Autonomia', visual: { props: '🚏🗺️' }, prompt: 'Você não sabe em qual ponto descer. O que pode fazer?',
      options: [{ text: 'Perguntar ao motorista ou cobrador', icon: '🙋', expected: true, feedback: 'Isso! Eles conhecem o caminho e podem avisar quando chegar.' }, { text: 'Acompanhar o trajeto em um aplicativo de mapas', icon: '📱', expected: true, feedback: 'Ótima estratégia de autonomia!' }, { text: 'Descer em qualquer ponto', icon: '🎲', feedback: 'Você pode acabar longe do destino. Perguntar ou usar o mapa ajuda.' }] }
  ];

  /* ---------- Prancha de comunicação alternativa (CAA) ----------
     Cada figura: { cat, label, e (emoji) | emo (personagem 3D com a emoção), say (texto falado, opcional) } */
  const AAC_CATS = {
    principais: 'Principais', frases: 'Frases prontas', respostas: 'Respostas', acoes: 'Ações', necessidades: 'Necessidades',
    sentimentos: 'Sentimentos', corpo: 'Corpo e dor', comidas: 'Comidas', bebidas: 'Bebidas', pessoas: 'Pessoas',
    lugares: 'Lugares', brincar: 'Brincar', escola: 'Escola', tempo: 'Tempo e rotina', descrever: 'Descrever', minhas: 'Minhas figuras'
  };
  const sym = (cat, list) => list.map(x => Object.assign({ cat }, Array.isArray(x) ? { label: x[0], e: x[1], say: x[2] } : x));
  const AAC = [].concat(
    sym('respostas', [['Sim', '👍'], ['Não', '👎'], ['Não sei', '🤷'], ['Espera', '✋'], ['Por favor', '🙏'], ['{Obrigado|Obrigada}', '💛'], ['Oi', '👋'], ['Tchau', '🖐️'], ['De novo', '🔁'], ['Gostei', '😍'], ['Não gostei', '😖'], ['Desculpa', '🥺'], ['Talvez', '🤔'], ['Pronto', '✅']]),
    sym('acoes', [['Eu quero', '🙋'], ['Não quero', '🙅'], ['Mais', '➕'], ['Acabou', '🏁'], ['Pausa', '⏸️'], ['Ajuda', '🆘'], ['Parar', '🛑'], ['Comer', '🍽️'], ['Beber', '🥤'], ['Ir', '🚶'], ['Brincar', '🧸'], ['Olhar', '👀'], ['Ouvir', '👂'], ['Falar', '🗣️'], ['Abrir', '📂'], ['Fechar', '📁'], ['Pegar', '🤏'], ['Dar', '🤲'], ['Sentar', '🪑'], ['Levantar', '🧍'], ['Desenhar', '🖍️'], ['Ler', '📖'], ['Dormir', '😴'], ['Lavar as mãos', '🧼'], ['Tomar banho', '🛁'], ['Escovar os dentes', '🪥'], ['Vestir', '👕'], ['Abraçar', '🤗']]),
    sym('necessidades', [['Água', '💧'], ['Banheiro', '🚻'], ['Fome', '🍎', 'Estou com fome'], ['Sede', '🥤', 'Estou com sede'], ['Sono', '🥱', 'Estou com sono'], ['Silêncio', '🤫'], ['Abraço', '🤗'], ['Ficar {sozinho|sozinha}', '🫧'], ['Fones de ouvido', '🎧'], ['Frio', '🥶', 'Estou com frio'], ['Calor', '🥵', 'Estou com calor'], ['Remédio', '💊'], ['Trocar de roupa', '👚'], ['Ir para casa', '🏠'], ['Luz mais fraca', '🔅'], ['Objeto preferido', '🧸']]),
    [
      { cat: 'sentimentos', label: 'Feliz', emo: 'alegria', say: 'Estou feliz' }, { cat: 'sentimentos', label: 'Triste', emo: 'tristeza', say: 'Estou triste' },
      { cat: 'sentimentos', label: '{Bravo|Brava}', emo: 'raiva', say: 'Estou {bravo|brava}' }, { cat: 'sentimentos', label: 'Com medo', emo: 'medo', say: 'Estou com medo' },
      { cat: 'sentimentos', label: '{Surpreso|Surpresa}', emo: 'surpresa', say: 'Estou {surpreso|surpresa}' }, { cat: 'sentimentos', label: '{Calmo|Calma}', emo: 'calma', say: 'Estou {calmo|calma}' },
      { cat: 'sentimentos', label: '{Nervoso|Nervosa}', emo: 'ansiedade', e: '😟', say: 'Estou {nervoso|nervosa}' }, { cat: 'sentimentos', label: '{Confuso|Confusa}', emo: 'confusao', e: '😕', say: 'Estou {confuso|confusa}' },
      { cat: 'sentimentos', label: '{Cansado|Cansada}', emo: 'tedio', e: '😴', say: 'Estou {cansado|cansada}' }, { cat: 'sentimentos', label: '{Entediado|Entediada}', emo: 'tedio', e: '🥱', say: 'Estou {entediado|entediada}' },
      { cat: 'sentimentos', label: '{Orgulhoso|Orgulhosa}', emo: 'orgulho', e: '🏅', say: 'Estou {orgulhoso|orgulhosa}' }, { cat: 'sentimentos', label: 'Com nojo', emo: 'nojo', say: 'Estou com nojo' },
      { cat: 'sentimentos', label: 'Com carinho', emo: 'empatia', e: '🤗', say: 'Estou com carinho' }, { cat: 'sentimentos', label: '{Frustrado|Frustrada}', emo: 'frustracao', e: '😣', say: 'Estou {frustrado|frustrada}' }
    ],
    sym('corpo', [['Dor', '🤕', 'Estou com dor'], ['Cabeça', '🧠'], ['Barriga', '🫃'], ['Dente', '🦷'], ['Garganta', '🗣️'], ['Ouvido', '👂'], ['Olho', '👁️'], ['Nariz', '👃'], ['Mão', '✋'], ['Braço', '💪'], ['Perna', '🦵'], ['Pé', '🦶'], ['Machucado', '🩹'], ['Enjoo', '🤢', 'Estou enjoado'], ['Coceira', '🫳', 'Está coçando'], ['Febre', '🤒', 'Acho que estou com febre']]),
    sym('comidas', [['Fruta', '🍉'], ['Banana', '🍌'], ['Maçã', '🍎'], ['Uva', '🍇'], ['Pão', '🍞'], ['Arroz e feijão', '🍛'], ['Macarrão', '🍝'], ['Frango', '🍗'], ['Ovo', '🍳'], ['Biscoito', '🍪'], ['Bolo', '🍰'], ['Iogurte', '🥣'], ['Sorvete', '🍦'], ['Pizza', '🍕'], ['Batata frita', '🍟'], ['Salada', '🥗'], ['Lanche', '🥪'], ['Pipoca', '🍿']]),
    sym('bebidas', [['Água', '💧'], ['Suco', '🧃'], ['Leite', '🥛'], ['Achocolatado', '🍫'], ['Chá', '🍵'], ['Vitamina', '🥤'], ['Mais água', '🚰']]),
    sym('pessoas', [['Eu', '🙂'], ['Você', '👉'], ['Mamãe', '👩'], ['Papai', '👨'], ['Vovó', '👵'], ['Vovô', '👴'], ['Irmão', '👦'], ['Irmã', '👧'], ['Bebê', '👶'], ['Professora', '👩‍🏫'], ['Professor', '👨‍🏫'], ['Amigo', '🧒'], ['Médico', '🧑‍⚕️'], ['Terapeuta', '🧑‍💼'], ['Família', '👨‍👩‍👧'], ['Cachorro', '🐶'], ['Gato', '🐱']]),
    sym('lugares', [['Casa', '🏠'], ['Escola', '🏫'], ['Parque', '🌳'], ['Banheiro', '🚽'], ['Quarto', '🛏️'], ['Cozinha', '🍳'], ['Sala', '🛋️'], ['Mercado', '🛒'], ['Carro', '🚗'], ['Ônibus', '🚌'], ['Médico', '🏥'], ['Praia', '🏖️'], ['Piscina', '🏊'], ['Casa da vovó', '🏡'], ['Lá fora', '🌤️'], ['Lugar calmo', '🕊️']]),
    sym('brincar', [['Bola', '⚽'], ['Blocos', '🧱'], ['Quebra-cabeça', '🧩'], ['Tablet', '📱'], ['Televisão', '📺'], ['Música', '🎵'], ['Livro', '📚'], ['Desenho', '🎨'], ['Balanço', '🎠'], ['Escorregador', '🛝'], ['Bicicleta', '🚲'], ['Boneca', '🪆'], ['Carrinho', '🚗'], ['Massinha', '🟠'], ['Videogame', '🎮'], ['Dançar', '💃'], ['Correr', '🏃'], ['Bolhas de sabão', '🫧'], ['Dinossauro', '🦖'], ['Trem', '🚂']]),
    sym('escola', [['Lápis', '✏️'], ['Caderno', '📓'], ['Mochila', '🎒'], ['Tesoura', '✂️'], ['Cola', '🧴'], ['Lanche', '🥪'], ['Recreio', '🔔'], ['Tarefa', '📝'], ['Computador', '💻'], ['Educação física', '🤸'], ['Fila', '🧍‍♂️'], ['Não entendi', '❓', 'Eu não entendi'], ['Terminei', '✅', 'Eu terminei'], ['Posso ir?', '🚪', 'Posso ir?']]),
    sym('tempo', [['Agora', '⏱️'], ['Depois', '⏭️'], ['Primeiro', '1️⃣'], ['Hoje', '📅'], ['Amanhã', '🌅'], ['Ontem', '🔙'], ['Manhã', '🌞'], ['Tarde', '🌇'], ['Noite', '🌙'], ['Rápido', '⚡'], ['Devagar', '🐢'], ['Esperar', '⏳'], ['Fim de semana', '🎉'], ['Aniversário', '🎂']]),
    sym('descrever', [['Grande', '🐘'], ['Pequeno', '🐭'], ['Quente', '🔥'], ['Frio', '🧊'], ['Alto', '🔊', 'Está alto'], ['Baixo', '🔈'], ['Bom', '👍'], ['Ruim', '👎'], ['Bonito', '🌸'], ['Gostoso', '😋'], ['Sujo', '💩'], ['Limpo', '✨'], ['Molhado', '💦'], ['Cheio', '🈵'], ['Vazio', '🫙'], ['Azul', '🔵'], ['Vermelho', '🔴'], ['Verde', '🟢'], ['Amarelo', '🟡']]),
    sym('frases', [['Eu quero ir ao banheiro', '🚻'], ['Preciso de uma pausa', '⏸️'], ['Estou com dor', '🤕'], ['Me ajuda, por favor', '🆘'], ['Eu não entendi', '❓'], ['Está muito barulho', '🔊'], ['Quero ficar {sozinho|sozinha} um pouco', '🫧'], ['Estou com fome', '🍎'], ['Estou com sede', '💧'], ['Posso brincar?', '🧸'], ['Eu terminei', '✅'], ['Quero a minha mãe', '👩'], ['Quero o meu pai', '👨'], ['Quero ir para casa', '🏠'], ['Pode repetir, por favor?', '🔁'], ['Não gosto disso', '🙅'], ['Eu gosto de você', '💛'], ['Vamos brincar juntos?', '🤝'], ['Estou {cansado|cansada}', '🥱'], ['Está tudo bem', '👌']])
  );
  const AAC_CORE = ['Eu', 'Eu quero', 'Não quero', 'Mais', 'Acabou', 'Ajuda', 'Pausa', 'Sim', 'Não', 'Por favor', '{Obrigado|Obrigada}', 'Banheiro', 'Água', 'Comer', 'Brincar', 'Dor'];

  /* ---------- Recompensas ---------- */
  const MEDALS = [
    { id: 'primeira', icon: '🌱', name: 'Primeiro passo', desc: 'Concluiu a primeira atividade', test: s => s.rounds >= 1 },
    { id: 'emocoes', icon: '😊', name: '{Amigo|Amiga} das emoções', desc: '3 atividades de emoções', test: s => (s.byModule[1] || 0) >= 3 },
    { id: 'social', icon: '🤝', name: 'Coração gentil', desc: '3 atividades do dia a dia', test: s => (s.byModule[2] || 0) >= 3 },
    { id: 'comunica', icon: '💬', name: '{Comunicador|Comunicadora}', desc: '3 atividades de comunicação', test: s => (s.byModule[3] || 0) >= 3 },
    { id: 'historias', icon: '📖', name: '{Contador|Contadora} de histórias', desc: '3 histórias resolvidas', test: s => (s.byModule[4] || 0) >= 3 },
    { id: 'explorador', icon: '🧭', name: '{Explorador|Exploradora}', desc: 'Visitou 4 lugares diferentes', test: s => s.places >= 4 },
    { id: 'persistente', icon: '💪', name: 'Persistente', desc: 'Tentou novamente 10 vezes', test: s => s.retries >= 10 },
    { id: 'todos', icon: '🏆', name: '{Super explorador|Super exploradora}', desc: 'Jogou todos os 5 módulos', test: s => [1, 2, 3, 4, 5].every(m => s.byModule[m]) },
    { id: 'estrelas20', icon: '🌟', name: 'Céu estrelado', desc: 'Juntou 20 estrelas', test: s => s.stars >= 20 }
  ];

  const MESSAGES_EXPECTED = ['Muito bem! Você conseguiu!', 'Excelente escolha!', 'Você está aprendendo!', 'Que ótima ideia!', 'Isso mesmo!'];
  const MESSAGES_OTHER = ['Vamos pensar juntos?', 'Vamos tentar novamente?', 'Boa tentativa! Veja esta ideia:', 'Tudo bem! Vamos descobrir juntos.'];

  const ALL = {
    1: () => emotionFaceQuestions().concat(M1_SITUATIONS),
    2: () => M2, 3: () => M3, 4: () => M4, 5: () => M5
  };
  /** Novos módulos registram suas perguntas aqui (content2.js). */
  function register(id, fn, extra) {
    const base = ALL[id];
    ALL[id] = extra && base ? p => base(p).concat(fn(p)) : fn;
  }

  return { LEVELS, levelForAge, EMOTIONS, CONFUSABLE, AAC_CORE, emo, NPCS, MODULES, PLACES, place, M5, AAC, AAC_CATS, MEDALS, MESSAGES_EXPECTED, MESSAGES_OTHER, register, questionsFor: (m, p) => (ALL[m] ? ALL[m](p) : []) };
})();
