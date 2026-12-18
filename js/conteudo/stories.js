/* =========================================================
   stories.js — HISTÓRIAS E MOMENTOS (histórias sociais interativas)
   Estrutura de cada história:
   1 personagem e cenário · 2 situação · 3 reação · 4 pergunta ·
   5 escolhas · 6 desenvolvimento conforme a escolha ·
   7 explicação simples · 8 atividade de compreensão.
   Adaptação: 1–3 anos (curta, 2 escolhas), 4–6 (2–3 escolhas),
   7–11 (todas as escolhas + outras possibilidades),
   12–17 (histórias próprias, situações realistas).
   ========================================================= */
'use strict';

const Stories = (() => {
  const e = U.esc;
  const C = (t, i, good, emo, out) => ({ t, i, good: !!good, emo, out });

  /* ---------- Crianças (1 a 11 anos) ---------- */
  const KIDS = [
    { id: 'h-escola', title: 'Meu primeiro dia na escola', kid: 'teo', place: 'escola', cover: 'surpresa',
      intro: 'Este é o Téo. Hoje é o primeiro dia dele na escola nova.', situation: 'A sala é grande, tem muitas crianças que ele não conhece e a professora está chamando todo mundo para a roda.', reaction: { emo: 'medo', t: 'O Téo sentiu um friozinho na barriga. Tudo é novo!' },
      question: 'O que o Téo pode fazer?', choices: [C('Contar para a professora que está nervoso', '🧑‍🏫', true, 'calma', 'A professora sorriu e mostrou onde ele podia sentar. O Téo ficou mais tranquilo.'), C('Respirar fundo e sentar na roda', '🌬️', true, 'calma', 'Respirando devagar, o corpo do Téo se acalmou e ele conseguiu sentar na roda.'), C('Esconder embaixo da mesa', '🙈', false, 'tristeza', 'Escondido, o Téo continuou com medo e perdeu a roda. Depois, a professora veio ajudar.')],
      explain: 'Em lugares novos, é comum sentir medo. Contar para um adulto ou respirar devagar ajuda.', check: { q: 'Quando estamos em um lugar novo e sentimos medo, o que ajuda?', options: [{ t: 'Contar para um adulto', i: '🧑', ok: true }, { t: 'Ficar {sozinho|sozinha} escondido', i: '🙈' }] } },
    { id: 'h-amigos', title: 'Conhecendo novos amigos', kid: 'bia', place: 'parque', cover: 'alegria',
      intro: 'A Bia foi ao parque com a família.', situation: 'Ela viu uma menina brincando sozinha de construir castelo de areia.', reaction: { emo: 'alegria', t: 'A Bia ficou animada. Ela adora castelos!' },
      question: 'Como a Bia pode fazer uma amiga nova?', choices: [C('Dizer "Oi! Posso brincar com você?"', '👋', true, 'alegria', 'A menina disse "Pode!" e as duas fizeram um castelo enorme.'), C('Levar um balde para ajudar', '🪣', true, 'alegria', 'A menina gostou da ajuda e elas brincaram juntas.'), C('Pegar a pá da menina sem pedir', '✋', false, 'raiva', 'A menina ficou chateada. A Bia devolveu a pá e pediu desculpa.')],
      explain: 'Cumprimentar e perguntar se pode brincar é um jeito gentil de começar uma amizade.', check: { q: 'Para brincar com alguém novo, eu posso...', options: [{ t: 'Perguntar se posso brincar', i: '🙋', ok: true }, { t: 'Pegar o brinquedo sem pedir', i: '✋' }] } },
    { id: 'h-entender', title: 'Quando alguém não entende o que eu quero', kid: 'caio', place: 'casa', cover: 'raiva',
      intro: 'O Lucas está em casa com a vovó.', situation: 'Ele quer o suco de uva, mas a vovó trouxe leite.', reaction: { emo: 'raiva', t: 'O Lucas ficou frustrado. A vovó não entendeu!' },
      question: 'O que o Lucas pode fazer?', choices: [C('Apontar para o suco na geladeira', '👉', true, 'alegria', 'A vovó entendeu na hora e serviu o suco.'), C('Mostrar a figura do suco na prancha', '🃏', true, 'alegria', 'Com a figura, ficou fácil! A vovó trouxe o suco.'), C('Jogar o copo no chão', '💥', false, 'tristeza', 'O leite derramou e a vovó ainda não sabia o que ele queria.')],
      explain: 'Quando não nos entendem, podemos mostrar de outro jeito: apontar, usar figuras ou falar de novo.', check: { q: 'Se não me entenderem, eu posso...', options: [{ t: 'Mostrar de outro jeito', i: '👉', ok: true }, { t: 'Desistir e jogar coisas', i: '💥' }] } },
    { id: 'h-esperar', title: 'Quando preciso esperar', kid: 'jessye', place: 'supermercado', cover: 'tristeza',
      intro: 'A Jessye foi ao mercado com o papai.', situation: 'A fila do caixa está bem grande e ela quer ir embora logo.', reaction: { emo: 'tristeza', t: 'A Jessye ficou impaciente e cansada.' },
      question: 'O que pode ajudar a Jessye a esperar?', choices: [C('Contar as frutas do carrinho', '🍎', true, 'calma', 'Contando as frutas, o tempo passou mais rápido!'), C('Ouvir uma música baixinho', '🎧', true, 'calma', 'A música ajudou a Jessye a ficar tranquila.'), C('Sair correndo pelo mercado', '🏃', false, 'medo', 'A Jessye se afastou e ficou assustada. O papai a encontrou e combinaram ficar juntos.')],
      explain: 'Esperar pode ser difícil. Ter algo para fazer enquanto espera ajuda muito.', check: { q: 'Para esperar na fila, posso...', options: [{ t: 'Contar ou ouvir música', i: '🎧', ok: true }, { t: 'Sair correndo', i: '🏃' }] } },
    { id: 'h-inesperado', title: 'Quando acontece algo inesperado', kid: 'lia', place: 'escola', cover: 'surpresa',
      intro: 'A Lia adora a aula de educação física.', situation: 'Mas hoje choveu e a professora avisou que a aula vai ser na sala.', reaction: { emo: 'surpresa', t: 'A Lia levou um susto. Não era o combinado!' },
      question: 'O que a Lia pode fazer?', choices: [C('Perguntar o que vai acontecer agora', '❓', true, 'calma', 'A professora explicou o novo plano e a Lia se sentiu melhor.'), C('Respirar e lembrar que amanhã pode ter aula lá fora', '🌈', true, 'calma', 'Pensar no amanhã ajudou a Lia a aceitar a mudança.'), C('Gritar que não vai participar', '😫', false, 'raiva', 'A Lia ficou mais nervosa. Depois, com calma, conversou com a professora.')],
      explain: 'Mudanças de plano acontecem. Perguntar o que vem depois ajuda a se organizar.', check: { q: 'Quando o plano muda, ajuda...', options: [{ t: 'Perguntar o que vai acontecer', i: '❓', ok: true }, { t: 'Gritar', i: '😫' }] } },
    { id: 'h-brincadeira', title: 'Quando quero participar de uma brincadeira', kid: 'caio', place: 'parque', cover: 'alegria',
      intro: 'O Lucas está no recreio.', situation: 'Um grupo está brincando de pega-pega e ele quer brincar também.', reaction: { emo: 'surpresa', t: 'O Lucas ficou com vontade, mas não sabe como entrar.' },
      question: 'Como o Lucas pode entrar na brincadeira?', choices: [C('Perguntar: "Posso brincar?"', '🙋', true, 'alegria', 'O grupo disse "Claro!" e o Lucas virou o pegador.'), C('Esperar o fim da rodada e pedir', '⏸️', true, 'alegria', 'Na rodada seguinte, o Lucas já estava brincando.'), C('Empurrar alguém para entrar', '🤚', false, 'tristeza', 'Um colega caiu e o grupo parou. O Lucas pediu desculpa.')],
      explain: 'Perguntar se pode participar é um jeito simples e gentil de entrar no grupo.', check: { q: 'Para entrar na brincadeira, eu...', options: [{ t: 'Pergunto se posso brincar', i: '🙋', ok: true }, { t: 'Empurro alguém', i: '🤚' }] } },
    { id: 'h-frustrado', title: 'Quando fico {frustrado|frustrada}', kid: 'teo', place: 'casa', cover: 'raiva',
      intro: 'O Téo está montando uma torre de blocos.', situation: 'A torre caiu pela terceira vez!', reaction: { emo: 'raiva', t: 'O Téo ficou muito frustrado.' },
      question: 'O que o Téo pode fazer?', choices: [C('Fazer uma pausa e tentar de novo depois', '⏸️', true, 'calma', 'Depois da pausa, o Téo montou a torre com mais calma e conseguiu!'), C('Pedir ajuda para alguém', '🤝', true, 'alegria', 'A mamãe mostrou um truque: blocos grandes embaixo. Deu certo!'), C('Chutar os blocos', '🦶', false, 'tristeza', 'Os blocos se espalharam e um quebrou. O Téo ficou triste.')],
      explain: 'Frustração acontece quando algo não dá certo. Pausar ou pedir ajuda faz a gente tentar de novo.', check: { q: 'Quando estou {frustrado|frustrada}, posso...', options: [{ t: 'Fazer uma pausa', i: '⏸️', ok: true }, { t: 'Quebrar as coisas', i: '💥' }] } },
    { id: 'h-ajuda', title: 'Quando preciso pedir ajuda', kid: 'bia', place: 'escola', cover: 'tristeza',
      intro: 'A Bia está fazendo a tarefa na escola.', situation: 'Ela não consegue abrir a tampa da cola.', reaction: { emo: 'tristeza', t: 'A Bia ficou chateada. Já tentou muitas vezes.' },
      question: 'O que a Bia pode fazer?', choices: [C('Levantar a mão e pedir ajuda', '✋', true, 'alegria', 'A professora abriu a cola e a Bia terminou o trabalho.'), C('Pedir para um colega ajudar', '🧒', true, 'alegria', 'O colega ajudou e os dois ficaram felizes.'), C('Desistir da tarefa', '😞', false, 'tristeza', 'A Bia ficou sem terminar. Depois aprendeu que pode pedir ajuda.')],
      explain: 'Pedir ajuda é corajoso! Todo mundo precisa de ajuda às vezes.', check: { q: 'Quando não consigo fazer algo, posso...', options: [{ t: 'Pedir ajuda', i: '🤝', ok: true }, { t: 'Desistir sempre', i: '😞' }] } },
    { id: 'h-espaco', title: 'Quando alguém invade meu espaço', kid: 'jessye', place: 'escola', cover: 'raiva',
      intro: 'A Jessye está sentada lendo um livro.', situation: 'Um colega senta muito perto e encosta nela o tempo todo.', reaction: { emo: 'raiva', t: 'A Jessye ficou incomodada. Ela gosta de ter espaço.' },
      question: 'O que a Jessye pode fazer?', choices: [C('Dizer: "Pode chegar um pouco para lá?"', '🗣️', true, 'calma', 'O colega se afastou um pouco e os dois continuaram lendo.'), C('Mudar de lugar', '🪑', true, 'calma', 'Num lugar mais tranquilo, a Jessye continuou a leitura.'), C('Empurrar o colega', '🤚', false, 'tristeza', 'O colega se assustou. Falar teria resolvido sem machucar.')],
      explain: 'Cada pessoa tem seu espaço. Podemos pedir espaço com palavras ou mudar de lugar.', check: { q: 'Quando alguém chega perto demais, posso...', options: [{ t: 'Pedir espaço com palavras', i: '🗣️', ok: true }, { t: 'Empurrar', i: '🤚' }] } },
    { id: 'h-nao', title: 'Quando preciso dizer não', kid: 'lia', place: 'festa', cover: 'calma',
      intro: 'A Lia está numa festa de aniversário.', situation: 'Oferecem para ela um doce que ela não gosta.', reaction: { emo: 'nojo', t: 'A Lia fez uma careta. Ela não quer!' },
      question: 'O que a Lia pode fazer?', choices: [C('Dizer "Não, obrigada"', '🙅', true, 'calma', 'A pessoa respeitou e ofereceu outra coisa.'), C('Balançar a cabeça e sorrir', '🙂', true, 'calma', 'Sem palavras, a Lia também conseguiu dizer não.'), C('Comer mesmo sem querer', '😖', false, 'tristeza', 'A Lia ficou com o gosto ruim na boca. Ela pode dizer não da próxima vez.')],
      explain: 'Podemos dizer não com educação. Nosso "não" merece respeito.', check: { q: 'Quando não quero algo, posso...', options: [{ t: 'Dizer "não, {obrigado|obrigada}"', i: '🙅', ok: true }, { t: 'Aceitar sem querer', i: '😖' }] } }
  ];

  /* ---------- Adolescentes (12 a 17 anos) ---------- */
  const TEENS = [
    { id: 't-curso', title: 'Primeiro dia na escola nova', kid: 'teo', place: 'escola', cover: 'surpresa',
      intro: 'O Téo mudou de escola no meio do ano.', situation: 'No intervalo, todo mundo já tem seu grupo e ele não conhece ninguém.', reaction: { emo: 'medo', t: 'Ele sente ansiedade e não sabe onde ficar.' },
      question: 'O que ele pode fazer?', choices: [C('Puxar assunto com alguém sobre algo em comum', '💬', true, 'alegria', 'Um colega também curte o mesmo jogo. A conversa fluiu.'), C('Procurar um clube ou atividade da escola', '🎸', true, 'calma', 'No clube de música, ele encontrou pessoas com interesses parecidos.'), C('Ficar no celular e não falar com ninguém', '📱', false, 'tristeza', 'O intervalo passou e ele continuou se sentindo sozinho.')],
      explain: 'Fazer amizades leva tempo. Interesses em comum e atividades em grupo facilitam.', check: { q: 'Uma estratégia para se enturmar é...', options: [{ t: 'Buscar interesses em comum', i: '🤝', ok: true }, { t: 'Evitar qualquer contato', i: '🚫' }] } },
    { id: 't-grupo', title: 'Conflito no grupo da turma', kid: 'bia', place: 'casa', cover: 'raiva',
      intro: 'A Bia participa do grupo de mensagens da turma.', situation: 'Alguém mandou um comentário irônico sobre o trabalho dela e outros mandaram risadas.', reaction: { emo: 'raiva', t: 'Ela ficou magoada e com raiva.' },
      question: 'Como a Bia pode agir?', choices: [C('Esperar se acalmar antes de responder', '⏳', true, 'calma', 'Com calma, ela escreveu uma resposta clara e respeitosa.'), C('Conversar com a pessoa em particular', '💬', true, 'calma', 'Em particular, a colega pediu desculpas. Foi uma brincadeira mal pensada.'), C('Responder com ofensas na hora', '🔥', false, 'raiva', 'A discussão cresceu e várias pessoas ficaram chateadas.')],
      explain: 'Em conflitos online, pausar antes de responder e conversar em particular evita que o problema aumente.', check: { q: 'Antes de responder algo que me irritou, é útil...', options: [{ t: 'Pausar e me acalmar', i: '⏳', ok: true }, { t: 'Responder na hora com raiva', i: '🔥' }] } },
    { id: 't-privacidade', title: 'Pedem para ver minhas fotos', kid: 'jessye', place: 'casa', cover: 'medo',
      intro: 'A Jessye conheceu uma pessoa num jogo online.', situation: 'Depois de alguns dias, a pessoa pede fotos e o endereço dela.', reaction: { emo: 'medo', t: 'A Jessye ficou desconfortável e insegura.' },
      question: 'O que ela pode fazer?', choices: [C('Não enviar e bloquear a pessoa', '🚫', true, 'calma', 'Ela bloqueou e se sentiu mais segura.'), C('Contar para um adulto de confiança', '🧑', true, 'calma', 'O adulto ajudou a denunciar o perfil na plataforma.'), C('Enviar para não parecer chata', '📤', false, 'medo', 'Informações pessoais podem ser usadas de forma perigosa. Sempre dá para voltar atrás e pedir ajuda.')],
      explain: 'Fotos, endereço e dados pessoais são privados. Ninguém tem o direito de pressionar você. Pedir ajuda é sempre possível.', check: { q: 'Se alguém online pede fotos ou endereço, eu...', options: [{ t: 'Não envio e conto para alguém de confiança', i: '🛡️', ok: true }, { t: 'Envio para agradar', i: '📤' }] } },
    { id: 't-trabalho', title: 'Divisão de tarefas no trabalho em grupo', kid: 'caio', place: 'escola', cover: 'tristeza',
      intro: 'O Lucas está num trabalho em grupo.', situation: 'Dois colegas não fazem a parte deles e a entrega é amanhã.', reaction: { emo: 'raiva', t: 'Ele está sobrecarregado de tarefas e chateado.' },
      question: 'Como o Lucas pode se comunicar de forma assertiva?', choices: [C('Dizer com clareza o que precisa de cada um e até quando', '📋', true, 'calma', 'Com tarefas e prazos claros, os colegas fizeram suas partes.'), C('Conversar com o professor se não resolver', '🧑‍🏫', true, 'calma', 'O professor ajudou a reorganizar o grupo.'), C('Fazer tudo sozinho e não falar nada', '😓', false, 'tristeza', 'O Lucas terminou exausto e frustrado.')],
      explain: 'Ser assertivo é dizer o que você pensa e precisa com clareza e respeito.', check: { q: 'Comunicação assertiva é...', options: [{ t: 'Falar com clareza e respeito', i: '🗣️', ok: true }, { t: 'Ficar quieto e aguentar tudo', i: '🤐' }] } },
    { id: 't-entrevista', title: 'Minha primeira entrevista de estágio', kid: 'lia', place: 'estudio', cover: 'calma',
      intro: 'A Lia tem uma entrevista de estágio amanhã.', situation: 'Ela está nervosa e com medo de não saber responder.', reaction: { emo: 'medo', t: 'O coração dela acelera só de pensar.' },
      question: 'O que pode ajudar a Lia?', choices: [C('Treinar respostas com alguém', '🗣️', true, 'calma', 'Treinar deixou a Lia mais segura para falar.'), C('Separar a roupa e o caminho no dia anterior', '🗺️', true, 'calma', 'Com tudo organizado, a manhã foi mais tranquila.'), C('Não ir para evitar o nervosismo', '🚪', false, 'tristeza', 'Evitar trouxe alívio na hora, mas a Lia perdeu a oportunidade.')],
      explain: 'Preparar-se antes diminui o nervosismo. Também é possível pedir adaptações, como receber as perguntas por escrito.', check: { q: 'Para uma entrevista, ajuda...', options: [{ t: 'Me preparar e treinar', i: '📝', ok: true }, { t: 'Faltar sem avisar', i: '🚪' }] } },
    { id: 't-consentimento', title: 'Espaço pessoal e consentimento', kid: 'teo', place: 'festa', cover: 'calma',
      intro: 'O Téo está numa festa da turma.', situation: 'Uma colega o abraça e ele não gosta de contato físico sem aviso.', reaction: { emo: 'surpresa', t: 'Ele ficou desconfortável.' },
      question: 'Como ele pode lidar?', choices: [C('Dizer com calma: "Prefiro um aperto de mão"', '🤝', true, 'calma', 'A colega entendeu e respeitou o jeito dele.'), C('Se afastar um pouco e mudar de assunto', '↔️', true, 'calma', 'Ele recuperou o espaço sem conflito.'), C('Aguentar calado sempre', '😣', false, 'tristeza', 'Ele continuou desconfortável. Seus limites também importam.')],
      explain: 'Consentimento vale para todos: você pode dizer não ao contato físico e deve respeitar o não dos outros.', check: { q: 'Sobre contato físico, é correto dizer que...', options: [{ t: 'Cada pessoa pode dizer não', i: '✋', ok: true }, { t: 'Quem é amigo pode tocar sempre', i: '🫂' }] } },
    { id: 't-mudanca', title: 'Quando o plano muda de última hora', kid: 'bia', place: 'transporte', cover: 'surpresa',
      intro: 'A Bia ia de ônibus para o curso.', situation: 'O ônibus de sempre não passou e o aplicativo mostra outra rota.', reaction: { emo: 'medo', t: 'Ela ficou ansiosa com a mudança.' },
      question: 'O que ela pode fazer?', choices: [C('Avisar o curso e conferir a nova rota com calma', '📱', true, 'calma', 'Avisando que ia atrasar, a Bia reduziu a pressão e chegou bem.'), C('Ligar para alguém de confiança e decidir junto', '📞', true, 'calma', 'Conversar ajudou a escolher a melhor opção.'), C('Voltar para casa sem avisar ninguém', '🏠', false, 'tristeza', 'Ela perdeu a aula e ficou preocupada depois.')],
      explain: 'Ter um plano B e avisar as pessoas ajuda a lidar com imprevistos.', check: { q: 'Diante de um imprevisto, ajuda...', options: [{ t: 'Avisar e buscar um plano B', i: '🔀', ok: true }, { t: 'Sumir sem avisar', i: '👻' }] } },
    { id: 't-professor', title: 'Pedir ajuda ao professor', kid: 'caio', place: 'escola', cover: 'tristeza',
      intro: 'O Lucas não entendeu a matéria de matemática.', situation: 'A prova é na semana que vem e ele tem vergonha de perguntar.', reaction: { emo: 'tristeza', t: 'Ele se sente inseguro.' },
      question: 'O que o Lucas pode fazer?', choices: [C('Mandar uma mensagem ou falar com o professor no fim da aula', '✉️', true, 'alegria', 'O professor explicou de novo e indicou exercícios.'), C('Estudar com um colega', '👥', true, 'alegria', 'Explicando um para o outro, os dois aprenderam.'), C('Fingir que entendeu', '🙃', false, 'tristeza', 'A dúvida continuou e a prova ficou mais difícil.')],
      explain: 'Pedir ajuda é uma habilidade importante na escola e no trabalho.', check: { q: 'Quando não entendo algo, posso...', options: [{ t: 'Perguntar ao professor', i: '🙋', ok: true }, { t: 'Fingir que entendi', i: '🙃' }] } }
  ];

  const listFor = p => (Personal.storyBand(p.age || 6) === 'd' ? TEENS : KIDS);
  const firstSentence = t => (t.match(/^[^.!?]+[.!?]/) || [t])[0];

  /* ---------- Lista ---------- */
  function list(root) {
    const p = App.profile, done = p.storiesDone || [];
    const items = listFor(p);
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--at:#efe4fb"><span class="ph-art"><img class="kid" src="${Char3D.src('jessye', 'alegria')}" alt=""></span><div><h2 class="screen-title">Histórias e Momentos</h2><p class="screen-sub">Escolha uma história. Você decide o que acontece.</p></div></div>
      <div class="story-grid" id="sg"></div></section>`;
    const g = U.$('#sg', root);
    items.forEach((s, i) => {
      const b = U.el(`<button class="story-card" style="--i:${i}"><span class="sc-img"><img src="${Char3D.src(s.kid, s.cover)}" alt=""></span><span class="sc-body"><b>${e(s.title)}</b><span>${e(Char3D.names(s.kid))}</span></span>${done.includes(s.id) ? '<span class="sc-done" aria-label="Concluída">✓</span>' : ''}</button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('story', { id: s.id }); };
      g.appendChild(b);
    });
    Narrator.say(['Histórias e momentos. Escolha uma história.']);
  }

  /* ---------- Reprodução da história ---------- */
  function play(root, params) {
    const p = App.profile, band = Personal.storyBand(p.age || 6);
    const s = KIDS.concat(TEENS).find(x => x.id === params.id);
    if (!s) return App.back();
    const nChoices = band === 'a' ? 2 : band === 'b' ? Math.min(3, s.choices.length) : s.choices.length;
    const good = s.choices.filter(c => c.good), other = s.choices.filter(c => !c.good);
    const choices = U.shuffle(band === 'a' ? [good[0], other[0]] : good.slice(0, nChoices - 1).concat(other.slice(0, 1)));
    const start = Date.now();
    const name = Char3D.names(s.kid);
    const short = band === 'a';
    let chosen = null;
    const steps = [
      { emo: 'alegria', text: short ? firstSentence(s.intro) : s.intro, tag: 'Começo' },
      { emo: s.reaction.emo === 'nojo' ? 'nojo' : 'surpresa', text: short ? firstSentence(s.situation) : s.situation, tag: 'O que aconteceu' },
      ...(short ? [] : [{ emo: s.reaction.emo, text: s.reaction.t, tag: `Como ${name} se sentiu` }]),
      { ask: true }
    ];
    let i = 0;
    const storyText = [s.title].concat(steps.map(x => (x && (x.text || x.t)) || (typeof x === 'string' ? x : ''))).join(' ');
    const head = () => ActKit.head(s.title, { dotsHtml: ActKit.dots(steps.length + 2, i) });
    const stage = emo => `<div class="story-scene">${Scenery.svg(s.place, null, { text: storyText, setting: s.setting })}<div class="story-char">${Char3D.html(s.kid, emo, { sound: false, label: name })}</div></div>`;
    const panel = (emo, text, tag, extra = '') => `<section class="screen story-play">${head()}
      ${ActKit.body(stage(emo), `<div class="story-text card"><span class="st-tag">${e(tag)}</span><p>${e(text)}</p>${extra}</div>`)}</section>`;
    /** pergunta + alternativas no padrão global (ActKit) */
    const askPanel = (emo, question, tag, list, extra = '') => `<section class="screen story-play">${head()}
      ${ActKit.body(stage(emo), `${ActKit.prompt(question, { tag, whole: true })}
      ${ActKit.options(list.map((c, k) => ActKit.option({ data: { k }, icon: c.i, text: c.t })).join(''), { cls: list.length === 2 ? 'two' : '' })}${extra}`)}</section>`;
    const bindSpeak = text => { const b = U.$('#prompt .speak', root); if (b) b.onclick = () => Narrator.say([text], { force: true }); };
    const next = () => { i++; show(); };
    function show() {
      const st = steps[i];
      if (st && !st.ask) {
        root.innerHTML = panel(st.emo, st.text, st.tag, `<div class="f-actions"><button class="btn" id="go">Continuar ${Icons.get('arrow')}</button></div>`);
        U.$('#go', root).onclick = () => { Audio.sfx('tap'); next(); };
        Narrator.say([st.text]);
        return;
      }
      if (st && st.ask) {
        root.innerHTML = askPanel(s.reaction.emo, s.question, 'Sua vez de escolher', choices);
        bindSpeak(s.question + ' ' + choices.map(c => c.t).join('. '));
        U.$$('.option', root).forEach(b => b.onclick = () => { chosen = choices[+b.dataset.k]; Audio.sfx(chosen.good ? 'expected' : 'other'); Engine.logEvent(p.id, { module: 11, activityId: 'historia-' + s.id, questionId: s.id, skill: 'História social', type: 'question', prompt: s.question, choice: chosen.t, expected: chosen.good }); outcome(); });
        Narrator.say([s.question, choices.map(c => c.t).join('. ')]);
      }
    }
    function outcome() {
      const others = band === 'c' || band === 'd' ? s.choices.filter(c => c !== chosen) : [];
      root.innerHTML = panel(chosen.emo, chosen.out, 'O que aconteceu depois', `
        <div class="note story-explain">${Icons.get('bulb')} ${e(s.explain)}</div>
        ${others.length ? `<details class="others"><summary>Outras possibilidades</summary><ul class="list-clean">${others.map(c => `<li><b>${c.i} ${e(c.t)}:</b> ${e(c.out)}</li>`).join('')}</ul></details>` : ''}
        <div class="f-actions"><button class="btn secondary" id="retry">${Icons.get('replay')} Escolher de novo</button><button class="btn" id="go">Continuar ${Icons.get('arrow')}</button></div>`);
      U.$('#retry', root).onclick = () => { i = steps.length - 1; show(); };
      U.$('#go', root).onclick = check;
      Narrator.say([chosen.out, s.explain]);
    }
    function check() {
      i = steps.length;
      const opts = U.shuffle(s.check.options.slice(0, short ? 2 : 3));
      root.innerHTML = askPanel('calma', s.check.q, 'Para pensar', opts, '<div id="fb"></div>');
      bindSpeak(s.check.q + ' ' + opts.map(c => c.t).join('. '));
      let first = true;
      U.$$('.option', root).forEach(b => b.onclick = async () => {
        const c = opts[+b.dataset.k];
        Engine.logEvent(p.id, { module: 11, activityId: 'historia-' + s.id, questionId: s.id + '-compreensao', skill: 'Compreensão da história', type: 'question', prompt: s.check.q, choice: c.t, expected: !!c.ok, attempt: first ? 1 : 2, firstTry: first });
        if (!c.ok) { first = false; b.classList.add('chosen-other'); b.disabled = true; Audio.sfx('other'); Narrator.say(['Vamos pensar juntos. Tente a outra opção.']); return; }
        b.classList.add('chosen-expected'); U.$$('.option', root).forEach(x => x.disabled = true);
        p.storiesDone = Array.from(new Set((p.storiesDone || []).concat(s.id)));
        const res = await Engine.award(p, { moduleId: 11, activityId: 'historia-' + s.id, stars: first ? 3 : 2, xp: 15, start, questions: 2, firstTry: first ? 1 : 0 });
        App.updateTopbar();
        App.go('reward', { result: Object.assign({ rate: first ? 1 : .5, answered: 2, adaptMsg: null, moduleId: 11 }, res), module: 11, again: 'story', againParams: { id: s.id } }, { replace: true });
      });
      Narrator.say([s.check.q]);
    }
    show();
  }

  return { list, play, KIDS, TEENS, listFor };
})();
