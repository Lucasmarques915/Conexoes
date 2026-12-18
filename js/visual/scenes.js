/* =========================================================
   scenes.js — BIBLIOTECA DE CENÁRIOS 3D
   Cada cenário fica em assets/scenarios/<pasta>/<pasta>.webp
   (1672 × 941, 16:9) e <pasta>-960.webp (versão leve).
   Scenes.pick() escolhe o cenário de cada atividade, história
   ou situação pelo CONTEXTO (lugar informado + o que a frase
   descreve). Quando nenhum cenário combina, o jogo continua
   usando o desenho neutro de sempre — nunca um cenário errado.

   ATIVIDADES NOVAS podem informar diretamente:
     { setting: 'classroom', place: 'escola', prompt: '…',
       char: 'teo', chars: ['bia'], options: [...], ... }
   NOVOS CENÁRIOS: Scenes.register({ id, name, folder, ready: true, ... })
   ========================================================= */
'use strict';

const Scenes = (() => {
  const DIR = 'assets/scenarios/';
  const V = 10;  // 10: quarto (bedroom) também com o novo quarto gamer (dez/2026)
  /* id: pasta · name · ready (imagem oficial disponível) · focus (ponto da imagem que fica visível em telas estreitas) */
  const LIB = {
    classroom: { name: 'Escola e sala de aula', ready: true, focus: '50% 60%' },
    home: { name: 'Casa e ambiente familiar', ready: true, focus: '45% 60%' },
    playground: { name: 'Parquinho e recreação', ready: true, focus: '50% 60%' },
    supermarket: { name: 'Supermercado e lojas', ready: true, focus: '40% 55%' },
    street: { name: 'Rua e trânsito', ready: true, focus: '55% 55%' },
    park: { name: 'Parque e natureza', ready: true, focus: '50% 55%' },
    restaurant: { name: 'Restaurante e lanchonete', ready: true, focus: '55% 55%' },
    clinic: { name: 'Consultório e saúde', ready: true, focus: '40% 55%' },
    'public-transport': { name: 'Transporte público', ready: true, focus: '45% 55%' },
    sports: { name: 'Esportes e atividades coletivas', ready: true, focus: '55% 55%' },
    party: { name: 'Festa de aniversário', ready: true, focus: '55% 60%' },
    bedroom: { name: 'Quarto', ready: true, focus: '45% 60%' },
    workplace: { name: 'Trabalho e estágio', ready: true, focus: '50% 60%' },
    'digital-world': { name: 'Ambiente digital e internet', ready: true, focus: '40% 50%' },
    'emotional-regulation': { name: 'Espaço de regulação emocional', ready: true, focus: '50% 55%' }
  };

  /* Lugares que o jogo já usa → cenário */
  const PLACE = { casa: 'home', escola: 'classroom', parque: 'playground', supermercado: 'supermarket', restaurante: 'restaurant', consultorio: 'clinic', transporte: 'public-transport', festa: 'party' };
  // 'estudio' é o fundo padrão: entrevista e trabalho são reconhecidos pelo texto (cenário 'workplace')

  /* Palavras inteiras, inclusive com acento (ônibus, amanhã) */
  const W = (...words) => new RegExp(`(?<![\\p{L}\\d])(?:${words.join('|')})(?![\\p{L}\\d])`, 'iu');
  /* Contexto forte: quando a situação descreve claramente outro ambiente, ele vence o lugar informado */
  const STRONG = [
    ['street', W('atravess\\p{L}*', 'sem[aá]foro', 'sinal de pedestre', 'faixa de pedestre', 'cal[cç]ada', 'tr[aâ]nsito', 'na rua', 'a rua')],
    ['digital-world', W('internet', 'online', 'link', 'senha', 'redes? sociais', 'grupo de mensagens', 'grupo da turma', 'mensage(?:m|ns)', 'pix', 'minhas fotos', 'endere[cç]o e fotos', 'tablet', 'celular', 'computador', 'cyberbullying')],
    ['public-transport', W('[oô]nibus', 'metr[oô]', 'ponto de [oô]nibus', 'assento preferencial', 'transporte p[uú]blico', 'em qual ponto descer')],
    ['playground', W('escorregador', 'balan[cç]o', 'gira-gira', 'amarelinha', 'parquinho', 'castelo de areia')],
    ['park', W('piquenique', 'lago', 'trilha', 'patos', 'ciclovia', 'no parque')],
    ['clinic', W('m[eé]dic[oa]s?', 'consulta', 'dentista', 'vacina', 'estetosc[oó]pio', 'ambul[aâ]ncia', 'emerg[eê]ncia m[eé]dica', 'dod[oó]i', 'joelho est[aá] doendo', 'se machucou')],
    ['restaurant', W('restaurante', 'lanchonete', 'gar[cç]om', 'card[aá]pio', 'lanche de R\\$', 'lanche custa')],
    ['supermarket', W('supermercado', 'mercado', 'fila do caixa', 'corredor', 'comprar leite', 'frutas que vamos comprar', 'dinheiro contado')],
    ['workplace', W('est[aá]gio', 'entrevista', 'emprego', 'chefe', 'escrit[oó]rio', 'colegas? de trabalho', 'no trabalho(?! em grupo)', 'ambiente de trabalho', 'supervisor[a]?', 'expediente', 'curr[ií]culo')],
    ['bedroom', W('quarto', 'hora de dormir', 'na cama', 'dormir', 'acordar', 'pijama', 'pesadelo')],
    ['sports', W('jogando bola', 'jogar bola', 'futebol', 'basquete', 'v[oô]lei', 'corrida', 'treino d[eo]', 'quadra', 'campeonato')]
  ];
  /* Contexto de autorregulação (pausa, barulho, conforto sensorial) */
  const CALM = W('pausa', 'barulh\\p{L}*', 'respir\\p{L}*', 'se acalmar', 'confort[aá]vel', '[aà] vontade', 'macia', '[aá]spera', 'lisa');
  /* Contexto fraco: só decide quando nenhum lugar foi informado */
  const WEAK = [
    ['home', W('chegou da escola', 'antes da escola', 'em casa', 'depois do caf[eé]', 'caf[eé] da manh[aã]', 'banho', 'escovar', 'arrumar o quarto', 'sandu[ií]che', 'se vestir', 'vaso', 'pote de biscoitos', 'ao telefone', 'roupa preferida', 'jantar', 'prova amanh[aã]', 'arrumar o quarto')],
    ['classroom', W('professora?', 'aula', 'colegas?', 'turma', 'recreio', 'escola', 'caderno', 'l[aá]pis', 'trabalho em grupo', 'matem[aá]tica')]
  ];

  const bandOfAge = a => (a <= 3 ? 'a' : a <= 6 ? 'b' : a <= 11 ? 'c' : 'd');
  const curBand = () => { const p = typeof App !== 'undefined' ? App.profile : null; return bandOfAge(p ? (p.visualAge || p.age || 6) : 6); };
  const ok = id => (id && LIB[id] && LIB[id].ready ? id : null);

  /** Escolhe o cenário. ctx: { setting, place, text, band } → id do cenário ou null (desenho neutro) */
  function pick(ctx = {}) {
    const band = ctx.band || curBand();
    if (ctx.setting) return ok(ctx.setting);
    const text = String(ctx.text || '').replace(/\{([^{}|]*)\|[^{}|]*\}/g, '$1');
    for (const [id, rx] of STRONG) if (rx.test(text)) return ok(id);
    if (ctx.place && PLACE[ctx.place]) return ok(ctx.place === 'parque' && band === 'd' ? 'park' : PLACE[ctx.place]);
    if (ctx.place && !PLACE[ctx.place] && ctx.place !== 'estudio') return null;   // festa e outros lugares com desenho próprio
    if (CALM.test(text)) return ok('emotional-regulation');
    for (const [id, rx] of WEAK) if (rx.test(text)) return ok(id);
    return null;
  }

  const file = (id, small) => `${DIR}${id}/${id}${small ? '-960' : ''}.webp?v=${V}`;
  /** Imagem do cenário (ocupa todo o quadro, sem distorcer) */
  function img(id, opts = {}) {
    const s = LIB[id]; if (!s || !s.ready) return '';
    const band = opts.band || curBand();
    return `<img class="scenery scene-photo sc-${band}" src="${file(id, true)}" srcset="${file(id, true)} 960w, ${file(id)} 1672w" sizes="(min-width: 1000px) 640px, 100vw" alt="" decoding="async" draggable="false" style="object-position:${s.focus}" data-scene="${id}">`;
  }
  /** Cadastra um cenário novo sem mexer nas telas */
  function register(def) { LIB[def.id] = Object.assign({ name: def.id, ready: true, focus: '50% 55%' }, def); if (def.place) PLACE[def.place] = def.id; return LIB[def.id]; }

  return { LIB, PLACE, pick, img, file, register, bandOfAge, list: () => Object.entries(LIB).map(([id, s]) => Object.assign({ id }, s)) };
})();
