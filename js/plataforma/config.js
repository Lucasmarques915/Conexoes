/* =========================================================
   config.js — ENDEREÇOS DO BACKEND (Supabase) POR AMBIENTE
   • testes   → projeto "Conexões Desenvolvimento" (versão com env.js)
   • producao → projeto "Conexões Produção" (versão oficial)
   Aqui só entram a URL do projeto e a chave PUBLICÁVEL
   (sb_publishable_… ou a antiga "anon"). A chave secreta
   (sb_secret_… / service_role) NUNCA entra no app: config()
   recusa qualquer chave desse tipo.
   Enquanto url e chavePublica estiverem vazias, nada muda no
   jogo: configurada() devolve false e ninguém chama a nuvem.
   ========================================================= */
'use strict';

const Plataforma = (() => {
  const AMBIENTES = {
    testes: { projeto: 'Conexões Desenvolvimento', url: 'https://nkaiviyhsbrtmibxecsa.supabase.co', chavePublica: 'sb_publishable_CkowLUGUVcwxQwNwiDFOpA_uD75anXM',
      // nomes com que as funções foram criadas no painel do Supabase
      funcoes: { checkout: 'smart-service', webhook: 'smooth-task', cancelar: 'clever-handler' } },
    producao: { projeto: 'Conexões Produção', url: 'https://uocfokofalyqaspdonzh.supabase.co', chavePublica: 'sb_publishable_wu__-fR4ESKwVOQtj3z6tw_KizEDuj8',
      funcoes: { checkout: 'smooth-action', webhook: 'hyper-task', cancelar: 'super-processor' } }
  };

  const ambiente = (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.nome === 'testes') ? 'testes' : 'producao';

  /** true se a chave for secreta (nunca pode ser usada no app). */
  function chaveSecreta(k) {
    k = String(k || '');
    if (/^sb_secret_/i.test(k)) return true;
    const partes = k.split('.');
    if (partes.length === 3) {
      try {
        const corpo = JSON.parse(atob(partes[1].replace(/-/g, '+').replace(/_/g, '/')));
        return corpo.role !== 'anon';
      } catch (e) { return true; }
    }
    return false;
  }

  function urlValida(u) { return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(u || '')); }

  /** Configuração do ambiente atual, ou null se ainda não preenchida ou inválida. */
  function config() {
    const c = AMBIENTES[ambiente];
    if (!c.url || !c.chavePublica) return null;
    if (!urlValida(c.url) || chaveSecreta(c.chavePublica)) {
      console.error('[Plataforma] Configuração recusada: URL inválida ou chave secreta no app.');
      return null;
    }
    const funcoes = Object.assign({ checkout: 'assinatura-checkout', webhook: 'asaas-webhook', cancelar: 'assinatura-cancelar' }, c.funcoes || {});
    return { ambiente, projeto: c.projeto, url: c.url.replace(/\/$/, ''), chavePublica: c.chavePublica, funcoes };
  }

  const configurada = () => !!config();

  return { ambiente, config, configurada, chaveSecreta, urlValida };
})();
