/* =========================================================
   esquema.js — MAPA DE TODOS OS DADOS GUARDADOS PELO JOGO
   Para cada dado: onde fica, categoria, finalidade, por quanto
   tempo é guardado e se poderá ir para a nuvem.
   Usado para:
   • excluir um perfil por completo (nada fica para trás);
   • a futura sincronização (só sincroniza o que está marcado);
   • exportação e transparência (LGPD).
   Regra: toda chave nova de DB.settings ou localStorage
   precisa ser registrada aqui (o teste esquema.py confere).
   ========================================================= */
'use strict';

const Esquema = (() => {
  /* sincronizar: 'nuvem' = poderá ser sincronizado com a conta
                  'aparelho' = fica só no aparelho (decisão de privacidade)
                  'nunca' = segredo ou cache, nunca sai do aparelho */
  const STORES = {
    profiles: { categoria: 'identificação e desenvolvimento', finalidade: 'Perfil do jogador: nome, idade, gênero, avatar, nível, estrelas, medalhas, roupas, metas PEI, níveis por habilidade e avaliações.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', tabela: 'criancas' },
    attempts: { categoria: 'desenvolvimento', finalidade: 'Cada resposta nas atividades, para adaptar a dificuldade e gerar relatórios.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', tabela: 'tentativas' },
    sessions: { categoria: 'desenvolvimento', finalidade: 'Cada rodada jogada (início, fim, estrelas), para frequência e evolução.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', tabela: 'sessoes' }
  };

  /** Chaves gerais de DB.settings (uma por aparelho). */
  const GLOBAIS = {
    pinHash: { categoria: 'segurança', finalidade: 'Trava da Área dos responsáveis neste aparelho (só o hash do PIN).', retencao: 'Até ser trocado.', sincronizar: 'nunca' },
    lastBackup: { categoria: 'técnico', finalidade: 'Data do último backup, para lembrar de fazer outro.', retencao: 'Substituído a cada backup.', sincronizar: 'nunca' },
    unlockAll: { categoria: 'preferência', finalidade: 'Libera todos os prêmios da loja.', retencao: 'Até ser desligado.', sincronizar: 'aparelho' },
    assinaturaCache: { categoria: 'conta', finalidade: 'Última confirmação da assinatura (vale 7 dias sem internet). Fica fora do backup.', retencao: 'Até sair da conta.', sincronizar: 'nunca' },
    nuvemSessao: { categoria: 'credencial', finalidade: 'Sessão da conta na nuvem neste aparelho (tokens de acesso). Fica fora do backup.', retencao: 'Até sair da conta ou a sessão expirar.', sincronizar: 'nunca' },
    dispositivoId: { categoria: 'técnico', finalidade: 'Identificador aleatório deste aparelho, para saber de onde veio cada registro na nuvem. Fica fora do backup.', retencao: 'Enquanto o jogo estiver instalado.', sincronizar: 'nunca' },
    nuvemCursor: { categoria: 'técnico', finalidade: 'Até onde este aparelho já recebeu respostas e rodadas da nuvem. Fica fora do backup.', retencao: 'Até sair da conta.', sincronizar: 'nunca' },
    nuvemIgnorar: { categoria: 'preferência', finalidade: 'Crianças da nuvem que foram apagadas só deste aparelho e não devem voltar sozinhas.', retencao: 'Até serem baixadas de novo.', sincronizar: 'nunca' },
    voiceConfig: { categoria: 'credencial', finalidade: 'Serviço de voz escolhido e chaves de API digitadas pelo usuário.', retencao: 'Até ser apagado.', sincronizar: 'nunca' }
  };

  /** Chaves de DB.settings por perfil: '<prefixo>:<id do perfil>'. */
  const POR_PERFIL = {
    'aac': { categoria: 'comunicação', finalidade: 'Prancha de comunicação alternativa: figuras próprias e uso.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', semMidia: 'As fotos das figuras próprias (custom[].img) ficam no aparelho; só nome e emoji sobem.' },
    'aacvoice': { categoria: 'mídia sensível', finalidade: 'Voz gravada pelos responsáveis para a prancha.', retencao: 'Enquanto o perfil existir.', sincronizar: 'aparelho' },
    'agenda': { categoria: 'rotina', finalidade: 'Agenda visual com horários.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'agendaDone': { categoria: 'rotina', finalidade: 'Itens da agenda concluídos por dia.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'diary': { categoria: 'emocional', finalidade: 'Diário de emoções (até 400 registros).', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'hints': { categoria: 'desenvolvimento', finalidade: 'Dicas já mostradas, para graduar a ajuda.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'nuvemBase': { categoria: 'técnico', finalidade: 'Cópia do perfil como estava na última sincronização, para juntar as mudanças de dois aparelhos.', retencao: 'Enquanto o perfil estiver ligado à nuvem.', sincronizar: 'nunca' },
    'pro': { categoria: 'profissional', finalidade: 'Dados do atendimento informados pelo profissional.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', dono: 'profissional', tabela: 'anotacoes_profissionais' },
    'pro-sessoes': { categoria: 'profissional', finalidade: 'Registros de sessão e observações do profissional.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem', dono: 'profissional', tabela: 'anotacoes_profissionais' },
    'realm': { categoria: 'rotina', finalidade: 'Missões para casa e escola (até 500 registros).', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'usetest': { categoria: 'técnico', finalidade: 'Registros do modo de teste de uso.', retencao: 'Até o teste ser limpo.', sincronizar: 'aparelho' },
    'vm': { categoria: 'desenvolvimento', finalidade: 'Vídeos de modelagem já vistos.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' },
    'photoConsent': { categoria: 'consentimento', finalidade: 'Consentimento para histórias com fotos.', retencao: 'Até ser retirado.', sincronizar: 'aparelho' }
  };

  /** Chaves de localStorage por perfil: '<prefixo>-<id do perfil>'. */
  const LOCAL_POR_PERFIL = {
    'calm': { categoria: 'preferência', finalidade: 'Ambiente, som e cores do Espaço de tranquilidade.', retencao: 'Enquanto o perfil existir.', sincronizar: 'nuvem' }
  };

  /** Bancos separados. */
  const BANCOS = {
    'dh-historias': { categoria: 'mídia sensível', finalidade: 'Histórias com fotos e gravações da criança.', retencao: 'Até a história ou o perfil ser excluído.', sincronizar: 'aparelho' },
    'desenvolvendo-habilidades-voz': { categoria: 'técnico', finalidade: 'Cache dos áudios gerados pelos serviços de voz.', retencao: 'Pode ser apagado a qualquer momento.', sincronizar: 'nunca' }
  };

  const chavesDoPerfil = pid => Object.keys(POR_PERFIL).map(p => p + ':' + pid);

  /** Apaga TODOS os dados de um perfil neste aparelho (banco principal, chaves extras e localStorage). */
  async function excluirPerfil(pid) {
    await DB.profiles.remove(pid);
    await limparChaves(pid);
  }
  /** Exclusão completa, igual à da Área dos responsáveis: histórias, teste de uso, atendimento e chaves. */
  async function excluirPerfilCompleto(pid) {
    await DB.profiles.remove(pid);
    if (typeof MyStories !== 'undefined') await MyStories.removeProfile(pid);
    if (typeof UseTest !== 'undefined') await UseTest.clear(pid);
    if (typeof Pro !== 'undefined') await Pro.removeProfile(pid);
    await limparChaves(pid);
  }
  /** Apaga as chaves extras do perfil (settings e localStorage). Chamar por último na exclusão. */
  async function limparChaves(pid) {
    for (const k of chavesDoPerfil(pid)) { try { await DB.settings.del(k); } catch (e) { /* segue */ } }
    for (const p of Object.keys(LOCAL_POR_PERFIL)) { try { localStorage.removeItem(p + '-' + pid); } catch (e) { /* segue */ } }
  }

  /** Prefixo registrado para uma chave de settings (ou null). */
  function registro(key) {
    if (GLOBAIS[key]) return GLOBAIS[key];
    const i = String(key).lastIndexOf(':');
    return i > 0 ? POR_PERFIL[key.slice(0, i)] || null : null;
  }

  return { STORES, GLOBAIS, POR_PERFIL, LOCAL_POR_PERFIL, BANCOS, chavesDoPerfil, excluirPerfil, excluirPerfilCompleto, limparChaves, registro };
})();
