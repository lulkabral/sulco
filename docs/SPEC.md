# Especificação

## Ideia

O Spotify só mostra a retrospectiva no fim do ano. Este site mostra a de qualquer mês, a partir do histórico público que a pessoa já tem no Last.fm. A pessoa digita o username, escolhe o período e baixa uma imagem pronta para compartilhar.

Quem usa Spotify, Deezer, YouTube Music etc. só precisa ter o scrobbling ligado na própria conta do Last.fm. O site não se conecta a nenhum serviço de streaming.

## Telas

### 1. Início (`/`)

Direção "Hi-Fi / catálogo de vinil" desde 18/11/2026 (regras em `docs/MARCA.md`).

- **Barra de catálogo** com linha de 1px embaixo: logo à esquerda, metadados em mono no meio (no computador; sem data, porque a página fica em cache) e PT/EN/ES à direita.
- **Hero em duas colunas** com divisória de 1px (no celular, a ação primeiro e o palco embaixo):
  - à esquerda: linha técnica com "LED" âmbar, título "o que tocou / no seu mês." (segunda linha no tom de apoio, ponto final âmbar), uma frase de apoio, o campo de username com prefixo `last.fm/user/` (a partir de `sm`) e botão "Gerar →", as ações "ver outro exemplo" e "Não tem Last.fm? guia", e a ficha técnica (`04` formatos, `5×5` grade, `00` cadastro);
  - à direita, o **palco**: abas `01 Toca-discos`, `02 Lineup`, `03 Mosaico` e `04 Grade`, o pôster desenhado pelo mesmo código da imagem baixada (com as capas da vitrine, um "@exemplo" e "Últimos 30 dias") e as 5 paletas reais embaixo. Nenhuma chamada nova à API do Last.fm: só as imagens das capas. "Ver outro exemplo" gira a ordem das capas.
- **Vitrine em prateleira.** Até 9 álbuns escolhidos a dedo (os 6 primeiros viram os discos da faixa e a prévia do link; o 7º ao 9º só completam a grade 3x3 de amostra do palco, para ela não repetir capa) pelo dono do site em `src/data/vitrine.json` (como o banner do X), com a capa de cada um via `album.getInfo` (cache de 30 dias; a página toda se renova a cada dia ou a cada publicação). Confere-se com `npm run vitrine` (passo a passo em `brand/GUIA.md`). Capas retas com borda de 1px, número de catálogo, álbum e artista; a `legenda` do arquivo aparece no cabeçalho da prateleira.
- **Plano B: álbuns em alta no mundo.** Se menos de 4 capas da vitrine forem achadas, a prateleira (e o palco) mostram um ranking montado do top 50 músicas global (`chart.getTopTracks`), o álbum de cada uma (`track.getInfo`) e pontos pela posição (o `playcount` do ranking é de todos os tempos e não serve); sem coletâneas. Guardado 1 dia. Se também falhar, volta para as faixas abstratas.
- (Até 18/11/2026 havia uma "edição do dia", nº N · data, no topo; saiu porque a página fica em cache e a data atrasava.)
- Nada dos cartões "1, 2, 3" (repetiam o óbvio).
- "Não tem Last.fm? guia" abre uma gaveta (`<dialog>`: fecha no botão, tocando fora ou com Esc) com o passo a passo: criar conta, Spotify, Pano Scrobbler e o aviso de que só conta a partir da conexão.
- Rodapé de todas as páginas, em uma linha (empilhado no celular): "sulco · frase" e links de texto em mono (perfis no X, crédito ao Last.fm e privacidade). A língua fica só no topo das páginas (início, perfil, privacidade e 404). Sem pílulas e sem link do repositório (pedido do dono em 17/11/2026).

### 2. Página do usuário (`/u/[username]`)

- Cabeçalho (desde 17/11/2026): faixa com as capas mais ouvidas do último ano **passando**, com cara de colagem (borda clara, cada capa um pouco torta, fita em algumas; 1 chamada `user.getTopAlbums` com `12month`, com cache). O avatar é o selo de um **disco de vinil girando**: um aro fino de vinil em volta da foto (gira o disco, a foto fica parada; para com "reduzir movimento"). O disco avança sobre a faixa; ao lado, o username grande (sem link: desde 05/12/2026 o perfil não manda a pessoa para o Last.fm) e os números em etiquetas ("70.182 scrobbles", "desde 2019").
- Abas e período numa linha só: **Recap | Grade** e um botão com o período atual ("30 dias ▾", "out 2026 ▾"), com visual de adesivo. Ele abre a escolha de período (os 6 períodos do Last.fm + o calendário de mês ou ano): no celular, uma gaveta que sobe de baixo; no computador, uma janela no meio. Usa o `<dialog>` do navegador (foco preso, Esc fecha, foco volta ao botão); fecha também ao tocar fora ou ao escolher. Assim o recap aparece já na primeira tela do celular (antes começava a 638 px; agora a ~420 px).
- Quatro abas (05/12/2026): **Visão geral | Recap | Grade | Tops**, num seletor com ícones e um destaque que desliza para a aba escolhida assim que a pessoa toca (sem esperar o servidor). A Visão geral é a que abre sem `?tab=` no endereço; as outras três são para criar imagens e mostram só o editor (as listas "O que mais tocou" saíram delas). No celular, as abas ocupam a linha toda e o botão do período desce para a linha de baixo.
- **Visão geral** (`src/components/overview/`, contas em `src/lib/overview.ts`, com teste): as estatísticas do período para a pessoa ver tudo aqui, sem ir ao Last.fm.
  - **Agora:** a música tocando (ou a última) com a capa e um vinil colorido saindo por trás (cor que contrasta com a capa, `pickVinylFinish`; selo creme com a marca; gira se está tocando), e as 4 seguintes; "Ver as 20 últimas". Tocar na capa ou no nome da música abre a ficha da música; tocar no nome do artista abre a ficha completa do artista.
  - **Em números:** scrobbles, artistas diferentes e média por dia. Em períodos de até 31 dias, também o dia a dia (barras que se tocam para ver o dia e o artista mais ouvido) e a hora favorita. Para isso busca os scrobbles do período, no máximo 25 páginas; acima disso ou em períodos longos, mostra só os números e um aviso.
  - **Destaques:** cartões que deslizam: peso do nº 1, maior subida, música em repeat no mesmo dia (3 vezes ou mais), maior dia, estreia mais alta e artistas novos no top 10. Só entra o que tem dado.
  - **Artistas** (nº 1 em foto grande, 2–5 em blocos, 6–10 em linhas, até 20), **Álbuns** (grade de 9, até 25), **Músicas** (10, até 20), **Gêneros** (barra e legenda) e **Criar imagem** (atalhos para as outras abas). Posição e nome ficam embaixo da foto ou capa, nunca por cima; "novo no top" é a bolinha azul.
  - **Ficha:** tocar em artista, música, álbum, dia ou destaque abre uma gaveta (`<dialog>`) com a imagem inteira sobre um fundo borrado dela mesma, plays, % do período, em quantos dias, quando ouviu, as músicas e álbuns daquele artista e a primeira e a última vez. Em períodos longos, mostra o que os tops dizem.
  - **Ficha do artista** (`ArtistSheet.tsx`, contas em `src/lib/artist-profile.ts`, com teste; rota `/api/lastfm/artist-profile`): nesta ordem: gêneros em etiquetas; cartão grande com os plays da pessoa desde sempre, ouvintes e plays no mundo e "1 em cada N plays"; **Suas favoritas** com a escolha do período (Sempre, 12 meses, mês anterior, 30 dias, 7 dias; as listas da pessoa vêm da rota `/api/lastfm/library`, ficam guardadas durante a visita e servem a todos os artistas; as favoritas aparecem conforme são achadas), músicas com barra e depois as capas dos álbuns que deslizam; tocar numa música ou num álbum abre a ficha dele; **Ao longo do tempo** (7 dias, 30 dias, mês anterior, 12 meses e sempre, com plays, posição e barra; a linha do período aberto fica destacada); **Neste período** (números, dia a dia e primeira e última vez); **Parecidos** (fotos redondas que abrem a ficha daquele artista, mesmo fora do período). Quem nunca ouviu o artista vê "Você ainda não ouviu" no lugar do número e sem a tabela.
  - **Ficha da música** (`TrackSheet.tsx`, rota `/api/lastfm/track-profile`), na mesma ordem: capa, artista (que abre a ficha do artista) e álbum, gêneros; cartão com os plays desde sempre, ouvintes e plays no mundo, "cerca de X ouvindo esta música" (plays × duração) e "1 em cada N plays"; **Mais de {artista}** (até 5 outras músicas do artista no top de sempre, que abrem a ficha delas); **Ao longo do tempo** (posição no top de músicas); **Neste período**. Vale para músicas do top, das últimas tocadas e abertas pelo nome. Percentual abaixo de 0,5% aparece como "<1%".
  - **Voltar entre fichas:** uma ficha aberta de dentro de outra (ex.: o álbum na ficha do artista) empilha; o botão de voltar (só a setinha, redondo, preso no topo como o ✕) volta para a anterior no mesmo ponto da rolagem, e o ✕ fecha tudo. Abrir pela página começa a pilha de novo.
  - **Ficha do álbum** (`AlbumSheet.tsx`, rota `/api/lastfm/album-profile`): capa, artista (abre a ficha dele) e gêneros; cartão com os plays de sempre, "cerca de X ouvindo este álbum", "Você ouviu X de Y faixas" e "1 em cada N"; **Sua faixa favorita** em destaque (capa, número da faixa, plays e % dos plays do álbum); **Faixas** na ordem do disco com os plays de sempre de cada uma (a favorita em destaque, as não ouvidas apagadas); **Ao longo do tempo**; **Neste período**. Abre pela lista de álbuns da Visão geral e pelos álbuns da ficha do artista. Se o Last.fm não tiver a lista de faixas, ela vem da Deezer. As faixas e a favorita têm a escolha de período (Sempre, 12 meses, mês anterior, 30 dias, 7 dias; rota `/api/lastfm/album-tracks`); aberta pelas favoritas do artista, a ficha começa no período escolhido lá, e senão em "Sempre". O cartão de cima é sempre desde sempre.
  - **Neste período** fora do top da página: quando o item não está entre os que a página mostra, a ficha usa a linha do período em "Ao longo do tempo" (plays e posição), em vez de dizer que não tocou.
  - A comparação com o período anterior (setas e bolinha azul) só é buscada na Visão geral.

## Identidade visual: "Sala escura"

Escolhida no redesign entre as fases 7 e 8, no lugar da direção "Encarte" da fase 4.

- **Tema escuro sempre.** Fundo preto quente (`#110F0D` desde 18/11/2026), superfícies `#181512`, texto `#F4EEE6`, destaque âmbar (`#E8A13A`). Nada de verde nem de degradês coloridos (não lembrar o Spotify).
- **Tipografia (desde 18/11/2026):** DM Sans (texto em 500, títulos em 800) e DM Mono para números, datas e rótulos técnicos. O canvas usa a mesma fonte. Tokens, fontes e regras em `docs/MARCA.md`.
- **Hi-Fi / catálogo (desde 18/11/2026, no lugar da colagem de zine de 17/11):** grid de linhas de 1px, rótulos em mono e o produto real como protagonista. Não usar verde neon (lembra o Spotify).
- **Movimento:**
  - na página inicial, cada capa da prateleira tem um disco girando atrás (com a capa como selo), que sai dela com o mouse em cima (as peças abstratas vivas só aparecem se a vitrine não carregar);
  - na página do usuário, as capas do ano passam no topo (param com o mouse em cima) e o avatar gira como um disco;
  - entrada suave de cartões e barrinhas.
  - Tudo para com "reduzir movimento" no sistema; as faixas também param com o mouse em cima.
- As cores ficam em `src/app/globals.css` (site) e `src/lib/theme.ts` (canvas). Mudou uma, mude a outra.
- Recap, grade e imagem de compartilhamento usam a mesma identidade.

### 3. Privacidade (`/privacidade`)

Texto curto e direto. Ver a seção "Privacidade" abaixo.

## Períodos

| Opção na tela | Como obter |
|---|---|
| Todo o tempo | `period=overall`; o total de scrobbles vem do perfil (`user.getInfo`), sem chamada extra |
| Últimos 7 dias | `period=7day` |
| Últimos 30 dias | `period=1month` |
| Últimos 3, 6, 12 meses | `period=3month` etc. |
| Mês fechado (ex.: outubro de 2026), qualquer um desde o cadastro | somar os scrobbles do intervalo (fase 6) |
| Ano inteiro (ex.: 2025) ou "2026 até agora", qualquer um desde o cadastro | gráficos do Last.fm com `from`/`to` + `album.getInfo` para as capas |
| Dias livres (ex.: 10 a 20 de outubro), de 1 dia a 1 ano, desde o cadastro até hoje | até 31 dias: somar os scrobbles, como o mês; mais que isso: gráficos, como o ano |

Atenção: `1month` são os últimos 30 dias corridos, não o mês do calendário. Por isso o mês fechado é uma fase separada.

## Recurso 1: Recap em imagem

Princípio: **lembrar, não medir.** A imagem mostra nomes e capas; números só se a pessoa pedir.

Conteúdo da imagem:

- título com o período (ex.: "Outubro de 2026") e o username (desde 20/11/2026 com a opção **"Mostrar meu @ na imagem"**, ligada por padrão e salva no navegador; desligada, o topo vira "RECAP" no Toca-discos, no Mosaico e no Clássico e "sulco apresenta" no Lineup, e o nome do arquivo baixado, do recap e da grade, sai sem o username);
- o álbum do período em destaque ("O álbum do mês", "O álbum da sua vida"...), com capa;
- artistas ("Na sua cabeça"), músicas ("No repeat"), álbuns e gêneros;
- rodapé com o crédito "dados: Last.fm" à esquerda e a assinatura à direita: endereço do site + logo "sulco" (disco âmbar com o "s", logo de nov. 2026, desenhado no canvas: `src/lib/canvas/brandmark.ts`);
- com "Mostrar scrobbles e minutos" ligado: total de scrobbles e minutos ouvidos (na linha das datas, nunca no cartão do álbum; no Lineup, no "ingresso") e reproduções de cada item. A letra diminui se a linha não couber.
- Minutos: estimativa (o Last.fm não diz quanto durou cada scrobble). Duração média das 10 músicas mais ouvidas, pesada pelas vezes que tocaram (`track.getInfo`), vezes o total de scrobbles; sem nenhuma duração, 3 min 30 s por música (`src/lib/minutes.ts`). Só é calculada quando a pessoa liga a opção. O painel ao lado avisa que é estimativa.

A pessoa escolhe, em cima da prévia (a escolha fica guardada só no navegador dela, em `localStorage`):

- **Formato:** Toca-discos (padrão: vinil com a capa nº 1 como selo e capas empilhadas), Mosaico (colagem de 9 capas), Lineup (pôster de festival com até 15 artistas) ou Clássico (fileira de capas e cartões).
- **Cor:** paletas prontas (Preto, Meia-noite, Vinho, Papel, Lilás e outras; o Preto entrou no lugar do Âmbar em 08/12/2026) ou "Cor da capa", tirada da capa nº 1. Cada paleta define fundo, cartões, texto e destaque juntos, com contraste testado.
- **Mostrar scrobbles e minutos** (antes "Mostrar números"): desligado por padrão. Fica num cartão com borda, que fica âmbar quando ligado.

Código: `src/lib/recap/` (um arquivo por formato em `layouts/`).

Formatos:

- Story: 1080 x 1920 (o principal). Desde 20/11/2026 a imagem é desenhada nesse layout e exportada em 1,5x, **1620 x 2880**, para ficar nítida no zoom e no arquivo baixado sem exagerar (o 2x, 2160 x 3840, pareceu demais ao dono); a capa principal (nº 1) usa a capa original do Last.fm e as demais, 600 px.
- Quadrado: 1080 x 1080 (depois).

Regras:

- Desenhar com Canvas 2D. Esperar as fontes carregarem (`document.fonts.ready`) antes de desenhar.
- Nomes longos são cortados com reticências; nunca estouram a área.
- Exportar em PNG (até 5 MB, o limite de imagem do X; acima disso, JPEG de qualidade 92%, com a mesma resolução) com dois botões lado a lado: **Baixar imagem** e **Compartilhar**. Compartilhar usa o menu nativo do celular (Web Share API com arquivo); no computador, sem esse menu, vira **Copiar imagem** (área de transferência); sem nenhum dos dois, baixa.
- Em telas de toque, a prévia é uma `<img>` (cópia PNG do canvas), para que segurar o dedo nela abra o "Salvar imagem" do celular, com a dica "segure a imagem para salvar ou compartilhar". A cópia só é gerada com a imagem completa e depois de a pessoa parar de trocar opções por 350 ms (gerar um PNG de 1080x1920 a cada clique pesava). No computador não há cópia: a tela mostra o próprio canvas.
- **Desenho progressivo (17/11/2026):** a imagem aparece assim que a fonte carrega; cada capa entra quando chega e os gêneros entram por último ("Completando capas e gêneros…" embaixo da prévia). Antes, a imagem esperava os gêneros (2 a 3 s com cache vazio) e todas as capas. Baixar e compartilhar só liberam com tudo pronto. A grade faz o mesmo com as capas.
- Artistas não têm foto disponível na API (ver `LASTFM.md`). Usar capas de álbum ou composição só com texto. Na lista "Artistas" da página, cada artista aparece numa bolinha com a capa do seu álbum mais ouvido no período (buscada pela rota `album` se ainda não veio, como no ano); sem álbum do artista na lista, a capa da sua música mais ouvida; se nada disso tiver capa, a capa do álbum mais popular do artista no Last.fm (rota `artist`); só sem nenhuma capa, a inicial do nome.
- As quatro listas da página (Artistas, Músicas, Álbuns, Gêneros) têm um ícone no título: microfone, nota, disco e etiqueta.
- Músicas e Álbuns mostram a capa em miniatura quadrada. A capa da música vem dos scrobbles (mês fechado) ou de `track.getInfo` (demais períodos, buscada no navegador depois que a lista aparece).
- Gêneros: cada gênero é uma faixa que se enche de âmbar conforme o peso, com os até 3 artistas que mais puxaram aquele gênero (nomes e bolinhas sobrepostas). Sem números.

A paleta padrão é o Preto desde 08/12/2026 (antes, o Âmbar), no Recap e nos Tops; a interface do perfil continua com o destaque âmbar do site quando ela está escolhida. (Na fase 4 a imagem era "Encarte", em papel creme; virou a paleta "Papel".)

## Recurso 2: Grade de álbuns ou de artistas

- **Grade de (desde 31/12/2026):** Álbuns (padrão) ou Artistas. Na de artistas, cada quadrado é a foto do artista (rota `/api/lastfm/images`, em lotes de 10; sem foto, a capa do disco dele), com o nome dele e as reproduções opcionais. "Levar para o caixote" só aparece na de álbuns.
- Tamanhos: de 3x3 a 10x10 (até 5x5 antes de 31/12/2026), em duas fileiras de 4 opções. A aba Grade busca 100 álbuns e 100 artistas, numa chamada de cada; as outras abas continuam com 25 e 20.
- Períodos: os mesmos do seletor (padrão: últimos 7 dias, a "semaninha").
- Opções: mostrar ou não o nome do álbum e artista; mostrar ou não a contagem de plays. A grade não leva assinatura nem selo (só as capas); o recap continua com a assinatura e o crédito ao Last.fm.
- Álbum que vem sem capa no top do usuário: a grade (e o recap) pergunta à página do álbum (`album.getInfo` pela rota `/api/lastfm/album`), que às vezes tem. Se nem ela tiver, quadrado neutro com o nome do álbum.
- Exportar em **2400 x 2400** (layout de 1500 em 1,6x, desde 20/11/2026; 2400 é divisível por 3, 4, 5, 6, 8 e 10, sem fresta entre as capas; na 7x7 e na 9x9 as posições são arredondadas para o pixel), com a capa original na 3x3, 600 px da 4x4 à 7x7 e 300 px da 8x8 em diante. Mesmos botões e mesma prévia segurável do recap; como a 3x3 em PNG chega a ~8 MB, ela costuma sair em JPEG 92% (~1,2 MB).
- **Formato Stories (desde 20/11/2026):** seletor "Quadrado / Stories". Stories sai em **1620 x 2880** (9:16, layout de 1080 x 1920 em 1,5x), com as capas ocupando a tela: **3x5** (15), **4x6** (24) ou **5x7** (35, desde 31/12/2026). A sobra de altura vira uma faixa do fundo em cima e embaixo, onde o Instagram cobre a tela. Sem assinatura, como a grade quadrada. Da 6x6 em diante, o quadrado vira 5 colunas nesse formato. O nome do arquivo termina em `-stories`.

## Gêneros

O Last.fm não tem campo de gênero. O cálculo usa as tags dos artistas:

1. pegar os ~20 artistas mais ouvidos do período;
2. buscar as tags de cada um (`artist.getTopTags`);
3. normalizar nomes (minúsculas, juntar variações óbvias como "hip hop" e "hip-hop");
4. descartar tags que não são gênero (lista configurável: "seen live", "favorites", "favourites", "albums i own", anos e décadas, nacionalidades, "female vocalists", o próprio nome do artista etc.);
5. para cada artista, usar as 5 tags mais fortes que sobraram; peso = plays do artista x (força da tag / 100);
6. somar e mostrar o top 5, conferindo no Last.fm (`tag.getInfo`) só os gêneros que chegaram ao top: fica a tag que tem descrição ou que mais de 1.000 pessoas usam. A recusada sai e o top é refeito (até 3 rodadas). Isso tira apelido de fã e nome de integrante ("martin", "james" no CORTIS), que nenhuma lista pega. A conferência fica 30 dias em cache e vale para todos os usuários; na vista de ano o navegador pergunta pela rota `/api/lastfm/tag`.

Tags erradas de um artista específico (o Last.fm juntou a Marina Sena com uma cantora grega: "greek", "greek pop") ficam numa lista própria em `src/lib/genres.ts` (`WRONG_TAGS`). Estados e cidades ("texas", "atlanta", "pernambuco") estão na lista de descarte.

Descartar antes de escolher as 5 mais fortes evita que lixo forte ("the voice": 100) tome a vaga de um gênero de verdade. Implementação: `src/lib/genres.ts`.

## Mês fechado (fase 6)

- "Escolher mês ou ano": calendário com ‹ ano › e a grade de 12 meses (meses ainda abertos ou de antes do cadastro ficam apagados), mais um botão para o ano inteiro (o corrente: "até agora"). Vale qualquer mês ou ano desde o cadastro da pessoa no Last.fm; no endereço, `?period=AAAA-MM` ou `?period=AAAA`. Não usar o nome "máquina do tempo" (lembra recurso do Spotify).
- No topo da página do usuário, um botão "Trocar usuário" volta ao início (não há login nem conta para sair).
- O navegador calcula início e fim do mês no fuso da pessoa e envia como timestamps.
- O navegador pede as páginas de scrobbles pela nossa rota (a 1ª sozinha, depois até 3 ao mesmo tempo, porque cada página leva de 1 a 4 s) e soma por artista, álbum e música. A soma acontece no navegador; o servidor não guarda nada.
- Só meses já encerrados (o mês corrente fica de fora) e a partir do mês de cadastro; qualquer outro valor volta ao padrão. No endereço: `?period=AAAA-MM`.
- Mostrar progresso ("página 3 de 12").
- Limite de páginas por consulta (ex.: 50 páginas = 10 mil scrobbles), com aviso se for atingido.
- Mês já encerrado não muda: pode ter cache longo.

## Dias livres

- Na janela do período, embaixo da grade de meses, o botão "Escolher dias…" troca os meses por dois campos de data, "De" e "Até", como no Last.fm. Cada campo abre o calendário do próprio aparelho (no celular, o do sistema), que pula direto de mês e ano. Tocar num mês continua abrindo o mês inteiro.
- O "Até" já vem com hoje. "Ver período" só fica ativo com as duas datas certas; senão, um aviso diz o que falta: o último dia antes do primeiro, mais de 1 ano, ou dias antes do cadastro ou depois de hoje (`checkDayRange`).
- No endereço: `?period=AAAA-MM-DD_AAAA-MM-DD` (ex.: `?period=2026-10-10_2026-10-20`). O servidor aceita do dia anterior ao cadastro até amanhã (UTC), porque não sabe o fuso de quem pede; o navegador calcula meia-noite do 1º dia até o fim do último no fuso da pessoa. Se o último dia é hoje, vai até agora.
- Nome: "10 – 20 out 2026" (o mesmo jeito da linha de datas do recap); no botão, "10–20 out"; no bloco do Mosaico, "11 DIAS"; na imagem, "O álbum do período".
- Setas de subiu e caiu: comparam com o mesmo número de dias logo antes.
- Código: `src/lib/day-range.ts` (com teste), `DayRangePicker`, `PeriodCalendar`.

## Tocadas recentemente

- Desde 05/12/2026 fica no cartão **Agora** da Visão geral (ver acima): as 20 últimas faixas (eram 10 até 05/12/2026), com capa, nome, artista e quando tocou ("agora há pouco", "há 5 min.", "há 3 h" ou "02/12, 13:21"). Mostra 5 e abre as 20 com um botão.
- Se a pessoa estiver ouvindo algo, o topo mostra "Tocando agora" e o vinil colorido girando (parado com "reduzir movimento").
- Não depende do período escolhido. Busca uma vez (`/api/lastfm/recent`, 1 minuto de cache) e não se atualiza sozinha. Se der erro, a seção some, sem mensagem.
- Sem link para o Last.fm: tocar numa faixa abre a ficha dela no próprio site.
- Código: `NowCard` (em `src/components/overview/`), `src/lib/recent-time.ts` (com teste), `normalizeRecentTracks`.

## Caixote (07/12/2026)

Top de álbuns montado à mão, na página `/caixote` (EN "Crate", ES "Cajón"). Não precisa de Last.fm.

- **Arranjos:** grade de 3×3, 4×4, 5×5, 7×7 e 10×10, e Degraus de 25 e 40 (fileiras com a mesma largura, capas maiores em cima).
- **Formatos (desde 08/12/2026):** "Quadrado" (padrão; na verdade ajustado, como o Topster: 1080 de largura e a altura que o conteúdo pede, sem faixas vazias) e Retrato 4:5 (1080 × 1350), baixados em 2x. O quadrado fixo de 1080 × 1080 saiu. Sem Stories, por decisão do dono.
- **Nomes dos discos:** ao lado das capas (até 25; com mais, vão para baixo), embaixo, ou sem nomes. Os números ficam só na lista, nunca em cima da capa.
- **Espaço entre as capas:** colado, fino ou largo.
- **Fundo:** Preto (padrão desde 08/12/2026: fundo preto puro, texto branco, números em cinza), as outras paletas do recap, ou uma imagem da pessoa (cobre o fundo, com Escurecer e Desfocar; o texto fica claro ou escuro conforme a imagem).
- **Título** opcional (até 40 letras) e rodapé só com o endereço do site (o logo saiu em 08/12/2026, a pedido do dono).
- **Como mexer:**
  - Tocar num espaço vazio abre "Adicionar disco"; tocar numa capa seleciona e o próximo toque troca de lugar.
  - No computador também dá para arrastar; no teclado, setas, Enter, Delete e Esc.
  - Desfazer e Esvaziar.
- **Adicionar disco:**
  - Buscar no Last.fm: rota `/api/lastfm/album-search`, `album.search`.
  - Puxar o top de álbuns de um username, de 30 dias a todo o tempo: preenche só os vazios, sem repetir.
  - Enviar uma capa: cortada no quadrado, até 1000 px.
- **Guardado só no aparelho:** um caixote por aparelho, no `localStorage` (`sulco:caixote`). As imagens enviadas ficam no IndexedDB, e as que não são mais usadas são apagadas. Nada vai ao servidor, e não há link para compartilhar.
- **Entradas (com destaque, pedido do dono em 07/12/2026):**
  - **Página inicial:** faixa própria com uma mini grade 3×3 das capas da vitrine, "Novo · Caixote", "Monte seu top de álbuns." e o botão "Montar meu caixote". No celular fica logo depois da prateleira "em evidência" (antes do palco); no computador, embaixo do topo, na largura toda (`HomeCaixoteBanner`).
  - **Aba Caixote no perfil** (5ª aba, `?tab=caixote`): o editor inteiro, com o mesmo caixote do `/caixote`. Desde 08/12/2026 não busca nada do Last.fm nem sugere o top do período: começa vazio (ou com o que a pessoa já montou neste aparelho) e não mostra o botão de período.
  - **Aba Grade:** "Levar para o caixote" leva as capas que aparecem na grade para a aba Caixote do mesmo período (pelo `sessionStorage`). Com o caixote vazio, entram direto, na menor grade em que cabem; com discos, a pessoa escolhe.
  - As abas do perfil passaram a ter a largura do próprio nome (as 5 cabem em 360 px, também em espanhol), com o destaque na aba ativa, sem deslizar.
- **Código:** `src/lib/caixote/` (`layout`, `theme`, `store` com teste; `draw`, `blobs`) e `src/components/caixote/`. Bancada em `/caixote/lab` (só no `npm run dev`).

## Estados que toda tela precisa tratar

- Carregando: disco de vinil girando (parado com "reduzir movimento"), com barra de progresso quando houver várias chamadas.
- Usuário não encontrado.
- Perfil com histórico privado.
- Nenhum scrobble no período.
- Limite de requisições atingido ou Last.fm fora do ar (mensagem clara e botão de tentar de novo).

## Línguas (17/11/2026)

O site existe em português, inglês e espanhol.

- Português fica sem prefixo (`www.sulcofm.com.br/u/nome`); inglês e espanhol ganham `/en` e `/es` (`/en/u/nome`). Por baixo, o português é servido de `/pt/...` (`src/proxy.ts` reescreve o endereço sem mudar a barra).
- Primeira visita num endereço sem prefixo: se o navegador estiver em inglês ou espanhol (`Accept-Language`), vai para `/en` ou `/es`. Robôs (prévia do link no X, WhatsApp, buscadores) nunca são redirecionados, para a prévia de um link em português não sair em outra língua.
- Seletor "PT · EN · ES" no rodapé: abre a mesma página na outra língua e guarda a escolha no cookie `lang` (só "pt", "en" ou "es", 1 ano). A escolha vence a língua do navegador.
- Textos em `src/i18n/` (`pt.ts` é a origem; `en.ts` e `es.ts` têm as mesmas chaves, conferidas pelo TypeScript e por teste). Servidor: `getI18n()`; navegador: `useI18n()`.
- As imagens (recap e grade) saem na língua da página, inclusive datas, números ("1.950" / "1,950") e "reproduções" / "plays" / "reproducciones". Os gêneros continuam como o Last.fm escreve.
- A prévia do link existe nas três línguas: rota `/og/pt`, `/og/en`, `/og/es` (`src/app/og/[lang]/route.tsx`), apontada nos metadados do layout. Não é um arquivo `opengraph-image` dentro de `[lang]`: assim o Next tentava pré-gerá-la e dava erro 500 em produção.
- A legenda da vitrine pode ter versão em inglês e espanhol (`legenda_en`, `legenda_es` em `vitrine.json`); sem elas, vale a legenda padrão de cada língua.

## Privacidade

O que o site faz e deve continuar fazendo:

- Recebe só um username, que já é informação pública do Last.fm.
- Lê só dados públicos do perfil.
- Não tem cadastro, senha, banco de dados nem cookies de rastreio. O único cookie é `lang`, com a língua escolhida no rodapé (só "pt", "en" ou "es"; não identifica ninguém).
- Contagem de visitas: Vercel Web Analytics (sem cookies). Antes do envio, `/u/NOME` (e `/en/u/NOME`, `/es/u/NOME`) vira `/u/[perfil]` e os parâmetros são descartados; quem tem Do Not Track ou Global Privacy Control ligado não é contado.
- Não guarda o que cada pessoa pesquisou. O cache guarda respostas da API por tempo limitado, sem ligação com quem pediu.
- Gera as imagens no aparelho da pessoa.
- Lembra as escolhas da imagem (formato, cor, números) só no navegador da pessoa (`localStorage`), sem cookie e sem enviar ao servidor.
- O Caixote e as imagens enviadas para ele ficam só no navegador (`localStorage` e IndexedDB).

A página `/privacidade` diz exatamente isso, em linguagem simples.

## Fora do escopo por enquanto

- **Login com Spotify.** Em novembro de 2026, a API do Spotify em modo de desenvolvimento aceita só 5 usuários autorizados por app e exige Premium do dono; sair desse limite exige empresa registrada com 250 mil usuários ativos por mês. Inviável para um site público. Rever se as regras mudarem.
- Contas de usuário, histórico salvo, links com imagem hospedada.
- Anúncios, pagamento ou qualquer uso comercial (os termos da API do Last.fm só permitem uso não comercial; para monetizar seria preciso acordo com eles).

## Riscos conhecidos

- **Imagens de outro domínio no canvas.** Se o servidor de imagens do Last.fm não enviar cabeçalho CORS, o canvas fica "sujo" e não exporta. Testar na fase 3; se acontecer, criar uma rota nossa que repassa a imagem, aceitando apenas o domínio de imagens do Last.fm.
- **Usuários com muitos scrobbles no mês.** Tratado com paginação, progresso e limite.
- **Tags ruins.** A qualidade das tags varia; a lista de descarte precisa de ajuste com dados reais.
- **Limites da API.** O Last.fm não publica um número oficial, mas avisa que pode suspender chaves que fazem várias chamadas por segundo continuamente. Cache e concorrência baixa resolvem.
