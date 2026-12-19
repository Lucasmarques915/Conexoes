# Arquitetura do código — Conexões

Atualizado na Etapa 3 (18/12/2026).

## Como o código é montado
- Os módulos ficam em `js/<pasta>/<módulo>.js`.
- `ferramentas/build.py` junta todos, na ordem de `ferramentas/ordem-scripts.json`, em `js/bundle.js`. Ele também atualiza a versão no `index.html` e no `sw.js`.
- Depois de editar qualquer módulo: `python3 ferramentas/build.py` e `node --check js/bundle.js`.
- Cada módulo expõe um objeto global (por exemplo `DB`, `Engine`, `Esquema`). A ordem do build garante que quem usa vem depois de quem é usado.

## Pastas
| Pasta | Módulos | Papel |
|---|---|---|
| `nucleo/` | utils, gender, fittext, icons, ui | Funções comuns, concordância de gênero, textos que cabem, ícones, componentes visuais |
| `dados/` | db, esquema | Banco local (IndexedDB) e mapa de todos os dados |
| `plataforma/` | config, auth, perfis-nuvem, conta-tela | Endereço e chave publicável por ambiente; conta (Nuvem); perfis na nuvem e permissões; aba ☁️ Conta |
| `midia/` | audio, voice, aacvoice | Narração, efeitos, vozes da nuvem, voz gravada da prancha |
| `visual/` | scenes, scenery, chars, avatar, illustrations, prancha-imagens, gameicons-data, gameicons | Cenários, personagens, ilustrações e ícones |
| `conteudo/` | content, content2, personal, narrator, stories, situations, videos-data, tips | Conteúdo pedagógico e roteiros |
| `atividades/` | engine, adaptive, mastery, levels, goals, hints, assess, actkit, games, calm, journey, wardrobe, mystories, videomodel, diary, agenda, realmissions | Motor do jogo, adaptação, metas, conquistas e atividades |
| `telas/` | screens | Telas do jogador |
| `relatorios/` | charts, weekly, reports, pdfreport, xlsx | Análises, gráficos, PDF e planilha |
| `areas/` | parent, pro, usetest | Área dos responsáveis, área do profissional, teste de uso |
| raiz `js/` | app | Inicialização e navegação |
| `vendor/` | pdf-lib | Biblioteca externa (carregada sob demanda) |

## Onde entram as próximas etapas
| Etapa | Pasta / módulo novo | Liga-se a |
|---|---|---|
| 3–4 Backend e contas | `plataforma/config.js` (endereços do Supabase por ambiente), `plataforma/auth.js` | `env.js` define o ambiente |
| 5–6 Perfis, permissões e compartilhamento | `plataforma/perfis-nuvem.js`, `plataforma/convites.js` | `Esquema` diz o que cada papel pode ver |
| 7 Sincronização | `plataforma/sync.js` (fila, tentativas, conflitos) | `DB.onChange` avisa cada gravação; `Esquema` diz o que pode subir |
| 8 Migração | `plataforma/migracao.js` (UUID, backup antes, retomada) | `DB.exportAll` / `importAll` |
| Notificações | `plataforma/notificacoes.js` | aplicativo Android |

`plataforma/config.js` já existe (Etapa 3). Os outros módulos são criados na etapa correspondente, com código que funciona.

## Banco na nuvem
O esquema do Supabase está em `supabase/migrations/`, com testes em `supabase/testes/`. Ver `supabase/LEIA-ME.md`.
Cada dado marcado `nuvem` no `Esquema` tem a sua tabela (`tabela:`); as chaves extras do perfil vão para `dados_crianca`, e a lista aceita pelo banco é conferida pelo teste `plataforma.py`.

## Pontos de integração já preparados
- **`DB.onChange(fn)`**: toda gravação, exclusão e limpeza no banco principal avisa `{ store, op, key, ts }`. Devolve uma função para parar de ouvir. Hoje ninguém ouve, então nada muda no jogo.
- **`DB.settings.del(key)`**: apaga uma chave.
- **`Esquema`**: registro de cada dado (categoria, finalidade, retenção, `sincronizar`: `nuvem` | `aparelho` | `nunca`).
  - `Esquema.limparChaves(id)`: apaga todas as chaves extras de um perfil. A Área dos responsáveis chama isso por último ao excluir um perfil.
  - `Esquema.registro(chave)`: diz a qual registro uma chave pertence.
  - Regra: chave nova em `DB.settings` ou `localStorage` precisa entrar no esquema. O teste `esquema.py` confere.
- **`env.js`** (só no ambiente de testes): `CONEXOES_ENV.dbSuffix` separa os bancos de teste dos reais.

## Serviços externos
- Vozes da nuvem (Google, OpenAI, ElevenLabs, Azure): chamadas em `midia/voice.js`, com a chave digitada pelo usuário. Na etapa do backend passam por uma função protegida.
- Nenhum outro serviço externo. `pdf-lib` vem junto com o jogo.
