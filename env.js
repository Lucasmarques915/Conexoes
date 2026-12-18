/* env.js — identifica o AMBIENTE DE TESTES do Conexões.
   Existe só na versão de testes. Na versão oficial este arquivo não é carregado,
   e o jogo usa os nomes de banco originais.
   Aqui os bancos locais ganham o sufixo "-testes", para nunca misturar com dados reais. */
window.CONEXOES_ENV = { nome: 'testes', dbSuffix: '-testes' };
(function () {
  'use strict';
  try { document.title = '[TESTES] ' + document.title; } catch (e) { }
  function badge() {
    if (document.getElementById('env-badge')) return;
    const b = document.createElement('div');
    b.id = 'env-badge';
    b.setAttribute('aria-hidden', 'true');
    b.textContent = 'AMBIENTE DE TESTES';
    b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;pointer-events:none;' +
      'background:#c2410c;color:#fff;font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.04em;' +
      'padding:4px 8px;border-radius:999px;opacity:.85;box-shadow:0 2px 6px rgba(0,0,0,.2)';
    document.body.appendChild(b);
  }
  if (document.body) badge(); else document.addEventListener('DOMContentLoaded', badge);
})();
