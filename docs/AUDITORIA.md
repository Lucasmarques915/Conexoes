# Auditoria técnica — Conexões – Desenvolvendo Habilidades

Data: 18/12/2026 · Versão auditada: publicada `1797600058-f8c3` · Código: `js/*.js` (52 módulos) + `ferramentas/`.

## 1. Visão geral
- Aplicação web estática (HTML/CSS/JS puro, sem framework nem servidor próprio).
- Todo o JavaScript é concatenado em `js/bundle.js` por `ferramentas/build.py`, na ordem de `ferramentas/ordem-scripts.json`. O build é reproduzível (bundle refeito = publicado).
- Única dependência externa embutida: `js/vendor/pdf-lib.min.js` (PDF no aparelho), carregada sob demanda.
- Funciona sem internet: Service Worker com cache e banco local IndexedDB.
- Nenhum servidor, conta ou nuvem hoje. Todos os dados ficam no aparelho.

## 2. Arquivos e recursos
| Pasta | Arquivos | Tamanho |
|---|---|---|
| assets/characters (roupas dos personagens Caio, Jessye, Lívia, Lucas, Melissa; criança e adolescente) | 109 | 16 MB |
| assets/kids (expressões infantis Téo, Bia, Caio, Jessye, Lia + recortes) | 132 | 12 MB |
| assets/personagens (expressões adolescentes) | 130 | 11 MB |
| assets/ilustracoes (folhas 8×8 e pranchas + índices) | 41 | 23 MB |
| assets/videos (modelagem em vídeo) | 11 | 7,6 MB |
| assets/scenarios (15 cenários, 2 tamanhos) | 31 | 5 MB |
| assets/ui, icones, fonts | 14 | <1 MB |
| Total do projeto | 548 (479 publicados + fontes/ferramentas) | 78 MB |

Observação: o documento do projeto cita a personagem "Yumi". Ela não existe nos arquivos atuais. Personagens existentes: Téo, Bia, Caio, Jessye, Lia (expressões) e Caio, Jessye, Lívia, Lucas, Melissa (roupas/avatares), mais a professora (adulto).

## 3. Módulos JavaScript (52)
**Base:** utils, gender (concordância), fittext (textos sem quebra), db (IndexedDB), audio (narração/efeitos/música), voice (vozes da nuvem opcionais), icons, scenes/scenery (cenários), chars/avatar (personagens), ui (componentes), app (inicialização e navegação).

**Conteúdo:** content e content2 (10 módulos pedagógicos, 13 emoções), personal (personalização), narrator (roteiro da narradora), stories (10 histórias infantis e 8 adolescentes), situations, calm (espaço de tranquilidade), journey (jornada de independência), games (minijogos), gameicons, illustrations, prancha-imagens, actkit, videos-data/videomodel (vídeo modelagem), mystories (criador de histórias com fotos), aacvoice (voz gravada na prancha).

**Motor e progresso:** engine (rodadas, respostas, estrelas), adaptive (dificuldade por habilidade, níveis 1–5), mastery (domínio e revisão), levels (níveis para o profissional), goals (metas PEI/PTI), hints (dicas no erro), assess (avaliação inicial), wardrobe (loja e guarda-roupa).

**Acompanhamento:** parent (área dos responsáveis, com PIN), pro (área do profissional, sem nuvem), reports, weekly, charts, pdfreport (PDF), xlsx (planilha), tips, diary (diário de emoções), agenda (rotina visual), realmissions (missões casa/escola), usetest (modo teste de uso).

Os 10 módulos pedagógicos atuais: 1 Inteligência emocional · 2 Interação social · 3 Comunicação e linguagem · 4 Histórias para resolver · 5 Lugares e ambientes · 6 Autonomia e vida diária · 7 Desenvolvimento cognitivo · 8 Percepção sensorial · 9 Coordenação motora · 10 Segurança e vida em sociedade. Além deles: Espaço de tranquilidade, Comunicação alternativa (prancha), Histórias com fotos, Vídeo modelagem, Agenda, Diário, Missões, Loja.

## 4. Dados guardados no aparelho

### 4.1 IndexedDB `amigos-do-mundo` (versão 1)
| Store | Chave | Índices | Conteúdo |
|---|---|---|---|
| profiles | id numérico automático | — | Perfil completo do jogador: nome, idade, gênero, nível, estrelas, xp, medalhas, avatar e guarda-roupa, preferências, metas PEI (`goals`), níveis por habilidade (`skillLevel`, `skillStats`, `skillLog`), adaptação, avaliações, jornada, histórias e situações concluídas. |
| attempts | id numérico automático | profileId, ts | Cada resposta: atividade, pergunta, escolha, acerto, dica, tempo, área, nível. |
| sessions | id numérico automático | profileId | Cada rodada: início, fim, estrelas, resumo. |
| settings | key (texto) | — | Configurações gerais e dados por perfil (abaixo). |

Chaves em `settings`:
- Gerais: `pinHash` (PIN dos responsáveis, com hash), `lastBackup`, `unlockAll`, `voiceConfig` (serviço de voz e chaves de API digitadas pelo usuário).
- Por perfil (sufixo = id do perfil): `aacvoice:`, `agenda:`, `agendaDone:`, `diary:`, `hints:`, `pro:` (dados do profissional), `pro-sessoes:` (registros de sessão), `realm:` (missões), `usetest:`, `vm:` (vídeos vistos), `photoConsent:`, `aac:`.

### 4.2 IndexedDB `dh-historias`
Histórias com fotos e gravações da criança. Fica fora do backup comum por decisão de privacidade; tem exportação própria, só com consentimento.

### 4.3 IndexedDB `desenvolvendo-habilidades-voz`
Cache de áudios gerados pelos serviços de voz da nuvem (quando configurados).

### 4.4 localStorage
Só `calm-<idPerfil>`: preferências do espaço de tranquilidade. Entra no backup.

### 4.5 Backup atual
Área dos responsáveis → exporta JSON com profiles, attempts, sessions, settings (sem `voiceConfig`) e `calm-*`. O arquivo é validado antes de importar. Histórias com fotos têm arquivo separado.

## 5. Relacionamentos
```
perfil (profiles.id)
 ├─ attempts.profileId ──── respostas (1 por pergunta)
 ├─ sessions.profileId ──── rodadas
 ├─ settings["<chave>:<id>"] ── agenda, diário, missões, dicas, profissional, sessões do profissional…
 ├─ dh-historias.profileId ── histórias com fotos
 └─ dentro do próprio perfil: metas PEI, níveis por habilidade, medalhas, estrelas, guarda-roupa, avaliações
```
Ponto crítico para a sincronização: os ids são números automáticos do aparelho (1, 2, 3…). Dois aparelhos geram os mesmos números para coisas diferentes. Antes de sincronizar, será preciso dar a cada perfil e registro um identificador único (UUID), sem perder o vínculo com os ids antigos.

## 6. APIs externas e credenciais
| Serviço | Uso | Onde fica a chave hoje |
|---|---|---|
| Google Cloud Text-to-Speech | narração (opcional) | digitada pelo usuário, guardada no aparelho (`voiceConfig`), chamada direto do navegador |
| OpenAI (voz) | narração (opcional) | idem |
| ElevenLabs | narração (opcional) | idem |
| Microsoft Azure (vozes neurais) | narração (opcional) | idem |

Sem esses serviços o jogo usa a voz do próprio aparelho. Nenhuma chave está escrita no código. Mesmo assim, o documento do projeto pede que chamadas com credencial passem por backend protegido: isso entra na etapa do backend.

## 7. Funcionamento sem internet
- `sw.js`: ao instalar, guarda a lista de arquivos essenciais (páginas, código, cenários, expressões, personagens); depois, guarda cada arquivo usado (cache primeiro, rede se faltar). Os índices de ilustrações buscam a versão nova com cópia de segurança. Versões antigas do cache são apagadas ao ativar.
- Vídeos e folhas de ilustração não são baixados na abertura: entram no cache quando usados.
- Pede armazenamento persistente ao navegador (`navigator.storage.persist`).

## 8. O que hoje é só local (precisará de nuvem nas próximas etapas)
Tudo: perfis, respostas, rodadas, metas PEI, níveis, conquistas, loja, agenda, diário, missões, registros do profissional, PIN, histórias com fotos. Não há contas, login, compartilhamento entre aparelhos nem servidor.

## 9. Riscos e decisões que precisam de validação
1. **Identificadores:** ids numéricos precisam virar UUID antes da sincronização (migração dentro do aparelho, reversível).
2. **Fotos da criança:** hoje nunca saem do aparelho. Sincronizar fotos muda essa promessa e exige consentimento específico. Proposta: manter fora da nuvem até decisão explícita.
3. **Chaves de voz:** passar a usar backend protegido; enquanto isso, manter como está (opcional, só no aparelho).
4. **PIN dos responsáveis:** com contas, o PIN continua como trava local do aparelho; a conta passa a ser a identidade.
5. **Área do profissional:** hoje é "sem nuvem" e mora no aparelho da família. Com contas, as observações do profissional passam a pertencer ao profissional e só aparecem para quem tiver autorização.
6. **Backend:** Supabase exige criar conta e projeto (dev e produção) em nome de vocês. Este ambiente não acessa a internet para isso; a criação será feita por vocês, com passo a passo.
7. **Dados reais:** ficam no celular/tablet de quem usa. Antes de qualquer migração, gerar o backup pela Área dos responsáveis e guardar o arquivo.

## 10. Problemas encontrados nesta auditoria
- Tela "Níveis" (Área dos responsáveis), celular de 360 px: um texto de tabela passa 1 px da borda ("Segurança e proteção"). Visual, sem perda de dados. Corrigir na etapa 2.
