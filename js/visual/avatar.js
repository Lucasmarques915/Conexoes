/* =========================================================
   avatar.js — personagens em SVG (avatar do jogador e
   personagens das atividades) com expressões faciais.
   ========================================================= */
'use strict';

const Avatar = (() => {
  /* ---------- Catálogo de opções ---------- */
  const SKIN = [
    { id: 's1', label: 'Tom 1', value: '#fde0c8' }, { id: 's2', label: 'Tom 2', value: '#f1c39f' },
    { id: 's3', label: 'Tom 3', value: '#d9a07a' }, { id: 's4', label: 'Tom 4', value: '#b97a52' },
    { id: 's5', label: 'Tom 5', value: '#8d5634' }, { id: 's6', label: 'Tom 6', value: '#5e3820' }
  ];
  const HAIR_STYLE = [
    { id: 'curto', label: 'Curto' }, { id: 'longo', label: 'Longo' }, { id: 'cacheado', label: 'Cacheado' },
    { id: 'crespo', label: 'Crespo volumoso' }, { id: 'coque', label: 'Coque' }, { id: 'rabo', label: 'Rabo de cavalo' },
    { id: 'trancas', label: 'Tranças' }, { id: 'raspado', label: 'Raspado' }
  ];
  const HAIR_COLOR = [
    { id: 'preto', label: 'Preto', value: '#2a221d' }, { id: 'castanho-esc', label: 'Castanho escuro', value: '#4b3021' },
    { id: 'castanho', label: 'Castanho', value: '#7a4a2a' }, { id: 'loiro', label: 'Loiro', value: '#e2b65c' },
    { id: 'ruivo', label: 'Ruivo', value: '#c4572c' }, { id: 'grisalho', label: 'Grisalho', value: '#a9a9a9' },
    { id: 'azul', label: 'Azul', value: '#4b7bd6', unlockAt: 4 }, { id: 'roxo', label: 'Roxo', value: '#8b5cc4', unlockAt: 8 }
  ];
  const EYES = [{ id: 'redondo', label: 'Redondos' }, { id: 'amendoado', label: 'Amendoados' }, { id: 'grande', label: 'Grandes' }];
  const EYE_COLOR = [
    { id: 'castanho', label: 'Castanhos', value: '#6b4226' }, { id: 'preto', label: 'Pretos', value: '#2b2018' },
    { id: 'verde', label: 'Verdes', value: '#4f8a4b' }, { id: 'azul', label: 'Azuis', value: '#4b86c9' }, { id: 'mel', label: 'Mel', value: '#b07d2b' }
  ];
  const CLOTHES = [
    { id: 'camiseta', label: 'Camiseta' }, { id: 'moletom', label: 'Moletom' }, { id: 'listrada', label: 'Listrada' },
    { id: 'vestido', label: 'Vestido' }, { id: 'jaqueta', label: 'Jaqueta', unlockAt: 6 }
  ];
  const CLOTHES_COLOR = [
    { id: 'azul', label: 'Azul', value: '#5b7cfa' }, { id: 'verde', label: 'Verde', value: '#3fa57a' },
    { id: 'amarelo', label: 'Amarelo', value: '#f2b84b' }, { id: 'coral', label: 'Coral', value: '#ef7f6a' },
    { id: 'lilas', label: 'Lilás', value: '#a07ad9' }, { id: 'cinza', label: 'Cinza', value: '#7d8799' }, { id: 'marinho', label: 'Marinho', value: '#2f3e6b' }
  ];
  const ACCESSORY = [
    { id: 'nenhum', label: 'Nenhum' }, { id: 'oculos', label: 'Óculos' }, { id: 'fones', label: 'Fones' },
    { id: 'bone', label: 'Boné' }, { id: 'laco', label: 'Laço' }, { id: 'tiara', label: 'Tiara' },
    { id: 'cachecol', label: 'Cachecol', unlockAt: 3 }, { id: 'coroa', label: 'Coroa', unlockAt: 5 }, { id: 'estrela', label: 'Presilha estrela', unlockAt: 10 }
  ];
  const EXPRESSIONS = [
    { id: 'alegria', label: 'Alegria' }, { id: 'calma', label: 'Calma' }, { id: 'surpresa', label: 'Surpresa' },
    { id: 'neutro', label: 'Neutro' }, { id: 'tristeza', label: 'Tristeza' }, { id: 'medo', label: 'Medo' },
    { id: 'raiva', label: 'Raiva' }, { id: 'frustracao', label: 'Frustração' }
  ];

  const CATEGORIES = [
    { key: 'skin', label: 'Pele', items: SKIN, kind: 'color' },
    { key: 'hairStyle', label: 'Cabelo', items: HAIR_STYLE, kind: 'preview' },
    { key: 'hairColor', label: 'Cor do cabelo', items: HAIR_COLOR, kind: 'color' },
    { key: 'eyes', label: 'Olhos', items: EYES, kind: 'preview' },
    { key: 'eyeColor', label: 'Cor dos olhos', items: EYE_COLOR, kind: 'color' },
    { key: 'clothes', label: 'Roupa', items: CLOTHES, kind: 'preview' },
    { key: 'clothesColor', label: 'Cor da roupa', items: CLOTHES_COLOR, kind: 'color' },
    { key: 'accessory', label: 'Acessórios', items: ACCESSORY, kind: 'preview' },
    { key: 'expression', label: 'Expressão', items: EXPRESSIONS, kind: 'preview' }
  ];

  const DEFAULT = { skin: 's2', hairStyle: 'curto', hairColor: 'castanho-esc', eyes: 'redondo', eyeColor: 'castanho', clothes: 'camiseta', clothesColor: 'azul', accessory: 'nenhum', expression: 'alegria', photo: 'desenho' };

  /** Personagens das atividades (diversos, sem estereótipos). */
  const NPC = {
    lia: { skin: 's5', hairStyle: 'crespo', hairColor: 'preto', eyes: 'grande', eyeColor: 'castanho', clothes: 'camiseta', clothesColor: 'amarelo', accessory: 'nenhum' },
    teo: { skin: 's2', hairStyle: 'curto', hairColor: 'loiro', eyes: 'redondo', eyeColor: 'azul', clothes: 'moletom', clothesColor: 'verde', accessory: 'nenhum' },
    jessye: { skin: 's3', hairStyle: 'rabo', hairColor: 'castanho', eyes: 'amendoado', eyeColor: 'mel', clothes: 'listrada', clothesColor: 'coral', accessory: 'nenhum' },
    davi: { skin: 's4', hairStyle: 'cacheado', hairColor: 'castanho-esc', eyes: 'redondo', eyeColor: 'preto', clothes: 'camiseta', clothesColor: 'azul', accessory: 'oculos' },
    duda: { skin: 's1', hairStyle: 'longo', hairColor: 'preto', eyes: 'amendoado', eyeColor: 'castanho', clothes: 'vestido', clothesColor: 'lilas', accessory: 'nenhum' },
    caio: { skin: 's6', hairStyle: 'raspado', hairColor: 'preto', eyes: 'grande', eyeColor: 'castanho', clothes: 'moletom', clothesColor: 'cinza', accessory: 'fones' },
    bia: { skin: 's2', hairStyle: 'trancas', hairColor: 'ruivo', eyes: 'redondo', eyeColor: 'verde', clothes: 'camiseta', clothesColor: 'verde', accessory: 'laco' },
    adulto: { skin: 's3', hairStyle: 'coque', hairColor: 'grisalho', eyes: 'amendoado', eyeColor: 'castanho', clothes: 'jaqueta', clothesColor: 'marinho', accessory: 'oculos' }
  };
  const NPC_NAMES = { guia: 'Téo', lia: 'Lia', teo: 'Téo', jessye: 'Jessye', davi: 'Davi', duda: 'Duda', caio: 'Lucas', bia: 'Bia', adulto: 'Professora Ana' };

  const val = (list, id, fallbackIdx = 0) => (list.find(x => x.id === id) || list[fallbackIdx]).value;
  let uid = 0;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }

  /* ---------- Partes do desenho ---------- */
  function hairBack(style, c) {
    switch (style) {
      case 'longo': return `<path d="M44 92 Q40 36 100 34 Q160 36 156 92 L162 168 Q100 180 38 168Z" fill="${c}"/>`;
      case 'crespo': return `<circle cx="100" cy="80" r="70" fill="${c}"/>`;
      case 'cacheado': return [[50, 110], [150, 110], [46, 130], [154, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14" fill="${c}"/>`).join('');
      case 'coque': return `<circle cx="100" cy="32" r="20" fill="${c}"/>`;
      case 'rabo': return `<path d="M140 60 Q178 70 170 130 Q166 150 156 158 Q160 120 146 90Z" fill="${c}"/>`;
      case 'trancas': return `<path d="M50 96 Q40 130 46 168 L58 168 Q56 130 62 100Z M150 96 Q160 130 154 168 L142 168 Q144 130 138 100Z" fill="${c}"/>
        <circle cx="52" cy="170" r="6" fill="#ef7f6a"/><circle cx="148" cy="170" r="6" fill="#ef7f6a"/>`;
      default: return '';
    }
  }
  function hairFront(style, c) {
    const cap = `<path d="M47 94 Q44 38 100 37 Q156 38 153 94 Q146 64 112 58 Q118 66 116 70 Q96 58 70 64 Q54 72 47 94Z" fill="${c}"/>`;
    switch (style) {
      case 'raspado': return `<path d="M50 86 Q50 44 100 42 Q150 44 150 86 Q142 60 100 56 Q58 60 50 86Z" fill="${c}" opacity=".85"/>`;
      case 'cacheado': {
        let s = '';
        for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; s += `<circle cx="${100 + Math.cos(a) * 50}" cy="${88 + Math.sin(a) * 48}" r="15" fill="${c}"/>`; }
        return s;
      }
      case 'crespo': return `<path d="M52 84 Q60 54 100 52 Q140 54 148 84 Q130 66 100 66 Q70 66 52 84Z" fill="${c}"/>`;
      case 'longo': return `<path d="M47 100 Q42 38 100 37 Q158 38 153 100 Q148 66 104 60 Q78 76 52 78 Q48 88 47 100Z" fill="${c}"/>`;
      default: return cap;
    }
  }

  function eyes(shape, irisColor, expr) {
    if (expr === 'calma') {
      return `<path d="M71 93 Q80 99 89 93 M111 93 Q120 99 129 93" stroke="#3a2a22" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    }
    let rx = 9, ry = shape === 'amendoado' ? 6.5 : shape === 'grande' ? 10 : 8.5;
    let ir = shape === 'grande' ? 6.5 : 5.5;
    if (expr === 'surpresa' || expr === 'medo') { ry += 2; rx += 1; ir -= 1; }
    if (expr === 'alegria') ry -= 1;
    const one = cx => `<ellipse cx="${cx}" cy="93" rx="${rx}" ry="${ry}" fill="#fff" stroke="#3a2a22" stroke-width="1.5"/>
      <circle cx="${cx}" cy="94" r="${ir}" fill="${irisColor}"/><circle cx="${cx}" cy="94" r="${ir * .5}" fill="#1b1410"/>
      <circle cx="${cx + 2}" cy="91.5" r="1.8" fill="#fff"/>`;
    let s = one(80) + one(120);
    if (expr === 'raiva' || expr === 'frustracao') {
      // pálpebra superior levemente abaixada
      s += `<path d="M70 88 L90 92 L90 84 L70 84Z M130 88 L110 92 L110 84 L130 84Z" fill="var(--lid)"/>`;
    }
    return s;
  }

  function brows(expr, c) {
    const P = {
      neutro: 'M70 77 Q80 73 90 77 M110 77 Q120 73 130 77',
      alegria: 'M70 74 Q80 69 90 74 M110 74 Q120 69 130 74',
      calma: 'M70 78 Q80 75 90 78 M110 78 Q120 75 130 78',
      tristeza: 'M70 79 Q80 76 90 72 M110 72 Q120 76 130 79',
      raiva: 'M70 73 Q80 76 91 81 M109 81 Q120 76 130 73',
      medo: 'M70 74 Q80 70 90 67 M110 67 Q120 70 130 74',
      surpresa: 'M70 70 Q80 62 90 70 M110 70 Q120 62 130 70',
      frustracao: 'M70 75 Q80 77 90 80 M110 80 Q120 77 130 75'
    };
    return `<path d="${P[expr] || P.neutro}" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  }

  function mouth(expr) {
    const st = 'stroke="#7a3b2e" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"';
    switch (expr) {
      case 'alegria': return `<path d="M80 114 Q100 142 120 114 Q100 122 80 114Z" fill="#9c3d36"/><path d="M88 128 Q100 134 112 128 Q100 124 88 128Z" fill="#f28b8b"/>`;
      case 'calma': return `<path d="M88 119 Q100 127 112 119" ${st}/>`;
      case 'tristeza': return `<path d="M85 129 Q100 115 115 129" ${st}/>`;
      case 'raiva': return `<path d="M84 124 Q100 116 116 124 Q100 130 84 124Z" fill="#9c3d36"/><path d="M88 122.5 L112 122.5" stroke="#fff" stroke-width="2.5"/>`;
      case 'medo': return `<path d="M84 125 Q92 117 100 125 Q108 133 116 125" ${st}/>`;
      case 'surpresa': return `<ellipse cx="100" cy="125" rx="8" ry="11" fill="#9c3d36"/>`;
      case 'frustracao': return `<path d="M82 125 L90 120 L98 126 L106 120 L114 126 L119 122" ${st}/>`;
      default: return `<path d="M88 122 L112 122" ${st}/>`;
    }
  }

  function extras(expr) {
    let s = '';
    if (expr === 'alegria' || expr === 'calma') s += `<ellipse cx="68" cy="110" rx="9" ry="5" fill="#f4978e" opacity=".45"/><ellipse cx="132" cy="110" rx="9" ry="5" fill="#f4978e" opacity=".45"/>`;
    if (expr === 'tristeza') s += `<path d="M118 104 Q114 112 118 116 Q122 112 118 104Z" fill="#7cc0f0"/>`;
    if (expr === 'raiva') s += `<ellipse cx="68" cy="110" rx="10" ry="5" fill="#e0574a" opacity=".35"/><ellipse cx="132" cy="110" rx="10" ry="5" fill="#e0574a" opacity=".35"/>`;
    if (expr === 'medo') s += `<path d="M146 66 Q142 74 146 78 Q150 74 146 66Z" fill="#7cc0f0"/>`;
    if (expr === 'frustracao') s += `<path d="M150 62 l6 -6 M154 70 l8 -2 M144 56 l2 -8" stroke="#7d8799" stroke-width="3" stroke-linecap="round"/>`;
    return s;
  }

  function body(style, c, skin) {
    const dark = shade(c, -35);
    let s = `<rect x="89" y="138" width="22" height="22" rx="6" fill="${skin}"/>`;
    const torso = 'M36 202 Q38 162 100 156 Q162 162 164 202Z';
    if (style === 'vestido') {
      s += `<path d="M30 202 Q40 160 100 156 Q160 160 170 202Z" fill="${c}"/><path d="M84 158 Q100 172 116 158" stroke="${dark}" stroke-width="4" fill="none"/>`;
    } else if (style === 'listrada') {
      const id = 'clip' + (++uid);
      s += `<clipPath id="${id}"><path d="${torso}"/></clipPath><path d="${torso}" fill="${c}"/>
        <g clip-path="url(#${id})" fill="#fff" opacity=".55"><rect x="30" y="168" width="140" height="7"/><rect x="30" y="182" width="140" height="7"/><rect x="30" y="196" width="140" height="7"/></g>
        <path d="M86 158 Q100 168 114 158" stroke="${dark}" stroke-width="4" fill="none"/>`;
    } else if (style === 'moletom') {
      s += `<path d="M62 166 Q100 140 138 166" fill="${dark}"/><path d="${torso}" fill="${c}"/>
        <path d="M92 162 L90 182 M108 162 L110 182" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="76" y="186" width="48" height="14" rx="6" fill="${dark}" opacity=".5"/>`;
    } else if (style === 'jaqueta') {
      s += `<path d="${torso}" fill="${c}"/><path d="M100 158 L100 202" stroke="#e8e8e8" stroke-width="3"/>
        <path d="M84 158 L100 182 L80 200 Z M116 158 L100 182 L120 200Z" fill="${dark}"/>`;
    } else {
      s += `<path d="${torso}" fill="${c}"/><path d="M86 158 Q100 170 114 158" stroke="${dark}" stroke-width="4" fill="none"/>`;
    }
    return s;
  }

  function accessory(id, hairStyle) {
    switch (id) {
      case 'oculos': return `<g stroke="#2b3446" stroke-width="3" fill="rgba(255,255,255,.15)"><circle cx="80" cy="93" r="14"/><circle cx="120" cy="93" r="14"/><path d="M94 92 Q100 88 106 92" fill="none"/><path d="M66 90 L52 86 M134 90 L148 86" fill="none"/></g>`;
      case 'fones': return `<path d="M44 96 Q44 30 100 30 Q156 30 156 96" stroke="#3a4560" stroke-width="7" fill="none"/>
        <rect x="34" y="84" width="20" height="32" rx="9" fill="#5b7cfa"/><rect x="146" y="84" width="20" height="32" rx="9" fill="#5b7cfa"/>`;
      case 'bone': return `<path d="M50 72 Q52 34 100 33 Q148 34 150 72Z" fill="#ef7f6a"/><path d="M100 64 Q140 60 172 72 Q140 76 100 72Z" fill="#d1604c"/><circle cx="100" cy="36" r="4" fill="#d1604c"/>`;
      case 'laco': return `<g transform="translate(138 52) rotate(20)"><path d="M0 0 L-18 -12 L-18 12Z M0 0 L18 -12 L18 12Z" fill="#ef7f6a"/><circle r="5" fill="#d1604c"/></g>`;
      case 'tiara': return `<path d="M54 70 Q100 30 146 70" stroke="#a07ad9" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      case 'cachecol': return `<path d="M72 152 Q100 166 128 152 L130 164 Q100 178 70 164Z" fill="#ef7f6a"/><path d="M114 162 L120 194 L108 194 L104 166Z" fill="#d1604c"/>`;
      case 'coroa': return `<path d="M66 50 L72 22 L86 40 L100 16 L114 40 L128 22 L134 50Z" fill="#f2c14e" stroke="#c99a2c" stroke-width="2"/><circle cx="100" cy="36" r="4" fill="#ef7f6a"/>`;
      case 'estrela': return `<path d="M138 52 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z" fill="#f2c14e" stroke="#c99a2c" stroke-width="1.5"/>`;
      default: return '';
    }
  }

  /**
   * Gera o SVG do personagem.
   * @param {object} a dados do avatar
   * @param {object} opt { expression, title, headOnly }
   */
  function render(a, opt = {}) {
    const kid = a && a.kid;                       // perfis antigos (sem escolha) continuam com o desenho
    a = Object.assign({}, DEFAULT, a || {});
    const k2 = ({ duda: 'lia', davi: 'teo' })[kid] || kid;
    if (k2 && k2 !== 'desenho' && !opt.forceDrawing && Char3D.KIDS.includes(k2)) {
      const ex = Char3D.has(opt.expression || a.expression) ? (opt.expression || a.expression) : 'alegria';
      return `<span class="kid-thumb" role="img" aria-label="${U.esc(opt.title || 'Personagem')}"><img src="${Char3D.src(k2, ex, opt.age)}" alt="" draggable="false"></span>`;
    }
    const expr = opt.expression || a.expression || 'neutro';
    const skin = val(SKIN, a.skin, 1), hair = val(HAIR_COLOR, a.hairColor, 1), iris = val(EYE_COLOR, a.eyeColor);
    const cloth = val(CLOTHES_COLOR, a.clothesColor);
    const view = opt.headOnly ? '30 20 140 140' : '0 0 200 200';
    const title = opt.title ? `<title>${U.esc(opt.title)}</title>` : '';
    return `<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${U.esc(opt.title || 'Personagem')}" style="--lid:${skin}">${title}
      ${hairBack(a.hairStyle, hair)}
      ${body(a.clothes, cloth, skin)}
      ${a.accessory === 'cachecol' ? accessory('cachecol') : ''}
      <circle cx="49" cy="100" r="9" fill="${skin}"/><circle cx="151" cy="100" r="9" fill="${skin}"/>
      <ellipse cx="100" cy="96" rx="52" ry="54" fill="${skin}"/>
      ${eyes(a.eyes, iris, expr)}
      ${brows(expr, shade(hair, -10))}
      <path d="M97 104 Q100 110 103 104" stroke="${shade(skin, -40)}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      ${mouth(expr)}
      ${extras(expr)}
      ${hairFront(a.hairStyle, hair)}
      ${a.accessory !== 'cachecol' ? accessory(a.accessory, a.hairStyle) : ''}
    </svg>`;
  }

  function npc(key, expression, title) {
    return render(NPC[key] || NPC.lia, { expression, title: title || NPC_NAMES[key] });
  }

  /** Verifica se um item está liberado para o total de estrelas. */
  function isUnlocked(item, stars, unlockAll) { return unlockAll || !item.unlockAt || stars >= item.unlockAt; }

  /** Dados do personagem do jogador para exibição (criança ilustrada escolhida ou o desenho). */
  function to3D(a) {
    const kid = a && a.kid && a.kid !== 'desenho' ? a.kid : '';
    return Object.assign({}, DEFAULT, a || {}, { kid });
  }
  return { to3D, CATEGORIES, DEFAULT, NPC, NPC_NAMES, EXPRESSIONS, render, npc, isUnlocked, shade };
})();
