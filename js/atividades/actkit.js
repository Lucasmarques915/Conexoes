/* =========================================================
   actkit.js — KIT DAS ATIVIDADES (componentes compartilhados)
   Toda atividade (atual ou nova) monta a tela na mesma ordem:
     1. ActKit.head()   título da atividade + progresso
     2. cenário ilustrado (.scene / .story-scene)
     3–4. ActKit.prompt() situação (texto) + pergunta principal
     5. ActKit.options() + ActKit.option()  cards de alternativas
     6. #fb  retorno depois da escolha
   O visual (espaçamentos, tamanhos, fontes, cantos) vem das
   variáveis --ak-* em css/theme.css, seção "PADRÃO GLOBAL DAS
   ATIVIDADES". Mudou lá, muda em todas as atividades.
   ========================================================= */
'use strict';

const ActKit = (() => {
  const e = U.esc;

  /** Separa a situação (frases iniciais) da pergunta final, sem mudar o texto. */
  function split(text) {
    const t = String(text || '').trim();
    const parts = t.split(/(?<=[.!…])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ"“{])/);
    if (parts.length > 1 && /\?["”]?\s*$/.test(parts[parts.length - 1])) return { sit: parts.slice(0, -1).join(' '), q: parts[parts.length - 1] };
    return { sit: '', q: t };
  }

  /** Bolinhas de progresso. done = quantas já foram, total, atual = índice atual */
  const dots = (total, cur, label) => `<div class="progress-dots" ${label ? `aria-label="${e(label)}"` : 'aria-hidden="true"'}>${Array.from({ length: total }, (_, i) => `<span class="${i < cur ? 'done' : i === cur ? 'current' : ''}"></span>`).join('')}</div>`;

  /** 1. Título da atividade + progresso */
  function head(title, opts = {}) {
    const { index, total, sub, dotsHtml } = opts;
    const has = total > 0;
    const count = has ? `Pergunta ${index + 1} de ${total}` : '';
    return `<header class="ak-head">
      <div class="ak-title-row"><h2 class="ak-title">${e(title || '')}</h2>${has ? `<span class="ak-count">${index + 1}/${total}</span>` : sub ? `<span class="ak-count">${e(sub)}</span>` : ''}</div>
      ${has ? dots(total, index, count) : dotsHtml || ''}
    </header>`;
  }

  /** 3–4. Situação + pergunta, com botão de ouvir */
  function prompt(text, opts = {}) {
    const { sit, q } = opts.whole ? { sit: '', q: text } : split(text);
    return `<div class="prompt ${opts.cls || ''}" id="${opts.id || 'prompt'}">
      <div class="pr-body">${opts.tag ? `<span class="pr-tag">${e(opts.tag)}</span>` : ''}${sit ? `<p class="pr-sit">${e(sit)}</p>` : ''}<p class="pr-q">${e(q)}</p></div>
      <button class="icon-btn speak" aria-label="${e(opts.label || 'Ouvir a pergunta')}">${Icons.get('sound')}</button>
    </div>`;
  }

  /** 5. Um card de alternativa. icon pode ser emoji (texto) ou HTML pronto (iconHtml). */
  function option(o) {
    const attrs = Object.entries(o.data || {}).map(([k, v]) => `data-${k}="${e(v)}"`).join(' ');
    let icon = o.iconHtml != null ? o.iconHtml : e(o.icon || '');
    let cls = o.cls || '';
    // ilustração aprovada para esta alternativa (imagem à esquerda, texto à direita); senão fica o emoji
    const ill = !/face-opt/.test(cls) && typeof Illu !== 'undefined' ? Illu.get(o.imgText || o.text, null, o.imgGenero) : null;
    if (ill) { icon = Illu.html(ill, o.icon || (o.iconHtml && !/</.test(o.iconHtml) ? o.iconHtml : '')); cls += ' has-illu'; }
    return `<button class="option ${cls}" ${attrs}>${icon ? `<span class="o-icon" aria-hidden="true">${icon}</span>` : ''}<span class="o-text">${e(o.text)}</span></button>`;
  }
  /** Grade de alternativas */
  const options = (inner, opts = {}) => `<div class="options ${opts.cls || ''}" ${opts.id ? `id="${opts.id}"` : ''}>${inner}</div>`;

  /** Corpo da atividade: cenário (stage) + painel (texto, pergunta, alternativas, retorno).
      Celular e tablet: um embaixo do outro. Computador: lado a lado. */
  const body = (stage, panel) => `<div class="ak-body">${stage ? `<div class="ak-stage">${stage}</div>` : ''}<div class="ak-panel">${panel}</div></div>`;

  return { split, head, prompt, option, options, dots, body };
})();
