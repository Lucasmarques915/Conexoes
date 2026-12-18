/* =========================================================
   tips.js — dicas para os pais por habilidade
   32 temas; cada habilidade registrada pelo jogo usa a dica
   do seu tema. Aparecem só na área dos responsáveis.
   Texto revisado e aprovado pela psicóloga responsável (01/12/2026).
   ========================================================= */
'use strict';

const Tips = (() => {
  const T = [
    ['Reconhecer emoções no rosto', ['Emoção:*', 'Identificação de emoções'], 'Ao ver um desenho ou livro, pause e pergunte: "Como ele está se sentindo?"', 'Aponte uma pista do rosto ("a boca está para baixo") antes de dar o nome da emoção.'],
    ['Emoção pela voz', ['Emoção pela voz'], 'Fale a mesma frase com voz alegre e com voz triste e peça para adivinhar.', 'Exagere o tom no começo e vá deixando mais sutil com o tempo.'],
    ['Sensações do corpo', ['Sensações corporais', 'Sinais de que preciso de pausa', 'Identificar necessidades'], 'Nomeie o que o corpo mostra: "Seu rosto está quente, você parece com raiva."', 'Ensine que o corpo avisa antes da emoção crescer e combine um sinal para pedir pausa.'],
    ['Nomear o que sente', ['Celebrar', 'Expressar sentimentos', 'Identificação de sentimentos', 'Diferentes reações'], 'No fim do dia, conte uma emoção sua e pergunte qual foi a dela.', 'Aceite a resposta sem corrigir; todas as emoções são permitidas, os comportamentos têm limites.'],
    ['Acalmar-se', ['Ambientes confortáveis', 'Estratégias de conforto', 'Espaço de tranquilidade', 'Regulação emocional', 'Lidar com frustração', 'Lidar com mudanças'], 'Pratique a respiração ou o cantinho da calma quando a criança já estiver tranquila.', 'Na hora da crise, fale pouco e com voz baixa; converse sobre o que aconteceu só depois.'],
    ['Pontos de vista e empatia', ['Empatia', 'Pontos de vista', 'Perceber necessidade de espaço'], 'Em histórias, pergunte: "O que o outro personagem sabia? Como ele se sentiu?"', 'Valorize quando a criança percebe o outro, mesmo que não saiba o que fazer.'],
    ['Cumprimentar e agradecer', ['Cumprimentar', 'Agradecer', 'Pedir licença'], 'Ao chegar e sair de lugares, faça você primeiro e dê a vez da criança.', 'Aceite formas diferentes: aceno, olhar ou um "oi" baixinho também contam.'],
    ['Esperar a vez', ['Esperar a vez', 'Recreio'], 'Jogos de tabuleiro curtos, dizendo em voz alta "agora é minha vez, depois a sua".', 'Use apoio visual (um cartão ou objeto que passa de mão) e elogie a espera, não só o jogo.'],
    ['Brincar junto', ['Amizades', 'Fazer amizades', 'Brincar juntos', 'Dividir brinquedos', 'Dividir', 'Compartilhar quando desejar', 'Gentileza', 'Participar de brincadeiras', 'Pedir para participar', 'Participar de grupos', 'Incluir outras pessoas'], 'Ensaie a frase "posso brincar?" antes de ir ao parquinho.', 'Comece com uma criança só e brincadeiras que ela já conhece.'],
    ['Conversar', ['Comunicação na escola', 'Conversar', 'Conversar com outras pessoas', 'Iniciar conversas', 'Perceber sinais de conversa', 'Responder perguntas'], 'Escolha um assunto de interesse dela e façam perguntas um ao outro, alternando.', 'Dê tempo para responder: espere até 10 segundos antes de repetir a pergunta.'],
    ['Espaço e limites', ['Consentimento', 'Dizer não', 'Expressar limites', 'Respeitar o espaço pessoal', 'Respeitar limites', 'Limites corporais'], 'Use a "distância de um braço" como regra concreta em filas e conversas.', 'Peça licença antes de tocar a criança: assim ela aprende que o corpo tem dono.'],
    ['Resolver conflitos', ['Assumir responsabilidade', 'Identificar conflitos', 'Resolver conflitos', 'Prevenção ao bullying'], 'Depois de uma briga, já calmos, pensem juntos em duas soluções possíveis.', 'Ajude a separar o que aconteceu, o que sentiu e o que pode fazer na próxima vez.'],
    ['Pedir', ['Pedir', 'Solicitar', 'Solicitar objetos'], 'Deixe um item preferido à vista e fora do alcance, esperando o pedido.', 'Aceite qualquer forma de pedir (palavra, gesto, figura) e atenda logo, para o pedido valer a pena.'],
    ['Pedir ajuda', ['Buscar apoio', 'Como pedir ajuda', 'Pedir ajuda', 'Solicitar ajuda', 'Pedido de ajuda'], 'Combine uma frase ou cartão de "me ajuda" e use em tarefas um pouco difíceis.', 'Espere o pedido antes de ajudar, sem deixar a frustração crescer demais.'],
    ['Pedir pausa e falar do desconforto', ['Pedido de pausa', 'Comunicar desconforto', 'Situações de desconforto'], 'Combine um sinal ou cartão de "pausa" e respeite sempre que for usado.', 'Quando a pausa é respeitada, a criança aprende a pedir em vez de fugir ou explodir.'],
    ['Escolher', ['Comunicar preferências', 'Expressar preferências', 'Escolher entre opções'], 'Ofereça duas opções concretas: "camiseta azul ou verde?"', 'Comece com duas opções e mostre os objetos; aumente para três com o tempo.'],
    ['Entender e completar frases', ['Compreensão da história', 'História social', 'Completar frases', 'Solicitar esclarecimentos'], 'Leia histórias e pare antes da última palavra para a criança completar.', 'Ensine a frase "não entendi" e comemore quando ela usar.'],
    ['Prancha de comunicação', ['Comunicação alternativa (prancha)'], 'Deixe a prancha sempre à mão, não só na hora de jogar.', 'Use a prancha você também ao falar com a criança: ela aprende vendo. A prancha ajuda a fala, não atrapalha.'],
    ['Cuidados pessoais', ['Cuidar da saúde', 'Escovar os dentes', 'Autonomia', 'Vestir-se', 'Tomar banho'], 'Divida a tarefa em passos e faça a criança terminar o último passo sozinha.', 'Ajude cada vez menos: primeiro com a mão, depois apontando, depois só lembrando.'],
    ['Rotina previsível', ['Convivência em casa', 'Rotina em casa', 'Rotina escolar', 'Rotina personalizada', 'Organizar horários', 'Situação do cotidiano'], 'Monte um quadro com figuras da rotina do dia e consultem juntos de manhã.', 'Avise antes das mudanças ("daqui a 5 minutos vamos sair") e mostre no quadro.'],
    ['Organizar coisas', ['Cuidar dos pertences', 'Organizar objetos pessoais', 'Organizar materiais escolares', 'Preparar a mochila'], 'Use uma lista com figuras para conferir a mochila na noite anterior.', 'Elogie o esforço de conferir, mesmo que algo fique faltando.'],
    ['Cozinha e dinheiro', ['Preparar refeições simples', 'Usar dinheiro'], 'Montar um sanduíche ou pagar uma compra pequena na padaria.', 'Escolha momentos sem pressa e deixe errar com segurança.'],
    ['Planejar', ['Planejar tarefas', 'Planejamento', 'Sequenciamento lógico'], 'Antes de uma tarefa, pergunte: "o que vem primeiro? e depois?"', 'Escreva ou desenhe os passos; riscar cada um dá sensação de conquista.'],
    ['Rua e trânsito', ['Atravessar a rua', 'Seguir trajetos'], 'Nos passeios, pare em toda esquina e diga em voz alta: "olho para um lado, para o outro, e espero o sinal".', 'Repita o mesmo trajeto várias vezes antes de mudar; a previsibilidade ajuda a fixar a regra.'],
    ['Situações de perigo', ['Brincar com segurança', 'Emergências', 'Segurança', 'Situações perigosas'], 'Ensine o nome e o telefone de um responsável e onde pedir ajuda num lugar público.', 'Treine com encenações curtas e calmas, sem assustar.'],
    ['Pessoas de confiança e corpo', ['Pessoas de confiança', 'Privacidade pessoal'], 'Façam juntos uma lista com fotos das pessoas de confiança.', 'Ensine as partes íntimas pelo nome correto e a regra "ninguém toca, e se tocar, conte para alguém de confiança".'],
    ['Internet e golpes', ['Segurança na internet', 'Identificação de golpes'], 'Combine as regras: não passar senha, endereço nem fotos para desconhecidos.', 'Diga que ela pode contar qualquer coisa estranha que viu on-line sem perder o celular por isso.'],
    ['Comportamento em público', ['Comportamento em público', 'Lidar com barulho'], 'Antes de sair, conte o que vai acontecer no lugar e quanto tempo vão ficar.', 'Leve fone ou objeto de conforto e combine um sinal para sair por um momento.'],
    ['Atenção e memória', ['Atenção e concentração', 'Memória visual', 'Associação de imagens'], 'Jogo da memória com poucos pares e brincadeiras de "o que sumiu da mesa?".', 'Sessões curtas, de 5 a 10 minutos, param antes do cansaço.'],
    ['Raciocínio e padrões', ['Classificação', 'Completar sequências', 'Raciocínio lógico', 'Identificação de padrões', 'Resolução de problemas', 'Organização de informações'], 'Montar sequências com blocos ou contas coloridas (vermelho, azul, vermelho…).', 'Pergunte "como você descobriu?" para valorizar o caminho, não só a resposta.'],
    ['Sons e texturas', ['Estímulos preferidos', 'Identificação de sons', 'Texturas (representação visual)', 'Reconhecimento de estímulos'], 'Nomeie sons e texturas do dia a dia: "isso é áspero", "ouviu a buzina?".', 'Respeite as recusas sensoriais; ofereça, sem forçar o contato.'],
    ['Coordenação', ['Arrastar e soltar', 'Associar movimentos', 'Coordenação olho-mão', 'Planejamento motor', 'Montar quebra-cabeças'], 'Massinha, recortar, encaixar, quebra-cabeças com poucas peças.', 'Comece pelo que a criança já consegue e aumente a dificuldade aos poucos.']
  ].map(([title, skills, dia, apoio]) => ({ title, skills, dia, apoio }));

  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const MAP = {};
  T.forEach(t => t.skills.forEach(s => { if (!s.endsWith('*')) MAP[norm(s)] = t; }));
  /** Tema da habilidade (ou null quando não há dica) */
  function forSkill(skill) {
    const k = norm(skill);
    if (MAP[k]) return MAP[k];
    if (k.startsWith('emocao:')) return T[0];
    return null;
  }
  /** Até n temas diferentes para uma lista de habilidades, na ordem dada */
  function forSkills(list, n = 3) {
    const out = [];
    list.forEach(s => { const t = forSkill(s); if (t && !out.includes(t) && out.length < n) out.push(t); });
    return out;
  }
  const NOTE = 'Em caso de dúvida, converse com o profissional que acompanha a criança.';
  return { THEMES: T, forSkill, forSkills, NOTE };
})();
