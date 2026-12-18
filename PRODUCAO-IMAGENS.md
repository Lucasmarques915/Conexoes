# Biblioteca de personagens (corpo inteiro) — situação

## Coleção infantil (1 a 11 anos) — 45 skins + 5 originais = 50 arquivos
Recortadas das 5 pranchas enviadas, uma imagem por skin, sem legendas, sem divisórias e com fundo transparente.
Todas em PNG 400 × 500 px, na mesma escala (sem ampliar nem reduzir o desenho), com os pés alinhados na mesma linha.
Pasta: `assets/characters/<personagem>/<skin>.png`. O `original.png` é o visual base (o mesmo da skin Casual).

| Personagem | Pasta | Representa no jogo das emoções |
|---|---|---|
| Lucas | `lucas` | Téo |
| Lívia | `livia` | Bia |
| Caio | `caio` | Caio |
| Yumi | `yumi` | Nina |
| Melissa | `melissa` | Lia |

Skins de cada personagem: casual, esportivo, inverno, escolar, explorador, astronauta, profissoes, fantasia, pijama.

A biblioteca anterior (50 imagens `.webp` de Téo, Bia, Caio, Nina e Lia) foi removida. Quem já tinha roupas antigas
recebeu automaticamente a skin equivalente do mesmo personagem; se duas roupas antigas viraram a mesma skin, as
estrelas pagas pela repetida voltaram para a carteira.

## Faixas etárias (metadados de cada imagem)
- 1 a 3 anos: Casual, Inverno, Fantasia e Pijama.
- 4 a 11 anos: todas as 9.
- 12 a 17 anos: nenhuma da coleção infantil (usam a coleção adolescente).

## Qualidade
As pranchas têm 1536 × 1024 px, então cada personagem recortado mede cerca de 430 a 455 px de altura. É nítido nos
tamanhos usados no jogo (até cerca de 280 px na tela). Para telas grandes ou impressão, o ideal é receber cada skin
individualmente em alta resolução (por exemplo 1024 × 1280 px, fundo transparente ou branco liso).

## Coleção adolescente (12 a 17 anos) — 45 skins + 5 originais = 50 arquivos
Recortadas das 5 pranchas adolescentes (fundo branco), uma imagem por skin, sem legendas e com fundo transparente.
PNG 400 × 500 px, na resolução original da prancha (sem ampliar), pés alinhados na mesma linha.
Pasta: `assets/characters/teen/<personagem>/<skin>.png` + `original.png` (igual à Casual).

Skins de cada personagem: casual, streetwear, esportivo, inverno, escolar, explorador, astronauta, profissoes, fantasia.

| Skin | Como libera |
|---|---|
| Casual | grátis |
| Streetwear | 6 estrelas |
| Esportivo (futebol) | 8 estrelas |
| Inverno | 6 estrelas |
| Escolar | 5 atividades concluídas |
| Explorador(a) | medalha "Explorador(a)" |
| Astronauta | conquista especial |
| Profissões (médico/médica) | 12 estrelas |
| Fantasia (super-herói/heroína) | 15 estrelas |

O visual equipado fica guardado separado por coleção (`p.closet.equipped['teen:<personagem>']`), então
mudar a faixa visual no painel dos responsáveis não apaga a escolha infantil nem a adolescente.

## Ainda precisa ser produzido
Nenhuma imagem de personalização está faltando. Sugestões opcionais:
- Professora com as 7 expressões (feliz, triste, medo, brava, surpresa, calma, nojo) para as situações em que ela reage.
- Pijama na coleção adolescente (a prancha adolescente trouxe Streetwear no lugar do Pijama).
