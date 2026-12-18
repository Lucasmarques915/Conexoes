/* =========================================================
   wardrobe.js — LOJA DAS CONQUISTAS e GUARDA-ROUPA
   Biblioteca: assets/characters/<personagem>/<visual>.png
   (lucas, livia, caio, yumi, melissa · 9 visuais + original.png ·
   corpo inteiro, 400 × 500, fundo transparente) — coleção infantil (1–11 anos)
   Coleção adolescente (12–17 anos): assets/characters/teen/<personagem>/<visual>.png
   (casual, streetwear, esportivo, inverno, escolar, explorador, astronauta,
   profissoes, fantasia + original.png). Cada imagem é um
   item individual da loja, ligado a um personagem, com
   categoria, faixa etária, preço ou forma de desbloqueio.
   • Saldo = estrelas ganhas − estrelas gastas (p.starsSpent).
     As estrelas ganhas continuam valendo para níveis e prêmios.
   • Compras ficam em p.closet.owned (nunca cobradas de novo).
   • Visual equipado em p.closet.equipped[personagem] (coleção infantil) e p.closet.equipped['teen:personagem'] (coleção adolescente, 12–17 anos);
     vazio = visual original (original.png).
   ========================================================= */
'use strict';

const Wardrobe = (() => {
  const e = U.esc;
  const DIR = 'assets/characters/';
  const VERSION = 13;
  /* Faixas: a 1–3 · b 4–6 · c 7–11 · d 12–17 */
  const BANDS = { a: '1 a 3 anos', b: '4 a 6 anos', c: '7 a 11 anos', d: '12 a 17 anos' };
  /** Os 5 personagens da personalização e o personagem das emoções que cada um representa */
  const CHARS = {
    lucas: { name: 'Téo', kid: 'teo', g: 'o' },
    livia: { name: 'Bia', kid: 'bia', g: 'a' },
    caio: { name: 'Lucas', kid: 'caio', g: 'o' },
    jessye: { name: 'Jessye', kid: 'jessye', g: 'a' },
    melissa: { name: 'Lia', kid: 'lia', g: 'a' }
  };
  /** personagens cujas roupas já estão no modelo novo (o rosto da roupa vira foto de perfil) */
  const NEW_ART = ['melissa', 'livia', 'lucas', 'caio', 'jessye'];
  /** a coleção do personagem nesta faixa já está no modelo novo? */
  const isNew = (c, band) => NEW_ART.includes(c) || (band === 'd' ? NEW_ART.includes('teen:' + c) : NEW_ART.includes('kid:' + c));
  const CHAR_OF_KID = Object.fromEntries(Object.entries(CHARS).map(([c, v]) => [v.kid, c]));
  const CATS = {
    casual: { name: 'Casual', ages: ['a', 'b', 'c'], unlock: null },
    esportivo: { name: 'Esportivo', ages: ['b', 'c'], unlock: { price: 8 } },
    inverno: { name: 'Inverno', ages: ['a', 'b', 'c'], unlock: { price: 6 } },
    escolar: { name: 'Escolar', ages: ['b', 'c'], unlock: { activities: 5 } },
    explorador: { name: 'Explorador', ages: ['b', 'c'], unlock: { medal: 'explorador' } },
    astronauta: { name: 'Astronauta', ages: ['b', 'c'], unlock: { special: 'novos3' } },
    profissoes: { name: 'Profissões', ages: ['b', 'c'], unlock: { price: 12 } },
    fantasia: { name: 'Fantasia', ages: ['a', 'b', 'c'], unlock: { medal: 'primeira' } },
    pijama: { name: 'Pijama', ages: ['a', 'b', 'c'], unlock: { price: 5 } },
    skate: { name: 'Skate', ages: ['a', 'b', 'c'], unlock: { price: 6 } },
    musica: { name: 'Música', ages: ['b', 'c'], unlock: { medal: 'comunica' } },
    tradicional: { name: 'Tradicional', ages: ['a', 'b', 'c'], unlock: { price: 10 } },
    gamer: { name: 'Gamer', ages: ['a', 'b', 'c'], unlock: { price: 6 } },
    princesa: { name: 'Princesa', ages: ['a', 'b', 'c'], unlock: { price: 10 } },
    detetive: { name: 'Detetive', ages: ['b', 'c'], unlock: { medal: 'historias' } },
    piloto: { name: 'Piloto', ages: ['a', 'b', 'c'], unlock: { price: 12 } }
  };
  /* [visual, nome, descrição] — na ordem da prancha */
  const RAW = {
    lucas: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Camiseta de rock com bateria, jeans e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com espinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, gravata e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho com adesivos coloridos e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Cientista', 'Jaleco, óculos de proteção e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje azul com estrela dourada, capa e botas vermelhas.']],
    livia: [['casual', 'Casual', 'Jaqueta jeans, camiseta rosa de gatinho, calça jeans e tênis.'], ['gamer', 'Gamer', 'Moletom lilás, fone com microfone e controle de videogame.'], ['esportivo', 'Futebol', 'Camisa 10 rosa, short, meião e bola.'], ['skate', 'Skatista', 'Boné, camiseta verde, jeans largo, skate e capacete.'], ['escolar', 'Escolar', 'Suéter rosa, saia pregueada, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta brilhante, saia lilás, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial com detalhes laranja e capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido rosa, asas, coroa de flores e varinha.'], ['princesa', 'Princesa', 'Vestido rosa rodado, coroa dourada e sapatilhas.']],
    caio: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, camiseta azul com estrela, munhequeiras e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Camiseta de rock, jeans e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com capuz de dentinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, moletom com estrela e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com adesivos de dinossauro.'], ['profissoes', 'Cientista', 'Jaleco, óculos de proteção azuis, mochila e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje escuro com lua dourada, capa, máscara e cinto dourado.']],
    jessye: [['gamer', 'Gamer', 'Moletom preto com controle neon roxo, fone com microfone e controle.', null], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['skate', 'Skatista', 'Boné para trás, camiseta de skate, jeans, munhequeiras e skate.'], ['escolar', 'Escolar', 'Colete azul-marinho, saia xadrez, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta roxa brilhante, legging preta, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial branco e rosa com capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, pijama cirúrgico verde-água, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido lilás brilhante, asas, coroa de flores e varinha.'], ['princesa', 'Princesa', 'Vestido rosa brilhante, tiara dourada e sapatilhas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde, pantufas e pelúcia.']],
    melissa: [['casual', 'Gamer', 'Moletom roxo, fone com microfone e controle de videogame.'], ['esportivo', 'Futebol', 'Camisa 10 rosa, short, meião e bola.'], ['skate', 'Skatista', 'Boné para trás, camiseta, jeans largo, skate e capacete.'], ['escolar', 'Escolar', 'Colete rosa, saia xadrez, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta brilhante, saia lilás, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial com detalhes laranja e capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido rosa brilhante, asas, coroa de flores e varinha.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde e pantufas de garra.'], ['tradicional', 'Princesa Asiática', 'Vestido rosa e vermelho bordado com flores de cerejeira.']]
  };
  /** Moldura do rosto (centro x, topo) em cada imagem 400 × 500 */
  const FACE = {};
  /* ---------- COLEÇÃO ADOLESCENTE (12 a 17 anos) ---------- */
  const TEEN_DIR = DIR + 'teen/';
  const TEEN_CATS = {
    casual: { name: 'Casual', unlock: null },
    streetwear: { name: 'Streetwear', unlock: { price: 6 } },
    esportivo: { name: 'Esportivo', unlock: { price: 8 } },
    inverno: { name: 'Inverno', unlock: { price: 6 } },
    escolar: { name: 'Escolar', unlock: { activities: 5 } },
    explorador: { name: 'Explorador', unlock: { medal: 'explorador' } },
    astronauta: { name: 'Astronauta', unlock: { special: 'novos3' } },
    profissoes: { name: 'Profissões', unlock: { price: 12 } },
    fantasia: { name: 'Fantasia', unlock: { price: 15 } },
    pijama: { name: 'Pijama', unlock: { price: 6 } },
    skate: { name: 'Skate', unlock: { price: 6 } },
    musica: { name: 'Música', unlock: { medal: 'comunica' } },
    tradicional: { name: 'Tradicional', unlock: { price: 10 } },
    gamer: { name: 'Gamer', unlock: { price: 6 } },
    princesa: { name: 'Princesa', unlock: { price: 10 } },
    detetive: { name: 'Detetive', unlock: { medal: 'historias' } },
    piloto: { name: 'Piloto', unlock: { price: 12 } }
  };
  const TEEN_RAW = {
    lucas: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, jaqueta preta, camiseta de skate, jeans largo e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Jaqueta preta, camiseta de rock, jeans rasgado e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde-escuro com espinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, gravata e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho número 7 e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Cientista', 'Jaleco, óculos de proteção e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje azul com estrela dourada, capa e botas vermelhas.']],
    livia: [['gamer', 'Gamer', 'Jaqueta preta, camiseta GG Gamer, calça cargo, fone e controle.'], ['skate', 'Skatista', 'Boné para trás, camiseta rosa, short jeans e skate.'], ['esportivo', 'Futebol', 'Uniforme rosa camisa 10, meião, chuteiras e bola.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com luvas e pantufas de garra.'], ['escolar', 'Escolar', 'Blazer azul-marinho, gravata, saia xadrez, mochila e livros.'], ['musica', 'Pop Star', 'Vestido brilhante, botas rosa e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial completo com capacete.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio, camiseta rosa e jeans.'], ['fantasia', 'Fada', 'Vestido longo rosa brilhante, asas, tiara e varinha.'], ['princesa', 'Princesa', 'Vestido longo rosa brilhante, tiara dourada e luvas.']],
    caio: [['gamer', 'Gamer', 'Moletom preto com controle neon, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, camiseta com estrela, mochila, munhequeiras e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião e bola.'], ['musica', 'Roqueiro', 'Camiseta de rock, jeans e baquetas.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde com espinhos e garras.'], ['detetive', 'Detetive', 'Chapéu, sobretudo bege, gravata e lupa.'], ['piloto', 'Piloto', 'Macacão de corrida vermelho número 7 e capacete.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Cientista', 'Jaleco, camisa verde, óculos de proteção e tubo de ensaio.'], ['fantasia', 'Super-herói', 'Traje azul com estrela dourada, capa vermelha, máscara e botas azuis.']],
    jessye: [['gamer', 'Gamer', 'Moletom preto com controle neon roxo, fone com microfone e controle.', null], ['skate', 'Skatista', 'Boné para trás, camiseta de skate verde, jeans largo e skate.'], ['esportivo', 'Futebol', 'Camisa 10 vermelha, short branco, meião, chuteiras e bola.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde, pantufas e pelúcia.'], ['escolar', 'Escolar', 'Colete azul-marinho, saia xadrez, meias, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta roxa brilhante, legging preta, botas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial branco e rosa com capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, pijama cirúrgico verde-água, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido lilás brilhante, asas, coroa de flores e varinha.'], ['princesa', 'Princesa', 'Vestido longo rosa brilhante, tiara dourada e sapatilhas.']],
    melissa: [['casual', 'Gamer', 'Moletom rosa de gatinho, fone com microfone e controle.'], ['skate', 'Skatista', 'Boné para trás, camiseta preta grafitada, jeans largo e skate.'], ['esportivo', 'Futebol', 'Uniforme rosa camisa 10, meião, chuteiras e bola.'], ['pijama', 'Pijama Dinossauro', 'Macacão de dinossauro verde e pantufas de garra.'], ['escolar', 'Escolar', 'Blazer rosa, gravata, saia pregueada, mochila e livros.'], ['musica', 'Pop Star', 'Jaqueta brilhante, saia pregueada, botas brancas e microfone.'], ['astronauta', 'Astronauta', 'Traje espacial branco e laranja com capacete na mão.'], ['profissoes', 'Médica', 'Jaleco, estetoscópio e prancheta.'], ['fantasia', 'Fada', 'Vestido longo rosa brilhante, asas, coroa de flores e varinha.'], ['tradicional', 'Princesa Asiática', 'Vestido longo rosa e vermelho bordado com flores douradas.']]
  };
  Object.assign(FACE, {});
  const catLabel = c => (CATS[c] || TEEN_CATS[c] || { name: c }).name;

  /** Catálogo: cada imagem é um produto */
  const ITEMS = Object.entries(RAW).flatMap(([char, list]) => list.map(([slug, name, desc, ov]) => ({
    id: `${char}-${slug}`, char, kid: char, slug, name, desc, cat: slug, catName: CATS[slug].name,
    ages: CATS[slug].ages, unlock: ov !== undefined ? ov : CATS[slug].unlock, file: `${DIR}${char}/${slug}.png`, collection: 'infantil'
  }))).concat(Object.entries(TEEN_RAW).flatMap(([char, list]) => list.map(([slug, name, desc, ov]) => ({
    id: `teen-${char}-${slug}`, char, kid: char, slug, name, desc, cat: slug, catName: TEEN_CATS[slug].name,
    ages: ['d'], unlock: ov !== undefined ? ov : TEEN_CATS[slug].unlock, file: `${TEEN_DIR}${char}/${slug}.png`, collection: 'adolescente'
  }))));
  const ORIGINAL = (c, band) => (band === 'd'
    ? { id: `teen-${c}-original`, char: c, slug: 'original', name: 'Original', file: `${TEEN_DIR}${c}/original.png`, original: true }
    : { id: `${c}-original`, char: c, slug: 'original', name: 'Original', file: `${DIR}${c}/original.png`, original: true });
  Object.assign(FACE, {"melissa-astronauta":[206,44],"melissa-pijama":[193,44],"melissa-profissoes":[211,44],"melissa-escolar":[199,44],"melissa-casual":[198,44],"melissa-original":[198,44],"melissa-esportivo":[199,44],"melissa-fantasia":[198,44],"melissa-tradicional":[193,44],"melissa-skate":[184,44],"melissa-musica":[192,44],"teen-melissa-pijama":[191,25],"teen-melissa-tradicional":[191,25],"teen-melissa-astronauta":[206,25],"teen-melissa-casual":[187,25],"teen-melissa-original":[187,25],"teen-melissa-fantasia":[199,25],"teen-melissa-escolar":[187,25],"teen-melissa-skate":[212,25],"teen-melissa-musica":[207,25],"teen-melissa-esportivo":[181,25],"teen-melissa-profissoes":[171,25]});
  Object.assign(FACE, {"livia-astronauta":[201,45],"livia-casual":[200,45],"livia-escolar":[201,45],"livia-esportivo":[200,45],"livia-fantasia":[200,44],"livia-gamer":[201,45],"livia-musica":[201,45],"livia-original":[200,45],"livia-princesa":[201,44],"livia-profissoes":[201,45],"livia-skate":[202,44],"teen-livia-astronauta":[192,25],"teen-livia-princesa":[197,25],"teen-livia-escolar":[196,26],"teen-livia-esportivo":[200,26],"teen-livia-fantasia":[199,25],"teen-livia-gamer":[200,25],"teen-livia-musica":[199,25],"teen-livia-original":[199,26],"teen-livia-pijama":[196,25],"teen-livia-profissoes":[199,25],"teen-livia-skate":[206,25]});
  Object.assign(FACE, {"teen-lucas-astronauta":[215,26],"teen-lucas-detetive":[206,26],"teen-lucas-esportivo":[193,26],"teen-lucas-fantasia":[196,26],"teen-lucas-gamer":[199,26],"teen-lucas-musica":[195,25],"teen-lucas-original":[199,26],"teen-lucas-pijama":[206,26],"teen-lucas-piloto":[183,25],"teen-lucas-profissoes":[204,26],"teen-lucas-skate":[207,26]});
  Object.assign(FACE, {"lucas-astronauta":[190,45],"lucas-detetive":[207,45],"lucas-esportivo":[194,45],"lucas-fantasia":[199,44],"lucas-gamer":[198,44],"lucas-musica":[199,45],"lucas-original":[198,44],"lucas-pijama":[187,44],"lucas-piloto":[209,45],"lucas-profissoes":[199,44]});
  Object.assign(FACE, {"teen-caio-astronauta":[182,25],"teen-caio-detetive":[206,25],"teen-caio-esportivo":[181,25],"teen-caio-gamer":[201,25],"teen-caio-musica":[197,26],"teen-caio-original":[201,25],"teen-caio-pijama":[189,25],"teen-caio-piloto":[215,25],"teen-caio-profissoes":[201,26],"teen-caio-skate":[216,26],"teen-caio-fantasia":[190,38]});
  Object.assign(FACE, {"caio-astronauta":[182,45],"caio-detetive":[202,44],"caio-esportivo":[183,45],"caio-gamer":[196,45],"caio-musica":[199,45],"caio-original":[196,45],"caio-pijama":[192,45],"caio-piloto":[215,45],"caio-fantasia":[200,44],"caio-profissoes":[200,45],"caio-skate":[207,44]});
  Object.assign(FACE, {"jessye-astronauta":[200,45],"jessye-escolar":[204,45],"jessye-esportivo":[203,45],"jessye-fantasia":[199,45],"jessye-gamer":[197,45],"jessye-musica":[205,46],"jessye-original":[197,45],"jessye-pijama":[203,44],"jessye-princesa":[198,45],"jessye-profissoes":[199,45],"jessye-skate":[199,44]});
  Object.assign(FACE, {"teen-jessye-astronauta":[191,26],"teen-jessye-escolar":[196,27],"teen-jessye-esportivo":[198,26],"teen-jessye-fantasia":[199,27],"teen-jessye-gamer":[197,26],"teen-jessye-musica":[197,26],"teen-jessye-original":[197,26],"teen-jessye-pijama":[196,26],"teen-jessye-princesa":[195,25],"teen-jessye-profissoes":[199,26],"teen-jessye-skate":[208,25]});
  /** Coleções que ainda precisam de imagens */
  const PENDING = [];

  /* ---------- migração da biblioteca anterior (v1 → v2) ---------- */
  const OLD_TO_NEW = { casual: 'casual', esportivo: 'esportivo', basquete: 'esportivo', skatista: 'esportivo', aventura: 'explorador', exploradora: 'explorador', fotografa: 'explorador', astronauta: 'astronauta', cozinheiro: 'profissoes', medico: 'profissoes', medica: 'profissoes', chef: 'profissoes', cientista: 'profissoes', bombeiro: 'profissoes', bombeira: 'profissoes', 'super-heroi': 'fantasia', princesa: 'fantasia', ninja: 'fantasia', vestido: 'fantasia', 'vestido-floral': 'fantasia', danca: 'fantasia', pijama: 'pijama', 'fantasia-dino': 'pijama', 'fantasia-unicornio': 'pijama', 'fantasia-tigre': 'pijama', 'fantasia-gatinha': 'pijama', 'fantasia-coelhinha': 'pijama' };
  const OLD_PRICE = { esportivo: 8, basquete: 8, cozinheiro: 12, medico: 12, medica: 12, chef: 12, cientista: 12, 'super-heroi': 15, princesa: 15, ninja: 15, vestido: 6, 'vestido-floral': 6, danca: 6, pijama: 5 };
  function migrateOld(id) {
    const m = /^(teo|bia|caio|jessye|lia)-(.+)$/.exec(id);
    if (!m || !OLD_TO_NEW[m[2]]) return null;
    return { id: `${CHAR_OF_KID[m[1]]}-${OLD_TO_NEW[m[2]]}`, price: OLD_PRICE[m[2]] || 0 };
  }

  const src = it => `${it.file}?v=${VERSION}`;
  const medalName = id => { const m = Content.MEDALS.find(x => x.id === id); return m ? m.name : id; };
  /** o que fazer para ganhar a medalha, em minúscula para entrar no meio da frase */
  const HOW = { primeira: 'conclua a primeira atividade', emocoes: 'faça 3 atividades de emoções', social: 'faça 3 atividades do dia a dia', comunica: 'faça 3 atividades de comunicação', historias: 'resolva 3 histórias', explorador: 'visite 4 lugares diferentes', persistente: 'tente de novo 10 vezes', todos: 'jogue os 5 módulos', estrelas20: 'junte 20 estrelas', novos3: 'experimente 3 módulos novos' };
  const medalHow = id => (HOW[id] ? `: ${HOW[id]}` : '');

  /* ---------- faixa, carteira e guarda-roupa ---------- */
  const ageOf = p => (p ? (p.visualAge || p.age || 6) : 6);
  const bandOf = p => { const a = ageOf(p); return a <= 3 ? 'a' : a <= 6 ? 'b' : a <= 11 ? 'c' : 'd'; };
  /** personagem da personalização: segue o personagem escolhido no jogo */
  const charOf = p => (p && p.avatar && CHAR_OF_KID[p.avatar.kid]) || null;
  const kidOf = charOf;
  const hasLib = p => { const c = charOf(p); return !!c && isNew(c, bandOf(p)); };
  /** onde fica o visual equipado: separado por coleção (infantil e adolescente) */
  const slotOf = (p, c) => (bandOf(p) === 'd' ? `teen:${c}` : c);
  const balance = p => Math.max(0, (p.stars || 0) - (p.starsSpent || 0));
  function ensure(p) {
    if (!p) return p;
    p.closet = p.closet || { owned: [], equipped: {} };
    const cl = p.closet;
    cl.owned = cl.owned || []; cl.equipped = cl.equipped || {};
    p.starsSpent = p.starsSpent || 0;
    if ((cl.v || 1) < 2) {
      /* Roupas antigas viram a roupa equivalente do mesmo personagem. Se duas roupas antigas
         viram a mesma, as estrelas pagas pela repetida voltam para a carteira. */
      const owned = []; let refund = 0;
      cl.legacy = cl.owned.slice();
      cl.owned.forEach(id => {
        const m = migrateOld(id);
        const nid = m ? m.id : id;
        if (owned.includes(nid)) refund += m ? m.price : 0; else owned.push(nid);
      });
      const eq = {};
      Object.entries(cl.equipped).forEach(([k, id]) => { const m = migrateOld(id); if (m && CHAR_OF_KID[k]) eq[CHAR_OF_KID[k]] = m.id; else if (CHARS[k]) eq[k] = id; });
      cl.owned = owned.filter(id => ITEMS.some(it => it.id === id)); cl.equipped = eq;
      if (refund) { p.starsSpent = Math.max(0, p.starsSpent - refund); cl.refunded = (cl.refunded || 0) + refund; }
      cl.v = 2;
    }
    if (cl.v < 3) {
      /* Lia (v3): visuais que saíram viram os novos, com o mesmo preço ou desbloqueio */
      const MAP3 = { 'melissa-inverno': 'melissa-skate', 'melissa-explorador': 'melissa-musica', 'teen-melissa-streetwear': 'teen-melissa-skate', 'teen-melissa-inverno': 'teen-melissa-pijama', 'teen-melissa-explorador': 'teen-melissa-musica' };
      cl.owned = [...new Set(cl.owned.map(id => MAP3[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP3[cl.equipped[k]]) cl.equipped[k] = MAP3[cl.equipped[k]]; });
      cl.v = 3;
    }
    if (cl.v < 4) {
      /* Bia (v4): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP4 = { 'livia-inverno': 'livia-skate', 'livia-explorador': 'livia-musica', 'livia-pijama': 'livia-gamer', 'teen-livia-streetwear': 'teen-livia-gamer', 'teen-livia-inverno': 'teen-livia-pijama', 'teen-livia-explorador': 'teen-livia-musica' };
      cl.owned = [...new Set(cl.owned.map(id => MAP4[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP4[cl.equipped[k]]) cl.equipped[k] = MAP4[cl.equipped[k]]; });
      cl.v = 4;
    }
    if (cl.v < 5) {
      /* Téo adolescente (v5): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP5 = { 'teen-lucas-casual': 'teen-lucas-gamer', 'teen-lucas-streetwear': 'teen-lucas-skate', 'teen-lucas-inverno': 'teen-lucas-pijama', 'teen-lucas-escolar': 'teen-lucas-musica', 'teen-lucas-explorador': 'teen-lucas-detetive' };
      cl.owned = [...new Set(cl.owned.map(id => MAP5[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP5[cl.equipped[k]]) cl.equipped[k] = MAP5[cl.equipped[k]]; });
      cl.v = 5;
    }
    if (cl.v < 6) {
      /* Téo criança (v6): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP6 = { 'lucas-casual': 'lucas-gamer', 'lucas-inverno': 'lucas-piloto', 'lucas-escolar': 'lucas-musica', 'lucas-explorador': 'lucas-detetive' };
      cl.owned = [...new Set(cl.owned.map(id => MAP6[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP6[cl.equipped[k]]) cl.equipped[k] = MAP6[cl.equipped[k]]; });
      cl.v = 6;
    }
    if (cl.v < 7) {
      /* Lucas adolescente (v7): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP7 = { 'teen-caio-casual': 'teen-caio-gamer', 'teen-caio-streetwear': 'teen-caio-skate', 'teen-caio-inverno': 'teen-caio-pijama', 'teen-caio-escolar': 'teen-caio-musica', 'teen-caio-explorador': 'teen-caio-detetive', 'teen-caio-fantasia': 'teen-caio-piloto' };
      cl.owned = [...new Set(cl.owned.map(id => MAP7[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP7[cl.equipped[k]]) cl.equipped[k] = MAP7[cl.equipped[k]]; });
      cl.v = 7;
    }
    if (cl.v < 8) {
      /* Lucas criança (v8): visuais que saíram viram os novos, sem perder o que foi comprado */
      const MAP8 = { 'caio-casual': 'caio-gamer', 'caio-inverno': 'caio-skate', 'caio-escolar': 'caio-musica', 'caio-explorador': 'caio-detetive', 'caio-fantasia': 'caio-piloto' };
      cl.owned = [...new Set(cl.owned.map(id => MAP8[id] || id))];
      Object.keys(cl.equipped).forEach(k => { if (MAP8[cl.equipped[k]]) cl.equipped[k] = MAP8[cl.equipped[k]]; });
      cl.v = 8;
    }
    ITEMS.filter(it => !it.unlock).forEach(it => { if (!cl.owned.includes(it.id)) cl.owned.push(it.id); });   // casual é grátis
    return p;
  }
  const owns = (p, id) => ensure(p).closet.owned.includes(id);
  const itemsFor = (p, char) => (isNew(char, bandOf(p)) ? ITEMS.filter(it => it.char === char && it.ages.includes(bandOf(p))) : []);
  function status(p, it, stats) {
    if (owns(p, it.id)) return { owned: true };
    const u = it.unlock || {};
    if (u.price != null) return { buy: true, price: u.price, can: balance(p) >= u.price, label: `${u.price} estrelas` };
    if (u.medal) return (p.medals || []).includes(u.medal) ? { free: true, label: `Liberado pela medalha "${medalName(u.medal)}"` } : { locked: true, label: `Ganhe a medalha "${medalName(u.medal)}"${medalHow(u.medal)}` };
    if (u.special) return (p.medals || []).includes(u.special) ? { free: true, label: `Conquista especial "${medalName(u.special)}"` } : { locked: true, label: `Ganhe a medalha "${medalName(u.special)}"${medalHow(u.special)}` };
    if (u.activities) return stats.rounds >= u.activities ? { free: true, label: `Liberado por ${u.activities} atividades` } : { locked: true, label: `Conclua ${u.activities} atividades (já fez ${Math.min(stats.rounds, u.activities)} de ${u.activities})` };
    return { free: true, label: '' };
  }
  /** visual equipado do personagem atual (só se for da faixa do jogador) */
  function equipped(p, charArg) {
    if (!p) return null;
    ensure(p);
    const c = charArg || charOf(p); if (!c || !isNew(c, bandOf(p))) return null;
    const it = ITEMS.find(x => x.id === p.closet.equipped[slotOf(p, c)]);
    return it && it.ages.includes(bandOf(p)) && owns(p, it.id) ? it : null;
  }
  const equippedSrc = p => { const it = equipped(p); return it ? src(it) : null; };
  /** visual que aparece agora: a roupa equipada ou o visual original do personagem */
  const current = p => (hasLib(p) ? (equipped(p) || ORIGINAL(charOf(p), bandOf(p))) : null);

  /* ---------- peças visuais reutilizáveis ---------- */
  /** corpo inteiro do visual (roupa ou original) */
  function figure(p, it, opts = {}) {
    const show = it || current(p);
    if (show) return `<div class="wr-fig body ${opts.cls || ''}"><img src="${src(show)}" alt="${e(opts.label || show.name)}" draggable="false"></div>`;
    const kid = p && p.avatar && p.avatar.kid;
    if (kid && Char3D.KIDS.includes(kid)) return `<div class="wr-fig portrait ${opts.cls || ''}"><img src="${Char3D.src(kid, 'alegria', p.visualAge || p.age)}" alt="${e(opts.label || 'Visual original')}"></div>`;
    return `<div class="wr-fig portrait ${opts.cls || ''}">${Avatar.render(p.avatar)}</div>`;
  }
  /** corpo inteiro para telas que antes mostravam o mascote (ou null na faixa sem biblioteca) */
  const look = (p, opts = {}) => (current(p) ? figure(p, null, opts) : null);
  /** rosto recortado de uma imagem da biblioteca */
  function face(it, title) {
    const [cx, ty] = FACE[it.id] || [200, 50];
    const S = 210;
    return `<span class="kid-thumb outfit-face" role="img" aria-label="${e(title || 'Personagem')}"><img src="${src(it)}" alt="" draggable="false" style="width:${(400 / S * 100).toFixed(1)}%;left:${(-(cx - S / 2) / S * 100).toFixed(1)}%;top:${(-(ty - 6) / S * 100).toFixed(1)}%"></span>`;
  }
  /** retrato do personagem no modelo novo (expressão alegre, criança ou adolescente) */
  const portrait = (kid, age, title) => `<span class="kid-thumb" role="img" aria-label="${e(title || 'Personagem')}"><img src="${Char3D.src(kid, 'alegria', age)}" alt="" draggable="false"></span>`;
  /** foto de perfil: rosto do visual atual; na faixa sem biblioteca, a foto de sempre */
  function photo(p, opt = {}) {
    const it = current(p);
    if (it && isNew(it.char, bandOf(p))) return face(it, opt.title);
    const kid = p && p.avatar && p.avatar.kid;
    if (kid && Char3D.KIDS.includes(kid)) return portrait(kid, p.visualAge || p.age, opt.title);
    return Avatar.render(p.avatar, Object.assign({ age: p.visualAge || p.age }, opt));
  }

  /* ======================= TELA ======================= */
  async function screen(root, params = {}) {
    const p = ensure(App.profile);
    const cur = App.stack[App.stack.length - 1];
    const stats = await Engine.statsFor(p);
    if (App.stack[App.stack.length - 1] !== cur) return;
    const band = bandOf(p);
    let cat = 'todos', trying = null;
    const save = async msg => { try { await DB.profiles.save(p); } catch (err) { console.error(err); U.toast('Não foi possível salvar.', 'err'); return false; } App.updateTopbar(); if (msg) U.toast(msg, 'ok'); return true; };

    const draw = () => {
      const kid = kidOf(p);
      const list = kid ? itemsFor(p, kid) : [];
      const eq = equipped(p);
      const tIt = trying && ITEMS.find(x => x.id === trying);
      const show = tIt || eq;
      const cats = ['todos', 'inventario'].concat([...new Set(list.map(it => it.cat))]);
      const visible = list.filter(it => cat === 'todos' || (cat === 'inventario' ? owns(p, it.id) : it.cat === cat));
      root.innerHTML = `<section class="screen hub wardrobe">
        <div class="page-head" style="--at:#ebe4fc"><span class="ph-art"><img src="assets/ui/trophy.webp" alt=""></span><div><h2 class="screen-title">Loja das Conquistas</h2><p class="screen-sub">${band === 'd' ? 'Coleção adolescente' : 'Coleção infantil'} · ${e(BANDS[band])}. Experimente, compre com estrelas e escolha seu visual.</p></div></div>
        <div class="wr-top">
          <div class="wr-preview card">${figure(p, show)}
            <div class="wr-trying">${tIt ? `<b>Experimentando:</b> ${e(tIt.name)}` : `<b>Visual atual:</b> ${e(eq ? eq.name : 'Original')}`}</div>
            <div class="wr-actions" id="acts"></div>
          </div>
          <div class="wr-side">
            <div class="wr-wallet card"><img src="assets/ui/star.webp?v=2" alt=""><div><b>${balance(p)}</b><span>estrelas para usar</span></div><span class="wr-total">${p.stars || 0} ganhas no total</span></div>
            <div class="card wr-chars"><b>Personagem</b><div class="wr-kids">${Object.keys(CHARS).map(c => `<button class="wr-kid ${c === kid ? 'on' : ''}" data-k="${c}" aria-pressed="${c === kid}" aria-label="${e(CHARS[c].name)}">${portrait(CHARS[c].kid, p.visualAge || p.age, CHARS[c].name)}<span>${e(CHARS[c].name)}</span></button>`).join('')}</div></div>
          </div>
        </div>
        ${list.length ? `<div class="chips wr-cats" role="tablist">${cats.map(c => `<button class="chip-btn ${c === cat ? 'active' : ''}" data-c="${c}">${c === 'todos' ? 'Todos' : c === 'inventario' ? 'Meu inventário' : e(catLabel(c))}</button>`).join('')}</div>
        <div class="wr-grid">${visible.map(it => itemCard(it, status(p, it, stats), eq)).join('') || '<p class="muted">Nada por aqui ainda.</p>'}</div>`
        : `<div class="card note-soon"><h3>Coleção em produção</h3><p>${kid ? `As roupas de corpo inteiro para ${e(BANDS[band])} ainda estão sendo produzidas. Enquanto isso, seu personagem aparece com o visual original e você continua juntando estrelas.` : 'Escolha um dos personagens acima para ver as roupas.'}</p></div>`}
        <p class="small muted" style="margin-top:14px">Itens comprados ficam no inventário e nunca são cobrados de novo.</p>
      </section>`;
      U.$('#acts', root).innerHTML = actions(tIt, eq);
      bind();
    };
    function itemCard(it, st, eq) {
      const on = eq && eq.id === it.id;
      const tag = on ? 'Equipado' : st.owned ? (it.unlock ? 'No inventário' : 'Grátis') : st.buy ? `${st.price} estrelas` : st.free ? 'Liberado' : 'Bloqueado';
      const tagHtml = !on && !st.owned && st.buy ? `<img class="star-ic" src="assets/ui/star.webp?v=2" alt=""> ${st.price}` : e(tag);
      return `<button class="wr-item ${on ? 'equipped' : ''} ${st.locked ? 'locked' : ''}" data-i="${it.id}" aria-label="${e(it.name)}. ${e(tag)}">
        <div class="wr-thumb"><img src="${src(it)}" alt="" loading="lazy"></div><b>${e(it.name)}</b><span class="wr-cat">${e(it.catName)}</span>
        <span class="wr-tag ${st.owned || on ? 'own' : st.locked ? 'lock' : ''}">${tagHtml}</span>${st.locked ? `<span class="wr-how">${e(st.label)}</span>` : ''}</button>`;
    }
    function actions(tIt, eq) {
      if (!tIt) return eq ? `<button class="btn secondary" id="orig">Voltar ao visual original</button>` : '<p class="small muted">Toque em uma roupa para experimentar.</p>';
      const st = status(p, tIt, stats);
      const back = '<button class="btn secondary" id="back">Desfazer prova</button>';
      if (st.owned) return `<button class="btn success" id="equip">Equipar e salvar</button>${back}`;
      if (st.buy) return `<button class="btn accent" id="buy" ${st.can ? '' : 'disabled'}>Comprar por ${st.price} <img class="star-ic" src="assets/ui/star.webp?v=2" alt=""></button>${back}${st.can ? '' : `<p class="small muted">Faltam ${st.price - balance(p)} estrelas. Continue jogando!</p>`}`;
      if (st.free) return `<button class="btn success" id="claim">Pegar e equipar</button>${back}<p class="small muted">${e(st.label)}</p>`;
      return `${back}<p class="small muted">${e(st.label)}</p>`;
    }
    function bind() {
      const kid = kidOf(p);
      U.$$('.wr-cats .chip-btn', root).forEach(b => b.onclick = () => { cat = b.dataset.c; Audio.sfx('tap'); draw(); });
      U.$$('.wr-kid', root).forEach(b => b.onclick = async () => { p.avatar.kid = CHARS[b.dataset.k].kid; trying = null; Audio.sfx('select'); await save(); draw(); });
      U.$$('.wr-item', root).forEach(b => b.onclick = () => {
        const it = ITEMS.find(x => x.id === b.dataset.i); const eq = equipped(p);
        trying = eq && eq.id === it.id ? null : it.id; Audio.sfx('tap');
        Audio.speak(trying ? `Experimentando: ${it.name}.` : `${it.name}. Este é o seu visual.`);
        draw(); U.$('.wr-preview', root).scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      const it = trying && ITEMS.find(x => x.id === trying);
      const b = id => U.$('#' + id, root);
      if (b('back')) b('back').onclick = () => { trying = null; draw(); };
      if (b('orig')) b('orig').onclick = async () => { delete p.closet.equipped[slotOf(p, kid)]; Audio.sfx('select'); await save('Visual original de volta. Suas roupas continuam no inventário.'); draw(); };
      if (b('equip')) b('equip').onclick = async () => { p.closet.equipped[slotOf(p, it.char)] = it.id; trying = null; Audio.sfx('select'); await save('Aparência salva!'); draw(); };
      if (b('claim')) b('claim').onclick = async () => {
        if (!status(p, it, stats).free) return;
        if (!owns(p, it.id)) p.closet.owned.push(it.id);
        p.closet.equipped[slotOf(p, it.char)] = it.id; trying = null;
        Audio.sfx('unlock'); await save(`${it.name} é seu!`); draw();
      };
      if (b('buy')) b('buy').onclick = async () => {
        const st = status(p, it, stats);
        if (st.owned) { U.toast('Você já tem este item.'); return; }
        if (!st.buy || !st.can) return;
        const ok = await U.modal({ title: 'Comprar item', body: `<p>Comprar <b>${e(it.name)}</b> por <b>${st.price} estrelas</b>?</p><p class="small muted">Você tem ${balance(p)} estrelas para usar. Depois da compra, ficarão ${balance(p) - st.price}.</p>`, buttons: [{ label: 'Agora não', value: false, cls: 'secondary' }, { label: 'Comprar', value: true, cls: 'accent' }] });
        if (!ok || owns(p, it.id) || balance(p) < st.price) return;   // protege contra toque duplo e saldo negativo
        p.starsSpent = (p.starsSpent || 0) + st.price;
        p.closet.owned.push(it.id); p.closet.equipped[slotOf(p, it.char)] = it.id; trying = null;
        Engine.logEvent(p.id, { module: 0, activityId: 'loja', questionId: it.id, skill: 'Loja das Conquistas', type: 'shop', choice: `${it.name} (${st.price} estrelas)` });
        Audio.sfx('reward'); await save(`Comprado! ${it.name} já está equipado.`); draw();
      };
    }
    draw();
    Narrator.say([`Loja das conquistas. Você tem ${balance(p)} estrelas para usar.`]);
  }

  return { screen, ITEMS, CATS, TEEN_CATS, CHARS, BANDS, PENDING, slotOf, bandOf, balance, ensure, equipped, equippedSrc, current, look, figure, photo, face, itemsFor, status, charOf, hasLib };
})();
