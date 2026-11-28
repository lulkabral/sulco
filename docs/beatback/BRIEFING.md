# Beatback 2026 · briefing (estado na v20, 27/11/2026)

## 1. O produto

- **sulco** (sempre em minúsculas), tagline "seu mês em música". A pessoa digita o username do Last.fm e o site gera tudo no navegador. Sem login e sem banco de dados.
- **Beatback 2026** é a retrospectiva do ano, com estreia em 01/12/2026. Ele usa só dados públicos do Last.fm (scrobbles, top artistas, álbuns e músicas, tags como gêneros, comparação com 2025) e prévias de 30 s do Deezer tocando enquanto as cenas passam.
- Chamamos de **"ano"** mesmo sem dezembro, porque a estreia é em 1º de dezembro.
- O formato é um Stories em tela cheia: toque à direita avança, à esquerda volta, segurar pausa e os discos desaceleram. No fim, a pessoa escolhe um pôster e baixa em 1080 × 1920.
- O código antigo do site está em `contexto-original/codigo/` (BeatbackStory.tsx, poster-cards.ts, story-themes.ts, animacoes.css e outros). O visual antigo está em `contexto-original/beatback-antigo-no-site/`.

## 2. A história (roteiro da v10)

A estrutura é um disco: **Abertura → Lado A (como você ouviu) → Intervalo (virar o disco) → Lado B (quem tocou você) → Contracapa → faixa escondida**. As barras de progresso são agrupadas assim, e a faixa escondida não aparece nas barras.

| # | id | Cena | Fundo | Grafismo | Sai com |
|---|---|---|---|---|---|
| 0 | agulha | "Oi, @luan. Seu 2026 está prensado." Toca-discos e botão ▶ Tocar meu ano | sala escura | (o toca-discos) | entra no rótulo |
| 1 | primeira | A primeira música do ano (1º de janeiro, 0h14), capa com disco saindo da capa | meia-noite | — | entra no rótulo |
| 2 | total | "Você deu play em… 2.638 músicas." "Uns 6 dias de disco girando sem parar." Disco subindo do rodapé | âmbar | estroboscópio em volta do disco | entra no rótulo |
| 3 | marcos | 1.000º play, 100º artista, maior dia | meia-noite | — | entra no rótulo |
| 4 | loop | "Teve um dia em que você não conseguiu parar." 23× num dia | terracota | (toca-discos com braço) | entra no rótulo |
| 5 | passaporte | 14 países em carimbos | âmbar | — | **giro do prato** |
| 6 | generos | Faixas "rock · rock ·" em tela cheia, depois a frase, depois as divisórias "Meus gêneros." com o tamanho pelo peso | lilás claro | respingos no canto | **ondas do sulco** |
| 7 | cult | "Agora, um segredo da sua estante." 4.312 ouvintes, selo cult | lilás escuro | matriz gravada | entra no selo |
| 8 | tipo | Mesa de som com 4 canais, "Colecionador de Estante." | vinho | — | **ondas do sulco** |
| 9 | virar | "Fim do lado A. Vira o disco." O disco gira de A para B | sala escura | adaptador de 45 | entra no rótulo · lado B |
| 10 | top | "Minhas músicas do ano." A nº 1 fica pro fim, depois a hero com a capa | papel | sulcos (auge) | contínuo · a capa atravessa |
| 11 | musica | Kryptonite, 142×, "o auge foi em 27 de maio" | degradê azul | sulcos com anel âmbar | entra no rótulo |
| 12 | descobertas | 214 artistas novos, esteiras de capas | âmbar | — | **giro do prato** |
| 13 | palpite | "Quem você acha que foi o seu artista do ano?" 3 opções | papel | estroboscópio pequeno | contínuo · a foto vira o disco |
| 14 | artista | Green Day, disco gigante, ingresso "fila 1" | degradê oliva | (o disco) | entra no rótulo |
| 15 | escalacao | "Quem mais tocou no meu prato." 5 discos | meia-noite | — | entra no rótulo |
| 16 | estante | "Os discos da minha estante." Grade 2 + 3 com etiquetas de preço e a lista | terracota | — | entra no rótulo |
| 17 | cores | "Cada capa deixou uma cor." O vinil splatter da pessoa com o selo no rótulo | sala escura | respingos nas laterais | entra no rótulo |
| 18 | par | Par de vinil: 87% de sintonia com @mari, botão Set B2B | vinho | — | entra no rótulo |
| 19 | fim | "Esse foi o seu 2026." Depois as abas **Prensagem / Selo**, Baixar pôster, Ver de novo, +1 faixa | sala escura | (pôsteres) | entra pelo furo |
| 20 | escondida | Faixa escondida: "Lembra dessa?" A música mais tocada de 2025 que sumiu em 2026 | quase preto | braço e agulha | — |

**Tom do texto:** nas stories, a narração fala com "você". **No que vira print** (listas e pôsteres), o texto fica em **primeira pessoa**: minhas músicas, meus artistas, meus discos, meus gêneros, meu álbum do ano, meu gênero.

## 3. Os selos (o "rótulo" da pessoa)

Família de 13 selos. Cada pessoa recebe um principal, que vira o **rótulo do próprio vinil**. O desenho é um rótulo de papel com o catálogo em arco em cima ("BEATBACK 2026 · Nº 01/13"), um ícone, o furo, o nome em minúsculas e o dado em arco embaixo.

**cult**, underground, ufanista, gringo, hispânico, clubber, **old school** (que antes se chamava máquina do tempo e depois alma de sebo), antenado, monogâmico, onívoro, disco riscado, corujão e maratonista. A regra de cada um está no array `SEALS` da v10. O paradão foi removido. Latino virou hispânico.

## 4. O vinil splatter da pessoa

- É um gerador em canvas (`drawVinyl`) feito para parecer splatter de verdade: base, pelotas que viram leques de riscos saindo do centro (`comet`), gotas, manchas, sulcos com intervalos entre faixas, área lisa perto do rótulo, borda e um reflexo sutil.
- Tem as receitas Clássico, Meio a meio, Explosão, Fumaça, Translúcido e Cores do ano. Estão em `prototipos/beatback-vinil.html`.
- **As cores vêm das capas do ano** da pessoa, e a semente vem do username, mas não aparece em lugar nenhum.
- O rótulo do vinil **é o selo** da pessoa (`vinylWithSeal()`).
- Por desempenho, o disco é desenhado **uma vez** num canvas de 1200 px e reaproveitado (`vinylBitmap()`).

## 5. Pôsteres (contracapa)

A pessoa escolhe entre os dois:
- **Prensagem** (fundo sala escura): cabeçalho "beatback 2026 / prensagem nº 0417", logo "beatback." grande, capa do álbum do ano inclinada com o adesivo "meu gênero: rock", vinil com selo e o **estroboscópio do prato em volta**, legenda "meu álbum do ano · Americana", duas listas (meus artistas e minhas músicas, top 5, sem subtítulo) e o rodapé "dados: Last.fm · sulcofm.com.br · logo".
- **Selo** (o fundo é a **cor do rótulo do selo** da pessoa, rosa no cult): disco gigante sangrando pelo topo, capa com adesivo, legenda "meu álbum do ano · Americana … nº 0417", logo, as duas listas e o rodapé.
- **Sem lista de álbuns nos pôsteres.** Quem quiser mostrar álbuns, gêneros ou artistas tira print das cenas de lista, que foram feitas para isso.
- Os pôsteres e as cenas de lista deixam uma **faixa de respiro** para a pessoa escrever por cima no Instagram.

## 6. Cenas de lista (feitas para print)

`top`, `escalacao`, `estante` e `generos` (no estado final) têm composição de pôster, título em primeira pessoa e um rodapé fixo e igual em todas: "**beatback.** · nº 0417" à esquerda e "sulcofm.com.br" à direita.
- Nomes longos ficam numa linha com reticências, e "(feat. …)" e "- Remastered" saem do título (`clean()`).
- Gêneros: o **tamanho da fonte segue a porcentagem** (5 + pct × 0,3 cqw).
- Estante: grade **2 + 3** com etiquetas de preço "nº 1 … nº 5" e a lista embaixo.

## 7. Grafismos (fundos que tocam)

Catálogo em `prototipos/beatback-grafismos.html`:
- **Sulcos:** anéis com intervalo, e o anel de destaque é o mês do auge.
- **Borda do disco:** um disco gigante entrando pelo canto.
- **Estroboscópio:** os pontos da borda do prato.
- **Janela da capa:** o furo de capa de compacto.
- **Braço e agulha.**
- **Adaptador de 45.**
- **Respingos** nas cores do vinil.
- **Matriz gravada** com o número da prensagem.

Regras:
- Um grafismo por cena, no máximo.
- Sempre sangrando pela borda.
- Nunca passa por trás de texto nem do cabeçalho do topo (a área de logo e "tocando agora").
- Cor chapada, no máximo duas cores da paleta.
- Nas stories gira devagar (fator 0,06 a 0,35 da rotação dos discos) e para quando a pessoa segura a tela. No print fica parado.
- No código, `GFX.sulcos / strobe / aranha / respingos / braco / matriz` em coordenadas 90 × 160 (9:16), mapeados por cena em `GFMAP`.

## 8. Transições: tudo nasce do disco

Princípio: **saída coreografada.** Primeiro o texto da cena velha sobe e some em cascata (cerca de 260 ms, com 18 ms entre os elementos), depois o gesto principal, e por fim a cena nova entra com os elementos em tempos (beats).

| Nome | O que faz | Quando usar |
|---|---|---|
| **entra no rótulo** (`disc`) | A câmera entra no rótulo de um disco da cena: círculos na cor do vinil e depois na cor da próxima cena crescem dali, e a cena velha dá zoom de 1,6. | Sempre que houver disco na cena. É a principal. |
| **rótulo no prato** (`label`) | Um rótulo cai girando no centro e cresce. | Cena sem disco. |
| **contínuo** (`push` + share) | Um elemento compartilhado (capa, foto) atravessa de uma cena para a outra num arco enquanto as cenas deslizam. | Quando o mesmo objeto continua na próxima cena. |
| **giro do prato** (`giro`) | As duas cenas giram juntas em volta de um eixo bem abaixo da tela, como fatias do mesmo disco. | Para mudar de assunto. |
| **ondas do sulco** (`sulco`) | A cor nova entra em faixas concêntricas a partir do toque. | Revelações (antes do cult e do virar o disco). |
| voltar | Desliza para a direita. | Toque à esquerda. |

**Vetadas:** tombo (caixote), fatias (tiras), pilha, "vem por cima" e qualquer transição aleatória que não seja do mundo do disco.

**Regras técnicas:**
- Só transform e opacity.
- Easing principal `cubic-bezier(.76,0,.24,1)`, entrada `cubic-bezier(.16,1,.3,1)`, saída `cubic-bezier(.55,0,.8,.2)`.
- A cena velha continua girando durante a transição.
- Só gira o que está na cena atual.
- O nome da transição aparece embaixo, mas só no protótipo.

## 9. Motor do protótipo (como a v10 funciona)

- Um único arquivo HTML. O celular é `.phone{container-type:size}`, e as medidas são em cqw e cqh.
- O roteiro fica em `S = [{id, th (tema), dur:[ms por tempo | null = espera], np:[tocando agora por tempo], out:{k, sel, share, name}, html}]`.
- Elementos com `data-b="k"` ganham `.on` no tempo k. `data-x` ganha `.gone` (sai). `data-y` ganha `.sh`.
- Funções: `go(i)`, `applyBeat(k)`, `advance()`, `run(o, old, n)` (transições), `share()` (elemento compartilhado), `exitText()`, `ripple()` e `circles()`.
- Para testar há o gancho `window.__bb = {go, applyBeat, S, pause, el}`. Para ver o estado final de uma cena: `__bb.pause(true); __bb.go(i)` e depois `applyBeat(k)` em todos os tempos.

## 10. O que aprendemos com o Wrapped (2021–2025) e já aplicamos

1. O cartão para postar fala em primeira pessoa.
2. As pessoas escrevem por cima do cartão, então é preciso deixar espaço livre.
3. O esqueleto é fixo e só a roupa muda. O rodapé fica no mesmo lugar em todos os cartões.
4. Todo número vem traduzido em tempo ou momento (dias, data do auge, "desde fevereiro").
5. O tamanho mostra o ranking (gêneros, grade de álbuns).
6. Uma palavra só para o gênero.
7. Cortar nomes sem dó.

O fundo nunca é só uma cor chapada, e por isso criamos os grafismos. Detalhes em 04-REFERENCIAS.md.

## 11. Em aberto / próximos passos possíveis

- Testar a v10 em celular de verdade, sobretudo os grafismos em telas mais altas que 9:16.
- Avaliar o "número em camadas" (o total repetido como sulcos coloridos) na cena total.
- Spec final para o Claude Code: roteiro, cores e composição de cada cena, durações, curvas, regras de selo e vinil, layouts dos pôsteres.
- Visual do Set B2B, que ainda está antigo.
- Percentil "top X%": o Last.fm não fornece. Só daria com dados agregados do próprio sulco.

## 12. O que mudou na v11 (base atual: `prototipos/beatback-v11.html`)

- **Grafismos fortes** (`G2` + `P(cx, cy, W, peça)`): peças do toca-discos em cor chapada e grandes, no espírito dos Wrapped 2024/25, posicionadas pelo centro em cqw/cqh. Peças: `sulcos` grossos, `pontos` (estroboscópio), `aranha` (adaptador de 45), `matriz` (nº da prensagem em volta do selo) e `BAND` (faixas atrás do par). Entram girando do canto e saem junto com o texto.
- Grafismo em 17 das 21 cenas. Sem grafismo de propósito: agulha (o toca-discos já é a peça), passaporte (carimbos e bandeiras), artista (disco gigante) e fim (pôsteres).
- **Gêneros:** as faixas "rock" ficam entre o topo e o rodapé, a aba "nº 1 · 41%" foi para a direita (não cobre mais o nome de cima) e os respingos saíram do cabeçalho.
- **Passaporte:** bandeira de cada país dentro do carimbo; carimbos sem se encostar.
- Rodapé das listas só aparece no tempo certo.
- **Modo enxuto** (só no protótipo): link "ver versão enxuta" na primeira tela. Proposta de corte: marcos, tipo, descobertas e par (20 → 16 faixas). "Cores" pode virar parte do cult. Plano visual: https://claude.ai/artifact/REh7J7Cmwz4VkLTdmo9LgA
- Conferência automática (`check.py`): texto × texto, texto × grafismo, texto × topo e texto fora da tela, em todos os tempos de todas as cenas. Zero erros na v11.

## 13. O que mudou na v12 (base atual: `prototipos/beatback-v12.html`)

- **Cortes aprovados e aplicados:** marcos, tipo (mesa de som), descobertas e par de vinil saíram. Roteiro agora: agulha, primeira | **lado A:** total, pilha, loop, passaporte, gêneros, cult | virar | **lado B:** top, música, palpite, artista, escalação, estante, cores | fim | escondida. São 17 faixas mais a escondida. Os lados das barras são calculados pelo id, não pela posição.
- **Cena nova `pilha` (medidor), logo depois do total**, com fundo papel: "Se cada 44 minutos virasse um LP…" → "81 cm. São 203 LPs empilhados." → "Quase um violão em pé."
  - Conta: minutos ÷ 44 min por LP × 4 mm de disco com capa (`LP_MIN`, `LP_MM`). A conta aparece em letra pequena na própria cena.
  - Comparação automática pelo tamanho (`COMP`): caixa de som 30 cm, ukulele 55 cm, violão 1 m, pessoa 1,70 m, porta 2,10 m, andar de prédio 3 m, girafa 5,5 m, prédio de 3 andares 10 m. Escolhe o mais próximo e escreve "Quase…" (abaixo de 93%), "Do tamanho de…" (até 107%) ou "Mais alto que…".
  - Visual: régua de parede que se adapta à escala, pilha de LPs caindo um a um com as cores das capas, marca tracejada com a altura e a silhueta do objeto na mesma escala, em terracota.
  - Só no protótipo: botões 8.929 / 20.000 / 60.000 min no topo para testar a escala.
- Conferência da v12: zero sobreposição em todas as cenas e tempos; transições sem sobras.
- Link v12: https://claude.ai/artifact/486frFnpbAAUmb7mrq6GRe

## 14. O que mudou na v13 (base atual: `prototipos/beatback-v13.html`)

- **Abertura nova (referência: Wrapped 2025 "visual mixtape"/mídia física):** a tela abre com a **capa do disco do ano** (âmbar, sulcos em terracota, "beatback." e "o seu 2026 em 17 faixas"), o vinil saindo dela com o estroboscópio em volta e o selo redondo "prensagem nº 0417 · edição de 1". Ao tocar ▶, a capa sai voando e o disco vai para o centro antes de entrar no rótulo.
- **Halo:** nas cenas com disco (abertura, primeira, loop, música), o grafismo agora fica **em volta do próprio disco**, concêntrico, gira junto e entra em ondas depois do disco. Não encosta mais. (`s.halo = {sel, size, b, k, svg}` com `HALO.pontos` e `HALO.ecos`.)
- Peças de canto entram **rolando da borda** (`--dx/--dr`).
- **Adaptador de 45 (a "direção de carro") saiu.** No lugar entrou o `rotulo` (rótulo com texto em arco): "LADO A · 33⅓ RPM" no virar e "SEÇÃO ROCK · SEBO DO SULCO" na estante. Os gêneros ficaram sem grafismo, porque as divisórias já ocupam a tela.
- **Títulos das listas em destaque** (`LH`): "beatback. top 5 · nº 0417" e o título grande "Meus artistas / de 2026.", com o 2026 vazado na cor de destaque. Vale para músicas, artistas, discos e gêneros.
- **Artista do ano:** palco atrás (luzes e silhuetas da banda) e o disco na frente. No site, entra a foto do artista do Deezer em duotone nas cores da cena.
- **Cores do ano:** o disco começa em branco, as tintas giram em volta e são jogadas no disco, cada uma vira um respingo e no fim aparece o vinil splatter de verdade com o selo.
- Link v13: https://claude.ai/artifact/3qUEmWMLGRMeP6wWHoJ4JF

## 15. O que mudou na v14 e o que está em decisão

- **Cor do pôster à escolha:** uma coluna com 10 cores ao lado do pôster (`PTHEMES`: sala, rosa, âmbar, cobalto, turquesa, terracota, papel, lilás, meia-noite, vinho). Cada cor traz bg, tinta, destaque e ponto. Prensagem e Selo guardam a cor de cada um.
- **Faixa escondida:** um disco azul grande sobe do rodapé com a capa no rótulo ("lado 2025"), o braço desce, o disco começa a girar e a música entra no "tocando agora". O texto e os botões ficaram em cima.
- Link v14: https://claude.ai/artifact/WFTkB9jiB4BMqTdVs3gdUi
- **Revisão de design (aprovada, aplicada na v15):** https://claude.ai/artifact/D9LSK3zxZPRF6tJpnuXx7E
  - Transições: "entra no rótulo" estava em 10 de 17 trocas. A proposta deixa o rótulo em 5 e cria 7 transições novas: match cut do disco, mergulho no sulco, agulha risca, carimbo, capa desliza, braço varre e tinta.
  - Paleta: A Vinil colorido (recomendada), B Loja de discos anos 70, C Evolução da atual. O #14110E sai em todas.
  - Fundos: disco gigante tom sobre tom, blocos de capa, brilho do vinil, barras do som e cor da capa.

## 16. O que mudou na v15 (base atual: `prototipos/beatback-v15.html`)

- **Paleta Vinil colorido** (aprovada): cobalto #2B4BFF, rosa #FF4FA3, âmbar #FFB21E, tomate #FF5A36, turquesa #19C8E0, lilás #B79BFF, creme #FFF6E8 e preto neutro #0D0D12. As cores antigas foram trocadas no arquivo inteiro. O #14110E marrom saiu.
- **Tema por cena** (`SCN` → `PT`): abertura e virar em cobalto · primeira, cult, cores e pôster em preto · total em âmbar · pilha, músicas e palpite em creme · loop e discos em tomate · passaporte em turquesa · gêneros em lilás · artistas em rosa · música do ano e faixa escondida com a cor da capa.
- **Mapa de transições** (`OUT`): match cut do disco (primeira→total), mergulho no sulco (total→pilha), agulha risca (loop→passaporte), carimbo "gêneros" (passaporte→gêneros), braço varre com pivô no canto de cima à direita (música→palpite), capa desliza com a capa do álbum nº 1 (artistas→discos) e tinta (discos→cores). "Entra no rótulo" ficou só em abertura, vira o disco, artista, cores e furo.
- **Fundos** (`BGS`): disco gigante tom sobre tom (total, pilha, virar), brilho do vinil com faixas de luz se mexendo devagar (abertura, cult, cores), barras do som dançando na base ou na lateral (loop, passaporte, artistas; no site, ligadas ao áudio da prévia), cor da capa em faixas (música, artista, escondida) e bloco de capa na estante. Os gêneros ficaram sem bloco, porque ele encostava no título.
- Cada cena virou um contexto de empilhamento próprio (`.sc{isolation:isolate}`), para nada da cena velha aparecer por cima durante a troca.
- Pôster: as 9 cores seguem a paleta nova (preto, rosa, cobalto, âmbar, tomate, turquesa, lilás, creme, noite).
- Link v15: https://claude.ai/artifact/FgoDsMPLEokyt9vnhavX9N

## 17. O que mudou na v16 (base atual: `prototipos/beatback-v16.html`)

- **As barras de som saíram** (o Luan não gostou nos artistas nem no passaporte). O loop e os artistas ganharam o fundo de disco gigante tom sobre tom. Nos artistas, os sulcos saem da direita (`--gx:118%;--gy:62%`).
- **Passaporte de viagem:** o título virou "Seu passaporte tem 14 carimbos." (o 14 conta). Embaixo vem um mapa-múndi de pontos (`WORLD`, a partir dos retângulos de `LAND`), com o pino "VOCÊ" no Brasil e rotas tracejadas até cada país. Depois a frase "38% é daqui. O carimbo mais inesperado: Coreia do Sul." Por último, a **página do passaporte** entra de baixo: creme com trama de segurança, cabeçalho "passaporte musical · república do sulco · nº 0417" e os carimbos com bandeira (`STAMPS2`).
- **Transição nova "próximo destino" (`voo`), no lugar do carimbo:** um avião cruza a tela na diagonal, a esteira dele (na cor dos gêneros) se estende com "voo bb2026 · próximo destino: gêneros" e depois se abre até cobrir a tela. Ficou mais suave que o carimbo.
- Link v16: https://claude.ai/artifact/1vWEiwH4sEWyfpVMSfscsa

## 18. O que mudou na v17 (base atual: `prototipos/beatback-v17.html`)

- **Cores do ano:** depois que as tintas caem, o disco **vira** (rotateY, como do lado A para o B) e o verso mostra o vinil splatter prensado com o selo (`.pflip` / `.pface` / `.pback`). A frase final entra depois da virada.
- **Meus artistas como cartaz de line-up de festival:** fundo cobalto limpo, sem os sulcos que o Luan achou poluídos. "Palco sulco · line-up do meu ano". O tamanho do nome é o ranking: o nº 1 vem em âmbar e maior, com "headliner", e o 3º e o 4º dividem a mesma linha. Os nomes aparecem de baixo para cima e o nº 1 chega por último. O nome se ajusta ao comprimento (`fit`). Um disco âmbar nasce do rodapé como um sol de palco, e o rodapé fica em tinta escura sobre ele. A saída continua sendo "capa desliza".
- Link v17: https://claude.ai/artifact/2MzCFsScpgQFkN4cvVJrq5

## 19. O que mudou na v18 (base atual: `prototipos/beatback-v18.html`)

- **Meus artistas:** cada artista tem a sua linha (o 3º e o 4º não dividem mais a linha) e a sua **foto**. O nº 1 ganha uma foto grande quadrada com borda âmbar, "nº 1 · headliner", o nome em âmbar e "269 plays · desde 8 de janeiro". Do 2º ao 5º, a foto é redonda e o nome vai diminuindo com a posição. No site, a foto vem do Deezer (`picture_xl`) em duotone nas cores do disco do artista. No protótipo, um retrato desenhado ocupa o lugar dela, para não usar foto real. O disco-sol do rodapé saiu para dar espaço.
- Link v18: https://claude.ai/artifact/PUFuwPQ6CGUmU5umhe2S9Y

## 20. O que mudou na v19 (base atual: `prototipos/beatback-v19.html`)

- **"2026" dos títulos das listas agora é cheio, não vazado,** na cor de destaque da cena (`--y26`): cobalto nos gêneros (lilás), tomate nas músicas (creme), âmbar nos artistas (cobalto) e creme nos discos (tomate). O contorno vazado sumia no celular.
- Link v19: https://claude.ai/artifact/8mNqjfyWUXyNcpbFVMeCy6

## 21. O que mudou na v20 (base final: `prototipos/beatback-v20.html`)

- **Revisão de transições:** com CPU normal, as 17 trocas rodam a 60 fps. Com CPU 4× mais lenta, o quadro médio fica entre 16,7 e 18 ms, com no máximo 1 ou 2 quadros perdidos por troca.
- O único engasgo era cores → fim, porque o pôster era montado no meio da troca (um quadro de 150 ms). Agora **a próxima cena é pré-montada escondida** quando a troca anterior termina, num momento livre (`prebuild`). Com isso, o pior quadro caiu para 50 ms.
- Só a abertura do disco do artista anima `clip-path`. É um elemento só e mede bem.
- **Plano para o site:** `05-PLANO-CLAUDE-CODE.md`, com o prompt para o Claude Code, o roteiro, as transições, os selos, os pôsteres, os dados novos, as etapas e os critérios de aceite.
- Link v20: https://claude.ai/artifact/2nqL1Zj8FqzJRufHYbn6G4
