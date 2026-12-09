// Funções puras que transformam o JSON cru do Last.fm nos nossos tipos.
// Recebem `unknown` de propósito: a resposta vem de fora e não confiamos no formato.

import { countryFromBio, type CountryCode } from "@/lib/beatback/countries";
import { fixAlternatingCase } from "@/lib/alternating-case";
import type {
  AlbumSearchItem,
  ArtistTagsResponse,
  RecentTrack,
  Scrobble,
  ScrobblePage,
  TopAlbum,
  TopArtist,
  TopItem,
  TopTrack,
  TopType,
  UserInfo,
} from "./types";

/** Trecho presente no endereço da imagem genérica (estrela) que o Last.fm usa no lugar de fotos. */
export const PLACEHOLDER_IMAGE_HASH = "2a96cbd8b46e442fc41c2b86b821562f";

type Obj = Record<string, unknown>;

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function obj(value: unknown): Obj {
  return isObj(value) ? value : {};
}

function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

/** Número que pode chegar como texto ("258"). Valor estranho vira 0. */
function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(str(value));
  return Number.isFinite(n) ? n : 0;
}

/** Aceita lista, objeto único ou nada, e sempre devolve lista. */
export function toArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === "") return [];
  return [value];
}

/**
 * Escolhe a maior imagem da lista `image` do Last.fm.
 * Devolve null se estiver vazia ou se for o placeholder de estrela.
 */
export function pickImage(images: unknown): string | null {
  const urls = toArray(images)
    .map((img) => str(obj(img)["#text"]))
    .filter((url) => url !== "");
  const url = urls.at(-1);
  if (!url || url.includes(PLACEHOLDER_IMAGE_HASH)) return null;
  return url;
}

/** Artista pode vir como objeto ({ name }) ou como texto ({ "#text" }) conforme o método. */
function artistName(value: unknown): string {
  if (typeof value === "string") return value;
  const a = obj(value);
  return str(a.name) || str(a["#text"]);
}

/**
 * Se a resposta for um erro do Last.fm ({ error: 6, message: "..." }),
 * devolve o número do erro. Caso contrário, null.
 */
export function getLastfmErrorNumber(raw: unknown): number | null {
  const e = obj(raw).error;
  if (e === undefined) return null;
  const n = num(e);
  return n > 0 ? n : null;
}

export function normalizeUserInfo(raw: unknown): UserInfo {
  const u = obj(obj(raw).user);
  const username = str(u.name);
  return {
    username,
    name: str(u.realname).trim() || null,
    url: str(u.url) || `https://www.last.fm/user/${encodeURIComponent(username)}`,
    avatarUrl: pickImage(u.image),
    playcount: num(u.playcount),
    registeredAt: num(obj(u.registered).unixtime),
  };
}

function rankOf(item: Obj, index: number): number {
  return num(obj(item["@attr"]).rank) || index + 1;
}

function normalizeArtist(item: Obj, index: number): TopArtist {
  return {
    rank: rankOf(item, index),
    name: str(item.name),
    playcount: num(item.playcount),
    url: str(item.url),
  };
}

function normalizeAlbum(item: Obj, index: number): TopAlbum {
  return {
    rank: rankOf(item, index),
    name: str(item.name),
    artist: artistName(item.artist),
    playcount: num(item.playcount),
    url: str(item.url),
    imageUrl: pickImage(item.image),
  };
}

function normalizeTrack(item: Obj, index: number): TopTrack {
  return {
    rank: rankOf(item, index),
    name: str(item.name),
    artist: artistName(item.artist),
    playcount: num(item.playcount),
    url: str(item.url),
  };
}

// Onde fica a lista em cada resposta: { topartists: { artist: [...] } } etc.
const TOP_KEYS: Record<TopType, { root: string; item: string }> = {
  artists: { root: "topartists", item: "artist" },
  albums: { root: "topalbums", item: "album" },
  tracks: { root: "toptracks", item: "track" },
};

export function normalizeTop(type: TopType, raw: unknown): { total: number; items: TopItem[] } {
  const keys = TOP_KEYS[type];
  const root = obj(obj(raw)[keys.root]);
  const list = toArray(root[keys.item]).filter(isObj);
  const normalizeItem =
    type === "artists" ? normalizeArtist : type === "albums" ? normalizeAlbum : normalizeTrack;
  return {
    total: num(obj(root["@attr"]).total),
    items: list.map((item, i) => normalizeItem(item, i)),
  };
}

/**
 * Total de scrobbles de uma resposta de `user.getRecentTracks`
 * (campo `recenttracks["@attr"].total`, que conta o intervalo `from`/`to` inteiro).
 */
export function normalizeRecentTotal(raw: unknown): number {
  return num(obj(obj(obj(raw).recenttracks)["@attr"]).total);
}

/**
 * Tags de `artist.getTopTags`. Mantém o nome como veio (a normalização de gênero
 * fica em src/lib/genres.ts) e descarta tags sem nome.
 */
export function normalizeArtistTags(raw: unknown, artist: string): ArtistTagsResponse {
  const root = obj(obj(raw).toptags);
  const tags = toArray(root.tag)
    .filter(isObj)
    .map((t) => ({ name: str(t.name).trim(), count: num(t.count) }))
    .filter((t) => t.name !== "");
  return { artist: str(obj(root["@attr"]).artist) || artist, tags };
}

/** O que interessa de `tag.getInfo`: quantas pessoas usam a tag e se ela tem descrição. */
export type TagInfo = { reach: number; hasWiki: boolean };

/**
 * `tag.getInfo`. Tag sem descrição vem com o resumo só com o link "Read more on Last.fm":
 * tirando o HTML e esse link, não sobra texto.
 */
export function normalizeTagInfo(raw: unknown): TagInfo {
  const tag = obj(obj(raw).tag);
  const summary = str(obj(tag.wiki).summary)
    .replace(/<[^>]*>/g, " ")
    .replace(/read more on last\.fm/gi, "");
  // Sobrou alguma letra (de qualquer língua)? Pontuação e espaço solto não contam.
  return { reach: num(tag.reach), hasWiki: /\p{L}/u.test(summary) };
}

/**
 * Uma página de `user.getRecentTracks` com `from`/`to`.
 * Descarta a faixa "tocando agora" (vem sem `date`, até em meses passados: armadilha 3).
 */
export function normalizeScrobblePage(raw: unknown): ScrobblePage {
  const root = obj(obj(raw).recenttracks);
  const attr = obj(root["@attr"]);
  const tracks: Scrobble[] = [];
  for (const item of toArray(root.track).filter(isObj)) {
    if (str(obj(item["@attr"]).nowplaying) === "true") continue;
    const playedAt = num(obj(item.date).uts);
    if (playedAt <= 0) continue;
    tracks.push({
      artist: artistName(item.artist),
      album: str(obj(item.album)["#text"]).trim(),
      name: str(item.name),
      url: str(item.url),
      imageUrl: pickImage(item.image),
      playedAt,
    });
  }
  return {
    page: num(attr.page) || 1,
    totalPages: num(attr.totalPages),
    total: num(attr.total),
    tracks,
  };
}

/**
 * Últimas faixas de `user.getRecentTracks` (sem `from`/`to`), para "Tocadas recentemente".
 * Ao contrário de `normalizeScrobblePage`, guarda a faixa "tocando agora" (vem no topo, sem `date`),
 * e só ela: outra faixa sem data é descartada. Corta em `limit` (o Last.fm devolve limit + 1
 * quando há uma tocando agora).
 */
export function normalizeRecentTracks(raw: unknown, limit: number): RecentTrack[] {
  const root = obj(obj(raw).recenttracks);
  const tracks: RecentTrack[] = [];
  for (const item of toArray(root.track).filter(isObj)) {
    const nowPlaying = str(obj(item["@attr"]).nowplaying) === "true";
    const playedAt = num(obj(item.date).uts);
    if (!nowPlaying && playedAt <= 0) continue;
    // Só a primeira pode estar tocando agora.
    if (nowPlaying && tracks.length > 0) continue;
    tracks.push({
      artist: artistName(item.artist),
      album: str(obj(item.album)["#text"]).trim(),
      name: str(item.name),
      url: str(item.url),
      imageUrl: pickImage(item.image),
      playedAt: nowPlaying ? null : playedAt,
      nowPlaying,
    });
  }
  return tracks.slice(0, limit);
}

// Onde fica a lista em cada gráfico: { weeklyartistchart: { artist: [...] } } etc.
const CHART_KEYS: Record<TopType, { root: string; item: string }> = {
  artists: { root: "weeklyartistchart", item: "artist" },
  albums: { root: "weeklyalbumchart", item: "album" },
  tracks: { root: "weeklytrackchart", item: "track" },
};

/**
 * Gráfico de um intervalo (`user.getWeekly*Chart` com `from`/`to`). Os itens têm o mesmo
 * formato dos tops, então reaproveita a mesma normalização. Corta em `limit` itens
 * (o Last.fm devolve até 1000).
 */
export function normalizeChart(type: TopType, raw: unknown, limit: number): TopItem[] {
  const keys = CHART_KEYS[type];
  const list = toArray(obj(obj(raw)[keys.root])[keys.item]).filter(isObj).slice(0, limit);
  const normalizeItem =
    type === "artists" ? normalizeArtist : type === "albums" ? normalizeAlbum : normalizeTrack;
  return list.map((item, i) => normalizeItem(item, i));
}

/** Capa de `album.getInfo` (maior tamanho), ou null. */
export function normalizeAlbumCover(raw: unknown): string | null {
  return pickImage(obj(obj(raw).album).image);
}

/** Número de faixas de um álbum em `album.getInfo`, ou null se a lista não vier. */
export function normalizeAlbumTrackCount(raw: unknown): number | null {
  const tracks = toArray(obj(obj(obj(raw).album).tracks).track).filter(isObj);
  return tracks.length > 0 ? tracks.length : null;
}

/**
 * Estatísticas globais de um artista (`artist.getInfo`: ouvintes e total de reproduções) e o país
 * lido na primeira frase da biografia (para o passaporte do Beatback; null se não der para saber).
 */
export function normalizeArtistStats(raw: unknown): { listeners: number | null; playcount: number | null; country: CountryCode | null } {
  const artist = obj(obj(raw).artist);
  const stats = obj(artist.stats);
  const listeners = num(stats.listeners);
  const playcount = num(stats.playcount);
  const summary = obj(artist.bio).summary;
  return {
    listeners: listeners > 0 ? listeners : null,
    playcount: playcount > 0 ? playcount : null,
    country: typeof summary === "string" ? countryFromBio(summary, typeof artist.name === "string" ? artist.name : "") : null,
  };
}

/**
 * `artist.getInfo` com `username`: nome certo (autocorreção), plays da pessoa desde sempre
 * (`stats.userplaycount`), alcance global, tags e artistas parecidos.
 */
export function normalizeArtistUserInfo(raw: unknown): {
  name: string;
  userPlays: number | null;
  listeners: number | null;
  globalPlays: number | null;
  tags: string[];
  similar: string[];
} {
  const artist = obj(obj(raw).artist);
  const stats = obj(artist.stats);
  const names = (list: unknown) =>
    toArray(list)
      .filter(isObj)
      .map((x) => str(x.name).trim())
      .filter((n) => n !== "");
  const listeners = num(stats.listeners);
  const globalPlays = num(stats.playcount);
  return {
    name: str(artist.name),
    userPlays: stats.userplaycount === undefined ? null : num(stats.userplaycount),
    listeners: listeners > 0 ? listeners : null,
    globalPlays: globalPlays > 0 ? globalPlays : null,
    tags: names(obj(artist.tags).tag),
    similar: names(obj(artist.similar).artist),
  };
}

/**
 * Capa do álbum mais popular de um artista (`artist.getTopAlbums`): a primeira que tiver
 * imagem de verdade (não a estrela), ou null.
 */
/**
 * O mesmo disco entre os álbuns do artista (`artist.getTopAlbums`), escrito do mesmo jeito ou
 * só com espaço e pontuação diferentes, e com capa: nome certo e capa. Serve para o disco da
 * busca que veio sem capa porque era uma cópia com outra grafia. Sem achar, null.
 */
export function artistAlbumMatch(raw: unknown, album: string): { album: string; imageUrl: string } | null {
  const want = compactAlbumKey(album);
  if (!want) return null;
  for (const item of toArray(obj(obj(raw).topalbums).album).filter(isObj)) {
    const name = str(item.name).trim();
    const imageUrl = pickImage(item.image);
    if (imageUrl && compactAlbumKey(name) === want) return { album: name, imageUrl };
  }
  return null;
}

export function normalizeArtistTopCover(raw: unknown): string | null {
  for (const album of toArray(obj(obj(raw).topalbums).album).filter(isObj)) {
    const url = pickImage(album.image);
    if (url) return url;
  }
  return null;
}

/** Capa do álbum de `track.getInfo` (maior tamanho), ou null se a música não tiver álbum. */
export function normalizeTrackCover(raw: unknown): string | null {
  return pickImage(obj(obj(obj(raw).track).album).image);
}

/** Álbum da música em `track.getInfo` (título e artista do álbum), ou null. */
export function normalizeTrackAlbum(raw: unknown): { title: string; artist: string } | null {
  const album = obj(obj(obj(raw).track).album);
  const title = str(album.title).trim();
  const artist = str(album.artist).trim();
  return title && artist ? { title, artist } : null;
}

/**
 * `track.getInfo` com `username`: nome e artista certos (autocorreção), plays da pessoa desde
 * sempre (`userplaycount`), alcance global e tags. Duração e álbum têm funções próprias.
 */
export function normalizeTrackUserInfo(raw: unknown): {
  name: string;
  artist: string;
  userPlays: number | null;
  listeners: number | null;
  globalPlays: number | null;
  tags: string[];
} {
  const track = obj(obj(raw).track);
  const listeners = num(track.listeners);
  const globalPlays = num(track.playcount);
  return {
    name: str(track.name),
    artist: artistName(track.artist),
    userPlays: track.userplaycount === undefined ? null : num(track.userplaycount),
    listeners: listeners > 0 ? listeners : null,
    globalPlays: globalPlays > 0 ? globalPlays : null,
    tags: toArray(obj(track.toptags).tag)
      .filter(isObj)
      .map((t) => str(t.name).trim())
      .filter((n) => n !== ""),
  };
}

/**
 * `album.getInfo` com `username`: nome e artista certos, capa, plays da pessoa desde sempre,
 * alcance global, tags e a lista de faixas (na ordem do disco, com a duração em segundos).
 */
export function normalizeAlbumUserInfo(raw: unknown): {
  name: string;
  artist: string;
  imageUrl: string | null;
  userPlays: number | null;
  listeners: number | null;
  globalPlays: number | null;
  tags: string[];
  tracks: { name: string; durationSec: number | null }[];
} {
  const album = obj(obj(raw).album);
  const listeners = num(album.listeners);
  const globalPlays = num(album.playcount);
  return {
    name: str(album.name),
    artist: artistName(album.artist),
    imageUrl: pickImage(album.image),
    userPlays: album.userplaycount === undefined ? null : num(album.userplaycount),
    listeners: listeners > 0 ? listeners : null,
    globalPlays: globalPlays > 0 ? globalPlays : null,
    tags: toArray(obj(album.tags).tag)
      .filter(isObj)
      .map((t) => str(t.name).trim())
      .filter((n) => n !== ""),
    tracks: toArray(obj(album.tracks).track)
      .filter(isObj)
      .map((t) => ({ name: str(t.name).trim(), durationSec: num(t.duration) > 0 ? num(t.duration) : null }))
      .filter((t) => t.name !== ""),
  };
}

/** Duração da música em segundos (`track.getInfo` dá em ms), ou null se for 0 ou faltar. */
export function normalizeTrackDuration(raw: unknown): number | null {
  const ms = num(obj(obj(raw).track).duration);
  return ms > 0 ? Math.round(ms / 1000) : null;
}

/** Top de músicas global (`chart.getTopTracks`): só nome e artista, na ordem. */
export function normalizeChartTracks(raw: unknown): { name: string; artist: string }[] {
  return toArray(obj(obj(raw).tracks).track)
    .map((item) => {
      const t = obj(item);
      return { name: str(t.name).trim(), artist: str(obj(t.artist).name).trim() };
    })
    .filter((t) => t.name !== "" && t.artist !== "");
}

/** Soma dos plays de todos os itens do gráfico (sem cortar). */
export function sumChartPlays(type: TopType, raw: unknown): number {
  const keys = CHART_KEYS[type];
  return toArray(obj(obj(raw)[keys.root])[keys.item])
    .filter(isObj)
    .reduce((sum: number, item) => sum + num(item.playcount), 0);
}

/** Quantidade de itens distintos no gráfico inteiro (antes do corte). */
export function countChartItems(type: TopType, raw: unknown): number {
  const keys = CHART_KEYS[type];
  return toArray(obj(obj(raw)[keys.root])[keys.item]).filter(isObj).length;
}

/** Minúsculas, sem acento, sem "[Explicit]" e com espaços únicos: para comparar nomes. */
function searchKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[([]\s*explicit\s*[)\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Separa "ROSALÍA, Björk & Yves Tumor" em cada artista (& , e y x feat. ft. with). */
/**
 * Nome de disco só com letras e números ("Computaria Sound System" = "Computaria SoundSystem").
 * O Last.fm cria um álbum à parte para cada grafia que chega nos scrobbles, e a cópia quase
 * nunca tem capa.
 */
export function compactAlbumKey(text: string): string {
  return searchKey(text).replace(/[^\p{L}\p{N}]/gu, "");
}

function artistParts(artist: string): string[] {
  return searchKey(artist)
    .split(/\s*(?:,|&|\+|\bfeat\.?|\bft\.?|\bwith\b|\se\s|\sy\s|\sx\s)\s*/)
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

/**
 * Resultado de `album.search` limpo para o Caixote. O Last.fm devolve muita repetição: o mesmo
 * disco com o nome do artista escrito de outro jeito ("ROSALÍA" × "Rosalia") e "discos" que são só
 * faixas com participação ("LUX | ROSALÍA & Carminho"). Regras:
 * - nome e artista iguais (sem acento, sem "[Explicit]", sem espaços nem pontuação) contam uma
 *   vez: a primeira com capa, ou a primeira se nenhuma tiver;
 * - disco com vários artistas some quando o mesmo disco aparece com um desses artistas sozinho;
 * - discos sem capa vão para o fim (são quase sempre os repetidos), na ordem em que vieram.
 */
export function normalizeAlbumSearch(raw: unknown, limit: number): AlbumSearchItem[] {
  const items = toArray(obj(obj(obj(raw).results).albummatches).album)
    .filter(isObj)
    .map((item) => ({
      album: fixAlternatingCase(str(item.name).trim()),
      artist: artistName(item.artist).trim(),
      imageUrl: pickImage(item.image),
    }))
    .filter((item) => item.album !== "" && item.artist !== "" && item.album !== "(null)");

  const soloByAlbum = new Map<string, Set<string>>();
  for (const item of items) {
    const parts = artistParts(item.artist);
    if (parts.length !== 1) continue;
    const key = compactAlbumKey(item.album);
    const set = soloByAlbum.get(key) ?? new Set<string>();
    set.add(parts[0]);
    soloByAlbum.set(key, set);
  }

  const byKey = new Map<string, number>();
  const kept: AlbumSearchItem[] = [];
  for (const item of items) {
    const albumKey = compactAlbumKey(item.album);
    const parts = artistParts(item.artist);
    if (parts.length > 1 && parts.some((part) => soloByAlbum.get(albumKey)?.has(part))) continue;
    const key = `${albumKey}|${parts.join(",")}`;
    const at = byKey.get(key);
    if (at === undefined) {
      byKey.set(key, kept.length);
      kept.push(item);
    } else if (!kept[at].imageUrl && item.imageUrl) {
      kept[at] = item;
    }
  }

  return [...kept.filter((item) => item.imageUrl), ...kept.filter((item) => !item.imageUrl)].slice(0, limit);
}
