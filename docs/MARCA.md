# Marca no site

Como o sulco aparece na tela. A identidade completa (símbolo, arquivos, perfil do X) está em `brand/GUIA.md`.
Nome sempre em minúsculas: "sulco". Tagline: "seu mês em música".

## Cores (tokens)

Identidade **"Loja de discos viva"** (desde 19/11/2026): o site funciona nos **modos claro (Papel) e escuro (Sala escura)**. Desde 16/12/2026 o **claro é o padrão**, mesmo com o aparelho no escuro (escolha do dono: estética mais bonita); o botão no topo troca para o escuro (escolha guardada só no `localStorage`, chave `sulco:theme`, sem cookie). A barra do navegador no celular acompanha o tema escolhido.

Os tokens viram classes do Tailwind (`bg-room`, `bg-card`, `bg-terra`, `bg-stage`, `text-soft`...), definidos em `src/app/globals.css` (`@theme`). Nada de cor solta em componente: se faltar uma, crie o token lá.

| Token | Modo claro (Papel) | Modo escuro (Sala) | Uso |
|---|---|---|---|
| `room` | `#F4EEE3` | `#0B0B0B` | fundo da página |
| `card` | `#FAF6EE` | `#151515` | cartões e campos |
| `card-2` | `#EDE4D4` | `#1F1F1F` | superfície secundária / hover |
| `rule` | `#DFD3BE` | `#262626` | divisórias finas |
| `line` | `#CFC0A8` | `#343434` | bordas de controles e cartões |
| `ink` | `#191512` | `#F4F4F3` | texto principal |
| `soft` | `#594F45` | `#B4B4B1` | texto de apoio |
| `ink-faint` | `#6B6054` | `#9B9B97` | detalhes pequenos |
| `terra` / `terra-ink` | `#B83E16` / `#FFF9F2` | `#BC421A` / `#FFF9F2` | faixas e blocos vibrantes (discos da vitrine, gêneros) |
| `terra-text` | `#B83E16` | `#F07D54` | destaque terracota em texto sobre `room`/`card` |
| `cta` / `cta-ink` | `#191512` / `#FAF6EE` | `#E8A13A` / `#1D1204` | botão principal (ações: Entrar, Baixar, Montar meu caixote) |
| `stage` / `stage-card` | `#FAF6EE` / `#F1E9DC` | `#111111` / `#1B1B1B` | palco do pôster/grade (segue o tema desde 06/12/2026) |
| `amber` / `amber-ink` | `#8A5000` / `#FFF9F2` | `#E8A13A` / `#2A1A05` | destaque da interface (no claro, âmbar escuro para ter AA no papel; o disco do logo continua `#E8A13A`) |
| `danger` | `#B8321C` | `#FF9B85` | erro do formulário |
| `trend-up` / `trend-down` / `trend-new` | `#147538` / `#C92A2A` / `#1D64D8` | `#3ECF7C` / `#F46666` / `#5CA4FF` | setas de subida/queda e bolinha de estreia nas listas (no cartão terracota de Gêneros, entram numa pílula escura com os tons claros `*-stage`) |
| `vinyl` / `vinyl-groove` | `#0B0A09` / `#1B1714` | `#0B0A09` / `#1B1714` | sulcos dos discos |

**Selecionado × ação (07/12/2026):** opção escolhida (aba do perfil, período, formato, número, chave ligada, bolinha de cor) fica preenchida com a cor do texto: `bg-ink text-room` na página e `bg-stage-ink text-stage` no palco (creme no escuro, carvão no claro), sem sombra. O laranja (`cta`/`amber`) fica só para botões de ação. As abas do perfil separam "ver" (Visão geral) de "criar" (Recap, Grade, Tops, Caixote) com um traço e a palavra "criar" (a partir de 520 px).

**Três níveis de botão (07/12/2026):** principal = laranja cheio, um por tela (Entrar, Baixar imagem, Montar meu caixote); secundário = contorno neutro (`border-line text-ink` na página, `border-stage-line text-stage-ink` no palco: Copiar imagem, Criar card, Levar para o caixote, Buscar disco, Escolher outro período, Ver as N últimas); discreto = texto com seta, sem sublinhado (Ver guia rápido →, Ver na prévia ↓). Laranja não aparece em texto nem em dado: rótulos e barras de gráfico usam terracota ou neutro. O contorno de foco do teclado é neutro (`--focus-ring` = cor do texto).

**Imagens geradas no canvas:** o recap (`src/lib/recap/*`), a grade (`src/lib/grid/*`) e a prévia do link (`src/app/og/*`) continuam usando `src/lib/theme.ts` e `src/lib/recap/palettes.ts`. No perfil, **Cor do vinil** aparece no **Toca-discos** e em **Top Álbuns**. Inclui preto clássico, cor automática que contrasta com a capa nº 1, seis cores prontas e uma cor personalizada pelo seletor do navegador. A escolha fica no `localStorage` e vale para a prévia e para o arquivo baixado. A paleta do card é independente.

### Destaque do palco no perfil (`AccentScope`)

As paletas da imagem (Preto, padrão desde 08/12/2026 no lugar do Âmbar; Meia-noite, Vinho, Papel, Lilás e as outras; e Cor da capa) moram em `src/lib/recap/palettes.ts`. Na página do perfil, `AccentScope` troca `--accent`, `--accent-hover` e `--accent-ink` pelo destaque da paleta escolhida quando ela passa no contraste AA (`uiAccentFor`, em `src/lib/recap/ui-accent.ts`). Desde 06/12/2026 o modo escuro é preto neutro (antes marrom) e o palco do pôster/grade (`bg-stage`) segue o tema: claro no modo claro, escuro no escuro. Por isso o destaque tem duas versões: `uiAccentFor` (escuro) e `uiAccentLightFor` (claro, a mesma cor escurecida até ter 4,5:1 sobre o papel); o `AccentScope` passa as duas e o `.accent-scope` do `globals.css` escolhe a do tema aberto.

O disco do logo é sempre âmbar.

## Logo (novembro de 2026)

O "s" é a própria letra da DM Sans 800, em `#14110E`, dentro de um disco âmbar (`#E8A13A`). O disco funciona como a primeira letra da palavra: disco + "ulco" lê-se **"sulco"**, sempre em minúsculas. (Antes, o "S" era um traço desenhado dentro do disco.)

**Regra de alinhamento (22/11/2026):** o "s" tem o mesmo tamanho e a mesma linha de base de "ulco"; o disco é centrado no "s", com o topo na altura do "l" e a base na linha das descendentes. (Na versão anterior o "s" ficava menor e mais alto que "ulco".)

**Versões do símbolo** (originais em `brand/logo-2026-11/`, fora do git):

| Arquivo | Como é | Uso |
|---|---|---|
| `simbolo.svg` (copiado para `public/brand/`) | disco + "s" + anel escuro com furo âmbar no centro | interface e avatar, a partir de 32 px |
| `simbolo-mini.svg` | sem o furo central | abaixo de 32 px; `src/app/icon.svg` e `favicon.ico` (16/32/48/64) já são esta versão |
| `simbolo-completo.svg` | com dois sulcos finos | a partir de 48 px |
| `lockup-currentcolor.svg` | logo horizontal em contorno, "ulco" em `currentColor` | fonte do logo do cabeçalho e do canvas (contornos copiados para `LOCKUP_SVG` em `src/lib/brand-symbol.ts`) |
| `lockup-escuro.svg` / `lockup-claro.svg` | logo horizontal em contorno, cores fixas | o escuro está em `public/brand/` e assina a prévia do link (`src/app/og`) |
| `apple-icon.png` | 180 x 180, fundo `#14110E` | `src/app/apple-icon.png` |

**Proporções do lockup**, em em da fonte do "ulco" (em `LOCKUP`, `src/lib/brand-symbol.ts`):

- diâmetro do disco: **0,936em**;
- topo do disco na altura do "l"; base do disco na **linha das descendentes**, **0,209em abaixo da linha de base** (`vertical-align: -0.209em`);
- o "s" dentro do disco na **mesma fonte e tamanho** do "ulco", na mesma linha de base;
- espaço entre o disco e o "u": **0,01em** de margem;
- "ulco" em DM Sans 800. No desenho do lockup, 1em = 200 unidades (caixa de 582 × 187).

**Cores:** no modo escuro a palavra fica em `var(--ink)` (`#F4EEE6`); no claro, em `#191512` (o `text-ink` de cada tema). O disco é sempre âmbar.

**Onde aparece:**

- **Cabeçalho** (`src/components/Logo.tsx`): o lockup inteiro como SVG embutido (`lockup-currentcolor.svg`), com altura de 0,936em, largura automática e "ulco" em `currentColor` (segue o tema pelo `text-ink`). Sempre com o furo central, também no cabeçalho (disco de ~19 px): decisão do dono em 20/11/2026. A versão mini fica só para o favicon e o `icon.svg`.
- **Recap e cartões do Beatback** (`src/lib/canvas/brandmark.ts`, no rodapé): o lockup desenhado no canvas com os mesmos contornos do SVG (disco, "s" e "ulco"; não depende da fonte), nas mesmas proporções. Abaixo de 32 px reais o disco sai sem o furo.
- **Grade:** sem logo (decisão de 16/11/2026: a grade é só das capas).
- **Prévia do link:** `public/brand/lockup-escuro.svg`.
- O banner do X (`npm run banner`, ferramenta local) ainda usa o símbolo antigo `brand/simbolo-800.png`.

## Tipografia

| Fonte | Uso | Regra |
|---|---|---|
| DM Sans 800 | títulos e nomes | espaçamento apertado (-0.045em no título da página inicial) |
| DM Sans 500 | texto e interface (peso padrão do corpo; 600 e 700 para ênfase) | |
| DM Mono 500 | números, datas, contagens, metadados e rótulos em caixa alta | sempre com `tabular-nums` |

O canvas do recap e da grade usa a mesma DM Sans (lida do corpo da página). O "ulco" do logo também (`Logo.tsx` e `src/lib/canvas/brandmark.ts`). A prévia do link e o banner usam os TTF estáticos em `assets/` (licença OFL em `assets/DMSans-OFL.txt`).

Todas carregadas com `next/font/google` (subset latin, `display: swap`), sem CDN externo. A legenda da vitrine é curta (até 5 palavras): conferida no teste (`showcase.test.ts`) e no `npm run vitrine`.

Não usar serif nem letra manuscrita no site. Sem textura de grão: a página fica lisa, para ninguém achar que a imagem baixada vai sair granulada.

## Estética "Loja de discos viva"

- **Primeira dobra com o produto real:** título + campo em pílula arredondada + palco escuro ao vivo (abas `Toca-discos · Lineup · Mosaico · Grade` em 1 linha acima, o canvas real no centro como protagonista e barra compacta de cores, *Vinil colorido* e troca de disco logo abaixo) aparecem já na primeira tela tanto no celular quanto no computador.
- **Blocos de cor e ritmo:** alternância limpa entre papel/sala com o palco escuro no topo e a faixa terracota logo abaixo com os 6 LPs clicáveis (capa quadrada na frente e vinil colorido contrastante girando metade para fora à direita, sincronizado com o palco), sem blocos genéricos de explicação.
- **Perfil coerente:** topo com faixa limpa de capas retas (sem fita crepe) e `VinylAvatar` girando, pílulas para `Recap | Grade` e período (com gaveta arredondada), troca rápida de usuário em gaveta no topo, palco escuro com switches unificados e listas em abas no celular (`2×2` largo no computador) com o cartão de gêneros em terracota.
- **Proibido:** fita crepe em CSS, capas tortas decorativas na faixa, sombra deslocada de "adesivo", letra manuscrita, vidro fosco pesado, brilhos difusos de IA.

## Movimento

- **Ritmo suave e ágil:** todas as transições usam a curva suave (`--ease-smooth: cubic-bezier(0.22, 1, 0.36, 1)`), com 200 ms em controles táteis, 300 ms em deslocamentos de abas/cartões e troca de tema sincronizada em ~240 ms. A rolagem de âncora (`#palco`) é suave.
- **Carregamento:** um disco de vinil girando cadenciado (`VinylLoader`, 2,1 s por volta, CSS puro). Com "reduzir movimento", fica parado e aparece "carregando…".
- **Discos e faixas de capas:** o disco do hero, o avatar do perfil e o disco selecionado na faixa terracota giram em ritmo calmo (17 s por volta); os outros discos da vitrine retomam o giro no mesmo ponto ao passar o mouse, sem tranco. A faixa de capas do topo do perfil desliza suave e pausa no hover. Todo movimento respeita `prefers-reduced-motion`.

## Beatback 2026 (Stories em tela cheia, 21/11/2026)

Direção aprovada pelo dono depois de analisar retrospectivas de apps de música (só como referência de formato; nada de nome, logo ou cores de outros apps):

- **Formato:** Stories em tela cheia no celular; no computador, moldura 9:16 no meio da sala escura com setas dos lados. Tocar à direita avança, à esquerda volta, segurar pausa; barrinhas no topo; avanço sozinho a cada 7,5 s (a contracapa fica parada). Teclado: setas, Espaço e M (som).
- **Uma ideia grande por cena:** número ou frase em DM Sans 800 enorme subindo de trás de uma linha, uma linha de apoio embaixo; DM Mono só nos rótulos.
- **Uma cor do sulco por cena** (`src/lib/beatback/story-themes.ts`): sala escura, âmbar, meia-noite, terracota, papel e vinho; o artista e o álbum do ano usam a **cor da foto/capa** (`scene-color.ts`, com texto sempre legível).
- **Símbolo:** o sulco do vinil. Anéis abrindo, disco saindo da capa, foto do artista como rótulo de vinil e selos redondos como rótulo de disco.
- **Troca de cena:** três círculos abrem do ponto tocado, como os sulcos de um disco: primeiro a cor do vinil da cena, depois o destaque e por fim a cena (`label-reveal` com `--rx/--ry`; pelo teclado, do centro).
- **Design vivo e vinil colorido:** cada cena tem o seu vinil colorido, nas mesmas cores dos discos coloridos do site (`scene-vinyls.ts`, sem repetir vizinhas). Nas cenas com disco grande (total, artista, álbum, 2025 × 2026) o próprio disco fica colorido; nas outras, um vinil grande gira e flutua devagar na borda (`AmbientVinyl`, animação `drift`). Na abertura, os anéis alternam âmbar e a cor do vinil.
- **Roteiro** (`story-scenes.ts`): abertura → total do ano → 4 fases → pilha de LPs → 2025 × 2026 → tipo de ouvinte → artista do ano → top 5 artistas → álbum do ano → top 5 músicas → contracapa (pula cenas sem dados).
- **Ritmo calmo (21/11 a pedido do dono):** tudo mais lento e suave (entradas de 1 a 1,8 s com curva `cubic-bezier(0.16, 1, 0.3, 1)`, atrasos espaçados, troca de cena em ~1,8 s, cada cena 9,5 s).
- **Capa + disco:** abertura, artista do ano, 2025 × 2026 e álbum do ano mostram a capa do LP com o disco saindo devagar de dentro dela (`SleeveAndRecord`).
- **Gêneros:** cena em lilás aceso (o destaque da paleta Lilás) com o gênero do ano repetido em fileiras enormes deslizando (cheia e contorno, sentidos alternados) e os 4 seguintes em pílulas; inspirada no "Top Genre" das retrospectivas.
- **Cartões baixados = pôsteres** (`poster-cards.ts`, 1620 × 2880): fundo liso da cor da cena (`card-palettes.ts`), uma ideia grande por cartão, vinil colorido/splatter e rodapé do sulco. Contracapa (faixa com as 5 capas, "2026" gigante com o disco atrás e 6 números), Pilha (terracota, número enorme e torre), Vinil do Ano (cor da capa, capa + disco), 4 Fases (meia-noite, capas redondas), DNA (vinho, nome enorme + barras) e Gêneros (lilás, fileiras de texto).

## Sem vínculo

Não usar "Wrapped" nem nome, logo ou cores do Spotify (regra de marca do projeto). O nome do Spotify pode aparecer só como instrução (o passo do "Não tem Last.fm?"), sem logo nem cores dele. Creditar o Last.fm com link.
