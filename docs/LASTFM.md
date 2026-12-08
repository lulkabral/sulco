# Cola da API do Last.fm

Documentação oficial: https://www.last.fm/api
Termos de uso: https://www.last.fm/api/tos

Itens marcados com **(confirmar)** vêm de relatos da comunidade ou de memória. Teste com uma chamada real antes de depender deles e atualize este arquivo com o resultado.

## Básico

- Endereço único: `https://ws.audioscrobbler.com/2.0/`
- Parâmetros sempre presentes: `method`, `api_key`, `format=json`
- Os métodos abaixo são de leitura e não exigem login do usuário, só a nossa chave.
- Exemplo:

```
GET https://ws.audioscrobbler.com/2.0/?method=user.gettopalbums&user=USERNAME&period=7day&limit=25&api_key=CHAVE&format=json
```

## Métodos permitidos nas nossas rotas

| Método | Para quê | Parâmetros principais |
|---|---|---|
| `user.getInfo` | validar o username, avatar, total de scrobbles | `user` |
| `user.getTopArtists` | top artistas | `user`, `period`, `limit`, `page` |
| `user.getTopAlbums` | top álbuns e grade | `user`, `period`, `limit`, `page` |
| `user.getTopTracks` | top músicas | `user`, `period`, `limit`, `page` |
| `user.getRecentTracks` | scrobbles de um intervalo (mês fechado e dias livres); sem `from`/`to`, as 20 últimas faixas ("Tocadas recentemente", rota `/api/lastfm/recent`) | `user`, `from`, `to`, `limit` (máx. 200), `page` |
| `artist.getTopTags` | tags do artista (gêneros) | `artist` |
| `user.getWeeklyArtistChart`, `user.getWeeklyAlbumChart`, `user.getWeeklyTrackChart` | tops de um ano inteiro (com `from`/`to` livres) | `user`, `from`, `to` |
| `album.getInfo` | capa e número de faixas dos álbuns do ano (o gráfico não traz imagem nem faixas) | `artist`, `album` |
| `artist.getInfo` | ouvintes e reproduções globais do artista (usado no Beatback para medir popularidade/garimpo) e o país pela primeira frase da biografia (passaporte); com `username`, os plays da pessoa desde sempre, tags e parecidos (ficha do artista) | `artist`, `autocorrect=1`, `username` (só na ficha) |
| `chart.getTopTracks` | top músicas global, para montar os álbuns em alta da página inicial (só nome e artista; as imagens são a estrela) | `limit=50` |
| `artist.getTopAlbums` | capa do álbum mais popular do artista, para a bolinha da lista quando o período não deu capa dele | `artist`, `limit=5`, `autocorrect=1` |
| `tag.getInfo` | conferir se uma tag é gênero (tem descrição ou é muito usada) | `tag` |
| `track.getInfo` | só a capa do álbum de cada música da lista "Músicas" (o top de músicas só traz a estrela) | `artist`, `track`, `autocorrect=1` |
| `album.search` | busca de discos do Caixote (rota `/api/lastfm/album-search`), sem usuário | `album` (o texto da busca, 2 a 80 letras), `limit=30` |

Qualquer outro método deve ser recusado pela rota.

`period` aceita: `overall`, `7day`, `1month`, `3month`, `6month`, `12month`.

## Armadilhas

1. **`1month` não é mês do calendário.** São os últimos 30 dias corridos. Para "outubro de 2026", usar `user.getRecentTracks` com `from` e `to` e somar.
2. **`from` e `to` são timestamps UNIX em UTC.** O começo e o fim do mês devem ser calculados no fuso da pessoa (no navegador) e convertidos.
3. **Faixa tocando agora.** `user.getRecentTracks` pode devolver no topo a música em reprodução, com `@attr.nowplaying = "true"` e sem campo `date`. Ignorar na soma. **Ela aparece mesmo com `from`/`to` de um mês passado** (confirmado em 15/11/2026: a página 1 de outubro veio com 201 itens para `limit=200`). Descartada em `normalizeScrobblePage`.
4. **Paginação.** A resposta traz `@attr.totalPages` e `@attr.total`. Buscar página a página, com limite máximo.
5. **Formato cru estranho.** Campos como `artist["#text"]`, `image[].#text`, `@attr`. Números chegam como texto. Normalizar tudo no servidor antes de devolver.
6. **Um item só pode vir como objeto em vez de lista.** Nos tops com `limit=1` veio lista (testado em 15/11/2026), mas a normalização trata os dois casos por segurança.
7. **Fotos de artista não existem na API.** Desde 2019 o campo de imagem de artista devolve um placeholder (estrela branca em fundo cinza). Capas de álbum funcionam normalmente. O placeholder tem `2a96cbd8b46e442fc41c2b86b821562f` no endereço (confirmado em 15/11/2026, também aparece nas imagens de `user.getTopTracks`); tratamos como "sem imagem".
8. **Álbum sem capa.** O campo de imagem vem como texto vazio.
9. **Tamanho das capas.** O maior tamanho listado é `extralarge` (300 px). Trocar o trecho de tamanho no endereço funciona (confirmado em 15/11/2026): `600x600` devolve 600 px; tirar o trecho devolve o original (640 px no teste); pedir acima do original devolve o original. Para a grade 5x5, 300 px por capa já dá 1500 px de largura. Miniatura: `174s` devolve 174 px (~55 KB), mas `174x174` devolve o **original** (4 MB no teste de 16/11/2026); os tamanhos `NxN` só funcionam para 300 e 600. A tela usa `174s` (`thumbUrl`). **Medido em 20/11/2026:** as originais têm de 1200 a 3000 px (270 KB a 3,2 MB; PNGs são as mais pesadas) e vêm com `Access-Control-Allow-Origin: *`, então servem no canvas. `1200x1200` também devolve a original (ou erro, em alguns PNGs): para a original, tire o trecho de tamanho (`coverUrl(url, "original")`). Usadas só onde a capa aparece grande nas imagens exportadas (capa nº 1 do recap; grade 3x3), sempre depois da versão rápida de 300 px.
10. **Erros.** Conferir o campo `error` no JSON; não confiar só no status HTTP. Usuário inexistente vem com HTTP 404 e `{"error": 6, "message": "User not found"}`.
11. **Período inválido não dá erro.** `period=2day` devolve os dados de `overall` sem avisar (testado em 15/11/2026). Por isso validamos `period` na nossa rota.
12. **Maiúsculas e minúsculas do nome vêm do Last.fm, nem sempre do jeito oficial.** A busca ignora a diferença, mas a resposta traz uma grafia só, a que o Last.fm guardou (em geral, a do primeiro scrobble). Exemplo de 20/11/2026: o álbum novo da IZA, oficialmente "ZAZA", lançado no mesmo dia, vem como **"zaZA"** em qualquer grafia pedida (5 ouvintes). Decisão do dono: mostrar como o Last.fm manda, sem lista de correções nem regra de maiúsculas (muitos nomes são estilizados de propósito, como "BODHIRIA" e "epistolares"). A grafia se corrige no Last.fm com o tempo ou por pedido lá.

| Código | Significado | Nosso código |
|---|---|---|
| 6 | parâmetro inválido / usuário não encontrado | `USER_NOT_FOUND` |
| 8 | "operation failed": falha passageira do Last.fm (visto em 15/11/2026 em `user.getTopAlbums` 12month; a mesma chamada funcionou logo depois) | `LASTFM_DOWN`, com uma nova tentativa automática |
| 10 | chave inválida | `LASTFM_DOWN` (e registrar no log do servidor, sem a chave) |
| 11, 16 | serviço fora do ar / erro temporário | `LASTFM_DOWN`, com uma nova tentativa automática |
| 17 | exige login: histórico recente privado **(confirmar)** | `PRIVATE_PROFILE` |
| 26 | chave suspensa | `LASTFM_DOWN` |
| 29 | limite de requisições | `RATE_LIMITED` |

Fora do site, a ferramenta local `npm run banner` (só para a conta oficial) também usa `album.getInfo` e `artist.getTopAlbums`, direto da máquina do dono do projeto. Isso não passa pelas rotas e não é exposto ao navegador.

## Uso responsável

- O Last.fm não publica um limite numérico, mas os termos avisam que a conta pode ser suspensa se o app fizer várias chamadas por segundo continuamente. Meta do projeto: no máximo 3 a 4 chamadas simultâneas por pedido e cache em tudo.
- Tempo de cache sugerido (cabeçalho `Cache-Control` com `s-maxage`):
  - `user.getInfo` e tops por período: 10 a 30 minutos
  - páginas de scrobbles de mês já encerrado: 24 horas ou mais
  - páginas de scrobbles do mês corrente: 10 minutos
  - tags de artista: 7 dias
- Enviar um `User-Agent` que identifique o projeto.

## Termos de uso (resumo do que nos afeta)

- Uso permitido apenas não comercial. Para uso comercial, é preciso pedir acordo ao Last.fm (partners@last.fm).
- Exigem crédito com link para o Last.fm. Links de perfil devem apontar para `https://www.last.fm/user/USERNAME`; links de artista, álbum ou música, para a página correspondente no Last.fm.
- Há um teto de dados do Last.fm que se pode manter armazenado; como não guardamos nada além de cache temporário, não nos afeta.

## Como criar a chave

1. Entrar no Last.fm e abrir https://www.last.fm/api/account/create
2. Preencher nome e descrição do app. O campo de callback pode ficar vazio.
3. Copiar a "API key" para o arquivo `.env.local`. O "shared secret" não é usado neste projeto.

## Descobertas (preencher durante o desenvolvimento)

- CORS do servidor de imagens: as capas vêm de `lastfm-img.freetls.fastly.net` (não `lastfm.freetls.fastly.net`) e a resposta traz `Access-Control-Allow-Origin: *` (curl em 15/11/2026).
- **Capas no canvas (fase 3, testado no Chromium em 15/11/2026):** carregando a imagem com `img.crossOrigin = "anonymous"`, a capa é desenhada e o canvas exporta PNG normalmente (300 e 600 px). Sem o `crossOrigin`, a capa aparece, mas `toBlob`/`toDataURL` falham com "Tainted canvases may not be exported". Conclusão: **não precisamos de rota que repasse imagens**; o navegador busca as capas direto do servidor de imagens (`src/lib/canvas/image.ts`). Falta conferir no Safari do iPhone.
- Algumas capas de 600 px demoram vários segundos (uma levou 6 s no teste). Por isso `loadImage` desiste depois de 15 s e trata o álbum como "sem capa".
- **Total de scrobbles de um período (fase 4, testado em 15/11/2026):** os tops não trazem esse número (o `total` deles é a quantidade de itens *diferentes*). Usamos `user.getRecentTracks` com `from`, `to` e `limit=1`: o `@attr.total` da resposta é o total do intervalo, e bate exatamente com a soma dos plays de `user.getTopArtists` no mesmo período.
- **Quantos dias cada período tem:** `7day` = 7, `1month` = 30, `3month` = 90, `6month` = 180, `12month` = 365 dias, contados para trás a partir de agora (com 182 dias, por exemplo, o total de `6month` já não bate). Ficam em `PERIOD_DAYS` (`src/lib/periods.ts`). O fim do intervalo é arredondado em blocos de 10 min para o cache funcionar.
- **Páginas de scrobbles (fase 6, testado em 15/11/2026):**
  - Cada página leva de 1 a 4 s para responder. Por isso buscamos até 3 páginas ao mesmo tempo, e não uma por vez.
  - Página além da última (`page=999`) devolve lista vazia, sem erro.
  - `limit` acima de 200 funciona na prática (`limit=1000` devolveu 1000 itens), mas a documentação diz que o máximo é 200. Ficamos com 200.
  - A faixa traz só o artista *da faixa*, não o artista *do álbum*. Em coletâneas e trilhas, faixas do mesmo álbum podem virar "álbuns" diferentes na soma.
  - **Conferência:** outubro de 2026 de um perfil real, somado pelo site, bateu exatamente com a biblioteca do Last.fm (`/user/USERNAME/library/artists?from=2026-10-01&to=2026-10-31`): 564 scrobbles, 54 artistas e os mesmos números no top 5.
  - Cache: intervalo encerrado há mais de 1 dia fica 1 dia na CDN (e 1 hora no navegador). Esse dia de folga existe porque scrobbles de um aparelho que estava offline ainda podem chegar depois.
- **Gráficos com intervalo livre (ano inteiro, testado em 15/11/2026):**
  - `user.getWeekly{Artist,Album,Track}Chart` foram feitos para as semanas de `user.getWeeklyChartList`, mas **aceitam qualquer `from`/`to`** (isso não está documentado). Uma chamada só, cerca de 1 s, e até 1000 itens.
  - **Conferência:** 2026 até 15/11 de um perfil real: 15.524 scrobbles pela soma dos plays de todos os artistas, igual ao total de `user.getRecentTracks` no mesmo intervalo. O top 5 de artistas bate com a biblioteca do Last.fm (Madonna 1.243, Janet Jackson 1.026, Gal Costa 1.011...).
  - Pelas páginas de scrobbles, o mesmo ano seriam 78 páginas de 200 (passa do nosso limite de 50). Por isso o ano usa os gráficos.
  - O gráfico de álbuns agrupa pelo **artista do álbum** ("Various Artists" em coletâneas), diferente da soma de scrobbles do mês fechado.
  - Os itens vêm **sem capa** (álbum sem `image`; música com a estrela genérica). A capa vem de `album.getInfo`, só para os álbuns que aparecem (9 na imagem, 25 na grade), 3 por vez, com cache de 30 dias. Na primeira vez, algumas capas demoram vários segundos.
  - `album.getInfo` de álbum inexistente: HTTP 200 com `{"error": 6, "message": "Album not found"}`. Tratamos como "sem capa".
- `chart.getTopTracks` (testado em 17/11/2026): todas as imagens vêm com a estrela (placeholder), como no top do usuário. A capa vem de `track.getInfo`: 18 de 20 músicas tinham capa, 16 de álbuns diferentes. `geo.getTopTracks` (por país) tem o mesmo formato, mas escolhemos o mundial. Não existe `chart.getTopAlbums`: os álbuns em alta saem do álbum de cada música (`track.album.title` e `track.album.artist` no `track.getInfo`; 47 de 50 tinham, de 40 álbuns diferentes). **O `playcount` do ranking é de todos os tempos**, não da semana: ordenar por ele punha OK Computer em 1º. Ordenamos pela posição. Chamado só no servidor, guardado 1 dia.
- `track.getInfo` (testado em 16/11/2026): `track.album.image` traz a capa do álbum da música (4 de 5 músicas testadas) e `track.duration` traz a duração em milissegundos (6 de 6 testadas; pode vir 0, que tratamos como "sem duração"). A duração serve para estimar os minutos do recap. Música sem álbum conhecido responde HTTP 200 com erro 6; tratamos como "sem capa". Chamado pelo navegador via `/api/lastfm/track`, só para as 10 músicas da lista e só quando a capa não veio de outro lugar (no mês fechado ela vem dos scrobbles), 3 por vez, cache de 30 dias.
  - Risco: como é um uso não documentado, o Last.fm pode mudar. Se mudar, só o ano inteiro para de funcionar.
- **`artist.getTopTags` (fase 5, testado em 15/11/2026):**
  - Veio no máximo 10 tags por artista, já ordenadas. `count` vai de 0 a 100 (a mais forte vale 100) e chega como número.
  - O nome da tag pode vir com maiúsculas diferentes ("Nu Metal", "Grunge") e até em português ("male vocalistas").
  - Artista inexistente responde HTTP 200 com `{"error": 6, "message": "The artist you supplied could not be found"}`. Na nossa rota de tags isso vira lista vazia, e não `USER_NOT_FOUND`.
  - Lixo comum entre as tags mais fortes: nacionalidade ("british", "american", "United States"), "female vocalists", nome de programa ("the voice", "X factor") e o nome do próprio artista ou de um pedaço dele. A lista de descarte fica em `src/lib/genres.ts`; `npm run genres -- USERNAME` mostra o que foi usado e o que foi descartado.
  - Com um perfil real (15/11/2026) apareceram ainda: nomes de país ("Belgium", "spain", "argentina"), números soltos ("11"), tags de piada ("Better than Nicki Minaj") e nomes de pessoas usados como tag ("NandaTsunami", "DJ Caio Santos"). Os três primeiros entram por lista e regra. Nomes de pessoas não têm como ser listados; como só aparecem em artistas pouco marcados, o peso deles fica baixo e não chega ao top 5.
- **`tag.getInfo` (testado em 17/11/2026):** traz `reach` (quantas pessoas usam a tag) e `wiki.summary`. Tag sem descrição vem com o resumo só com o link "Read more on Last.fm". Gênero de verdade tem descrição, até os pequenos ("pagode baiano": 37 pessoas; "tecnobrega": 289). Nome de integrante usado por fã não tem ("martin": 309; "james": 677; "cortis": 9). O alcance sozinho não separa ("jersey club" tem 460). Regra: fica a tag com descrição ou com 1.000+ pessoas. **Só conferir as tags que chegam ao top 5**: a primeira versão (17/11/2026) conferia 8 tags por artista (até 160 chamadas num perfil novo) e a chave levou erro 29 (limite de chamadas) no mesmo dia. Perde-se pouca coisa: "sertanejo universitario" (382, sem descrição); o artista quase sempre tem também "sertanejo".
- **Álbum sem imagem no `user.getTopAlbums` (testado em 17/11/2026):** às vezes o álbum vem sem imagem no top do usuário, mas o `album.getInfo` tem ("Edge Of Thorns (Bonus Track Edition)", "I can't do this"). Em outros o Last.fm não tem capa em lugar nenhum (álbum, primeira faixa e busca vazios): lançamentos pequenos e discos ao vivo cadastrados por usuários.
- **Artista sem capa no período (17/11/2026):** a Marisa Monte aparecia só com a inicial: o álbum e a música dela no período não tinham capa. O `artist.getTopAlbums` dela tem capas (5 de 5). Virou o último recurso da bolinha do artista, pela rota `/api/lastfm/artist`, cache de 30 dias.
- Placeholder de artista: confirmado, hash `2a96cbd8b46e442fc41c2b86b821562f`, em todos os tamanhos (`34s`, `64s`, `174s`, `300x300`).
- Erro para perfil privado: ainda não testado (falta um perfil com histórico privado).
- Tamanhos maiores de capa: funcionam trocando `300x300` por `600x600`, ou tirando o trecho (original). Ver armadilha 9.
- **Usernames antigos** (testado em 16/11/2026): o cadastro atual exige começar com letra, mas contas de 2005-2006 começam com número ou `_` (`1990` e `_x` existem). A validação aceita 2 a 15 caracteres de letras, números, `_` e `-` em qualquer ordem.
- `user.getInfo` traz campos que não usamos (`spotify_expiry_estimate`, `country: "None"` quando vazio). A data de cadastro está em `registered.unixtime` (texto) e `registered["#text"]` (número).
- O `next dev` registra no terminal a URL de cada pedido, com o username. Desligamos isso para `/api/lastfm/*` e `/u/*` em `next.config.ts` (`logging.incomingRequests.ignore`). Em produção o Next não registra pedidos.
- **`artist.getInfo` (testado em 21/11/2026 para o Beatback):** responde em ~220–470 ms com `artist.stats.listeners` e `artist.stats.playcount` como texto (ex.: Charli xcx `3.979.840`, ROSALÍA `1.963.711`, IZA `392.386`, Milo J `343.874`, BIA SOULL `72.374`). Artista inexistente responde HTTP 200 com `{"error": 6}` — na rota `/api/lastfm/artist-stats` isso vira `{ listeners: null, playcount: null }`, com cache de 30 dias.
- **Contagem de faixas em `album.getInfo` (testado em 21/11/2026):** `album.tracks.track` veio preenchido em 5 de 5 álbuns testados (13 a 18 faixas). A rota `/api/lastfm/album` agora devolve também `trackCount` (número de faixas ou `null`), usado no Beatback para estimar quantas vezes o álbum nº 1 foi ouvido do começo ao fim.
- **Trimestres e ano anterior via `user.getWeeklyArtistChart` (testado em 21/11/2026):** 4 chamadas separadas para Q1–Q4 de 2026 + 1 para 2025 inteiro responderam em ~380–670 ms cada. A soma exata dos quatro trimestres (`1453 + 3275 + 9550 + 1838 = 16116`) bateu no scrobble com o gráfico do ano inteiro (`16116`).
- **Prévias de áudio (30 s) no Beatback (`/api/preview`, testado em 21/11/2026):** o Last.fm não fornece áudio; usamos a busca pública da Deezer (`https://api.deezer.com/search/track?q=ARTISTA MUSICA&limit=8`, somente leitura, sem chave e sem proxy de mídia). **Armadilha da Deezer:** a sintaxe estrita `artist:"..." track:"..."` falhou em 6 de 6 faixas testadas por causa de acentos e grafia; a busca simples + filtro rigoroso no servidor (`src/lib/preview/deezer.ts`) acertou 4 de 4 faixas testadas (inclusive indie brasileiro que não existia no iTunes) e devolve URL MP3 de 30 s em `*.dzcdn.net` + link para crédito na Deezer. A URL de prévia da Deezer tem assinatura temporária (`hdnea=exp=<segundos>`): **vence 15 min depois de gerada e, vencida, responde 403** (testado em 29/11/2026), e aí não sai som nenhum. Por isso o cache fica bem abaixo disso: no servidor, 2 min frescos e no máximo 4 min; na CDN da rota GET, `s-maxage=120` (com o `stale-while-revalidate`, até 6 min). O navegador confere o `exp` antes de tocar (`isPreviewFresh`) e busca um link novo se faltar menos de 90 s. **CORS confirmado (21/11/2026):** `*.dzcdn.net` responde com `Access-Control-Allow-Origin: *`, liberando crossfade real via Web Audio API (`GainNode`) inclusive no Safari do iOS.
- **Períodos móveis anteriores via `user.getWeekly*Chart` (testado em 22/11/2026):** `user.getWeeklyArtistChart` para intervalos de 7 e 30 dias corridos bateu exatamente em posição e playcount com `user.getTopArtists` (`7day` e `1month`: top 5 idêntico no perfil real), e o bloco imediatamente anterior (`[from - span, from - 1]`) respondeu em 1 chamada com todos os itens do período (30 artistas em 7d, 54 em 30d). Usado para as setas de subida/queda/estreia das listas sem novas rotas nem chamadas extras de `tag.getInfo` nos gêneros anteriores.
- **Capas faltantes e fotos de artista via Deezer (`search/album`, `search/artist`, `search/track`, testado em 23/11/2026):**
  - Quando `album.getInfo` ou `track.getInfo` do Last.fm devolve `imageUrl: null` (comum em lançamentos independentes ou recentes, como *Warchild II* de *Matthevas*), as rotas `/api/lastfm/album` e `/api/lastfm/track` consultam a busca pública da Deezer (`src/lib/deezer-client.ts` + filtro estrito `src/lib/deezer.ts`) sem chave e com `"use cache"`.
  - Em `/api/lastfm/artist`, a rota busca primeiro a foto oficial do artista na Deezer (`search/artist?q=...&limit=15`), e só cai para `artist.getTopAlbums` do Last.fm (ou para a capa já conhecida do período em `artistPictures`) quando a Deezer não tem foto válida.
  - **Armadilhas da Deezer confirmadas em testes reais:** (1) artista sem foto pode devolver URL com hash vazio `//` (`/images/artist//250x250-...`, HTTP 200 de 2.603 bytes) **ou** o MD5 de string vazia `d41d8cd98f00b204e9800998ecf8427e` (ambos bloqueados em `isAllowedDeezerImageUrl`); (2) artistas populares com acento ou homônimos (ex.: *ROSALÍA* com 1,07M de fãs vs homônimos com <300 fãs) podem ficar fora de `limit=5` e resultados como *Matthevas* devolvem nomes parecidos (*Matthew Halsall*), exigindo `limit=15`, comparação exata de artista e desempate por `nb_fan`; (3) em `cdn-images.dzcdn.net`, tamanhos `56x56`, `250x250`, `300x300`, `500x500`, `600x600` e `1000x1000` respondem HTTP 200 com `Access-Control-Allow-Origin: *` (seguro para `crossOrigin="anonymous"` no Canvas de grade e recap; `174s` dá 404).
  - **Foto que é capa de disco de outra pessoa (06/12/2026):** artista sem foto própria na Deezer ganha como "foto" a capa de um disco. Em *Katy da Voz e as abusadas* (id 129163892), a foto é a capa de *FRITA*, da Lexa, em que elas só participam: o código da imagem é o mesmo (`/images/artist/de69daad…/` = `/images/cover/de69daad…/` = `md5_image` do disco). Agora `getDeezerArtistPicture` confere: procura em `artist/{id}/albums?limit=100` o disco com a mesma imagem e, se o artista principal dele (`album/{id}` → `artist.id`) for outro, descarta a foto e a rota cai para `artist.getTopAlbums` do Last.fm (capa de um disco delas). São até 2 chamadas a mais, só na 1ª vez (30 dias de cache); se a capa for de um disco do próprio artista, a foto fica.

- **Capas de Top Álbuns em 600 px (27/11/2026):** no Chrome, a CDN do Last.fm respondeu 404 em cache para a capa de *Emotion*, da Carly Rae Jepsen, em 600×600. A versão 300×300 da mesma URL abriu com CORS. Se a versão maior falhar, Top Álbuns tenta 300×300 antes de desenhar o fundo de reserva.

- **Beatback v20: momentos do ano por busca dirigida (testado em 28/11/2026 com um perfil público, ~2.700 scrobbles no ano):** o ano inteiro de scrobbles passaria do limite de 50 páginas, então `src/lib/beatback/year-details.ts` usa só as rotas existentes (`chart` e `scrobbles`), 3 chamadas por vez:
  - **Primeiro scrobble do ano:** `scrobbles` de 1º e 2 de janeiro (ou janeiro inteiro, se vazio); a última página traz o mais antigo.
  - **Gráficos por mês:** de músicas e de artistas (`limit=500`; o teto da rota subiu de 200 para 500 em 28/11/2026, porque o Last.fm devolve a lista inteira de qualquer jeito e o limite só corta a resposta). Eles apontam o mês de pico da música do ano, a música com mais plays num mesmo mês (candidata ao loop) e o primeiro mês do artista nº 1. Depois vêm os gráficos por semana desse mês e só as páginas daquela semana (até 10 páginas). Disso saem o auge da música, o loop do dia e a primeira vez com o artista.
  - **Madrugada:** é estimada com a página mais recente de um mês sim, um não. O selo corujão só sai com 600 scrobbles ou mais na amostra.
  - **Faixa escondida:** top 10 de 2025 comparado com 2026. Só se afirma "nenhuma vez" quando a lista de 2026 está completa (o ano inteiro em até 500 músicas, ou todos os meses em até 500).
  - **Armadilhas:**
    - **Corte em 1000:** o gráfico de um ano inteiro informa no máximo `totalItems = 1000`.
    - **Meses acima do teto:** meses de quem ouve muito passavam de 200 músicas (o perfil testado teve 201 a 254). Com o teto em 500, ficam completos; acima de 500, a soma por mês não dá certeza.
    - **Regra de certeza:** quando não há certeza, o dado fica null e a frase ou a cena some.
  - **Custo:** no perfil testado, foram cerca de 60 chamadas a mais (com cache de 1 dia para meses fechados) e uns 25 s a mais de carregamento.


### Capas do top 5 no Beatback (28/11/2026)

A busca complementar de `loadYearMoments` consulta `/api/lastfm/track` para cada uma das cinco músicas que vier sem imagem no gráfico anual. Usa até três chamadas simultâneas e os caches existentes, acrescentando no máximo quatro buscas em relação à consulta antiga, que atendia só à nº 1. A imagem já conhecida é preservada. Falha de capa continua opcional, com reserva desenhada. A rota existente devolveu uma capa real para “Índia”, de Gal Costa, na conferência local.

### Trilha do Beatback (28/11/2026)

- **Música do álbum nº 1:** o `track.getInfo` (rota `/api/lastfm/track`) devolve o nome do álbum da faixa. O loader confere as mais ouvidas do artista do álbum nº 1 (as do top 8 já vêm da busca de durações; no máximo 3 chamadas a mais) e compara o nome sem edição, remaster ou deluxe (`albumKey`). No perfil de teste, o álbum da The Offspring achou "Staring at the Sun".
- **Prévias:** a trilha usa cerca de 8 músicas por visita, buscadas uma por vez em `/api/preview` logo que as cenas são montadas. A assinatura da URL da Deezer vence em 15 min; o player descarta links vencidos (inclusive os que vêm do cache da sessão) e pede de novo.

### País do artista no passaporte do Beatback (30/11/2026)

- **Tags não bastam:** as tags de nacionalidade só davam país para 20–35% dos plays do top 15 (perfis luaulp, rj e ana). Artistas grandes quase não têm a tag forte: Madonna tem `american` com força 4, Janet Jackson com 1, Red Hot Chili Peppers com 3.
- **Biografia:** o `artist.getInfo` (que já chamamos para os ouvintes, sem chamada extra) traz `bio.summary`, em inglês, cuja primeira frase quase sempre diz o país: "is an American singer", "are a Scottish electronic music duo", "is a rapper and producer from Vantaa, Finland". `countryFromBio` (em `src/lib/beatback/countries.ts`) tira o nome do artista do texto (Boards of Canada não vira Canadá), ignora "Latin American"/"African American" e só olha a frase "X is/are/was a(n) ...". Biografia em outra língua ou de homônimos ("There are many bands...") fica sem país.
- **Ordem:** tag forte (força ≥ 15) primeiro; sem ela, a biografia.
- **Resultado:** no perfil luaulp, a parte dos plays do top 15 com país passou de 34% para 97% (5 países em vez de 3). Milo j (biografia em espanhol, tag `argentina` com força 5) continua sem país.
- **Porcentagens:** passaporte e selos de país usam como base todos os plays do top 15, com e sem país.
- **"Tocadas recentemente" (`user.getRecentTracks` sem `from`/`to`, testado em 05/12/2026 pela rota `/api/lastfm/recent` com um perfil público):** `limit=10` devolveu as 10 últimas faixas, cada uma com `date.uts`, capa de 300 px e o artista em `artist["#text"]`. A faixa "tocando agora" vem no topo com `@attr.nowplaying = "true"` e sem `date`, e aí a resposta traz limit + 1 itens; `normalizeRecentTracks` guarda só essa e corta no limite (`RECENT_LIMIT`, 20 desde 05/12/2026; com `limit=20` vieram 20 faixas). Usuário inexistente: 404 (`USER_NOT_FOUND`). Cache de 1 minuto no servidor (perfil `live`), na CDN e no navegador, porque é a única coisa do site que muda a cada música. Histórico privado ainda não testado: se der erro, a seção some.
- **Ficha do artista (`/api/lastfm/artist-profile`, testado em 05/12/2026 com luaulp e Ayra Starr):** o servidor junta 8 chamadas, 3 por vez, e devolve JSON limpo (`ArtistProfile`).
  - `artist.getInfo` com `username` traz `stats.userplaycount` (182, os plays da pessoa desde sempre), `listeners`, `playcount`, 5 tags e 5 parecidos, em ~500 ms. Por ter usuário, essa chamada **não** vai para o cache dividido entre servidores (`"use cache: remote"`); fica no cache em memória de 10 min, como os outros dados do usuário.
  - `user.getTopArtists` com `limit=1000` em `7day`, `1month`, `12month` e `overall` dá plays e posição do artista em cada período (29º com 3, 4º com 74, 40º com 74, 90º com 182). O Last.fm entrega no máximo 1.000 por página: em `overall` o perfil tinha 2.531 artistas. Fora da lista cortada, a posição fica sem saber e os plays vêm do `userplaycount`; fora de uma lista completa, "não ouviu".
  - O mês anterior vem do gráfico (`user.getWeeklyArtistChart` com `from`/`to` do mês no relógio da pessoa, mandados pelo navegador).
  - `user.getTopTracks` e `user.getTopAlbums` em `overall` com `limit=1000` (~1,7 e 2,3 s) dão as músicas e álbuns do artista desde sempre. O top de músicas tem 15.574 itens nesse perfil, então artistas pouco ouvidos podem vir com poucas músicas ou nenhuma (aí a chave "Sempre" some).
  - Os tops do usuário são os mesmos para todos os artistas: a 1ª ficha leva ~4,5 s; as seguintes, só a chamada do `artist.getInfo`.
  - `track.getInfo` com `username` devolveu `userplaycount: 0` para "Gimme Dat" porque o nome no histórico é "Gimme Dat (feat. Wizkid)": por isso as músicas saem do top de sempre, e não de `track.getInfo`.
- **Ficha da música (`/api/lastfm/track-profile`, testado em 05/12/2026 com luaulp):** `track.getInfo` com `username` traz `userplaycount` (Rush 47, idea 1 59, Music 7), `listeners`, `playcount`, `duration` em ms (às vezes 0: "Gimme Dat (feat. Wizkid)") e o álbum. Com o nome exato do histórico (que é o que o site manda), os plays batem; com nome encurtado vem 0. As posições vêm de `user.getTopTracks` com `limit=1000` em 7 dias, 30 dias, 12 meses e sempre, e do gráfico de músicas do mês anterior. Nesse perfil, 30 dias tinha 1.025 músicas e 12 meses 5.001, então uma música fora das 1.000 primeiras fica com "—". O top de sempre é o mesmo da ficha do artista. São 6 chamadas, ~3,7 s na primeira vez.
- **Tags de música são barulhentas:** "wsum 91.7 fm madison", "the flower garden" (marcações pessoais de quem ouve). `profileTags` tira tags com números, com mais de 3 palavras ou que começam com "the" (perde-se "2-step").
- **Ficha do álbum (`/api/lastfm/album-profile`, testado em 05/12/2026 com luaulp):** `album.getInfo` com `username` traz `userplaycount` (Raven 84, The Year I Turned 21 57), `listeners`, `playcount` e a lista de faixas com `duration` em segundos (aqui não é ms, ao contrário do `track.getInfo`); as tags trazem o ano ("2024"), que o filtro de tags tira. As posições vêm de `user.getTopAlbums` (até 1.000) nos períodos e do gráfico de álbuns do mês anterior. Os plays de cada faixa saem do top de músicas de sempre (comparando sem "feat.", `trackKey`); como ele só vai até 1.000, em Raven 13 de 15 faixas ficaram de fora, então as que faltam são perguntadas uma a uma em `track.getInfo` com `username` (até 20 por álbum, 3 por vez). A soma das faixas de Raven deu 87 para 84 plays do álbum. Primeira abertura: ~2,5 a 7 s.
- **Favoritas por período (`/api/lastfm/artist-favorites`):** 2 chamadas (top de músicas e de álbuns do período, até 1.000; o mês anterior pelo gráfico), filtradas pelo artista. Kelela em 12 meses: idea 1 59, Contact 22; no mês anterior, só idea 1 4.
- **Várias páginas nas fichas (testado em 05/12/2026 com luaulp):** o limite de 1.000 é **por página** (`page=2`, `page=3`... trazem o resto, e `@attr.totalPages` diz quantas são). Nesse perfil, o top de músicas de sempre tem 15.574 itens (16 páginas); a música nº 1.000 tem 16 plays, a nº 2.000 tem 9 e a nº 3.000 tem 5. Com só a 1ª página, Ayra Starr aparecia com 3 músicas em "Suas favoritas". Agora as fichas leem até **5 páginas de músicas, 3 de artistas e 2 de álbuns** (`PROFILE_PAGES` em `client.ts`), todas as chamadas de uma ficha numa fila de 3 (`createLimiter`), e os tops de sempre ficam 1 hora em cache (perfil `hour`), porque servem a todas as fichas. Ayra em "Sempre": 10 músicas. Primeira ficha de um perfil grande: ~9 s; as seguintes usam o cache.
- **Fichas mais rápidas: página curta e parada antecipada (testado em 08/12/2026 com luaulp e rj):** uma página de 1.000 do top de sempre leva **~2,3 a 3,3 s e ~800 KB** (luaulp: artistas 2,6 s, músicas 2,4 s, álbuns 2,3 s; rj, com 57 mil músicas: 3,3 s); uma de 200 leva ~0,5 a 1 s e ~160 KB, e `artist.getInfo` com `username` ~0,3 s. Agora as listas usadas para achar a posição (`periodLists`) leem antes uma página de 200 (`PROFILE_PROBE_LIMIT`) e só passam às de 1.000 se o item não estiver nela; as favoritas param na 1ª página de 1.000 quando já têm 10 músicas (8 álbuns) do artista ou quando os plays achados somam o `userplaycount` dele. Artista com `userplaycount` 0 (um "Parecido") não lê lista nenhuma. A fila de cada ficha passou para 4 (`PROFILE_CONCURRENCY`). A ficha do artista chega em **2 linhas NDJSON** (`{part:"profile"}` e `{part:"favorites"}`, `src/lib/profile-stream.ts`): números, tags e "Ao longo do tempo" primeiro, favoritas de sempre depois. Medido sem cache no `npm run dev`: Kelela em luaulp, números em 1,0 s e favoritas em 6,2 s (antes, tudo em ~7 s); ROSALÍA e Ayra Starr cabem na página curta e na 1ª de 1.000. Caso caro que sobra: artista com poucos plays espalhados (Kelela em rj, 1 play; Green Day em rj, só 8 das músicas dele entre as 1.000 primeiras) ainda lê as 5 páginas de músicas.
- **Álbum sem faixas no Last.fm (05/12/2026):** `album.getInfo` de STARRGIRL (Ayra Starr) vem **sem a chave `tracks`**. Nesse caso a lista vem da Deezer (`search/album` e depois `album/{id}/tracks?limit=100`, sem chave; `getDeezerAlbumTracks`). A Deezer tira o "feat." do nome ("Gimme Dat" em vez de "Gimme Dat (feat. Wizkid)") e usa apóstrofo curvo; por isso os plays saem do top de músicas comparando com `trackKey`, e não perguntando o `track.getInfo` com o nome da Deezer (que dá 0). STARRGIRL: 16 faixas, soma 68 para 71 plays do álbum.
- **Nomes de faixa diferentes entre o disco e o histórico (05/12/2026, luaulp):** o `album.getInfo` de El Mal Querer lista "PIENSO EN TU MIRÁ (Cap.3: Celos)", mas o histórico guarda "PIENSO EN TU MIRÁ - Cap.3: Celos" (91 plays); o LUX lista "Mio Cristo" e o histórico tem "Mio Cristo Piange Diamanti" (23). O `track.getInfo` com o nome do disco respondeu 1 e 0, valores errados. Do mesmo jeito, a Deezer dá "Heaven Baby" e o histórico tem "Heaven Baby (feat. ZAYN)": o `track.getInfo` responde 0. Correção: `albumTrackPlays` compara em 3 passadas (nome igual sem "feat.", chave solta com "X - Y" = "X (Y)", e nome curto que começa o longo, com 2+ palavras), cada música do histórico contando uma vez. Quando faltam faixas, o top de músicas de sempre é lido até 20 páginas (`ALBUM_TRACK_PAGES`) antes de perguntar faixa por faixa. Resultado: El Mal Querer com as 11 faixas (soma 348 para 344 do álbum), STARRGIRL com todas (Who's Dat Girl 2, Heaven Baby 1). O `track.search` acha as variantes, mas daria várias chamadas por faixa; não usamos.
- **Faixas do álbum por período (`/api/lastfm/album-tracks`):** mesmas faixas do disco com os plays do top de músicas do período (até 5 páginas; mês anterior pelo gráfico). STARRGIRL em 7 dias: só Gimme Dat com 3, igual à linha de 7 dias do álbum.
- **Busca de discos do Caixote (`album.search`, testado em 07/12/2026):** o parâmetro `album` acha pelo nome do disco **e** do artista ("madonna" trouxe 8 discos da Madonna; "lux rosalia" trouxe LUX). Resposta em `results.albummatches.album[]` com `name`, `artist` (texto, não objeto) e `image` (a maior é 300x300; o endereço de 600x600 também responde). As capas vêm em `lastfm-img.freetls.fastly.net`, com `Access-Control-Allow-Origin: *`, então entram no canvas. **Armadilha:** muita repetição. De 30 resultados de "lux rosalia", 28 eram o mesmo disco com o artista escrito de outro jeito ("Rosalia", "Rosalía") ou "discos" que são faixas com participação ("LUX | ROSALÍA & Carminho", "LUX | Carminho, ROSALÍA"), vários sem capa. `normalizeAlbumSearch` junta nome e artista iguais (sem acento e sem "[Explicit]"), tira o disco de vários artistas quando o mesmo disco aparece com um deles sozinho e põe os sem capa no fim: sobraram LUX e LUX (Complete Works). Pedimos 30 e mostramos 12. A busca é guardada 1 dia (cache dividido, não depende de usuário; minúsculas e espaços únicos para "LUX  Rosalia" e "lux rosalia" usarem o mesmo cache). Até 6 discos sem capa tentam a capa na Deezer, 3 por vez.
