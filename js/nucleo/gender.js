/* =========================================================
   gender.js — CONCORDÂNCIA DE GÊNERO (mecanismo central)
   Os textos marcam as palavras que mudam com o gênero assim:
     "Você está {preparado|preparada}?"   →  masculino | feminino
   O gênero vem do personagem escolhido pelo jogador
   (Téo e Lucas: masculino · Bia, Jessye e Lia: feminino), ou do
   ajuste "Concordância das frases" na área dos responsáveis.
   A troca acontece sozinha em todo texto que passa por
   U.esc (telas), U.toast, U.modal, Audio.speak (narração) e no
   registro das respostas. Atividades novas só precisam usar a
   marcação {masculino|feminino} — nada mais.
   Frases neutras continuam neutras: sem marcação, nada muda.

   PERSONAGENS DA CENA (dez/2026)
   • O gênero de cada personagem vem do cadastro dele (chars.js,
     campo "female"), nunca do nome: Gender.ofChar('jessye') → 'f'.
   • {@masculino|feminino} concorda com o personagem principal da
     pergunta (resolvido em Engine.prepare / Gender.charText).
   • Emoções: a forma depende da pergunta (Gender.formOf):
       "Qual emoção...?" / "O que ... sente?"  → nome da emoção (Frustração)
       "Como ... está se sentindo?" / "Como ... pode se sentir?"
                                               → estado (Frustrado / Frustrada)
     Os estados ficam em Gender.EMO_STATE; palavras invariáveis
     (Feliz, Triste, Com nojo...) continuam iguais.
   ========================================================= */
'use strict';

const Gender = (() => {
  const RX = /\{([^{}|<>]*)\|([^{}|<>]*)\}/g;
  const MODES = { auto: 'Automática (pelo personagem)', m: 'Masculino', f: 'Feminino' };
  /** 'm' ou 'f' para um perfil (padrão: jogador atual) */
  function of(p) {
    if (p === undefined) p = typeof App !== 'undefined' ? App.profile : null;
    if (!p) return 'm';
    if (p.gender === 'm' || p.gender === 'f') return p.gender;
    const k = p.avatar && p.avatar.kid;
    if (k && typeof Char3D !== 'undefined' && Char3D.isFemale) return Char3D.isFemale(k) ? 'f' : 'm';
    return 'm';
  }
  const female = p => of(p) === 'f';
  /** Resolve as marcações {masc|fem}. p: perfil, booleano (true = feminino) ou nada (jogador atual). */
  function t(s, p) {
    if (s == null) return s;
    s = String(s);
    if (s.indexOf('|') < 0 || s.indexOf('{') < 0) return s;
    const f = typeof p === 'boolean' ? p : female(p);
    // {@m|f} sem personagem resolvido: usa o gênero do jogador (nunca mostra a marcação)
    return s.replace(RX, (m, a, b) => (a.charAt(0) === '@' ? (f ? b : a.slice(1)) : (f ? b : a)));
  }

  /* ---------- Personagens ---------- */
  /** 'm' ou 'f' pelo cadastro do personagem; null se não for um personagem conhecido. */
  function ofChar(k) {
    if (!k || typeof Char3D === 'undefined' || !Char3D.isFemale) return null;
    if (Char3D.isKnown && !Char3D.isKnown(k)) return null;
    return Char3D.isFemale(k) ? 'f' : 'm';
  }
  const charFemale = k => ofChar(k) === 'f';
  /** Personagem principal de uma pergunta (o que aparece primeiro na cena). */
  function mainChar(q) {
    if (!q || !q.visual) return null;
    if (q.visual.char) return q.visual.char;
    const c = (q.visual.chars || [])[0];
    return c ? c.npc : null;
  }
  /** Resolve {@m|f} pelo personagem (k ou booleano) e depois {m|f} pelo jogador. */
  function charText(s, who) {
    if (s == null || typeof s !== 'string' || s.indexOf('{@') < 0) return s;
    const f = typeof who === 'boolean' ? who : charFemale(who);
    return s.replace(/\{@([^{}|<>]*)\|([^{}|<>]*)\}/g, (m, a, b) => (f ? b : a));
  }

  /* ---------- Emoções: nome × estado ---------- */
  const EMO_STATE = {
    alegria: ['feliz', 'feliz'], tristeza: ['triste', 'triste'], raiva: ['irritado', 'irritada'], medo: ['assustado', 'assustada'],
    surpresa: ['surpreso', 'surpresa'], calma: ['calmo', 'calma'], frustracao: ['frustrado', 'frustrada'], nojo: ['com nojo', 'com nojo'],
    confusao: ['confuso', 'confusa'], orgulho: ['orgulhoso', 'orgulhosa'], ansiedade: ['ansioso', 'ansiosa'], tedio: ['entediado', 'entediada'],
    empatia: ['com vontade de ajudar', 'com vontade de ajudar'], empolgacao: ['empolgado', 'empolgada'], cansaco: ['cansado', 'cansada']
  };
  const cap = x => x ? x.charAt(0).toUpperCase() + x.slice(1) : x;
  /** Estado emocional concordando com o gênero (f: booleano). */
  function emoState(id, f, capital) { const a = EMO_STATE[id]; if (!a) return ''; const w = a[f ? 1 : 0]; return capital ? cap(w) : w; }
  const invariable = id => !!EMO_STATE[id] && EMO_STATE[id][0] === EMO_STATE[id][1];
  /** Forma da resposta pela construção da pergunta: 'estado' ou 'emocao'. */
  function formOf(q) {
    if (q && q.answerForm) return q.answerForm;
    const pr = String((q && q.prompt) || q || '');
    if (/qual (é a )?emo[cç]|que emo[cç]|nome da emo|o que .{0,40}(est[áa] )?sent(e|indo)\b|quem est[áa] sentindo|quem demonstra/i.test(pr)) return 'emocao';
    if (/como .{0,60}(se sent|est[áa]\??$|est[áa] agora|fic(ou|aria|a)\b)/i.test(pr)) return 'estado';
    return 'emocao';
  }
  /** Texto da alternativa de emoção na forma certa. */
  function emoAnswer(id, form, f) {
    if (form === 'estado' && EMO_STATE[id]) return emoState(id, f, true);
    const e = typeof Content !== 'undefined' && Content.emo ? Content.emo(id) : null;
    return e ? e.label : id;
  }
  /** Escolhe entre duas palavras */
  const word = (masc, fem, p) => (female(p) ? fem : masc);
  /** Resolve os textos de um registro antes de salvar (relatórios ficam sem marcações) */
  function rec(o) {
    if (!o || typeof o !== 'object') return o;
    ['prompt', 'choice', 'skill', 'text'].forEach(k => { if (typeof o[k] === 'string') o[k] = t(o[k]); });
    return o;
  }
  return { t, of, female, word, rec, MODES, RX, ofChar, charFemale, mainChar, charText, EMO_STATE, emoState, invariable, formOf, emoAnswer };
})();
