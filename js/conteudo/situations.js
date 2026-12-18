/* =========================================================
   situations.js — VIVENDO SITUAÇÕES (simulador de momentos reais)
   Cenário + personagens + diálogo → escolha → consequência
   (troca de expressão do personagem), explicação acessível,
   outras possibilidades e "tentar de novo". Sem punição.
   ========================================================= */
'use strict';

const Situations = (() => {
  const e = U.esc;
  const L = (who, t) => ({ who, t });
  const C = (t, i, good, emo, out, why) => ({ t, i, good: !!good, emo, out, why });

  const KIDS = [
    { id: 'v-escola', title: 'Escola: o lápis que sumiu', place: 'escola', chars: ['bia'], lines: [L('narr', 'Na sala de aula, a Bia procura seu lápis favorito.'), L('bia', 'Alguém viu meu lápis azul? Eu deixei aqui!')],
      question: 'Você está com um lápis azul que achou no chão. O que faz?', choices: [C('Devolver: "Achei este aqui, é seu?"', '✏️', true, 'alegria', 'A Bia sorriu: "É meu! Obrigada!"', 'Devolver o que não é nosso deixa a outra pessoa feliz e cria confiança.'), C('Ficar com o lápis', '🤫', false, 'tristeza', 'A Bia continuou procurando e ficou triste.', 'Ficar com algo dos outros pode magoar. Sempre dá para devolver depois.'), C('Avisar a professora que achou um lápis', '🧑‍🏫', true, 'alegria', 'A professora ajudou a devolver o lápis para a Bia.', 'Pedir ajuda a um adulto também resolve.')] },
    { id: 'v-parque', title: 'Parque: a fila do escorregador', place: 'parque', chars: ['caio'], lines: [L('narr', 'No parque, tem uma fila no escorregador.'), L('caio', 'Eu cheguei primeiro, estou esperando a minha vez.')],
      question: 'Você quer muito escorregar. O que faz?', choices: [C('Entrar no fim da fila', '🧍', true, 'alegria', 'O Lucas escorregou e logo chegou a sua vez!', 'Esperar a vez deixa a brincadeira justa para todo mundo.'), C('Passar na frente do Lucas', '🏃', false, 'raiva', 'O Lucas ficou chateado: "Não é justo!"', 'Furar a fila pode deixar os outros com raiva. Na próxima, tente esperar.'), C('Perguntar se pode ir depois dele', '🙋', true, 'alegria', 'O Lucas respondeu: "Pode sim!"', 'Combinar a ordem é uma ótima ideia.')] },
    { id: 'v-casa', title: 'Casa: hora de desligar o tablet', place: 'casa', chars: ['adulto'], lines: [L('narr', 'Você está jogando no tablet.'), L('adulto', 'Daqui a pouco é hora do jantar. Pode desligar em 5 minutos?')],
      question: 'O que você responde?', choices: [C('"Tá bom, vou terminar a fase e desligar"', '👍', true, 'alegria', 'Você terminou a fase e foi jantar {tranquilo|tranquila}.', 'Combinar um tempo ajuda a parar sem susto.'), C('Fingir que não ouviu', '🙉', false, 'raiva', 'A comida esfriou e o adulto ficou chateado.', 'Responder ajuda a combinar. Você pode pedir mais um minutinho.'), C('"Posso salvar o jogo primeiro?"', '💾', true, 'calma', 'Você salvou e desligou. O jogo estava lá depois do jantar.', 'Pedir algo com educação também é uma boa escolha.')] },
    { id: 'v-festa', title: 'Festa de aniversário', place: 'festa', chars: ['jessye'], lines: [L('narr', 'É aniversário da Jessye!'), L('jessye', 'Que bom que você veio! Vamos brincar?')],
      question: 'A música está alta e você quer um momento tranquilo. O que faz?', choices: [C('Dizer: "Vou descansar um pouco e já volto"', '🛋️', true, 'calma', 'A Jessye entendeu e guardou um lugar para você na brincadeira.', 'Avisar que precisa de uma pausa é um direito seu.'), C('Ir embora sem avisar ninguém', '🚪', false, 'medo', 'A Jessye e os adultos ficaram preocupados procurando você.', 'Sempre avise um adulto quando sair de perto.'), C('Pedir a um adulto um lugar mais calmo', '🧑', true, 'alegria', 'O adulto mostrou um cantinho calmo. Depois você voltou para a festa.', 'Adultos podem ajudar a encontrar um lugar confortável.')] },
    { id: 'v-mercado', title: 'Supermercado', place: 'supermercado', chars: ['adulto'], lines: [L('narr', 'No mercado, você vê um doce que adora.'), L('adulto', 'Hoje vamos comprar só o que está na lista.')],
      question: 'O que você faz?', choices: [C('Perguntar se pode colocar na lista da próxima vez', '📝', true, 'calma', 'O adulto anotou o doce para a próxima compra.', 'Combinar para outro dia é um jeito de lidar com o "não".'), C('Chorar e gritar no chão', '😭', false, 'tristeza', 'Todo mundo ficou triste e a compra demorou mais.', 'Tudo bem ficar {chateado|chateada}. Respirar fundo e conversar ajuda mais.'), C('Ajudar a achar os itens da lista', '🛒', true, 'alegria', 'Com sua ajuda, a compra terminou rapidinho!', 'Ajudar deixa o passeio mais legal.')] },
    { id: 'v-consultorio', title: 'Consultório', place: 'consultorio', chars: ['adulto'], lines: [L('narr', 'Você está no consultório.'), L('adulto', 'Vou olhar sua garganta. Pode abrir a boca bem grande?')],
      question: 'Você está com um pouco de medo. O que faz?', choices: [C('Perguntar como vai ser', '❓', true, 'calma', 'A doutora mostrou a lanterninha. Foi rápido e não doeu.', 'Saber o que vai acontecer diminui o medo.'), C('Segurar a mão de quem está com você', '🤝', true, 'calma', 'Segurando a mão, você se sentiu mais {seguro|segura}.', 'Ter alguém de confiança por perto ajuda.'), C('Sair correndo da sala', '🏃', false, 'medo', 'A consulta demorou mais. Depois, com calma, deu tudo certo.', 'Você pode pedir uma pausa em vez de correr.')] },
    { id: 'v-brincadeira', title: 'Brincando com outras crianças', place: 'parque', chars: ['teo', 'lia'], lines: [L('teo', 'Vamos brincar de pega-pega!'), L('lia', 'Eu prefiro esconde-esconde...')],
      question: 'Os dois querem brincadeiras diferentes. O que você sugere?', choices: [C('"Primeiro pega-pega, depois esconde-esconde"', '🔄', true, 'alegria', 'Os dois toparam e todo mundo brincou feliz.', 'Revezar é uma forma justa de resolver.'), C('"Vamos tirar par ou ímpar"', '✌️', true, 'alegria', 'O sorteio decidiu e ninguém brigou.', 'Sortear também é justo.'), C('"Eu decido e pronto"', '😤', false, 'raiva', 'O Téo e a Lia ficaram chateados.', 'Ouvir os amigos faz a brincadeira ficar boa para todos.')] }
  ];

  const TEENS = [
    { id: 'vt-aula', title: 'Sala de aula: trabalho em dupla', place: 'escola', chars: ['caio'], lines: [L('narr', 'O professor pede trabalhos em dupla.'), L('caio', 'Quer fazer comigo? Eu também não tenho dupla.')],
      question: 'Você prefere trabalhar {sozinho|sozinha}, mas é obrigatório ser em dupla. O que faz?', choices: [C('Aceitar e combinar como dividir as tarefas', '🤝', true, 'alegria', 'Vocês dividiram as partes e o trabalho ficou bom.', 'Dividir tarefas com clareza deixa a parceria mais confortável.'), C('Perguntar ao professor se há outra possibilidade', '🙋', true, 'calma', 'O professor explicou o objetivo da dupla e sugeriu papéis definidos.', 'Pedir adaptações de forma respeitosa é válido.'), C('Ignorar o colega', '🙄', false, 'tristeza', 'O Lucas ficou sem graça e você continuou sem dupla.', 'Mesmo quando não queremos, responder com respeito evita mal-entendidos.')] },
    { id: 'vt-amigos', title: 'Conversa com amigos', place: 'parque', chars: ['teo', 'bia'], lines: [L('teo', 'Vocês viram o jogo ontem?'), L('bia', 'Vi! Foi incrível!')],
      question: 'Você não assistiu, mas quer participar da conversa. O que faz?', choices: [C('Perguntar: "Perdi! Como foi?"', '💬', true, 'alegria', 'Eles contaram tudo animados e você entrou na conversa.', 'Fazer perguntas é um ótimo jeito de participar.'), C('Mudar o assunto para outro tema que você gosta', '🔀', false, 'surpresa', 'Eles estranharam a mudança brusca.', 'Dá para falar do seu tema depois, quando a conversa abrir espaço.'), C('Comentar algo relacionado que você sabe', '⚽', true, 'alegria', 'Seu comentário rendeu boas risadas.', 'Conectar o que você sabe ao assunto mantém a conversa fluindo.')] },
    { id: 'vt-onibus', title: 'Transporte público', place: 'transporte', chars: ['adulto'], lines: [L('narr', 'O ônibus está cheio.'), L('adulto', 'Com licença, eu desço no próximo ponto.')],
      question: 'Você está perto da porta e o ponto da pessoa chegou. O que faz?', choices: [C('Dar passagem', '↔️', true, 'calma', 'A pessoa desceu tranquila e agradeceu.', 'Pequenas atitudes deixam o transporte mais confortável para todos.'), C('Ficar parado na frente da porta', '🧍', false, 'raiva', 'A pessoa teve dificuldade para descer.', 'Dar passagem é uma regra de convivência no transporte.'), C('Descer rapidinho e subir de novo, se precisar', '🚪', true, 'calma', 'Funcionou bem e você não perdeu seu ponto.', 'Em ônibus cheio, essa é uma solução comum.')] },
    { id: 'vt-compras', title: 'Compras com dinheiro contado', place: 'supermercado', chars: ['adulto'], lines: [L('narr', 'Você tem R$ 30 para comprar itens da lista.'), L('adulto', 'O total deu R$ 34,50.')],
      question: 'O dinheiro não é suficiente. O que faz?', choices: [C('Tirar um item que não é essencial', '➖', true, 'calma', 'Você ficou dentro do orçamento.', 'Priorizar o essencial é uma habilidade importante com dinheiro.'), C('Perguntar se aceitam outra forma de pagamento combinada com a família', '💳', true, 'calma', 'Você resolveu como tinha combinado em casa.', 'Ter um combinado prévio ajuda em imprevistos.'), C('Sair sem falar nada e deixar as compras', '🚶', false, 'surpresa', 'O caixa ficou sem entender o que aconteceu.', 'Explicar a situação é sempre possível: "vou tirar um item".')] },
    { id: 'vt-entrevista', title: 'Entrevista de emprego', place: 'estudio', chars: ['adulto'], lines: [L('adulto', 'Fale um pouco sobre você.'), L('narr', 'Você fica em dúvida sobre o que responder.')],
      question: 'Como responder?', choices: [C('Falar de interesses e pontos fortes, de forma curta', '🌟', true, 'alegria', 'A entrevistadora se interessou pelas suas habilidades.', 'Respostas curtas e verdadeiras sobre o que você faz bem funcionam.'), C('Pedir um instante para pensar', '⏳', true, 'calma', 'Com alguns segundos, você organizou as ideias.', 'Pedir tempo para pensar é aceitável.'), C('Responder "não sei" e ficar em silêncio', '🤐', false, 'tristeza', 'A conversa travou.', 'Preparar algumas respostas antes ajuda bastante.')] },
    { id: 'vt-trabalho', title: 'Ambiente de trabalho', place: 'estudio', chars: ['adulto'], lines: [L('adulto', 'Você pode entregar esse relatório até as 17h?'), L('narr', 'Você já tem outra tarefa urgente.')],
      question: 'O que responder?', choices: [C('Explicar a outra tarefa e perguntar qual é a prioridade', '📋', true, 'calma', 'A chefe ajustou os prazos.', 'Comunicar a carga de trabalho evita atrasos e estresse.'), C('Aceitar tudo e não dar conta', '😰', false, 'tristeza', 'As duas tarefas atrasaram.', 'Dizer o que é possível é mais profissional do que aceitar tudo.'), C('Propor um novo horário de entrega', '🕔', true, 'calma', 'Ficou combinado para as 18h.', 'Negociar prazos é comum e saudável.')] },
    { id: 'vt-relacao', title: 'Relacionamentos e limites', place: 'casa', chars: ['jessye'], lines: [L('jessye', 'Me passa sua senha? Quero ver suas conversas.'), L('narr', 'Vocês estão começando a namorar.')],
      question: 'Como responder?', choices: [C('"Prefiro manter minha senha só comigo"', '🔐', true, 'calma', 'A Jessye entendeu e vocês conversaram sobre confiança.', 'Em relações saudáveis, privacidade é respeitada.'), C('Entregar para evitar briga', '🔓', false, 'tristeza', 'Você ficou desconfortável com a situação.', 'Ceder por medo não é saudável. Você pode dizer não e pedir ajuda se houver pressão.'), C('Conversar sobre o que está gerando insegurança', '💬', true, 'calma', 'Falar abertamente ajudou os dois.', 'Conversar sobre sentimentos fortalece o respeito.')] },
    { id: 'vt-redes', title: 'Uso de redes sociais', place: 'casa', chars: ['bia'], lines: [L('bia', 'Vou postar essa foto da turma!'), L('narr', 'Na foto, você aparece de um jeito que não gostou.')],
      question: 'O que faz?', choices: [C('Pedir com educação para não postar', '🙏', true, 'calma', 'A Bia escolheu outra foto.', 'Cada pessoa pode decidir sobre sua imagem.'), C('Pedir para cortar ou desfocar você', '✂️', true, 'calma', 'A foto foi editada e todos ficaram satisfeitos.', 'Uma solução intermediária também funciona.'), C('Comentar algo ofensivo no post', '💬', false, 'raiva', 'A situação virou briga pública.', 'Conversar em particular resolve melhor.')] },
    { id: 'vt-conflito', title: 'Situação de conflito', place: 'escola', chars: ['teo'], lines: [L('teo', 'Você contou meu segredo para todo mundo!'), L('narr', 'Você não contou, mas ele está muito bravo.')],
      question: 'Como agir?', choices: [C('Manter a calma e explicar o que sabe', '🧘', true, 'calma', 'O Téo foi se acalmando e ouviu você.', 'Responder com calma evita que o conflito aumente.'), C('Sugerir conversar depois, quando ele estiver mais calmo', '⏸️', true, 'calma', 'No dia seguinte, vocês conversaram e esclareceram.', 'Às vezes, uma pausa é o melhor caminho.'), C('Gritar de volta', '📢', false, 'raiva', 'A briga ficou maior.', 'Gritar costuma piorar. Tente respirar e falar devagar.')] }
  ];

  const listFor = p => (Personal.storyBand(p.age || 6) === 'd' ? TEENS : KIDS);

  function list(root) {
    const p = App.profile, done = p.situationsDone || [];
    root.innerHTML = `<section class="screen hub">
      <div class="page-head" style="--at:#dcecfd"><span class="ph-art"><img class="kid" src="${Char3D.src('caio', 'surpresa')}" alt=""></span><div><h2 class="screen-title">Vivendo Situações</h2><p class="screen-sub">Entre na cena e escolha como agir. Não existe erro: dá para tentar de novo.</p></div></div>
      <div class="story-grid" id="sg"></div></section>`;
    const g = U.$('#sg', root);
    listFor(p).forEach((s, i) => {
      const who = s.chars.find(c => c !== 'adulto') || 'teo';
      const b = U.el(`<button class="story-card" style="--i:${i}"><span class="sc-img scene-thumb">${Scenery.svg(s.place, null, { text: sitText(s), setting: s.setting })}<img src="${Char3D.src(who, 'alegria')}" alt=""></span><span class="sc-body"><b>${e(s.title)}</b></span>${done.includes(s.id) ? '<span class="sc-done" aria-label="Concluída">✓</span>' : ''}</button>`);
      b.onclick = () => { Audio.sfx('tap'); App.go('situation', { id: s.id }); };
      g.appendChild(b);
    });
    Narrator.say(['Vivendo situações. Escolha uma cena.']);
  }

  function play(root, params) {
    const p = App.profile;
    const s = KIDS.concat(TEENS).find(x => x.id === params.id);
    if (!s) return App.back();
    const start = Date.now();
    let li = 0, tries = 0;
    const charsHtml = emoMain => `<div class="sit-chars">${s.chars.map((c, k) => `<div class="sit-char" data-c="${k}">${Char3D.html(c, k === 0 ? emoMain : 'alegria', { sound: false })}</div>`).join('')}</div>`;
    const frame = (inner, emo = 'alegria') => `<section class="screen story-play sit-play">${ActKit.head(s.title, { sub: 'Vivendo situações' })}
      ${ActKit.body(`<div class="story-scene">${Scenery.svg(s.place, null, { text: sitText(s), setting: s.setting })}${charsHtml(emo)}</div>`, inner)}</section>`;
    const who = w => (w === 'narr' ? '' : Char3D.names(w));
    function dialog() {
      const line = s.lines[li];
      root.innerHTML = frame(`<div class="story-text card"><span class="st-tag">A cena</span>${s.lines.slice(0, li + 1).map(l => `<p class="bubble ${l.who === 'narr' ? 'narr' : ''}">${l.who !== 'narr' ? `<b>${e(who(l.who))}:</b> ` : ''}${e(l.t)}</p>`).join('')}<div class="f-actions"><button class="btn" id="go">Continuar ${Icons.get('arrow')}</button></div></div>`);
      U.$('#go', root).onclick = () => { Audio.sfx('tap'); li++; if (li < s.lines.length) dialog(); else ask(); };
      Narrator.say([line.who === 'narr' ? line.t : `${who(line.who)} diz: ${line.t}`]);
    }
    function ask() {
      root.innerHTML = frame(`${ActKit.prompt(s.question, { tag: 'Sua escolha' })}${ActKit.options(U.shuffle(s.choices.map((c, k) => ({ c, k }))).map(x => ActKit.option({ data: { k: x.k }, icon: x.c.i, text: x.c.t })).join(''))}`);
      U.$('#prompt .speak', root).onclick = () => Narrator.say([s.question, s.choices.map(c => c.t).join('. ')], { force: true });
      U.$$('.option', root).forEach(b => b.onclick = () => result(s.choices[+b.dataset.k]));
      Narrator.say([s.question, s.choices.map(c => c.t).join('. ')]);
    }
    function result(c) {
      tries++;
      Audio.sfx(c.good ? 'expected' : 'other');
      Engine.logEvent(p.id, { module: 12, activityId: 'situacao-' + s.id, questionId: s.id, skill: 'Situação do cotidiano', type: 'question', prompt: s.question, choice: c.t, expected: c.good, attempt: tries, firstTry: tries === 1 });
      const others = s.choices.filter(x => x !== c);
      root.innerHTML = frame(`<div class="story-text card"><span class="st-tag">O que aconteceu</span><p class="sit-out">${e(c.out)}</p>
        <div class="note story-explain">${Icons.get('bulb')} ${e(c.why)}</div>
        <details class="others" open><summary>Outras possibilidades</summary><ul class="list-clean">${others.map(o => `<li><b>${o.i} ${e(o.t)}:</b> ${e(o.out)}</li>`).join('')}</ul></details>
        <div class="f-actions"><button class="btn secondary" id="retry">${Icons.get('replay')} Tentar de novo</button><button class="btn success" id="end">Concluir ${Icons.get('check')}</button></div></div>`, 'surpresa');
      // a consequência aparece no rosto do personagem
      const main = U.$('.sit-char[data-c="0"]', root); if (main) setTimeout(() => Char3D.play(main, c.emo), 350);
      Narrator.say([c.out, c.why]);
      U.$('#retry', root).onclick = () => { Audio.sfx('tap'); ask(); };
      U.$('#end', root).onclick = async () => {
        p.situationsDone = Array.from(new Set((p.situationsDone || []).concat(s.id)));
        const res = await Engine.award(p, { moduleId: 12, activityId: 'situacao-' + s.id, stars: 2, xp: 12, start, questions: tries, firstTry: c.good && tries === 1 ? 1 : 0 });
        App.updateTopbar();
        App.go('reward', { result: Object.assign({ rate: 1, answered: tries, adaptMsg: null, moduleId: 12 }, res), module: 12, again: 'situation', againParams: { id: s.id } }, { replace: true });
      };
    }
    dialog();
  }

  function sitText(s) { return [s.title].concat((s.lines || []).map(l => l.t || l.text || ''), [s.question]).filter(Boolean).join(' '); }
  return { list, play, KIDS, TEENS, listFor };
})();
