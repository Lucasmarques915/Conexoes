/* =========================================================
   mesclar.js — JUNTAR DUAS VERSÕES DO MESMO DADO (Etapa 7)
   Regra aprovada em 19/12/2026 ("juntar por item"):
   • base = como o dado estava na última sincronização;
   • o que só um lado mudou, vale a mudança desse lado;
   • contadores que só crescem (estrelas, XP, estrelas gastas)
     somam o que cada lado ganhou desde a base;
   • listas (medalhas, roupas, diário, histórias feitas…)
     juntam os itens dos dois lados; um item apagado num lado
     sai das duas;
   • nome, idade e configurações mudados nos dois lados:
     vale a mudança mais recente.
   Funções puras: não leem nem gravam nada.
   ========================================================= */
'use strict';

const Mesclar = (() => {
  const CONTADORES = new Set(['stars', 'xp', 'starsSpent']);

  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const objeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const chaveItem = x => (objeto(x) && (x.id != null || x.key != null)) ? 'id:' + String(x.id != null ? x.id : x.key) : 'v:' + JSON.stringify(x);

  function listas(base, local, remoto) {
    const b = new Set((Array.isArray(base) ? base : []).map(chaveItem));
    const naLocal = new Map(local.map(x => [chaveItem(x), x]));
    const noRemoto = new Map(remoto.map(x => [chaveItem(x), x]));
    const fora = new Set([...b].filter(k => !naLocal.has(k) || !noRemoto.has(k)));   // apagado num dos lados
    const saida = [], vistos = new Set();
    for (const x of local) {
      const k = chaveItem(x); if (vistos.has(k) || fora.has(k)) continue; vistos.add(k);
      // mesmo item (mesmo id) mudado nos dois lados: junta o conteúdo
      saida.push(noRemoto.has(k) && !igual(x, noRemoto.get(k)) && objeto(x)
        ? tres(baseDoItem(base, k), x, noRemoto.get(k)) : x);
    }
    for (const x of remoto) {
      const k = chaveItem(x); if (vistos.has(k) || fora.has(k)) continue; vistos.add(k); saida.push(x);
    }
    return saida;
  }
  function baseDoItem(base, k) { return (Array.isArray(base) ? base : []).find(x => chaveItem(x) === k); }

  /**
   * Junta local e remoto a partir da base.
   * localMaisNovo: em conflito de valor simples, quem ganha (true = local).
   */
  function tres(base, local, remoto, localMaisNovo = true, nome = '') {
    if (igual(local, remoto)) return local;
    if (local === undefined) return igual(remoto, base) ? undefined : remoto;
    if (remoto === undefined) return igual(local, base) ? undefined : local;
    if (igual(local, base)) return remoto;
    if (igual(remoto, base)) return local;
    if (CONTADORES.has(nome) && typeof local === 'number' && typeof remoto === 'number') {
      const b = typeof base === 'number' ? base : 0;
      return Math.max(0, local + remoto - b);
    }
    if (Array.isArray(local) && Array.isArray(remoto)) return listas(base, local, remoto);
    if (objeto(local) && objeto(remoto)) {
      const b = objeto(base) ? base : {}, saida = {};
      for (const k of new Set([...Object.keys(local), ...Object.keys(remoto)])) {
        const v = tres(b[k], local[k], remoto[k], localMaisNovo, k);
        if (v !== undefined) saida[k] = v;
      }
      return saida;
    }
    return localMaisNovo ? local : remoto;
  }

  /** Cópia sem fotos e áudios embutidos (data: e base64), que nunca vão para a nuvem. */
  function semMidia(v) {
    if (typeof v === 'string') return /^data:|;base64,/.test(v) ? null : v;
    if (Array.isArray(v)) return v.map(semMidia);
    if (objeto(v)) { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = semMidia(x); return o; }
    return v;
  }

  /** Devolve as fotos do aparelho que a versão da nuvem não tem (ficam só aqui). */
  function devolverMidia(juntado, local) {
    if (typeof local === 'string' && /^data:|;base64,/.test(local) && (juntado === null || juntado === undefined)) return local;
    if (Array.isArray(juntado) && Array.isArray(local)) {
      const porChave = new Map(local.map(x => [chaveItem(semMidia(x)), x]));
      return juntado.map(x => porChave.has(chaveItem(x)) ? devolverMidia(x, porChave.get(chaveItem(x))) : x);
    }
    if (objeto(juntado) && objeto(local)) {
      const o = Object.assign({}, juntado);
      for (const [k, x] of Object.entries(local)) if (k in o || (typeof x === 'string' && /^data:|;base64,/.test(x))) o[k] = devolverMidia(o[k], x);
      return o;
    }
    return juntado;
  }

  return { tres, semMidia, devolverMidia, igual };
})();
