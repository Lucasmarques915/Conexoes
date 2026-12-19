# Desenvolvendo Habilidades — Jogo educativo de habilidades sociais (TEA)

Plataforma educativa em HTML5, CSS3 e JavaScript puro para crianças e adolescentes
com TEA (1 a 17 anos). Funciona sem internet e salva tudo no próprio navegador.

## Como executar

**Opção 1: abrir direto (mais simples)**
Descompacte a pasta e dê dois cliques em `index.html`. Funciona no Chrome, Edge, Firefox e Safari.

**Opção 2: servidor local (recomendado: ativa o modo offline/instalável)**
Na pasta do projeto, rode um destes comandos e acesse `http://localhost:8000`:

    python3 -m http.server 8000
    # ou
    npx serve .

Servido por http(s), o jogo pode ser "instalado" na tela inicial do celular/tablet
(menu do navegador → "Adicionar à tela inicial") e funciona offline após o primeiro acesso.

**Para usar no celular:** hospede a pasta em qualquer serviço de sites estáticos
(GitHub Pages, Netlify, Vercel) e abra o link no aparelho.

## Primeiros passos
1. **Começar** → **Novo jogador**: nome, idade e nível (sugerido pela idade, ajustável).
2. Crie o personagem (salvo automaticamente).
3. No menu, escolha um módulo. Cada rodada tem até 5 situações.
4. **Área dos responsáveis**: no primeiro acesso, crie um PIN de 4 a 6 números.
   Esqueceu o PIN? Use "Esqueci o PIN" (desafio de conta para adultos).

## Reformulação visual (em andamento)
- **Cenários ilustrados em camadas** (`js/scenery.js`): casa, escola, parque, supermercado, festa, restaurante,
  consultório, transporte, além da paisagem de fundo do jogo e de um estúdio colorido por módulo.
- **Ícones próprios** (`js/icons.js`) em estilo único, no lugar dos emojis de navegação, botões, módulos e recompensas.
- **Interface**: botões com relevo e resposta ao toque, cards de módulo com ilustração, transições suaves,
  brilho nas respostas, confete e estrelas na conclusão (desligados em "poucos estímulos").
- **Faixas etárias**: nível 1 com botões maiores e menos texto; nível 4 (adolescentes) com visual mais sóbrio.
- **Personagens ilustrados**: 5 crianças (Téo, Bia, Caio, Nina e Lia) com 7 reações cada (alegria, tristeza,
  medo, raiva, surpresa, calma e nojo), em cartões quadrados de 1024 × 1024. As imagens são paradas (sem animação).
- A criança escolhe qual personagem será ela no jogo (ou continua com o desenho montado peça por peça).
- Emoções sem imagem própria (frustração, confusão, orgulho, ansiedade, tédio e empatia) e a
  Professora Ana aparecem como símbolo ou desenho e não entram nas perguntas de "reconhecer o rosto".
- Nas perguntas de situação, o cartão fica coberto com "?" e a reação só aparece depois da resposta.

## Como trocar as imagens dos personagens
Arquivos em `assets/kids/<criança>-<emoção>.webp` (quadrados). Para pôr versões melhores, substitua os
arquivos mantendo os mesmos nomes e aumente `VERSION` em `js/chars.js`.

## Novo visual (redesign)
- Cabeçalho com o personagem da criança, nome e botões de som e configurações.
- Tela inicial com banner de boas-vindas, cards de Nível, Estrelas e Medalhas, barra até o próximo nível
  e quatro cards: Reconhecer emoções, Situações do dia a dia, Desafios (Comunicação, Histórias e Lugares)
  e Minhas conquistas.
- Menu inferior fixo: Início, Atividades, Progresso e Perfil.
- Arquivos: `css/theme.css` (visual), `js/ui.js` (componentes e telas do menu), `assets/ui/` (ícones 3D),
  `assets/fonts/` (fonte Poppins, licença OFL).

## Expansão (personalização por idade e novos módulos)
- **Personalização** (`js/personal.js`): a idade define a faixa visual (1–6, 7–11, 12–17) e a linguagem.
  A dificuldade (Fácil, Intermediário, Avançado), a duração das rodadas e a forma de participar
  (imagens, texto, áudio) são ajustáveis no cadastro, na introdução de cada módulo e no painel.
- **Módulos ampliados:** Inteligência emocional (voz, sensações do corpo, regulação, pontos de vista),
  Interação social, Comunicação e linguagem.
- **Novos módulos** (`js/content2.js` + `js/games.js`): Autonomia e vida diária, Desenvolvimento cognitivo,
  Percepção sensorial (opcional), Coordenação motora, Segurança e vida em sociedade. Minijogos: sequência,
  classificar/arrastar, memória, diferente, contar, ligar pares, padrões, trajeto, quebra-cabeça, bolhas,
  sons, emoção pela voz e texturas. Tudo que se arrasta também funciona tocando.
- **Histórias e Momentos** (`js/stories.js`): 10 histórias para crianças e 8 para adolescentes.
- **Vivendo Situações** (`js/situations.js`): 7 cenas para crianças e 9 para adolescentes.
- **Meu espaço de tranquilidade** (`js/calm.js`): botão de folha no cabeçalho, em qualquer tela.
- **Minha Jornada de Independência** (`js/journey.js`): missões por faixa etária e rotinas criadas pelos responsáveis.
- **Painel → Personalizar:** nível geral e por módulo, duração, preferências, objetivos, rotinas e momentos que pediram apoio.
- Os personagens adolescentes ainda usam as mesmas 5 crianças; para trocar, adicione imagens novas em `assets/kids/`.

## Personagens adolescentes (15 a 17 anos)
- Biblioteca em `assets/personagens/adolescentes/<personagem>/<emoção>.webp` (feliz, triste, medo, bravo,
  surpresa, calma, nojo) para Téo, Bia, Caio, Nina e Lia.
- A escolha é automática pela idade do perfil: 1 a 14 anos usam `assets/kids/`; 15 a 17 anos usam a biblioteca
  adolescente em todas as telas. Se alguma imagem faltar, aparece a versão infantil do mesmo personagem.

## Loja das Conquistas e guarda-roupa
- `js/wardrobe.js`: 5 personagens (Lucas, Lívia, Caio, Yumi, Melissa) × 9 skins na coleção infantil (`assets/characters/<personagem>/`) e × 9 skins na coleção adolescente, 12 a 17 anos (`assets/characters/teen/<personagem>/`), cada uma com `original.png`; cada skin é um item da loja e a coleção aparece pela idade, com ID, nome,
  descrição, personagem, categoria, faixa etária, preço em estrelas ou forma de desbloqueio (medalha, atividades,
  conquista especial).
- Experimentar, comprar com estrelas (sem compra duplicada e sem saldo negativo), equipar e salvar; voltar ao visual original.
  Saldo = estrelas ganhas − `starsSpent`. As estrelas ganhas continuam valendo para níveis e prêmios.
- O visual equipado aparece na foto de perfil, na tela inicial, no Perfil, nas Conquistas, na recompensa e na loja.
- Responsáveis podem ajustar a faixa visual (Personalizar) sem mudar a idade real.
- Situação das imagens e o que falta produzir: PRODUCAO-IMAGENS.md.

## Concordância de gênero (js/gender.js)
- Palavras que mudam com o gênero são escritas como `{masculino|feminino}`: `"Você está {preparado|preparada}?"`.
- O gênero vem do personagem escolhido (Téo e Caio: masculino; Bia, Nina e Lia: feminino) ou do ajuste
  "Concordância das frases" (Personalizar, na área dos responsáveis).
- A troca é automática em tudo que passa por `U.esc`, `U.toast`, `U.modal`, pela narração e pelo registro das respostas.
  Atividades novas só precisam usar a marcação. Frases neutras não precisam de nada.

## Padrão global das atividades (js/actkit.js + "PADRÃO GLOBAL DAS ATIVIDADES" em css/theme.css)
- Ordem fixa: título (`ActKit.head`) → cenário → situação e pergunta (`ActKit.prompt`) → alternativas
  (`ActKit.options` + `ActKit.option`) → retorno (`#fb`). Celular e tablet: uma coluna; computador: cenário ao lado do painel.
- Espaçamentos, tamanhos, fontes e cantos vêm das variáveis `--ak-*`. Atividades novas devem usar o ActKit.

## Professora
- Imagem única em `assets/kids/adulto.webp` (cartão 1024 × 1024, sorrindo), usada em todas as telas.

## Biblioteca de cenários 3D (js/scenes.js)
- 12 ambientes em `assets/scenarios/<pasta>/` (`<pasta>.webp` 1672 × 941 e `<pasta>-960.webp` para celular):
  classroom, home, playground, supermarket, street, park, restaurant, clinic, public-transport, sports, digital-world
  e emotional-regulation (pasta reservada; `ready: false` até a imagem oficial chegar — nenhuma imagem genérica é usada).
- `Scenes.pick({ setting, place, text })` escolhe o cenário pelo contexto: descrição forte da situação (rua, internet,
  ônibus, parquinho, consultório…) > lugar informado > autorregulação > pistas gerais (casa, sala de aula). Sem cenário
  compatível, continua o desenho neutro. Parque: parquinho até 11 anos, parque e natureza de 12 a 17.
- Faixa etária: 1–3 anos com fundo suavizado (menos detalhe, personagem em destaque); 12–17 com cores mais sóbrias.
- Atividade nova: informe `setting` (id do cenário), `place`, `prompt`, `char`/`chars`, `options` e o retorno.
  Cenário novo: `Scenes.register({ id, name, focus, place })` + imagens na pasta — sem mexer nas telas.

## Ilustrações dos cards (js/illustrations.js + ferramentas/ilustracoes)
- Gerador local com a OpenAI Images API, painel de aprovação e fila com retomada: ver `ferramentas/ilustracoes/LEIA-ME.md`.
- O jogo usa só imagens aprovadas (`assets/ilustracoes/indice.json`), na faixa do aluno; sem imagem, mantém o emoji.
