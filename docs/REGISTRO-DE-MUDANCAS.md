# Registro de mudanças — Conexões (versão de desenvolvimento)

Cada entrada: data, etapa, arquivos, o que mudou, testes e como voltar atrás.

## 2026-12-18 — Etapa 1: backup e auditoria

**Base:** versão oficial publicada `1797600058-f8c3` (479 arquivos), código-fonte em `js/*.js` e `ferramentas/`.

**Backup integral**
- `conexoes-backup-integral-2026-12-18.zip` (78 MB, 548 arquivos) com `SHA256SUMS`.
- Conferência: os 479 arquivos publicados batem byte a byte (sha256) com a cópia; 0 faltando, 0 diferentes.
- O `bundle.js` gerado de novo a partir das fontes é idêntico ao publicado.
- Cópia original guardada como somente leitura; não é editada.

**Versão de desenvolvimento** (cópia separada; a versão oficial não foi alterada)
| Arquivo | Mudança | Efeito na versão oficial |
|---|---|---|
| `env.js` (novo) | Marca o ambiente de testes: selo "AMBIENTE DE TESTES", título com "[TESTES]" e sufixo `-testes` nos bancos locais. | Nenhum: só existe na versão de testes. |
| `index.html` | Carrega `env.js` antes do `bundle.js`. | Nenhum (não vai para a oficial). |
| `sw.js` | Guarda `env.js` para uso sem internet. | Nenhum. |
| `js/db.js` | Nome do banco = `amigos-do-mundo` + sufixo do ambiente. | Sem `env.js` o nome continua `amigos-do-mundo`. |
| `js/mystories.js` | Nome do banco = `dh-historias` + sufixo. | Sem `env.js` continua `dh-historias`. |
| `js/voice.js` | Nome do banco = `desenvolvendo-habilidades-voz` + sufixo. | Sem `env.js` continua igual. |
| `js/bundle.js` | Gerado de novo pelo `ferramentas/build.py`. | — |

**Testes executados (versão de testes, servidor local)**
- Ambiente de testes: banco criado = `amigos-do-mundo-testes`; selo visível; título "[TESTES] …"; sem erros de JavaScript.
- Mesma versão sem `env.js` (simulando a oficial): banco = `amigos-do-mundo` (inalterado), sem selo.
- `niveis.py`: 16 de 16. `genero.py`: 17 de 17.
- `telas.py` (sobreposição, palavras partidas, transbordo em 360×740, 412×900, 768×1024, 1280×800): ver resultado no relatório da etapa.

**Como voltar atrás:** apagar a pasta de desenvolvimento ou restaurar o zip do backup. A versão oficial não depende de nada desta etapa.

**Nenhum dado real foi lido, copiado ou migrado.**

### Decisões validadas (18/12/2026)
- Fotos e gravações da criança: continuam só no aparelho (fora da sincronização).
- Backend: Supabase, dois projetos — "Conexões Desenvolvimento" (testes e validações) e "Conexões Produção" (dados reais).
- Chaves de voz: função protegida no backend; até lá, como estão.
- PIN trava o aparelho; anotações do profissional pertencem ao profissional e só aparecem com autorização.

## 2026-12-18 — Etapa 2: organização do código

| Arquivo | Mudança | Efeito no jogo |
|---|---|---|
| `js/*.js` → `js/<pasta>/*.js` | 51 módulos movidos para 9 pastas (núcleo, dados, mídia, visual, conteúdo, atividades, telas, relatórios, áreas). `app.js` continua em `js/`. | Nenhum: o bundle gerado tem exatamente o mesmo conteúdo (conferido por comparação, fora os cabeçalhos de caminho). |
| `ferramentas/ordem-scripts.json` | Caminhos novos; mesma ordem; `js/dados/esquema.js` incluído. | — |
| `ferramentas/videos/preparar-videos.py`, `ferramentas/icones/empacotar-icones.py` | Gravam o arquivo de dados na pasta nova. | — |
| `js/dados/esquema.js` (novo) | Mapa de todos os dados: categoria, finalidade, retenção e se pode ir para a nuvem. | Nenhum visível. |
| `js/dados/db.js` | Avisos de mudança (`DB.onChange`) e `DB.settings.del`. | Nenhum visível. |
| `js/areas/parent.js` | Ao excluir um perfil, também apaga agenda, diário, missões, prancha, dicas, vídeos vistos e preferências do Espaço de tranquilidade desse perfil. | **Mudança:** antes esses dados ficavam esquecidos no aparelho depois da exclusão. |
| `js/nucleo/utils.js`, `js/atividades/goals.js`, `js/atividades/mastery.js` | Função de "meia-noite do dia" que estava repetida virou `U.dayStart`. | Nenhum. |
| `js/nucleo/fittext.js` | Tolerância de 1 px para 0,5 px ao decidir reduzir um texto. | Corrige texto 1 px fora da borda na aba Níveis em 360 px. |
| `docs/ARQUITETURA.md` (novo) | Mapa das pastas e dos pontos de integração. | — |

Testes: ver relatório da Etapa 2. Como voltar atrás: restaurar `conexoes-dev-etapa1-2026-12-18.zip`.

## Etapa 3 — Preparação do backend (18/12/2026, só desenvolvimento)
- `supabase/migrations/20261218000001_esquema_inicial.sql`: contas, consentimentos, crianças, vínculos, sessões, tentativas, dados extras, anotações do profissional, convites, auditoria; RLS em todas as tabelas; funções de convite, permissões, transferência e histórico.
- `supabase/testes/`: imitação local do Supabase e 88 verificações de segurança.
- `js/plataforma/config.js`: endereços por ambiente, vazios; recusa chave secreta. O jogo não chama a nuvem.
- `js/dados/esquema.js`: cada dado "nuvem" indica a tabela; `aac` sobe sem as fotos.
- Decisões tomadas por mim, para validação: profissional também pode cadastrar criança (clínica) e transferir o cadastro à família; o profissional continua vendo as próprias anotações depois de perder o vínculo; administrador não vê dados de crianças.

## Etapa 4 — Contas e login (18/12/2026, só ambiente de testes)
- Decisão: o claude.ai não deixa páginas acessarem outros sites; a versão com conta fica no GitHub Pages (repositório público `conexoes`). A versão no claude.ai continua sem conta.
- `js/plataforma/auth.js` (Nuvem): cadastro, login, confirmação e recuperação por e-mail, troca de senha, sair, renovação do token, API de dados; erros em português.
- `js/plataforma/conta-tela.js`: aba "☁️ Conta" na Área dos responsáveis (só se o backend estiver configurado), aceites (termos, privacidade obrigatórios; dados das crianças opcional e revogável).
- `js/dados/db.js`: backup não exporta nem importa a sessão da conta.
- `js/dados/esquema.js`: chave `nuvemSessao` (credencial, nunca sincroniza).
- `js/app.js`: trata a volta do link do e-mail ao abrir.
- Teste `conta.py` (33 verificações, Supabase simulado).

## Etapa 5 — Perfis e permissões (18/12/2026, só ambiente de testes)
- `js/plataforma/perfis-nuvem.js`: `Permissoes` (mesma regra do banco, só para exibir) e `PerfisNuvem` (enviar/atualizar cópia, listar, quem tem acesso, apagar da nuvem). UUID gerado no aparelho; fotos e áudios embutidos são retirados antes do envio; o perfil local guarda `nuvem: { id, conta, enviadoEm }`.
- `js/plataforma/conta-tela.js`: quadro "Crianças na nuvem" (neste aparelho / só na nuvem / enviado por outra conta) e janela "Quem tem acesso".
- `js/areas/parent.js`: ao excluir um perfil local que tem cópia na nuvem, avisa que a cópia não é apagada.
- Testes: `perfis.py` (28), `simulador_supabase.py` (Supabase simulado compartilhado).

## Etapa 6 — Compartilhamento por convite (18/12/2026, só ambiente de testes)
- `js/plataforma/convites.js`: `Convites` (chama as funções do banco: criar, aceitar, cancelar, ajustar permissões, encerrar acesso, transferir cadastro, histórico) e `ConvitesTela` (janela "Acessos e convites" e quadro "Tenho um código de convite").
- `js/plataforma/auth.js`: `Nuvem.rpc`; mensagens das funções do banco (P0001) aparecem como foram escritas, em português.
- `js/plataforma/conta-tela.js`: botão "Acessos e convites" para quem administra; perfis enviados por outra conta mostram as permissões da conta atual.
- Teste `convites.py` (31), incluindo conferência dos nomes de parâmetros contra o SQL.

## Etapa extra — Assinatura com o Asaas (19/12/2026, só ambiente de testes)
- Decisões: Família até 2 crianças, Profissional até 20, Clínica depois; 5 dias grátis com cartão; sem versão gratuita; convidado não paga e joga só com as crianças compartilhadas; 7 dias sem internet; Asaas.
- `supabase/migrations/20261219000001_assinaturas.sql`: planos, assinaturas (só o servidor grava), eventos do Asaas, limite de crianças por plano, limites de convidados por criança, funções do servidor (checkout, aviso, cancelamento, arrependimento em 7 dias).
- `supabase/functions/`: assinatura-checkout (página de pagamento do Asaas; o cartão nunca passa pelo app), asaas-webhook (token no header), assinatura-cancelar (devolve se a 1ª cobrança foi há menos de 7 dias).
- `js/plataforma/assinatura.js`: regra de acesso, tela de planos (rota "acesso"), quadro Assinatura na aba Conta, volta do pagamento. A Área dos responsáveis nunca é bloqueada.
- `js/plataforma/auth.js`: uma renovação de token por vez (evita perder a sessão).
- `js/dados/db.js`: a confirmação da assinatura fica fora do backup.
- Testes: testar_banco.py (120), testar_funcoes.mjs (27), assinatura.py (38). Os testes do jogo rodam na cópia sem conta (porta 8797).
