/* =========================================================
   content2.js — conteúdo da expansão
   • Amplia: Inteligência emocional (1), Interação social (2),
     Comunicação e linguagem (3)
   • Novos módulos: Autonomia (6), Cognitivo (7), Sensorial (8),
     Coordenação motora (9), Segurança (10)
   • Sistemas: Histórias e Momentos (11), Vivendo Situações (12),
     Minha Jornada (13)
   Cada item tem "levels" (faixas 1–4 do jogo) e, quando preciso,
   "d" (nível de dificuldade mínimo: 1 fácil, 2 intermediário,
   3 avançado). "game" indica um minijogo (games.js).
   ========================================================= */
'use strict';

const Content2 = (() => {
  const o = (text, icon, expected, feedback) => ({ text, icon, expected: !!expected, feedback });
  const ok = (text, icon, feedback) => o(text, icon, true, feedback);

  /* ================= NOVOS MÓDULOS (menu) ================= */
  const NEW_MODULES = [
    { id: 6, short: 'Autonomia', key: 'autonomia', title: 'Autonomia e vida diária', icon: '🪥', color: '#f08a3c', desc: 'Rotinas, higiene, mochila, refeições e horários.', skills: ['Autonomia'] },
    { id: 7, short: 'Cognitivo', key: 'cognitivo', title: 'Desenvolvimento cognitivo', icon: '🧩', color: '#7461f0', desc: 'Memória, atenção, padrões, sequências e lógica.', skills: ['Cognição'] },
    { id: 8, short: 'Sensorial', key: 'sensorial', title: 'Percepção sensorial', icon: '🎧', color: '#14a3c7', desc: 'Sons, texturas, ambientes e jeitos de buscar conforto.', skills: ['Percepção sensorial'], optional: true },
    { id: 9, short: 'Motor', key: 'motor', title: 'Coordenação motora', icon: '✋', color: '#3aa356', desc: 'Arrastar, seguir trajetos, montar e tocar no alvo.', skills: ['Coordenação motora'] },
    { id: 10, short: 'Segurança', key: 'seguranca', title: 'Segurança e vida em sociedade', icon: '🛡️', color: '#e0607e', desc: 'Rua, pessoas de confiança, corpo, internet e emergências.', skills: ['Segurança'] }
  ];
  const SYSTEMS = [
    { id: 11, short: 'Histórias', key: 'momentos', title: 'Histórias e Momentos', icon: '📚', color: '#9a5ae0', desc: 'Histórias sociais interativas: você escolhe o que acontece.', system: true },
    { id: 12, short: 'Situações', key: 'vivendo', title: 'Vivendo Situações', icon: '🎬', color: '#3d8ef8', desc: 'Entre em cenas do dia a dia e experimente jeitos de agir.', system: true },
    { id: 13, short: 'Jornada', key: 'jornada', title: 'Minha Jornada de Independência', icon: '🧭', color: '#f7962c', desc: 'Missões com etapas para fazer no dia a dia.', system: true }
  ];

  /* ================= 1 · INTELIGÊNCIA EMOCIONAL (novos tipos) ================= */
  const M1_EXTRA = [
    // emoção pela voz
    { id: 'm1v-presente', levels: [1, 2, 3], skill: 'Emoção pela voz', game: 'voice', emotion: 'alegria', phrase: 'Oba! Ganhei um presente!', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-quebrou', levels: [1, 2, 3], skill: 'Emoção pela voz', game: 'voice', emotion: 'tristeza', phrase: 'Ah... meu brinquedo quebrou.', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-justo', levels: [2, 3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'raiva', phrase: 'Isso não é justo! Era a minha vez!', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-escuro', levels: [2, 3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'medo', phrase: 'O que foi esse barulho lá fora?', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-nossa', levels: [2, 3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'surpresa', phrase: 'Nossa! Eu não esperava por isso!', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    { id: 'm1v-calma', levels: [3, 4], skill: 'Emoção pela voz', game: 'voice', emotion: 'calma', phrase: 'Está tudo bem. Vamos com calma.', prompt: 'Ouça a voz. Que emoção essa voz mostra?' },
    // sensações do corpo
    { id: 'm1c-coracao', levels: [2, 3, 4], skill: 'Sensações corporais', visual: { props: '💓🫨' }, prompt: { kid: 'Antes de apresentar um trabalho, o coração bate rápido e a barriga fica gelada. Que emoção pode ser?', teen: 'Antes de uma apresentação, seu coração acelera e as mãos suam. Que emoção pode estar aparecendo?' },
      options: [ok('Medo ou nervosismo', '😨', 'Coração rápido e barriga gelada são sinais comuns de medo ou nervosismo. Respirar devagar ajuda o corpo a se acalmar.'), o('Tédio', '🥱', false, 'No tédio o corpo costuma ficar mais devagar. Coração rápido combina mais com nervosismo.'), o('Nojo', '🤢', false, 'O nojo aparece com cheiros ou gostos ruins. Aqui o corpo está mostrando nervosismo.')] },
    { id: 'm1c-quente', levels: [2, 3, 4], skill: 'Sensações corporais', visual: { props: '🔥😤' }, prompt: { kid: 'O rosto esquenta, as mãos fecham e dá vontade de gritar. Que emoção pode ser?', teen: 'Rosto quente, mandíbula travada e vontade de responder alto. Qual emoção costuma vir assim?' },
      options: [ok('Raiva', '😠', 'Calor no rosto e mãos fechadas são sinais de raiva. Perceber esses sinais cedo ajuda a escolher o que fazer.'), o('Calma', '😌', false, 'Na calma o corpo fica mais solto. Aqui os sinais combinam com raiva.'), o('Alegria', '😊', false, 'Na alegria o corpo costuma ficar leve. Rosto quente e mãos fechadas lembram raiva.')] },
    { id: 'm1c-leve', levels: [1, 2, 3], skill: 'Sensações corporais', visual: { props: '🎈☀️' }, prompt: 'O corpo fica leve e dá vontade de pular e sorrir. Que emoção é essa?',
      options: [ok('Alegria', '😊', 'Isso! Corpo leve e vontade de sorrir combinam com alegria.'), o('Tristeza', '😢', false, 'Na tristeza o corpo costuma ficar pesado. Corpo leve combina com alegria.')] },
    // estratégias de regulação (várias respostas são boas)
    { id: 'm1r-raiva', levels: [1, 2, 3, 4], skill: 'Regulação emocional', visual: { props: '😠➡️😌' }, prompt: { kid: 'Você ficou com muita raiva. O que pode ajudar a se acalmar?', teen: 'Você está com muita raiva depois de uma discussão. O que pode ajudar a se regular?' },
      options: [ok('Respirar fundo devagar', '🌬️', 'Respirar devagar ajuda o corpo a desacelerar.'), ok('Ir para um lugar calmo', '🛋️', 'Um lugar tranquilo dá tempo para o corpo se acalmar.'), ok('Contar até 10', '🔟', 'Contar ajuda a pensar antes de agir.'), o('Jogar coisas no chão', '💥', false, 'Jogar coisas pode machucar alguém ou quebrar algo. Respirar ou pedir uma pausa costuma ajudar mais.')] },
    { id: 'm1r-triste', levels: [2, 3, 4], skill: 'Regulação emocional', visual: { props: '😢🤗' }, prompt: { kid: 'Você está triste. O que pode ajudar?', teen: 'Você está {desanimado|desanimada} há alguns dias. O que pode ajudar?' },
      options: [ok('Conversar com alguém de confiança', '🗣️', 'Falar sobre o que sentimos com alguém de confiança ajuda muito.'), ok('Fazer algo de que gosto', '🎨', 'Atividades favoritas podem trazer conforto.'), ok({ kid: 'Pedir um abraço', teen: 'Pedir apoio a alguém' }.kid, '🤗', 'Pedir apoio é um jeito corajoso de cuidar de si.'), o('Guardar tudo e não contar para ninguém', '🤐', false, 'Guardar tudo pode deixar o sentimento mais pesado. Contar para alguém de confiança ajuda.')] },
    { id: 'm1r-medo', levels: [1, 2, 3], skill: 'Regulação emocional', visual: { props: '😨🧸' }, prompt: 'Você ficou com medo de um barulho alto. O que pode fazer?',
      options: [ok('Procurar um adulto', '🧑', 'Um adulto de confiança pode ajudar e explicar o que aconteceu.'), ok('Abraçar meu bichinho', '🧸', 'Objetos queridos trazem segurança.'), ok('Tapar os ouvidos', '🙉', 'Tapar os ouvidos ajuda quando o som incomoda.'), o('Sair correndo {sozinho|sozinha} para a rua', '🏃', false, 'Sair {sozinho|sozinha} pode ser perigoso. Procurar um adulto é mais seguro.')] },
    // pontos de vista: pessoas sentem diferente
    { id: 'm1p-chuva', levels: [2, 3, 4], skill: 'Diferentes reações', visual: { chars: [{ npc: 'teo', expr: 'tristeza' }, { npc: 'bia', expr: 'alegria' }], props: '🌧️' }, prompt: 'Começou a chover. O Téo ficou triste e a Bia ficou feliz. Por que será?',
      options: [ok('Cada pessoa pode sentir algo diferente', '🤝', 'Isso! O Téo queria ir ao parque e a Bia adora chuva. A mesma situação pode trazer sentimentos diferentes.'), o('Um dos dois está errado', '❌', false, 'Ninguém está errado. Cada pessoa tem seus gostos e planos, por isso pode sentir algo diferente.')] },
    { id: 'm1p-festa', levels: [3, 4], skill: 'Diferentes reações', visual: { chars: [{ npc: 'caio', expr: 'alegria' }, { npc: 'jessye', expr: 'medo' }], props: '🎉🔊' }, prompt: { kid: 'Na festa, o Lucas adora a música alta e a Jessye prefere ficar longe da caixa de som. O que podemos pensar?', teen: 'Numa festa, um amigo curte o som alto e outro prefere um canto mais quieto. O que isso mostra?' },
      options: [ok('Gostos diferentes merecem respeito', '💛', 'Cada pessoa sente os sons de um jeito. Respeitar o conforto de cada um é importante.'), o('Quem não gosta de música está estragando a festa', '👎', false, 'Ninguém estraga a festa por sentir diferente. Dá para cada um ficar onde se sente melhor.')] },
    // situações de desconforto (várias respostas possíveis)
    { id: 'm1d-desconforto', levels: [2, 3, 4], skill: 'Situações de desconforto', visual: { props: '🔊💡👥' }, prompt: { kid: 'Qual destes lugares pode deixar algumas pessoas desconfortáveis?', teen: 'Qual dessas situações pode ser desconfortável para algumas pessoas?' },
      options: [ok('Lugar muito barulhento', '🔊', 'Barulho alto pode incomodar bastante. Tudo bem pedir para sair ou usar protetor de ouvido.'), ok('Luzes muito fortes', '💡', 'Luz forte pode cansar os olhos. Óculos escuros ou um lugar mais escuro ajudam.'), ok('Muita gente perto', '👥', 'Ficar com muita gente perto pode ser desconfortável. Pedir espaço é um direito.'), o('Um quarto calmo e quieto', '🛏️', false, 'Para muita gente, um lugar calmo é confortável. Mas cada pessoa é única!')] }
  ];

  /* ================= 2 · INTERAÇÃO SOCIAL (novos) ================= */
  const M2_EXTRA = [
    { id: 'm2x-limite', levels: [1, 2, 3], skill: 'Respeitar limites', visual: { chars: [{ npc: 'jessye', expr: 'raiva' }], props: '✋' }, prompt: 'A Jessye disse "não quero abraço agora". O que você pode fazer?',
      options: [ok('Respeitar e dar um tchau de longe', '👋', 'Isso mesmo! Cada pessoa decide sobre o próprio corpo. Dá para mostrar carinho de outros jeitos.'), o('Abraçar mesmo assim', '🫂', false, 'Quando alguém diz não, é importante respeitar. Um tchau ou um sorriso também mostram carinho.')] },
    { id: 'm2x-dizer-nao', levels: [2, 3, 4], skill: 'Dizer não', visual: { chars: [{ npc: 'caio', expr: 'alegria' }], props: '🎮' }, prompt: { kid: 'O Lucas pede seu brinquedo favorito, mas você ainda está brincando. O que pode dizer?', teen: 'Um colega pede seu caderno emprestado, mas você precisa dele hoje. O que pode dizer?' },
      options: [ok({ kid: '"Agora não, posso emprestar depois"', teen: '"Hoje não dá, posso te mandar foto da matéria"' }.kid, '🙂', 'Dá para dizer não com gentileza e oferecer outra solução.'), ok('"Não, {obrigado|obrigada}"', '✋', 'Dizer não de forma simples também é válido. Você tem direito de recusar.'), o('Gritar e sair correndo', '😫', false, 'Gritar pode assustar o amigo. Falar com calma costuma funcionar melhor.')] },
    { id: 'm2x-participar', levels: [1, 2, 3], skill: 'Pedir para participar', visual: { chars: [{ npc: 'teo', expr: 'alegria' }, { npc: 'bia', expr: 'alegria' }], props: '⚽' }, prompt: 'O Téo e a Bia estão jogando bola. Você quer brincar também. O que pode fazer?',
      options: [ok('Perguntar: "Posso jogar com vocês?"', '🙋', 'Perguntar é um ótimo jeito de entrar na brincadeira.'), ok('Esperar uma pausa e chegar perto', '⏸️', 'Esperar a pausa certa também ajuda.'), o('Pegar a bola sem pedir', '🏃', false, 'Pegar sem pedir pode atrapalhar o jogo. Perguntar costuma dar certo.')] },
    { id: 'm2x-compartilhar', levels: [1, 2], skill: 'Compartilhar quando desejar', visual: { chars: [{ npc: 'lia', expr: 'alegria' }], props: '🖍️' }, prompt: 'A Lia não tem lápis de cor. Você tem vários. O que pode fazer?',
      options: [ok('Oferecer alguns, se quiser', '🖍️', 'Compartilhar quando você quer deixa a brincadeira gostosa para os dois.'), ok('Desenhar juntos com os mesmos lápis', '🎨', 'Usar juntos é outra boa ideia.'), o('Esconder os lápis', '🙈', false, 'Você pode escolher, mas esconder pode deixar a Lia triste. Que tal oferecer alguns?')] },
    { id: 'm2x-conflito', levels: [3, 4], skill: 'Identificar conflitos', visual: { chars: [{ npc: 'teo', expr: 'raiva' }, { npc: 'caio', expr: 'raiva' }], props: '⚡' }, prompt: { kid: 'O Téo e o Lucas querem escolher o mesmo jogo e começaram a discutir. Como resolver?', teen: 'Dois amigos discordam sobre o que fazer no fim de semana e o clima ficou tenso. Como resolver?' },
      options: [ok('Fazer um combinado: um de cada vez', '🔄', 'Revezar é uma solução justa.'), ok('Sortear quem escolhe primeiro', '🎲', 'Sortear também resolve sem brigar.'), ok('Encontrar uma terceira opção que os dois gostem', '💡', 'Procurar uma opção nova pode agradar a todos.'), o('Parar de falar com o amigo para sempre', '🚫', false, 'Conflitos acontecem e podem ser resolvidos. Conversar ajuda a manter a amizade.')] },
    { id: 'm2x-ponto-vista', levels: [3, 4], d: 2, skill: 'Pontos de vista', visual: { chars: [{ npc: 'bia', expr: 'tristeza' }], props: '🎂' }, prompt: { kid: 'Você não foi {convidado|convidada} para uma festa. Depois descobriu que a Bia só podia chamar 5 pessoas. O que você pode pensar?', teen: 'Você não foi {chamado|chamada} para um rolê. Depois soube que era só a família de um amigo. O que pode pensar?' },
      options: [ok('Talvez não tenha sido de propósito', '🤔', 'Pensar no lado do outro ajuda a entender a situação e diminui a tristeza.'), ok('Perguntar com calma depois', '💬', 'Conversar tira dúvidas e evita mal-entendidos.'), o('Ela não gosta mais de mim', '💔', false, 'Às vezes há motivos que não conhecemos. Perguntar com calma pode esclarecer.')] },
    { id: 'm2x-amizade-teen', levels: [4], skill: 'Amizades', visual: { props: '📱💬' }, prompt: 'Um amigo parou de responder suas mensagens há alguns dias. O que você pode fazer?',
      options: [ok('Mandar uma mensagem perguntando se está tudo bem', '💬', 'Mostrar interesse é um jeito gentil de cuidar da amizade.'), ok('Dar um tempo e conversar pessoalmente depois', '🧍', 'Às vezes a pessoa está ocupada. Conversar pessoalmente pode ajudar.'), o('Mandar muitas mensagens seguidas cobrando resposta', '📨', false, 'Muitas mensagens podem pressionar. Uma mensagem tranquila costuma funcionar melhor.')] }
  ];

  /* ================= 3 · COMUNICAÇÃO E LINGUAGEM (novos) ================= */
  const M3_EXTRA = [
    { id: 'm3x-frase-agua', levels: [1, 2], skill: 'Completar frases', visual: { props: '💧' }, prompt: 'Complete a frase: "Eu quero ___."', options: [ok('Água', '💧', 'Isso! "Eu quero água." Você pode tocar ou mostrar a figura.'), o('Dormir', '🛏️', false, 'A figura mostra água. "Eu quero água."')] },
    { id: 'm3x-frase-ajuda', levels: [2, 3], skill: 'Completar frases', visual: { props: '🧩' }, prompt: 'Complete: "Você pode me ___, por favor?"', options: [ok('Ajudar', '🤝', '"Você pode me ajudar, por favor?" é um ótimo jeito de pedir ajuda.'), o('Correr', '🏃', false, 'Para pedir ajuda: "Você pode me ajudar, por favor?"'), o('Comer', '🍽️', false, 'A frase pede ajuda: "Você pode me ajudar?"')] },
    { id: 'm3x-preferencia', levels: [1, 2, 3], skill: 'Comunicar preferências', visual: { props: '🍎🍌🍇' }, prompt: 'Qual fruta você prefere? Toque na sua escolha.', options: [ok('Maçã', '🍎', 'Que bom que você contou! Dizer o que preferimos ajuda os outros a nos conhecer.'), ok('Banana', '🍌', 'Ótima escolha! Contar sua preferência é comunicação.'), ok('Uva', '🍇', 'Legal! Toda preferência vale.')] },
    { id: 'm3x-escolher', levels: [1, 2], skill: 'Escolher entre opções', visual: { props: '🧱🎨' }, prompt: 'Hora de brincar! Você quer blocos ou desenhar?', options: [ok('Blocos', '🧱', 'Você escolheu! Escolher é um jeito de comunicar o que deseja.'), ok('Desenhar', '🎨', 'Você escolheu! Mostrar a figura também é comunicar.')] },
    { id: 'm3x-esclarecer', levels: [2, 3, 4], skill: 'Solicitar esclarecimentos', visual: { chars: [{ npc: 'adulto', expr: 'calma' }], props: '❓' }, prompt: { kid: 'A professora falou muito rápido e você não entendeu. O que pode fazer?', teen: 'O professor explicou a tarefa rápido demais e você não entendeu. O que pode fazer?' },
      options: [ok('Pedir para repetir', '🔁', 'Pedir para repetir é ótimo: "Pode repetir, por favor?"'), ok('Mostrar o cartão "não entendi"', '🃏', 'Usar cartões ou a prancha também é comunicação.'), o('Ficar {quieto|quieta} e adivinhar', '🤷', false, 'Pedir esclarecimento ajuda você a fazer do jeito certo.')] },
    { id: 'm3x-desconforto', levels: [1, 2, 3, 4], skill: 'Comunicar desconforto', visual: { props: '👕😣' }, prompt: { kid: 'A etiqueta da roupa está pinicando. Como você pode avisar?', teen: 'A roupa está incomodando muito na pele. Como você pode avisar alguém?' },
      options: [ok('Dizer "está me incomodando"', '🗣️', 'Avisar ajuda os adultos a resolver.'), ok('Apontar para a roupa na prancha', '👉', 'Apontar ou usar a prancha também comunica.'), o('Aguentar {quieto|quieta} o dia todo', '😖', false, 'Você não precisa aguentar {sozinho|sozinha}. Avisar de qualquer jeito é importante.')] },
    { id: 'm3x-iniciar', levels: [2, 3, 4], skill: 'Iniciar conversas', visual: { chars: [{ npc: 'caio', expr: 'calma' }], props: '🦖' }, prompt: { kid: 'Você quer conversar com o Lucas, que está desenhando um dinossauro. Como começar?', teen: 'Você quer puxar conversa com um colega novo que está com uma camiseta de banda. Como começar?' },
      options: [ok({ kid: '"Que dinossauro legal! Qual é?"', teen: '"Curto essa banda também! Qual música você mais gosta?"' }.kid, '💬', 'Comentar sobre algo que a pessoa gosta é um ótimo começo.'), ok('"Oi, posso sentar aqui?"', '👋', 'Um cumprimento simples abre a conversa.'), o('Pegar o desenho para ver', '✋', false, 'Pegar sem pedir pode incomodar. Comentar ou perguntar funciona melhor.')] },
    { id: 'm3x-responder', levels: [1, 2, 3], skill: 'Responder perguntas', visual: { chars: [{ npc: 'jessye', expr: 'alegria' }], props: '❓' }, prompt: 'A Jessye perguntou: "Quantos anos você tem?" Como você pode responder?',
      options: [ok('Dizer ou mostrar com os dedos', '🖐️', 'Falar ou mostrar com os dedos: os dois jeitos funcionam!'), ok('Escrever o número', '✍️', 'Escrever também é uma ótima forma de responder.'), o('Virar de costas', '🔄', false, 'Responder, de qualquer jeito, ajuda a conversa a continuar.')] }
  ];

  /* ================= 6 · AUTONOMIA E VIDA DIÁRIA ================= */
  const S = (t, i) => ({ t, i });
  const M6 = [
    { id: 'm6-dentes', levels: [1, 2, 3, 4], skill: 'Escovar os dentes', game: 'sequence', prompt: 'Coloque em ordem: escovar os dentes.', steps: [S('Pegar a escova', '🪥'), S('Colocar pasta', '🧴'), S('Escovar todos os dentes', '😁'), S('Cuspir e enxaguar', '💧'), S('Guardar a escova', '🗄️')] },
    { id: 'm6-banho', levels: [1, 2, 3], skill: 'Tomar banho', game: 'sequence', prompt: 'Coloque em ordem: hora do banho.', steps: [S('Tirar a roupa', '👕'), S('Abrir o chuveiro', '🚿'), S('Passar sabonete', '🧼'), S('Enxaguar', '💦'), S('Secar com a toalha', '🧺')] },
    { id: 'm6-vestir', levels: [1, 2, 3], skill: 'Vestir-se', game: 'sequence', prompt: 'Qual a ordem para se vestir?', steps: [S('Cueca ou calcinha', '🩲'), S('Camiseta', '👕'), S('Calça', '👖'), S('Meias', '🧦'), S('Tênis', '👟')] },
    { id: 'm6-mochila', levels: [2, 3, 4], skill: 'Preparar a mochila', game: 'pickmany', prompt: 'Toque em tudo o que vai na mochila da escola.', items: [{ t: 'Caderno', i: '📓', ok: true }, { t: 'Estojo', i: '✏️', ok: true }, { t: 'Lanche', i: '🥪', ok: true }, { t: 'Garrafa de água', i: '🚰', ok: true }, { t: 'Travesseiro', i: '🛏️' }, { t: 'Panela', i: '🍳' }] },
    { id: 'm6-materiais', levels: [2, 3, 4], skill: 'Organizar materiais escolares', game: 'sort', prompt: 'Guarde cada coisa no lugar certo.', bins: [{ t: 'Estojo', i: '✏️' }, { t: 'Mochila', i: '🎒' }], items: [{ t: 'Lápis', i: '✏️', bin: 0 }, { t: 'Borracha', i: '🧽', bin: 0 }, { t: 'Caderno', i: '📓', bin: 1 }, { t: 'Livro', i: '📘', bin: 1 }, { t: 'Régua', i: '📏', bin: 0 }, { t: 'Garrafinha', i: '🚰', bin: 1 }] },
    { id: 'm6-organizar', levels: [1, 2], skill: 'Organizar objetos pessoais', game: 'sort', prompt: 'Hora de arrumar! Coloque cada coisa no lugar.', bins: [{ t: 'Caixa de brinquedos', i: '🧸' }, { t: 'Cesto de roupas', i: '🧺' }], items: [{ t: 'Bola', i: '⚽', bin: 0 }, { t: 'Carrinho', i: '🚗', bin: 0 }, { t: 'Meia', i: '🧦', bin: 1 }, { t: 'Camiseta', i: '👕', bin: 1 }, { t: 'Boneca', i: '🪆', bin: 0 }, { t: 'Shorts', i: '🩳', bin: 1 }] },
    { id: 'm6-sanduiche', levels: [2, 3, 4], skill: 'Preparar refeições simples', game: 'sequence', prompt: 'Como preparar um sanduíche?', steps: [S('Lavar as mãos', '🧼'), S('Pegar o pão', '🍞'), S('Colocar o recheio', '🧀'), S('Fechar o sanduíche', '🥪'), S('Limpar a bancada', '🧽')] },
    { id: 'm6-manha', levels: [2, 3, 4], skill: 'Organizar horários', game: 'sequence', prompt: 'Organize a manhã antes da escola.', steps: [S('Acordar', '⏰'), S('Ir ao banheiro', '🚽'), S('Tomar café', '🥣'), S('Escovar os dentes', '🪥'), S('Pegar a mochila', '🎒'), S('Sair para a escola', '🚌')] },
    { id: 'm6-planejar', levels: [3, 4], d: 2, skill: 'Planejar tarefas', prompt: { kid: 'Você tem lição, quer jogar e precisa arrumar o quarto. Qual plano ajuda?', teen: 'Você tem prova amanhã, treino hoje e quer ver uma série. Qual plano ajuda?' }, visual: { props: '📝⏰' },
      options: [ok('Fazer primeiro o mais importante e depois o lazer', '📋', 'Começar pelo mais importante deixa o tempo livre mais tranquilo.'), ok('Fazer uma lista com horários', '🗓️', 'Uma lista com horários ajuda a não esquecer nada.'), o('Deixar tudo para a última hora', '😰', false, 'Deixar para depois costuma gerar correria. Planejar ajuda.')] },
    { id: 'm6-pertences', levels: [1, 2, 3], skill: 'Cuidar dos pertences', prompt: 'Você chegou da escola. Onde deixar a mochila?', visual: { props: '🎒🏠' },
      options: [ok('No lugar combinado', '📍', 'Guardar no mesmo lugar ajuda a encontrar amanhã.'), o('Jogada no meio do caminho', '🚧', false, 'Alguém pode tropeçar e é difícil achar depois. Guardar no lugar combinado ajuda.')] },
    { id: 'm6-troco', levels: [3, 4], d: 2, skill: 'Usar dinheiro', prompt: { kid: 'Você tem R$ 10 e o lanche custa R$ 6. Quanto volta de troco?', teen: 'Você paga R$ 20 por um lanche de R$ 13. Qual é o troco?' }, visual: { props: '💵🪙' },
      options: [ok({ kid: 'R$ 4', teen: 'R$ 7' }.kid, '🪙', 'Isso! 10 menos 6 é igual a 4.'), o('R$ 6', '💵', false, '10 menos 6 dá 4 reais de troco.'), o('R$ 16', '💰', false, 'O troco é menor que o valor pago: 10 − 6 = 4.')] }
  ];
  // troco do adolescente: troca o conteúdo pela versão teen ao preparar (ver Content2.adapt)

  /* ================= 7 · DESENVOLVIMENTO COGNITIVO ================= */
  const M7 = [
    { id: 'm7-memoria-amigos', levels: [1, 2, 3, 4], skill: 'Memória visual', game: 'memory', faces: true, prompt: 'Jogo da memória: encontre os pares.' },
    { id: 'm7-memoria-objetos', levels: [2, 3, 4], skill: 'Memória visual', game: 'memory', items: ['🍎', '🚗', '⚽', '🐶', '🌻', '🎈', '🦋', '⭐'], prompt: 'Jogo da memória: encontre os pares.' },
    { id: 'm7-diferente', levels: [1, 2, 3, 4], skill: 'Atenção e concentração', game: 'odd', base: '🐟', other: '🐠', prompt: 'Encontre o peixinho diferente.' },
    { id: 'm7-diferente2', levels: [2, 3, 4], skill: 'Atenção e concentração', game: 'odd', base: '🌸', other: '🌺', prompt: 'Qual flor é diferente?' },
    { id: 'm7-contar', levels: [1, 2, 3], skill: 'Atenção e concentração', game: 'count', icon: '⭐', prompt: 'Quantas estrelas você vê?' },
    { id: 'm7-associar', levels: [1, 2, 3], skill: 'Associação de imagens', game: 'match', pairs: [['🐶', '🦴'], ['🐝', '🍯'], ['🐰', '🥕'], ['🐟', '💧'], ['🐵', '🍌']], prompt: 'Ligue cada bicho ao que ele gosta.' },
    { id: 'm7-associar2', levels: [3, 4], skill: 'Associação de imagens', game: 'match', pairs: [['🌧️', '☂️'], ['☀️', '🕶️'], ['❄️', '🧤'], ['🌙', '🛏️'], ['🔥', '🧯']], prompt: 'Ligue cada situação ao objeto que combina.' },
    { id: 'm7-tamanho', levels: [1, 2, 3], skill: 'Sequenciamento lógico', game: 'sequence', ordered: true, prompt: 'Coloque do menor para o maior.', steps: [S('Formiga', '🐜'), S('Gato', '🐱'), S('Cavalo', '🐴'), S('Elefante', '🐘'), S('Baleia', '🐋')] },
    { id: 'm7-planta', levels: [2, 3, 4], skill: 'Planejamento', game: 'sequence', prompt: 'Como uma planta cresce? Coloque em ordem.', steps: [S('Semente na terra', '🌰'), S('Regar', '💧'), S('Brotinho', '🌱'), S('Planta crescida', '🌿'), S('Flor', '🌻')] },
    { id: 'm7-classificar', levels: [1, 2, 3], skill: 'Classificação', game: 'sort', prompt: 'Separe: o que é de comer e o que é de brincar?', bins: [{ t: 'De comer', i: '🍽️' }, { t: 'De brincar', i: '🧸' }], items: [{ t: 'Maçã', i: '🍎', bin: 0 }, { t: 'Pão', i: '🍞', bin: 0 }, { t: 'Bola', i: '⚽', bin: 1 }, { t: 'Pipa', i: '🪁', bin: 1 }, { t: 'Banana', i: '🍌', bin: 0 }, { t: 'Blocos', i: '🧱', bin: 1 }, { t: 'Queijo', i: '🧀', bin: 0 }, { t: 'Ioiô', i: '🪀', bin: 1 }] },
    { id: 'm7-classificar2', levels: [3, 4], skill: 'Organização de informações', game: 'sort', prompt: 'Separe: o que é seguro compartilhar na internet e o que é privado?', bins: [{ t: 'Pode compartilhar', i: '✅' }, { t: 'É privado', i: '🔒' }], items: [{ t: 'Meu desenho favorito', i: '🎨', bin: 0 }, { t: 'Minha senha', i: '🔑', bin: 1 }, { t: 'Meu endereço', i: '🏠', bin: 1 }, { t: 'Um meme engraçado', i: '😂', bin: 0 }, { t: 'Meu telefone', i: '📱', bin: 1 }, { t: 'Nome do meu time', i: '⚽', bin: 0 }] },
    { id: 'm7-padrao', levels: [1, 2, 3, 4], skill: 'Identificação de padrões', game: 'pattern', prompt: 'O que vem depois?' },
    { id: 'm7-problema', levels: [3, 4], d: 2, skill: 'Resolução de problemas', visual: { props: '🔦🌑' }, prompt: { kid: 'A lanterna não acende. O que você testaria primeiro?', teen: 'O celular não carrega. Qual seria um primeiro teste lógico?' },
      options: [ok({ kid: 'Trocar as pilhas', teen: 'Testar outro cabo ou tomada' }.kid, '🔋', 'Começar pelo mais simples e provável é um bom jeito de resolver problemas.'), o('Jogar fora na hora', '🗑️', false, 'Antes de desistir, vale testar as causas mais simples.')] },
    { id: 'm7-logica', levels: [3, 4], d: 3, skill: 'Raciocínio lógico', visual: { props: '🧠' }, prompt: 'Todos os gatos têm bigode. A Mimi é uma gata. Então...',
      options: [ok('A Mimi tem bigode', '🐱', 'Isso! Se todos os gatos têm bigode e a Mimi é gata, ela também tem.'), o('A Mimi não tem bigode', '❌', false, 'Se todos os gatos têm bigode, a Mimi, que é gata, também tem.'), o('Não dá para saber nada', '🤷', false, 'Dá para saber: todos os gatos têm bigode, então a Mimi também tem.')] }
  ];

  /* ================= 8 · PERCEPÇÃO SENSORIAL (opcional) ================= */
  const M8 = [
    { id: 'm8-som-chuva', levels: [1, 2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'chuva', prompt: 'Ouça o som. O que é?', choices: [['chuva', 'Chuva', '🌧️'], ['sino', 'Sino', '🔔'], ['tambor', 'Tambor', '🥁'], ['passaro', 'Passarinho', '🐦']] },
    { id: 'm8-som-sino', levels: [1, 2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'sino', prompt: 'Ouça o som. O que é?', choices: [['sino', 'Sino', '🔔'], ['chuva', 'Chuva', '🌧️'], ['coracao', 'Coração', '💓'], ['vento', 'Vento', '🌬️']] },
    { id: 'm8-som-passaro', levels: [1, 2, 3], skill: 'Identificação de sons', game: 'sound', sound: 'passaro', prompt: 'Ouça. Quem faz esse som?', choices: [['passaro', 'Passarinho', '🐦'], ['tambor', 'Tambor', '🥁'], ['campainha', 'Campainha', '🛎️']] },
    { id: 'm8-som-coracao', levels: [2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'coracao', prompt: 'Ouça com atenção. Que som é esse?', choices: [['coracao', 'Batida do coração', '💓'], ['sino', 'Sino', '🔔'], ['vento', 'Vento', '🌬️'], ['chuva', 'Chuva', '🌧️']] },
    { id: 'm8-som-tambor', levels: [1, 2, 3, 4], skill: 'Identificação de sons', game: 'sound', sound: 'tambor', prompt: 'Ouça. Que instrumento é?', choices: [['tambor', 'Tambor', '🥁'], ['sino', 'Sino', '🔔'], ['passaro', 'Passarinho', '🐦']] },
    { id: 'm8-textura-macio', levels: [1, 2, 3], skill: 'Texturas (representação visual)', game: 'texture', target: 'macio', prompt: 'Qual destas parece macia, como um travesseiro?' },
    { id: 'm8-textura-aspero', levels: [2, 3, 4], skill: 'Texturas (representação visual)', game: 'texture', target: 'aspero', prompt: 'Qual parece áspera, como uma lixa?' },
    { id: 'm8-textura-liso', levels: [2, 3, 4], skill: 'Texturas (representação visual)', game: 'texture', target: 'liso', prompt: 'Qual parece lisa, como um vidro?' },
    { id: 'm8-estimulo', levels: [1, 2, 3], skill: 'Reconhecimento de estímulos', visual: { props: '🔊🔈' }, prompt: 'Qual destes faz um som mais forte?', options: [ok('Fogos de artifício', '🎆', 'Isso! Fogos fazem um som bem forte. Tapar os ouvidos ou usar abafador ajuda.'), o('Folha caindo', '🍂', false, 'A folha caindo é bem silenciosa. Os fogos fazem um som forte.')] },
    { id: 'm8-ambiente', levels: [1, 2, 3, 4], skill: 'Ambientes confortáveis', visual: { props: '🛋️🌿' }, prompt: { kid: 'Qual lugar parece mais confortável para você?', teen: 'Em qual ambiente você se sente mais à vontade?' },
      options: [ok('Quarto com luz baixa', '🛏️', 'Que bom saber! Conhecer o que nos deixa confortáveis ajuda a buscar esses lugares.'), ok('Parque com natureza', '🌳', 'Natureza traz calma para muita gente. Ótima escolha!'), ok('Cantinho com música suave', '🎵', 'Música suave pode ajudar a relaxar. Escolha registrada!')] },
    { id: 'm8-preferido', levels: [1, 2, 3, 4], skill: 'Estímulos preferidos', visual: { props: '🎶🌊' }, prompt: 'Qual som você gosta mais de ouvir?',
      options: [ok('Mar e ondas', '🌊', 'Escolha registrada! Saber do que gostamos ajuda a criar momentos de conforto.'), ok('Música calma', '🎶', 'Ótimo! Música calma pode ajudar quando queremos relaxar.'), ok('Silêncio', '🤫', 'Silêncio também é uma ótima escolha. Cada pessoa é única.'), ok('Chuva', '🌧️', 'Som de chuva acalma muita gente. Escolha registrada!')] },
    { id: 'm8-pausa', levels: [2, 3, 4], skill: 'Sinais de que preciso de pausa', visual: { props: '🙉⏸️' }, prompt: { kid: 'Que sinais mostram que eu preciso de uma pausa?', teen: 'Quais sinais podem indicar que você precisa de uma pausa?' },
      options: [ok('Vontade de tapar os ouvidos', '🙉', 'Isso é um sinal importante. Tudo bem pedir para sair do barulho.'), ok('Ficar {irritado|irritada} com tudo', '😣', 'Irritação pode ser sinal de cansaço. Uma pausa ajuda.'), ok('Cansaço e dificuldade para pensar', '😵‍💫', 'Quando fica difícil pensar, uma pausa ajuda o corpo e a mente.'), o('Estar {calmo e animado|calma e animada}', '😌', false, 'Calma e ânimo mostram que está tudo bem. Os outros sinais pedem pausa.')] },
    { id: 'm8-conforto', levels: [1, 2, 3, 4], skill: 'Estratégias de conforto', visual: { props: '🎧🧸' }, prompt: 'O lugar está barulhento demais. O que pode ajudar?',
      options: [ok('Usar abafador ou fone', '🎧', 'Abafadores diminuem o som e ajudam muito.'), ok('Pedir para ir a um lugar calmo', '🚪', 'Pedir uma pausa é um direito seu.'), ok('Segurar meu objeto preferido', '🧸', 'Objetos queridos trazem conforto.'), o('Ficar e aguentar sem falar nada', '😖', false, 'Você não precisa aguentar {sozinho|sozinha}. Avisar alguém ajuda.')] }
  ];

  /* ================= 9 · COORDENAÇÃO MOTORA ================= */
  const M9 = [
    { id: 'm9-arrastar', levels: [1, 2, 3], skill: 'Arrastar e soltar', game: 'sort', prompt: 'Arraste os brinquedos para dentro da caixa.', bins: [{ t: 'Caixa', i: '📦' }], items: [{ t: 'Bola', i: '⚽', bin: 0 }, { t: 'Ursinho', i: '🧸', bin: 0 }, { t: 'Carrinho', i: '🚗', bin: 0 }, { t: 'Pião', i: '🪀', bin: 0 }, { t: 'Blocos', i: '🧱', bin: 0 }, { t: 'Pato', i: '🦆', bin: 0 }] },
    { id: 'm9-trajeto', levels: [1, 2, 3, 4], skill: 'Seguir trajetos', game: 'path', prompt: 'Leve a abelha até a flor seguindo o caminho.', from: '🐝', to: '🌻' },
    { id: 'm9-trajeto2', levels: [2, 3, 4], skill: 'Seguir trajetos', game: 'path', curvy: true, prompt: 'Leve o carrinho até a casa pela estrada.', from: '🚗', to: '🏠' },
    { id: 'm9-quebra', levels: [1, 2, 3, 4], skill: 'Montar quebra-cabeças', game: 'puzzle', prompt: 'Monte o quebra-cabeça: toque em duas peças para trocar de lugar.' },
    { id: 'm9-bolhas', levels: [1, 2, 3], skill: 'Coordenação olho-mão', game: 'bubbles', prompt: 'Toque nas bolhas com calma. Não tem pressa!' },
    { id: 'm9-movimento', levels: [1, 2, 3], skill: 'Associar movimentos', game: 'match', pairs: [['👏', 'Bater palmas'], ['🦶', 'Chutar'], ['👋', 'Acenar'], ['🤸', 'Pular'], ['🖐️', 'Pegar']], textRight: true, prompt: 'Ligue cada parte do corpo ou movimento ao nome.' },
    { id: 'm9-cores', levels: [1, 2, 3, 4], skill: 'Completar sequências', game: 'pattern', colors: true, prompt: 'Complete a sequência de cores.' },
    { id: 'm9-planejar', levels: [2, 3, 4], d: 2, skill: 'Planejamento motor', game: 'path', maze: true, prompt: 'Planeje o caminho: leve o coelho até a cenoura sem passar pelas pedras.', from: '🐰', to: '🥕' }
  ];

  /* ================= 10 · SEGURANÇA E VIDA EM SOCIEDADE ================= */
  const M10 = [
    { id: 'm10-rua', levels: [1, 2, 3], skill: 'Atravessar a rua', visual: { props: '🚦🚸' }, prompt: { kid: 'Como atravessamos a rua com segurança?', small: 'Para atravessar a rua, damos a mão para quem?' },
      options: [ok('De mãos dadas com um adulto, na faixa', '🤝', 'Isso! Na faixa, com um adulto, olhando para os dois lados.'), o('Correndo {sozinho|sozinha}', '🏃', false, 'Correr {sozinho|sozinha} na rua é perigoso. Dê a mão para um adulto e use a faixa.')] },
    { id: 'm10-semaforo', levels: [2, 3, 4], skill: 'Atravessar a rua', visual: { props: '🚦' }, prompt: { kid: 'O boneco do semáforo de pedestre está vermelho. O que fazer?', teen: 'O sinal de pedestre está vermelho, mas a rua parece vazia. O que fazer?' },
      options: [ok('Esperar ficar verde', '🟢', 'Esperar o verde é o mais seguro. Carros podem aparecer de repente.'), o('Atravessar rapidinho', '🔴', false, 'Mesmo com a rua vazia, um carro pode chegar rápido. Espere o verde.')] },
    { id: 'm10-perigo', levels: [1, 2, 3], skill: 'Situações perigosas', visual: { props: '🔌🔥' }, prompt: 'O que é perigoso mexer sem um adulto?',
      options: [ok('Tomada e fogão', '🔌', 'Isso! Tomada e fogão podem machucar. Peça ajuda a um adulto.'), o('Livro de histórias', '📚', false, 'Livros são seguros! Tomada e fogão são perigosos.')] },
    { id: 'm10-confianca', levels: [1, 2, 3], skill: 'Pessoas de confiança', visual: { props: '👨‍👩‍👧🧑‍🏫' }, prompt: 'Se você se perder, a quem pode pedir ajuda?',
      options: [ok('Segurança ou funcionário com crachá', '🧑‍✈️', 'Funcionários com crachá ou uniforme podem ajudar a encontrar sua família.'), ok('Uma mãe com crianças', '👩‍👧', 'Pedir ajuda a uma mãe com crianças também é uma boa ideia.'), o('Sair do lugar {sozinho|sozinha}', '🚪', false, 'Sair {sozinho|sozinha} pode deixar você mais longe da família. Fique e peça ajuda.')] },
    { id: 'm10-corpo', levels: [1, 2, 3], skill: 'Limites corporais', visual: { props: '🛡️👕' }, prompt: { kid: 'As partes do corpo cobertas pela roupa de baixo são privadas. Se alguém tentar tocar, o que fazer?', small: 'Meu corpo é meu. Se alguém tocar e eu não gostar, eu...' },
      options: [ok('Dizer NÃO, sair e contar para um adulto de confiança', '✋', 'Muito bem! Seu corpo é seu. Você pode dizer não e sempre contar para um adulto de confiança. Você nunca tem culpa.'), o('Guardar segredo', '🤐', false, 'Esse tipo de segredo nunca deve ser guardado. Conte para um adulto de confiança. Você não tem culpa.')] },
    { id: 'm10-consentimento', levels: [2, 3, 4], skill: 'Consentimento', visual: { props: '🤗❓' }, prompt: { kid: 'Você quer abraçar um amigo. O que fazer antes?', teen: 'Você quer abraçar alguém que acabou de conhecer. O que é respeitoso?' },
      options: [ok('Perguntar se a pessoa quer', '🙋', 'Perguntar mostra respeito. Se a resposta for não, tudo bem.'), o('Abraçar de surpresa', '🫂', false, 'Algumas pessoas não gostam de abraço de surpresa. Perguntar antes é o mais respeitoso.')] },
    { id: 'm10-privacidade', levels: [3, 4], skill: 'Privacidade pessoal', visual: { props: '📱🔒' }, prompt: { kid: 'Alguém num jogo online pergunta onde você mora. O que fazer?', teen: 'Uma pessoa que você não conhece pessoalmente pede seu endereço e fotos. O que fazer?' },
      options: [ok('Não responder e contar para um adulto', '🚫', 'Isso! Endereço e fotos são informações privadas. Conte para um adulto de confiança e bloqueie se precisar.'), o('Responder para ser educado', '🏠', false, 'Ser educado não significa contar informações privadas. Não responda e avise um adulto.')] },
    { id: 'm10-bullying', levels: [2, 3, 4], skill: 'Prevenção ao bullying', visual: { chars: [{ npc: 'caio', expr: 'tristeza' }], props: '🗯️' }, prompt: { kid: 'Alguns colegas riem do Lucas todos os dias. O que você pode fazer?', teen: 'Um colega é zoado no grupo da turma todos os dias. O que você pode fazer?' },
      options: [ok('Contar para um professor ou adulto', '🧑‍🏫', 'Contar para um adulto é um jeito importante de ajudar.'), ok('Ficar ao lado do colega e convidar para estar junto', '🤝', 'Mostrar apoio faz diferença para quem sofre bullying.'), o('Rir junto para não ser zoado também', '😬', false, 'Rir junto aumenta o sofrimento do colega. Apoiar e avisar um adulto ajuda mais.')] },
    { id: 'm10-internet', levels: [3, 4], skill: 'Segurança na internet', visual: { props: '🔑💻' }, prompt: 'Um amigo pede sua senha do jogo "só para ver uma coisa". O que fazer?',
      options: [ok('Não compartilhar a senha', '🔐', 'Senha é só sua (e dos seus responsáveis). Mesmo amigos não devem ter.'), o('Passar a senha porque é amigo', '🔓', false, 'Mesmo com amigos, a senha deve ficar com você e seus responsáveis.')] },
    { id: 'm10-golpe', levels: [4], skill: 'Identificação de golpes', visual: { props: '📩⚠️' }, prompt: 'Chega uma mensagem: "Você ganhou um prêmio! Clique no link e informe seus dados." O que fazer?',
      options: [ok('Não clicar e apagar a mensagem', '🗑️', 'Prêmios que pedem dados por link costumam ser golpe. Não clique e avise um adulto.'), ok('Mostrar para um adulto antes de fazer qualquer coisa', '🧑', 'Conferir com alguém de confiança é uma ótima atitude.'), o('Clicar rápido antes que acabe', '🖱️', false, 'Pressa é uma estratégia comum de golpes. Não clique e confira com um adulto.')] },
    { id: 'm10-golpe-pix', levels: [4], d: 2, skill: 'Identificação de golpes', visual: { props: '💸📱' }, prompt: 'Alguém com a foto de um parente pede um Pix urgente por mensagem. O que fazer?',
      options: [ok('Ligar para o parente e confirmar', '📞', 'Confirmar por ligação é a melhor proteção contra esse golpe.'), o('Fazer o Pix rápido para ajudar', '💸', false, 'Golpistas usam fotos de parentes. Sempre confirme por ligação antes.')] },
    { id: 'm10-emergencia', levels: [2, 3, 4], skill: 'Emergências', visual: { props: '🚑📞' }, prompt: { kid: 'Alguém se machucou muito e precisa de ambulância. Qual número chamar?', teen: 'Numa emergência médica, qual número chamar no Brasil?' },
      options: [ok('192 (SAMU)', '🚑', 'Isso! 192 é o SAMU. Bombeiros: 193. Polícia: 190.'), o('100', '☎️', false, 'Para ambulância, o número é 192 (SAMU).'), o('0800', '📞', false, 'Para ambulância, ligue 192.')] },
    { id: 'm10-ajuda', levels: [1, 2, 3, 4], skill: 'Como pedir ajuda', visual: { props: '🆘' }, prompt: { kid: 'Você se machucou no parque. Como pedir ajuda?', small: 'Dodói! O que fazer?', teen: 'Você passou mal na rua. Como pedir ajuda?' },
      options: [ok('Chamar um adulto e mostrar onde dói', '🩹', 'Isso! Mostrar onde dói ajuda o adulto a cuidar de você.'), ok('Usar o cartão ou a prancha "preciso de ajuda"', '🃏', 'Cartões e a prancha também servem para pedir ajuda.'), o('Esconder e não falar nada', '🙈', false, 'Pedir ajuda é importante. Você pode falar, apontar ou mostrar um cartão.')] }
  ];

  /* ============ Adaptação por faixa: textos {kid, teen, small} ============ */
  function adapt(list, p) {
    return list.map(q => {
      const c = Object.assign({}, q);
      c.prompt = Personal.text(q.prompt, p);
      if (q.options) c.options = q.options.map(op => Object.assign({}, op));
      return c;
    });
  }
  // versões teen das respostas que dependem de idade
  const TEEN_ANS = { 'm6-troco': ['R$ 7', '20 menos 13 é igual a 7.'], 'm7-problema': ['Testar outro cabo ou tomada', null], 'm2x-dizer-nao': ['"Hoje não dá, posso te mandar foto da matéria"', null], 'm3x-iniciar': ['"Curto essa banda também! Qual música você mais gosta?"', null], 'm1r-triste': [null, null] };
  function teenFix(list, p) {
    if (Personal.storyBand((p && p.age) || 6) !== 'd') return list;
    return list.map(q => {
      const t = TEEN_ANS[q.id]; if (!t || !t[0]) return q;
      const c = Object.assign({}, q); c.options = q.options.map((op, i) => i === 0 ? Object.assign({}, op, { text: t[0], feedback: t[1] ? `Isso! ${t[1]}` : op.feedback }) : op);
      if (q.id === 'm6-troco') c.options = c.options.map((op, i) => i === 1 ? Object.assign({}, op, { text: 'R$ 13', feedback: '20 − 13 = 7 reais de troco.' }) : i === 2 ? Object.assign({}, op, { text: 'R$ 33', feedback: 'O troco é menor que o valor pago: 20 − 13 = 7.' }) : op);
      return c;
    });
  }
  const pack = list => p => teenFix(adapt(list, p), p);

  /* rotinas personalizadas pelos responsáveis viram atividades de sequência */
  const customRoutines = p => ((p && p.missions) || []).filter(m => m.steps && m.steps.length >= 3).map(m => ({ id: 'm6-custom-' + m.id, levels: [1, 2, 3, 4], skill: 'Rotina personalizada', game: 'sequence', prompt: `Coloque em ordem: ${m.title}.`, steps: m.steps.slice(0, 6).map(s => ({ t: s.t, i: s.i || '✅' })) }));

  function registerAll() {
    Content.MODULES.push(...NEW_MODULES);
    Content.register(1, pack(M1_EXTRA), true);
    Content.register(2, pack(M2_EXTRA), true);
    Content.register(3, pack(M3_EXTRA), true);
    Content.register(6, p => pack(M6)(p).concat(customRoutines(p)));
    Content.register(7, pack(M7));
    Content.register(8, pack(M8));
    Content.register(9, pack(M9));
    Content.register(10, pack(M10));
    Content.MEDALS.push(
      { id: 'novos3', icon: '🧭', name: '{Desbravador|Desbravadora}', desc: 'Experimentou 3 módulos novos', test: s => s.newModules >= 3 },
      { id: 'momentos', icon: '📚', name: '{Leitor|Leitora} de momentos', desc: 'Viveu 3 Histórias e Momentos', test: s => (s.byModule[11] || 0) >= 3 },
      { id: 'vivendo', icon: '🎬', name: '{Ator|Atriz} do dia a dia', desc: 'Experimentou 3 situações', test: s => (s.byModule[12] || 0) >= 3 },
      { id: 'jornada', icon: '🏅', name: 'Independente', desc: 'Concluiu 3 missões da jornada', test: s => s.missions >= 3 },
      { id: 'calma', icon: '🌿', name: 'Cuidado comigo', desc: 'Visitou o Espaço de Tranquilidade', test: s => s.calm >= 1 },
      { id: 'tentativas', icon: '🌱', name: 'Sempre tentando', desc: 'Participou de 15 atividades', test: s => s.rounds >= 15 }
    );
  }
  registerAll();
  /** Informações de qualquer módulo ou sistema pelo número. */
  Content.modInfo = id => Content.MODULES.concat(SYSTEMS).find(m => m.id === id) || { id, title: id === 0 ? 'Espaço de tranquilidade' : id === 14 ? 'Minhas histórias (com fotos)' : id === 15 ? 'Veja e faça (vídeos)' : 'Outros', short: id === 0 ? 'Calma' : id === 14 ? 'Minhas histórias' : id === 15 ? 'Veja e faça' : 'Outros', color: '#8a94b8', icon: '•' };

  return { NEW_MODULES, SYSTEMS, M1_EXTRA };
})();
