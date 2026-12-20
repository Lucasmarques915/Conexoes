/* =========================================================
   migracao.js — ASSISTENTE DE MIGRAÇÃO (Etapa 8)
   Traz para este aparelho as crianças do jogo antigo (versão do claude.ai)
   a partir dos arquivos que ele gera:
   • arquivo de migração único ('conexoes-migracao': backup + histórias);
   • ou o backup comum ('amigos-do-mundo') + arquivos de histórias de cada criança.
   Regras: nunca apaga nada deste aparelho; cada criança entra como perfil novo;
   a mesma criança não entra duas vezes; confere as contagens depois de gravar e,
   se algo não bater, desfaz só aquela criança. Nada vai para a nuvem sozinho.
   ========================================================= */
'use strict';

const Migracao = (() => {
  const GLOBAIS_TRAZER = ['pinHash', 'unlockAll'];      // só se este aparelho ainda não tiver
  const NAO_TRAZER = ['nuvemBase'];                     // estado da nuvem do aparelho antigo

  const impressao = p => `${p.id}|${p.startDate || p.createdAt || ''}|${p.name}`;

  /** Lê os textos dos arquivos escolhidos e monta um pacote único. */
  function ler(textos) {
    const pacote = { backup: null, historias: [], arquivosHistorias: [], avisos: [] };
    for (const { nome, texto } of textos) {
      let d;
      try { d = JSON.parse(texto); } catch (e) { pacote.avisos.push(`"${nome}" não é um arquivo do jogo.`); continue; }
      if (d && d.app === 'conexoes-migracao') {
        if (pacote.backup) { pacote.avisos.push(`"${nome}": já há um backup escolhido; este foi ignorado.`); continue; }
        pacote.backup = d.backup;
        (d.historias || []).forEach(st => pacote.historias.push(st));
      } else if (d && d.app === 'amigos-do-mundo') {
        if (pacote.backup) { pacote.avisos.push(`"${nome}": já há um backup escolhido; este foi ignorado.`); continue; }
        pacote.backup = d;
      } else if (d && d.kind === 'historias' && Array.isArray(d.stories)) {
        pacote.arquivosHistorias.push({ nome: d.profileName || '', stories: d.stories });
      } else pacote.avisos.push(`"${nome}" não é um backup nem um arquivo de histórias do jogo.`);
    }
    if (!pacote.backup) throw new Error('Escolha o arquivo de migração ou o backup do jogo antigo.');
    const prob = DB.validateBackup(pacote.backup);
    if (prob) throw new Error(prob);
    // histórias de arquivos separados: pela criança de origem (profileId) e, se não der, pelo nome
    for (const arq of pacote.arquivosHistorias) {
      for (const st of arq.stories) {
        let dono = pacote.backup.profiles.find(p => p.id === st.profileId && (!arq.nome || p.name === arq.nome));
        if (!dono && arq.nome) { const mesmos = pacote.backup.profiles.filter(p => p.name === arq.nome); if (mesmos.length === 1) dono = mesmos[0]; }
        if (!dono) { pacote.avisos.push(`Histórias de "${arq.nome || 'sem nome'}": não achei essa criança no backup.`); break; }
        pacote.historias.push(Object.assign({}, st, { profileId: dono.id }));
      }
    }
    // mesma história em dois arquivos: fica uma
    const vistas = new Set();
    pacote.historias = pacote.historias.filter(st => { const k = st.profileId + '|' + st.id; if (vistas.has(k)) return false; vistas.add(k); return true; });
    return pacote;
  }

  /** Resumo por criança, para a pessoa escolher o que trazer. */
  async function analisar(pacote) {
    const locais = await DB.profiles.all();
    const jaTrazidas = new Set(locais.map(p => p.migradoDe && p.migradoDe.impressao).filter(Boolean));
    const nomesLocais = new Set(locais.map(p => (p.name || '').trim().toLowerCase()));
    const b = pacote.backup;
    return b.profiles.map(p => {
      const hs = pacote.historias.filter(st => st.profileId === p.id);
      return {
        idAntigo: p.id, nome: p.name, idade: p.age,
        respostas: b.attempts.filter(a => a.profileId === p.id).length,
        rodadas: b.sessions.filter(s => s.profileId === p.id).length,
        historias: hs.length, fotos: hs.reduce((n, st) => n + (st.pages || []).filter(x => x.photo).length, 0),
        jaTrazida: jaTrazidas.has(impressao(p)),
        mesmoNome: nomesLocais.has((p.name || '').trim().toLowerCase())
      };
    });
  }

  function chavesDoAntigo(settings, idAntigo) {
    return settings.filter(r => {
      const m = /^(.+):(\d+)$/.exec(r.key || '');
      return m && +m[2] === idAntigo && !NAO_TRAZER.includes(m[1]);
    });
  }

  /** Traz as crianças escolhidas. aoAvancar(texto) mostra o andamento. */
  async function trazer(pacote, ids, aoAvancar = () => {}) {
    const b = pacote.backup, resumo = await analisar(pacote), feitos = [], problemas = [];
    // configurações gerais: só as que este aparelho ainda não tem
    for (const k of GLOBAIS_TRAZER) {
      const r = b.settings.find(x => x.key === k);
      if (r && (await DB.settings.get(k, null)) == null) await DB.settings.set(k, r.value);
    }
    let i = 0;
    for (const idAntigo of ids) {
      const p = b.profiles.find(x => x.id === idAntigo), info = resumo.find(x => x.idAntigo === idAntigo);
      if (!p || !info) continue;
      i++; aoAvancar(`Trazendo ${p.name} (${i} de ${ids.length})…`);
      if (info.jaTrazida) { problemas.push(`${p.name}: já tinha sido trazida antes; não foi duplicada.`); continue; }
      let novoId = null;
      try {
        const perfil = JSON.parse(JSON.stringify(p));
        delete perfil.id; delete perfil.nuvem; delete perfil.arquivado;
        perfil.migradoDe = { origem: 'claude.ai', impressao: impressao(p), em: Date.now(), exportadoEm: b.exportedAt || null };
        novoId = await DB.profiles.save(perfil);
        for (const a of b.attempts.filter(x => x.profileId === idAntigo)) {
          const o = Object.assign({}, a, { profileId: novoId, uid: a.uid || DB.novoUid() }); delete o.id;
          await DB.silencioso.add('attempts', o);
        }
        for (const s of b.sessions.filter(x => x.profileId === idAntigo)) {
          const o = Object.assign({}, s, { profileId: novoId, uid: s.uid || DB.novoUid() }); delete o.id;
          await DB.silencioso.add('sessions', o);
        }
        for (const r of chavesDoAntigo(b.settings, idAntigo)) await DB.settings.set(r.key.replace(/:\d+$/, ':' + novoId), r.value);
        const calm = b.local && b.local['calm-' + idAntigo];
        if (typeof calm === 'string') { try { localStorage.setItem('calm-' + novoId, calm); } catch (e) { /* segue */ } }
        let nh = 0;
        if (typeof MyStories !== 'undefined') {
          for (const st of pacote.historias.filter(x => x.profileId === idAntigo)) {
            if (!Array.isArray(st.pages)) continue;
            const id = (await MyStories.get(st.id)) ? 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) : st.id;
            await MyStories.put(Object.assign({}, st, { id, profileId: novoId })); nh++;
          }
        }
        // conferência: o que está no aparelho tem de bater com o arquivo
        const [na, ns] = [(await DB.attempts.byProfile(novoId)).length, (await DB.sessions.byProfile(novoId)).length];
        const nhOk = typeof MyStories === 'undefined' || (await MyStories.all(novoId)).length === info.historias;
        if (na !== info.respostas || ns !== info.rodadas || !nhOk) throw new Error(`contagem não bateu (respostas ${na}/${info.respostas}, rodadas ${ns}/${info.rodadas})`);
        feitos.push({ nome: p.name, novoId, respostas: na, rodadas: ns, historias: nh });
      } catch (err) {
        if (novoId != null) { try { await Esquema.excluirPerfilCompleto(novoId); } catch (e) { /* segue */ } }
        problemas.push(`${p.name}: não foi trazida (${err.message}). Nada mudou para ela neste aparelho.`);
      }
    }
    aoAvancar('');
    return { feitos, problemas };
  }

  /** Arquivo único que o jogo antigo gera (usado também pelo botão da versão do claude.ai). */
  async function gerarArquivo() {
    const backup = await DB.exportAll();
    const historias = typeof MyStories !== 'undefined' ? await MyStories.everything() : [];
    return { app: 'conexoes-migracao', versao: 1, exportadoEm: new Date().toISOString(), backup, historias };
  }

  return { ler, analisar, trazer, gerarArquivo, impressao };
})();
