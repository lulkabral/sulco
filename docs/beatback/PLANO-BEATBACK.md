# Beatback 2026 · plano de implementação para o Claude Code

Versão do protótipo aprovado: **v20** (27/11/2026) · https://claude.ai/artifact/2nqL1Zj8FqzJRufHYbn6G4. Estreia: **01/12/2026**.

---

## 0. Prompt para colar no Claude Code

> Você vai substituir o Beatback 2026 atual do sulco (Stories em tela cheia em `components/beatback/` e `lib/beatback/`) pela versão aprovada no protótipo `docs/beatback/beatback-v20.html`. A especificação completa está em `docs/beatback/PLANO-BEATBACK.md` (este arquivo). Leia os dois antes de escrever qualquer código.
>
> Regras:
> 1. O protótipo é a fonte da verdade visual e de movimento. Abra o HTML no navegador, passe a história inteira e use o gancho `window.__bb` (go, applyBeat, pause) para inspecionar cada cena. Medidas em `cqw`/`cqh` valem como estão: o celular é um container `container-type: size`.
> 2. Reaproveite o que já existe e funciona: o loader de dados do Last.fm, o áudio das prévias (`usePreviewAudio`), `vinyl-splatter.ts`, `CountUp`, i18n, `lib/recap/helpers` (canvas) e o fluxo de exportação. Troque o resto.
> 3. Trabalhe em etapas, na ordem da seção 12. Ao fim de cada etapa: `npm run lint`, `npm run typecheck` (ou `tsc --noEmit`), os testes e uma conferência visual no navegador em 390 × 844. Faça um commit por etapa.
> 4. Não invente cenas, cores nem textos fora deste plano. Quando um dado não existir para a pessoa, siga a regra de "pular cena" da seção 4.
> 5. Animação só com `transform` e `opacity` (a única exceção está anotada na seção 7). Nada de animar layout.
> 6. Privacidade: o @ aparece só na saudação da primeira tela. Em nada que vira imagem.
> 7. Antes de dizer que terminou, rode o roteiro inteiro e confira os critérios de aceite da seção 14.

---

## 1. Fontes da verdade

| O quê | Onde |
|---|---|
| Visual, textos, tempos e transições | `docs/beatback/beatback-v20.html` (protótipo único, autocontido) |
| Decisões e histórico | `docs/beatback/BRIEFING.md` (o 01-BRIEFING do projeto) |
| Gerador do vinil splatter | `vinyl-splatter.ts` (já no site) + receitas em `beatback-vinil.html` |
| Selos | array `SEALS` e `sealLabel()` no protótipo |

**Coloque no repositório:** `docs/beatback/beatback-v20.html`, `docs/beatback/PLANO-BEATBACK.md` e `docs/beatback/BRIEFING.md`.

---

## 2. Identidade (obrigatória)

- Conceito: **loja de discos viva**. Tudo vem do vinil: disco, sulco, rótulo, capa, selo, braço, agulha, prato.
- Tipografia: **DM Sans 800** nos títulos e números (letter-spacing de −0,045em a −0,065em), **DM Sans 500** no texto e **DM Mono 500** só em rótulos pequenos, em caixa alta e espaçados. Nunca serifa nem letra manuscrita.
- Sempre creditar o Last.fm. Nunca usar "Wrapped" nem o nome, o logo ou as cores do Spotify (nada de verde neon).
- Proibido no visual: grão ou textura, fita crepe, adesivo com sombra deslocada, vidro fosco, brilho difuso e **caixa de destaque atrás de título**.

### 2.1 Paleta "Vinil colorido" (aprovada; substitui as cores antigas do Beatback)

| Token | Hex | Uso |
|---|---|---|
| `cobalto` | `#2B4BFF` | abertura, vira o disco, artistas |
| `rosa` | `#FF4FA3` | vinil, destaques |
| `ambar` | `#FFB21E` | total, destaque principal, logo |
| `tomate` | `#FF5A36` | loop, discos |
| `turquesa` | `#19C8E0` | passaporte, vinil |
| `lilas` | `#B79BFF` | gêneros |
| `creme` | `#FFF6E8` | pilha, músicas, palpite; texto claro |
| `preto` | `#0D0D12` | primeira música, cult, cores, pôster; texto escuro |

O antigo `#14110E` (preto amarronzado) **sai** do Beatback. O resto do site não muda.

### 2.2 Temas por cena (`PT` no protótipo)

Cada tema tem `bg`, `ink` (texto), `acc` (ponto final, números, rótulos), `vin` (cor do vinil da cena e da transição) e `y26` (a cor do "2026" nos títulos das listas; quando não houver, usa `acc`).

| Tema | bg | ink | acc | vin | y26 |
|---|---|---|---|---|---|
| cob | cobalto | creme | âmbar | rosa | âmbar |
| preto | preto | creme | âmbar | rosa | — |
| cult | preto | creme | lilás | rosa | — |
| amb | âmbar | preto | preto | cobalto | — |
| creme | creme | preto | tomate | cobalto | tomate |
| tom | tomate | preto | creme | turquesa | creme |
| turq | turquesa | preto | preto | rosa | — |
| lil | lilás | preto | preto | rosa | **cobalto** |
| track | faixas da capa da música do ano | creme | âmbar | rosa | — |
| artist | degradê da cor da foto | creme | âmbar | cobalto | — |
| hidden | faixas da capa da faixa escondida | creme | âmbar | cobalto | — |

`track`, `artist` e `hidden` usam **a cor da capa**. Reaproveite `sceneColorFrom()` e `sampleCoverRgb()`. O protótipo usa cores fixas de exemplo.

---

## 3. Formato e navegação

- Stories em tela cheia. No computador, uma moldura 9:16 no centro. Dentro dela, tudo é medido em `cqw`/`cqh` (`.phone { container-type: size }`).
- Toque à direita (x > 33%) avança **um tempo** (beat); no último tempo, avança de cena. Toque à esquerda volta de cena. Segurar (> 230 ms) pausa: os discos desaceleram até parar e as animações contínuas param.
- Teclado: setas, Espaço (pausa) e M (som).
- Topo fixo: barras de progresso **agrupadas por lado** (abertura · Lado A · intervalo · Lado B · contracapa; a faixa escondida não tem barra), o logo do sulco, a pílula "tocando agora" e a linha `BEATBACK 2026 · Nº 0417` / `LADO A · FAIXA 05`. Sobre fundos claros (âmbar, creme, turquesa, lilás, rosa e tomate), o logo usa tinta escura.
- Cada cena tem **tempos**: `dur` = quanto cada tempo dura em ms (`null` = espera o toque). Elementos com `data-b="k"` ganham `.on` no tempo k; `data-x="k"` ganha `.gone`.
- Prévia de 30 s do Deezer com crossfade conforme o `np` de cada tempo. Reaproveite `usePreviewAudio`.
- Reduzir movimento (`prefers-reduced-motion`): sem transições nem giros; tudo aparece no estado final.

---

## 4. Roteiro (17 faixas + faixa escondida)

| # | id | Lado | Tema | Tempos (ms) | Sai com | Pula quando |
|---|---|---|---|---|---|---|
| 1 | `agulha` | abertura | cob | [toque] | entra no rótulo (`.op-disc .lab`) | nunca |
| 2 | `primeira` | abertura | preto | 2600, 2800, 6000 | **match cut do disco** | sem primeiro scrobble do ano |
| 3 | `total` | lado A | amb | 2600, 3000, 6000 | **mergulho no sulco** | nunca |
| 4 | `pilha` | lado A | creme | 2600, 3600, 6500 | giro do prato | nunca |
| 5 | `loop` | lado A | tom | 2600, 3400, 6000 | **agulha risca** | maior repetição num dia < 5 |
| 6 | `passaporte` | lado A | turq | 2400, 2800, 3000, 6000 | **próximo destino** | < 3 países |
| 7 | `generos` | lado A | lil | 2600, 4200, 6500 | ondas do sulco | < 3 gêneros |
| 8 | `cult` | lado A | cult | 2400, 3000, 2200, 6500 | entra no selo (`.seal svg`) | nunca (sempre há um selo) |
| 9 | `virar` | intervalo | cob | 2400, 3200 | entra no rótulo · lado B | nunca |
| 10 | `top` | lado B | creme | 2400, 1800 ×4, 6500 | contínuo · a capa atravessa | < 5 músicas |
| 11 | `musica` | lado B | track | 2200, 2600, 6500 | **braço varre** | nunca |
| 12 | `palpite` | lado B | creme | [toque], 2800 | contínuo · a foto vira o disco | < 3 artistas |
| 13 | `artista` | lado B | artist | 3000 ×3, 6500 | entra no rótulo | nunca |
| 14 | `escalacao` | lado B | rosa | 2200, 1400, 1300, 1300, 1600, 6500 | **capa desliza** | < 5 artistas |
| 15 | `estante` | lado B | tom | 2200, 2200, 2000, 6500 | **tinta** | < 5 álbuns |
| 16 | `cores` | lado B | preto | 2600, 3000, 8000 | entra no rótulo (`.press .vlabel`) | nunca |
| 17 | `fim` | contracapa | preto | 2600, 2800, [toque] | entra pelo furo | nunca |
| — | `escondida` | faixa escondida | hidden | 2400, 2600, 3200, [toque] | — | sem nº 1 de 2025 com 0 plays em 2026 |

Quando uma cena é pulada, a transição de saída da cena anterior cai em "rótulo no prato" (`label`), e as barras e a numeração das faixas são recalculadas a partir dos lados de cada cena (`side`), não da posição.

**Tom do texto:** nas stories, a narração fala com "você". **No que vira print** (listas e pôsteres), fala em primeira pessoa: "Minhas músicas", "Meus artistas", "Meus discos", "Meus gêneros".

---

## 5. Cena por cena

Os textos abaixo são os aprovados, em PT. Coloque todos em `i18n` (`beatback.story`). EN e ES ficam para depois, com as mesmas chaves. Composição, tamanhos e atrasos exatos: copie do HTML do protótipo.

**1 · agulha (abertura).** É a capa do disco do ano: uma capa âmbar de 62 cqw, levemente girada, com sulcos tomate e preto no canto, o texto "LP · 33⅓ RPM", "beatback." grande e "o seu 2026 em 17 faixas". O vinil rosa sai de dentro dela, com o rótulo "s" e o estroboscópio (pontos) em volta. No canto, um selo redondo tomate: "prensagem nº 0417 · edição de 1". Embaixo: "Oi, @luan. / Seu 2026 está / prensado." e o botão "▶ Tocar meu ano". Ao tocar, a capa sai voando para a esquerda, o disco vai para o centro e começa a girar, e depois de 2,6 s entra no rótulo. Fundo: brilho do vinil. Os 17 são o número de faixas da pessoa.

**2 · primeira.** "1º de janeiro · 0h14" (data e hora do primeiro scrobble do ano). "Seu ano começou com essa." Uma capa com o disco saindo dela e o halo de pontos âmbar e turquesa em volta do disco. Nome da música, "artista · essa que está tocando agora" e "Depois daquela madrugada, você voltou nela mais **31 vezes**."

**3 · total.** "Em 2026, / você deu play em…", o número contando (2.638), "músicas. E não parou." e "Isso dá **8.929 minutos**. Uns **6 dias** de disco girando sem parar." Um disco cobalto gigante sobe do rodapé com o estroboscópio em volta. Fundo: disco gigante tom sobre tom.

**4 · pilha (medidor).** "Se cada 44 minutos / virasse um LP…" → "**81 cm**" → "São 203 LPs empilhados." Uma régua de parede que se adapta à escala, a pilha de LPs caindo um por um nas cores das capas, uma marca tracejada com a altura e a silhueta do objeto de comparação na mesma escala, em tomate. → "Quase um violão em pé." e, em letra pequena, a conta: "Conta: N minutos ÷ 44 min por LP × 4 mm de disco com capa."
- Função pura `pilhaData(min)`: `lps = round(min/44)`, `cm = round(lps*4/10)`; o objeto é o mais próximo em escala logarítmica entre caixa de som (30 cm, 20 de largura), ukulele (55), violão (100), pessoa (170), porta (210), andar de prédio (300), girafa (550) e prédio de 3 andares (1000). Frase: menos de 93% da altura = "Quase {obj}."; até 107% = "Do tamanho de {obj}."; acima = "Mais alto que {obj}.". A partir de 100 cm, mostra em metros ("1,82 m"). Se a frase tiver mais de 26 caracteres, ela ocupa duas linhas e a área da pilha encolhe. Escreva teste unitário.
- Os botões de teste de minutos do protótipo **não** entram no site.

**5 · loop.** "Teve um dia em que / você não conseguiu / parar." Um toca-discos turquesa com o braço "pulando" (skip) e o halo de pontos. "3 DE MARÇO", "**23×**" e "Você tocou **Basket Case** 23 vezes num dia só. O disco riscou e você nem ligou." Fundo: disco gigante.

**6 · passaporte.**
- Título: "Seu passaporte / tem **14** carimbos." (o número conta).
- Mapa-múndi de pontos (tom sobre tom) com o pino "VOCÊ" no país de origem da pessoa e rotas tracejadas até os outros 5 países principais. Os pinos usam a cor do carimbo.
- Frase: "**38%** é daqui. O carimbo mais inesperado: **{país}**."
- A página do passaporte sobe de baixo, inclinada −2°: papel creme com trama de segurança, cabeçalho "passaporte musical · república do sulco · nº 0417" e 6 carimbos com bandeira, que batem um por um.
- O "mais inesperado" é o país com menos plays entre os 6. No protótipo, o mapa usa retângulos aproximados de continentes (`LAND`). No site, gere a malha de pontos a partir de um GeoJSON simplificado, no build.

**7 · gêneros.**
- Tempo 0: faixas "rock · rock ·" repetidas em tela cheia, deslizando e alternando cheia e contorno, entre o topo e o rodapé.
- Tempo 1: "Você diz que / ouve de tudo. / Mas essa seção / da sua estante / nunca fechou."
- Tempo 2: o título "Meus gêneros / de 2026." e 5 divisórias de loja de discos empilhadas, com a aba "nº 1 · 41%" **à direita** e o tamanho da fonte = 5 + pct × 0,3 cqw.

**8 · cult (o selo).** "Agora, um segredo / da sua estante." Em seguida, a foto do artista mais raro, "**4.312** / pessoas no Last.fm ouvem **Ventre**." e "Você é uma delas." O selo da pessoa cai, com a matriz gravada ("BB-2026-0417-A ▲ SELO CULT …") girando em volta. Fecha com "Seu selo: **cult**. Ele vai no rótulo do seu disco." Fundo: brilho do vinil. O selo escolhido é o primeiro da lista `SEALS` (seção 9) cuja regra for verdadeira.

**9 · virar (intervalo).** "Fim do lado A." vira "Vira o disco." e o disco gira em Y do lado A (rosa) para o lado B (turquesa). Embaixo: "Até aqui, foi sobre **como** você ouviu. Agora é sobre **quem** tocou você." Grafismo: rótulo "LADO A · 33⅓ RPM" no canto. Fundo: disco gigante.

**10 · top (Minhas músicas de 2026).**
- Cabeçalho das listas (`LH`): "**beatback.** top 5 · nº 0417", "Minhas músicas / de **2026**." com o 2026 **cheio** na cor `y26`.
- As músicas entram da nº 5 até a nº 2. O espaço da nº 1 diz "a nº 1 fica pro fim…" e, no fim, vira a capa grande com "1", o nome, o artista e "142 plays".
- Grafismo: sulcos tomate na borda direita.
- Rodapé fixo das listas: "beatback. · nº 0417" e "sulcofm.com.br".
- A capa da nº 1 atravessa para a próxima cena.

**11 · musica.** "A música do seu ano", "Kryptonite" (gigante) e "3 Doors Down". A capa com o disco saindo, recebendo a capa que veio da cena anterior, e anéis de eco em volta do disco. Selo "nº 1 · tocou 142×". Fecha com "Você tocou ela **142 vezes**. O auge foi em **27 de maio**: 9 vezes num dia só." Fundo com a cor da capa em 3 faixas (escura, clara atrás da capa, escura): o texto fica sempre nas faixas escuras.

**12 · palpite.** "Antes de revelar", "Quem você acha / que foi o seu / artista do ano?" e 3 opções com foto (o nº 1 e outros dois do top, embaralhados). Ao escolher: "Claro que você sabia." ou "Quase! Não foi {X}." Se a pessoa tocar fora, "Vamos descobrir." A foto do nº 1 vira o rótulo do disco da próxima cena.

**13 · artista.** Atrás, a foto do artista (Deezer `picture_xl`) em duotone nas cores da cena. No protótipo há um palco desenhado no lugar. Na frente, o disco que abre e o selo "nº 1". "Seu artista do ano", "Green Day", "De cada **10 músicas** que você ouviu, **uma** era deles.", "**269 plays.** Vocês se conheceram em **8 de janeiro**." e o ingresso "Ingresso · show do ano / Green Day / fila 1".

**14 · escalacao (Meus artistas de 2026), no molde do top de músicas (refeito em 28/11/2026, pedido do dono).**
- Fundo rosa limpo, com `LH` ("2026" e números em cobalto).
- O nº 1 tem foto redonda grande com anel creme, o número grande, "nº 1 · headliner", o nome em maiúsculas ajustado à largura e "N plays · desde {data}".
- Do nº 2 ao nº 5: número, foto redonda e nome em maiúsculas; entram do 5 para o 2, e o nº 1 por último.

**15 · estante (Meus discos de 2026).** `LH`, uma grade 2 + 3 de capas com etiquetas de preço "nº 1 … nº 5" (o disco da nº 1 aparece por trás dela) e a lista dos 5 com nome do álbum e artista. Grafismo: rótulo "SEÇÃO ROCK · SEBO DO SULCO" no canto. A "seção" é o gênero nº 1 da pessoa.

**16 · cores.** "Cada capa que / você ouviu deixou / uma cor." Um disco **em branco** com o selo no rótulo. As tintas (as cores das capas do ano) giram em volta, são jogadas no disco e cada uma vira um respingo. Depois de 2,55 s, **o disco vira em Y** (como do lado A para o B) e o verso é o vinil splatter prensado com o selo. Fecha com "Seu vinil de 2026, prensado com as cores das suas capas." e "Com o seu selo no rótulo. Prensagem nº 0417." Fundo: brilho do vinil.

**17 · fim (contracapa).** O vinil com selo e o braço levantando, "Esse foi / o seu 2026." e "Ninguém ouviu igual a você." Depois entram as abas **Prensagem / Selo**, o pôster ao vivo, a **coluna de cores** à direita, "Baixar pôster", "Ver de novo" e "+1 faixa →" (seção 10).

**Faixa escondida.** "faixa escondida", "Lembra / dessa?", o nome da música e do artista e "Foi uma das suas mais tocadas em 2025. Em 2026, **nenhuma vez**." Botões "▶ Dar play de novo" e "Ver de novo" lado a lado. Embaixo, um disco grande sobe do rodapé com a capa no rótulo e "LADO 2025". O braço âmbar desce no tempo 2, o disco **só começa a girar quando o braço desce**, e a prévia toca.

---

## 6. Fundos e grafismos

- **Fundos (`BGS`, uma camada atrás de tudo):**
  - **disco gigante:** `repeating-radial-gradient` tom sobre tom (8% da cor do texto), com o centro em `--gx/--gy`. Entra em: total, pilha, loop e virar.
  - **brilho do vinil:** faixas de luz duras a 112°, com 5–7% de creme, deslizando ±12% em 14 s e parando na pausa. Entra em: agulha, cult e cores.
  - **cor da capa:** faixas. Entra em: musica e escondida. No artista, um degradê.
  - **bloco de capa:** um retângulo âmbar na lateral. Entra em: estante.
- **Halo:** o grafismo fica **em volta do próprio disco**, concêntrico, gira junto e entra em ondas depois do disco, sem nunca encostar nele. `HALO.pontos` (estroboscópio) entra em agulha, primeira e loop; `HALO.ecos` (anéis) entra em musica e escondida.
- **Peças de canto (`P`):** sulcos grossos, rótulo com texto em arco e matriz. Entram rolando da borda mais próxima (translate + rotate) e saem junto com o texto.
- **Regras:** no máximo um grafismo por cena; nunca atrás de texto nem do cabeçalho; cor chapada da paleta; giro devagar (fator 0,06–0,35 da rotação dos discos), que para quando a tela está segurada.
- **Vetados:** barras de som, adaptador de 45 ("direção de carro"), respingos soltos no canto e o bloco rosa nos gêneros.

---

## 7. Transições

**Princípio:** saída coreografada. Primeiro o texto da cena velha sobe 2,4 cqh e some (260 ms, com 18 ms entre elementos, `cubic-bezier(.55,0,.8,.2)`). Depois vem o gesto. Por fim, a cena nova entra com os elementos nos seus tempos. A cena velha continua girando durante a troca.

**Curvas:** principal `cubic-bezier(.76,0,.24,1)`, entrada `cubic-bezier(.16,1,.3,1)`, saída `cubic-bezier(.55,0,.8,.2)`.

**Implementação:** Web Animations API numa camada FX (`position:absolute; inset:0; z-index` acima das cenas) + `reveal(n, camadas, ms)`, que mostra a cena nova com scale 1,04 → 1 e apaga as camadas. Cada cena é um contexto de empilhamento (`isolation: isolate`). Todas as funções estão em `run()` no protótipo. Porte uma por uma para `lib/beatback/transitions.ts`.

| Nome | Gesto | Duração | Onde |
|---|---|---|---|
| **entra no rótulo** (`disc`) | Zoom de 1,6 na cena velha a partir do rótulo do disco; círculos na cor `vin` e no fundo novo crescem dali. | ~1,15 s | agulha, cult (no selo), virar (lado B), artista, cores |
| **entra pelo furo** | Igual, a partir do furo do vinil. | ~1,15 s | fim → escondida |
| **match cut do disco** (`match`) | O disco da cena velha cai até a base, crescendo até 1,12 da largura e trocando de cor (`vin` velho → novo), enquanto o fundo novo aparece. É o disco que sobe na cena seguinte. | 0,92 s | primeira → total |
| **mergulho no sulco** (`mergulho`) | A cena velha dá zoom 6× e gira 24° em volta do disco; anéis do fundo novo crescem do centro dele. | ~1,2 s | total → pilha |
| **giro do prato** (`giro`) | As duas cenas giram juntas em volta de um eixo em (50%, 185%), ±34°. | 0,98 s | pilha → loop |
| **agulha risca** (`risca`) | A cena velha pula para trás e para a frente (translateX ±7%, skewX ±6°) e sai; riscos horizontais cruzam a tela; a nova entra de 34% com um leve passo. | 0,78 s + 0,56 s | loop → passaporte |
| **próximo destino** (`voo`) | Um avião cruza a tela a −27°; a esteira na cor da próxima cena se estende com "voo bb2026 · próximo destino: gêneros" e depois se abre (scaleY 40) até cobrir. | 1,5 s | passaporte → gêneros |
| **ondas do sulco** (`sulco`) | A cor nova entra em faixas concêntricas a partir do toque. | ~1,35 s | gêneros → cult |
| **contínuo** (`push` + share) | O mesmo objeto atravessa num arco enquanto as cenas deslizam. | 0,82 s | top → musica (capa), palpite → artista (foto vira rótulo) |
| **braço varre** (`braco`) | Pivô no canto de cima à direita; o braço gira de 180° a 88° e tudo o que ele varreu ganha a cor da cena nova. | 1,05 s | musica → palpite |
| **capa desliza** (`capa`) | A capa do álbum nº 1 da pessoa, do tamanho da tela, entra da direita, para e sai pela esquerda levando a cena velha. | 1,25 s | escalação → estante |
| **tinta** (`tinta`) | Uma gota creme cai, achata, explode em 16 respingos coloridos, e a cor da próxima cena cresce do ponto. | ~1,3 s | estante → cores |
| **rótulo no prato** (`label`) | Um rótulo cai girando no centro e cresce. | ~1,4 s | só como plano B (cena pulada) |
| voltar | Desliza para a direita. | 0,62 s | toque à esquerda |

**Vetadas:** tombo (caixote), fatias, pilha, "vem por cima", o carimbo e qualquer transição fora do mundo do disco.

**Única exceção a transform/opacity:** a abertura do disco do artista usa `clip-path: circle()` (um elemento só). Pode manter.

---

## 8. Desempenho (medido no protótipo)

- Com CPU normal, as 17 transições rodam a 60 fps (quadro médio de 16,7 ms). Com CPU 4× mais lenta, o quadro médio fica em 16,7–18 ms, com no máximo 1 ou 2 quadros perdidos por troca.
- O que segura isso, e que deve ir para o site:
  1. **Pré-montar a próxima cena** quando a troca termina, num momento livre (`requestIdleCallback`), escondida (`visibility:hidden`, `aria-hidden`). No React: renderize a próxima cena com `hidden`, ou use `<Activity mode="hidden">` do React 19.2.
  2. Desenhar o vinil splatter **uma vez** num canvas de 1200 px (`vinylBitmap()`) e só copiar com `drawImage` nos outros.
  3. **Um único `requestAnimationFrame`** girando todos os discos e grafismos da cena (velocidade com inércia: desacelera ao segurar). Não um rAF por componente, e não usar estado do React a cada quadro: escreva `style.transform` direto via ref.
  4. `will-change: transform` só em discos e faixas que se mexem o tempo todo.
  5. Fontes carregadas antes da primeira cena (`document.fonts.ready`).
- Meta: 60 fps num Android intermediário. Teste com o throttling de CPU 4× do DevTools.

---

## 9. Selos (o rótulo da pessoa)

São 13 selos. O selo principal é o **primeiro da lista cuja regra for verdadeira**; se nenhuma valer, é **onívoro**. O desenho é um rótulo de papel com o catálogo em arco em cima ("BEATBACK 2026 · Nº 01/13"), um ícone, o furo, o nome em minúsculas e o dado em arco embaixo. Copie `SEALS` e `sealLabel()` do protótipo, com cores e ícones.

| Ordem | Selo | Regra | Dado |
|---|---|---|---|
| 1 | cult | um artista do top 5 tem menos de 10 mil ouvintes no Last.fm | "4.312 ouvintes" |
| 2 | underground | mais da metade das músicas é de artistas pequenos | "62% no porão" |
| 3 | ufanista | mais de 60% de artistas brasileiros | "68% daqui" |
| 4 | gringo | menos de 10% brasileiro e 10 ou mais países | "14 países" |
| 5 | hispânico | mais de 30% em gêneros latinos ou de países de língua espanhola | "34% en español" |
| 6 | clubber | mais de 35% em house, techno, edm, dance ou dnb | "41% eletrônica" |
| 7 | old school | ano médio de lançamento com mais de 20 anos | "som de 1998" |
| 8 | antenado | mais da metade saiu no próprio ano | "57% de 2026" |
| 9 | monogâmico | o nº 1 passa de 20% do ano | "23% green day" |
| 10 | onívoro | nenhum gênero passa de 20% | "9 gêneros" |
| 11 | disco riscado | o loop passa de 20 vezes num dia | "23× num dia" |
| 12 | corujão | mais de 40% dos plays entre 0h e 5h | "44% de madrugada" |
| 13 | maratonista | média acima de 100 músicas por dia | "112 por dia" |

O selo vira o **rótulo do vinil splatter** (`vinylWithSeal()`) e aparece no cult, nas cores, no fim e no pôster. As regras ficam numa função pura com teste unitário.

---

## 10. Pôsteres (contracapa) e cores

- Dois pôsteres, escolhidos por abas:
  - **Prensagem:** "beatback 2026 / prensagem nº 0417", o logo "beatback." grande, a capa do álbum do ano inclinada com o adesivo "meu gênero: rock", o vinil com selo e o estroboscópio em volta, "meu álbum do ano · Americana", duas listas (meus artistas e minhas músicas, top 5) e o rodapé "dados: Last.fm · sulcofm.com.br · logo".
  - **Selo:** o disco gigante sangrando pelo topo, a capa com adesivo, "meu álbum do ano · Americana … nº 0417", o logo, as listas e o rodapé.
- **Cor à escolha:** uma coluna de 9 cores à direita do pôster (`PTHEMES`: preto, rosa, cobalto, âmbar, tomate, turquesa, lilás, creme, noite). Cada cor define `bg`, `ink`, `acc` e `dot`. Prensagem começa em preto e Selo em rosa (a cor do rótulo do selo). Cada pôster guarda a sua cor. Os botões precisam de `role="radio"` e de foco visível.
- **Sem lista de álbuns** nos pôsteres. Deixe a faixa de respiro para escrever por cima.
- **Exportação:** desenhe em canvas (`poster-cards.ts`, `lib/recap/helpers`) em **1080 × 1920**, reproduzindo o layout do HTML. As 6 artes antigas (backsleeve, stack, quarters, dna, genres, pressing) saem. O botão "Baixar pôster" baixa o pôster da aba atual na cor escolhida.
- **Privacidade:** nada de @ no pôster. Use a "prensagem nº 0417", um número derivado do username (hash, 4 dígitos) que não deixa voltar até ele.

---

## 11. Dados (o que calcular)

Já existe no loader ou nas stats: totais, minutos, tops, gêneros pelas tags, países, paleta de capas, prévias, pilha de vinil e comparação com 2025. É **novo** (crie em `lib/beatback/stats` como funções puras, com teste):

| Dado | De onde | Cena |
|---|---|---|
| primeiro scrobble do ano (data, hora, música) e quantas vezes ela foi tocada depois | `user.getRecentTracks` de 01/01 | primeira |
| maior repetição de uma música num dia (data, vezes) | recent tracks agrupados por dia | loop, selo disco riscado |
| países do top (participação e o "mais inesperado") | já existe (passaporte musical) | passaporte |
| artista mais raro do top e número de ouvintes | `artist.getInfo` (listeners) | cult, selo cult |
| auge da música nº 1 (dia com mais plays) | recent tracks | musica |
| primeira vez com o artista nº 1 ("desde 8 de janeiro") | recent tracks | artista, escalação |
| 3 opções do palpite (nº 1 + dois do top 5, embaralhados com semente) | tops | palpite |
| faixa escondida: a mais tocada de 2025 com 0 plays em 2026 | top tracks 2025 × 2026 | escondida |
| % de plays entre 0h e 5h, média por dia, ano médio de lançamento | recent tracks + Deezer (`release_date`) | selos |
| número de prensagem (hash do username → 0001–9999) | username | tudo que vira print |
| fotos dos artistas | Deezer `artist.picture_xl` | palpite, artista, escalação |

Se um dado falhar, pule a cena (seção 4). Nunca mostre um número inventado.

---

## 12. Etapas (um commit por etapa)

1. **Base:** tokens da paleta e temas (`story-themes.ts`), DM Sans e DM Mono, o container 9:16 com `cqw`/`cqh`, o topo (barras por lado, logo, "tocando agora", lado/faixa) e a navegação por tempos (toque, segurar, teclado, auto-avanço). Uma cena vazia de teste.
2. **Motor de transições:** a camada FX, `exitText`, `reveal`, `circles`, `ripple` e as 13 transições da seção 7; a pré-montagem da próxima cena; o rAF único dos giros. Teste com cenas de cor lisa.
3. **Peças:** disco SVG com sulcos, rótulo, capa + disco (sleeve), braço, halo, peças de canto, os fundos, o vinil splatter em cache, `sealLabel` e o `TG` (título que sobe linha a linha).
4. **Cenas do lado A:** agulha, primeira, total, pilha, loop, passaporte, gêneros, cult e virar, com os dados reais.
5. **Cenas do lado B:** top, musica, palpite, artista, escalação, estante e cores.
6. **Contracapa e faixa escondida:** os pôsteres ao vivo, as abas, as cores e a exportação em canvas 1080 × 1920.
7. **Dados novos e regras de pular** (seção 11), com testes.
8. **Acabamento:** reduzir movimento, acessibilidade (rótulos `aria`, foco, contraste), i18n, desempenho (seção 8) e a remoção do código antigo (cenas `quarters`, `duel`, `dna` e os 6 cartões antigos).

---

## 13. Testes

- **Unitários (funções puras):** `pilhaData`, a escolha do selo, a ordem das cenas e as regras de pular, o número de prensagem, `fit` do line-up e as stats novas.
- **Conferência visual automática (Playwright):** para cada cena, aplique todos os tempos e verifique que não há texto sobre texto, texto sobre grafismo, texto sobre o topo nem texto saindo da tela. O protótipo traz essa checagem (`check.py`): porte a ideia para um teste e2e. Tire também quadros no meio de cada transição (80, 250, 450, 650, 900 e 1400 ms) e confira que nada da cena velha fica para trás.
- **Desempenho:** rode o roteiro inteiro com a CPU 4× mais lenta e registre os quadros acima de 34 ms por transição (no máximo 2 por troca).
- **Telas:** 360 × 740, 390 × 844, 430 × 932 e o computador (moldura 9:16).


### Medição da bancada em 28/11/2026

O Playwright percorreu os 61 tempos das 18 cenas de exemplo nas quatro telas. A verificação geométrica dos textos visíveis passou nas 244 combinações. Foram geradas 408 capturas, seis por troca em cada tela. A remoção da cena anterior e dos efeitos passou nas 68 trocas. Os seis quadros das 17 transições em 430×932 também foram conferidos visualmente.

Na execução separada de desempenho, o Chrome em modo headless manteve a página visível, em 390×844, com CPU 4× via DevTools e as animações ativas durante as trocas. A tabela registra intervalos entre callbacks de animação em uma execução local do servidor de desenvolvimento.

| Troca | Intervalos acima de 34 ms | Maior intervalo (ms) |
|---|---:|---:|
| agulha → primeira | 1 | 50 |
| primeira → total | 3 | 50 |
| total → pilha | 2 | 50 |
| pilha → loop | 2 | 50 |
| loop → passaporte | 3 | 117 |
| passaporte → generos | 3 | 150 |
| generos → cult | 0 | 33 |
| cult → virar | 0 | 33 |
| virar → top | 0 | 33 |
| top → musica | 0 | 33 |
| musica → palpite | 0 | 33 |
| palpite → artista | 0 | 33 |
| artista → escalacao | 0 | 33 |
| escalacao → estante | 0 | 33 |
| estante → cores | 2 | 50 |
| cores → fim | 3 | 100 |
| fim → escondida | 3 | 67 |

Cinco trocas excederam o teto de dois intervalos nessa primeira medição.

### Nova medição em 28/11/2026, depois da correção

Os picos vinham de cada mudança de estado do player (topo, pílula, fim da transição), que redesenhava todas as cenas montadas, inclusive a próxima escondida. Agora cada cena fica num `SceneLayer` memorizado, e só a cena cujo tempo ou papel mudou é redesenhada. Com isso, o e2e completo passou: 0 alertas de layout nas quatro telas, e no máximo 1 intervalo acima de 34 ms por troca, na passagem loop → passaporte (83 ms). As outras 16 trocas ficaram com zero. Para medir só o desempenho, use `--perf`.

Safari em iPhone, desempenho em aparelho físico e leitor de tela seguem pendentes.

---

## 14. Critérios de aceite

- [ ] As 17 faixas e a escondida, na ordem, com os textos, cores e tempos do protótipo.
- [ ] Cada transição igual à da tabela da seção 7; o "entra no rótulo" só nos 5 lugares indicados.
- [ ] Nenhuma cena com fundo só de uma cor sem fundo nem grafismo, exceto o top de artistas (rosa limpo, no molde do top de músicas, pedido do dono em 28/11/2026).
- [x] Nenhuma sobreposição de texto em nenhum tempo de nenhuma cena, nas 4 telas.
- [ ] 60 fps no celular intermediário; no máximo 2 quadros perdidos por troca com CPU 4×. (CPU 4× ok na bancada; falta aparelho físico.)
- [x] O @ só aparece na saudação; o pôster e as listas usam a prensagem nº.
- [x] O pôster baixa em 1080 × 1920 na cor escolhida e com o selo da pessoa.
- [x] Last.fm creditado no pôster e nas listas.
- [ ] Reduzir movimento funciona; teclado e leitor de tela funcionam.
- [x] O código antigo do Beatback (cenas e cartões que saíram) foi removido; lint, tipos e testes passam.

---

## 15. Em aberto (não implementar agora)

O Set B2B foi retirado do Beatback em 28/11/2026, por decisão do dono. Os textos em EN e ES foram feitos na mesma data.

- Percentil "top X%" (o Last.fm não fornece).
