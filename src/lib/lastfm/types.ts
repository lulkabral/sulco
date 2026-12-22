// Tipos do JSON limpo que as nossas rotas devolvem.
// Nada aqui repete o formato cru do Last.fm (`#text`, `@attr`, números em texto).

export const PERIODS = ["overall", "7day", "1month", "3month", "6month", "12month"] as const;
export type Period = (typeof PERIODS)[number];

export const TOP_TYPES = ["artists", "albums", "tracks"] as const;
export type TopType = (typeof TOP_TYPES)[number];

export type UserInfo = {
  username: string;
  /** Nome real informado no perfil, ou null se vazio. */
  name: string | null;
  url: string;
  avatarUrl: string | null;
  playcount: number;
  /** Data de cadastro em timestamp UNIX (segundos). */
  registeredAt: number;
};

export type TopArtist = {
  rank: number;
  name: string;
  playcount: number;
  url: string;
};

export type TopAlbum = {
  rank: number;
  name: string;
  artist: string;
  playcount: number;
  url: string;
  /** Capa no maior tamanho listado (300 px), ou null se não houver. */
  imageUrl: string | null;
};

export type TopTrack = {
  rank: number;
  name: string;
  artist: string;
  playcount: number;
  url: string;
  /** Capa do álbum da música, quando se sabe (no mês fechado vem dos scrobbles). */
  imageUrl?: string | null;
};

export type TopItem = TopArtist | TopAlbum | TopTrack;

export type TopResponse = {
  user: string;
  type: TopType;
  period: Period;
  /** Total de itens distintos no período (ex.: quantos álbuns diferentes). */
  total: number;
  items: TopItem[];
};

export const ERROR_CODES = [
  "USER_NOT_FOUND",
  "PRIVATE_PROFILE",
  "RATE_LIMITED",
  "LASTFM_DOWN",
  "BAD_REQUEST",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type ApiError = {
  error: { code: ErrorCode; message: string };
};

/** Tag de um artista. `count` é a força da tag, de 0 a 100 (a mais forte vale 100). */
export type ArtistTag = {
  name: string;
  count: number;
};

export type ArtistTagsResponse = {
  artist: string;
  tags: ArtistTag[];
};

/** Um scrobble (uma vez que uma música tocou), de `user.getRecentTracks`. */
export type Scrobble = {
  artist: string;
  /** Nome do álbum, ou "" se o Last.fm não souber. */
  album: string;
  name: string;
  url: string;
  /** Capa do álbum (300 px), ou null. */
  imageUrl: string | null;
  /** Quando tocou, em timestamp UNIX (segundos). */
  playedAt: number;
};

/** Uma das últimas faixas da pessoa ("Tocadas recentemente"). */
export type RecentTrack = {
  artist: string;
  /** Nome do álbum, ou "" se o Last.fm não souber. */
  album: string;
  name: string;
  url: string;
  /** Capa do álbum (300 px), ou null. */
  imageUrl: string | null;
  /** Quando tocou (timestamp UNIX em segundos), ou null se está tocando agora. */
  playedAt: number | null;
  /** Está tocando agora (o Last.fm manda no topo, sem data). */
  nowPlaying: boolean;
};

export type RecentTracksResponse = {
  user: string;
  tracks: RecentTrack[];
};

/** Períodos da tabela "Ao longo do tempo" da ficha do artista. */
export const STANDING_PERIODS = ["7day", "1month", "lastMonth", "12month", "overall"] as const;
export type StandingPeriod = (typeof STANDING_PERIODS)[number];

/** Plays e posição de um artista num período; null quando não dá para saber (fora da lista que o Last.fm entrega). */
export type ArtistStanding = { period: StandingPeriod; plays: number | null; rank: number | null };

/**
 * Tabela "Ao longo do tempo" de uma ficha (parte "standings" do stream das fichas): pode levar
 * alguns segundos (listas de 1.000 quando o item foi pouco ouvido), então vem depois do topo.
 */
export type ProfileStandings = { standings: ArtistStanding[] };

/**
 * Ficha de um artista para um usuário (rota /api/lastfm/artist-profile). A tabela "Ao longo do
 * tempo" e as favoritas saem das listas da pessoa (LibraryPage), no navegador.
 */
export type ArtistProfile = {
  artist: string;
  /** Plays da pessoa com o artista, desde sempre. */
  userPlays: number | null;
  listeners: number | null;
  globalPlays: number | null;
  tags: string[];
  similar: string[];
};

/**
 * Ficha de uma música para um usuário (rota /api/lastfm/track-profile, parte "profile"). Depois
 * vem a parte "standings" (TrackStandings), com a tabela e as outras músicas do artista.
 */
export type TrackProfile = {
  track: string;
  artist: string;
  /** Álbum da música, ou null se o Last.fm não souber. */
  album: string | null;
  /** Plays da pessoa com a música, desde sempre. */
  userPlays: number | null;
  listeners: number | null;
  globalPlays: number | null;
  durationSec: number | null;
  tags: string[];
};

export type TrackStandings = ProfileStandings & {
  /** Outras músicas do mesmo artista mais ouvidas pela pessoa desde sempre. */
  moreByArtist: { name: string; plays: number }[];
};

/** Item de uma lista da pessoa, só com o que as fichas usam. A posição é a ordem na lista. */
export type LibraryItem = {
  name: string;
  playcount: number;
  /** Músicas e álbuns; ausente nos artistas. */
  artist?: string;
  /** Capa, só nos álbuns que têm. */
  imageUrl?: string;
};

/** Uma página do top da pessoa num período (rota /api/lastfm/library). `total`: itens na lista inteira. */
export type LibraryPage = { total: number; items: LibraryItem[] };

/** Itens da página curta (rápida, ~0,6 s) e da normal (~2,4 s; é o máximo que o Last.fm entrega). */
export const LIBRARY_SHORT = 200;
export const LIBRARY_PAGE = 1000;
/**
 * Até quantas páginas de 1.000 ler de cada top. Quem tem 15 mil músicas diferentes tem 16
 * páginas; 5 cobrem tudo o que a pessoa ouviu umas 5 vezes ou mais.
 */
export const LIBRARY_PAGES: Record<TopType, number> = { tracks: 5, albums: 2, artists: 3 };

/** Músicas e álbuns de um artista que a pessoa mais ouviu num período. */
export type ArtistFavorites = {
  period: StandingPeriod;
  tracks: { name: string; plays: number }[];
  albums: { name: string; plays: number; imageUrl: string | null }[];
};

/** Faixas de um álbum com os plays de um período (rota album-tracks e parte "tracks" da album-profile). */
export type AlbumTracks = {
  period: StandingPeriod;
  tracks: { name: string; durationSec: number | null; plays: number | null }[];
};

/**
 * Ficha de um álbum para um usuário (rota /api/lastfm/album-profile, parte "profile"). Depois
 * vêm a tabela ("standings", ProfileStandings) e as faixas com os plays de sempre ("tracks",
 * AlbumTracks), cada uma quando fica pronta.
 */
export type AlbumProfile = {
  album: string;
  artist: string;
  imageUrl: string | null;
  /** Plays da pessoa com o álbum, desde sempre. */
  userPlays: number | null;
  listeners: number | null;
  globalPlays: number | null;
  tags: string[];
};

export type ScrobblePage = {
  page: number;
  totalPages: number;
  /** Total de scrobbles do intervalo inteiro. */
  total: number;
  tracks: Scrobble[];
};

/** Tops de um intervalo qualquer (gráficos do Last.fm com `from`/`to`). */
export type ChartResponse = {
  type: TopType;
  from: number;
  to: number;
  /** Já em ordem e cortados nos primeiros; álbuns vêm sem capa (o gráfico não traz imagem). */
  items: TopItem[];
  /** Soma dos plays da lista INTEIRA (antes do corte). Nos artistas, é o total de scrobbles. */
  totalPlays: number;
  /** Quantidade total de itens distintos na lista INTEIRA (antes do corte). */
  totalItems: number;
};

/** Alcance global de um artista (`artist.getInfo`). */
export type ArtistStatsResponse = {
  artist: string;
  listeners: number | null;
  playcount: number | null;
  /** País pela biografia (código ISO, para o passaporte do Beatback), ou null. */
  country?: string | null;
};

/** Capa e total de faixas de um álbum (`album.getInfo`). */
export type AlbumInfoResponse = {
  artist: string;
  album: string;
  imageUrl: string | null;
  trackCount: number | null;
};

/** Um disco achado na busca do Caixote (`album.search`). */
export type AlbumSearchItem = {
  album: string;
  artist: string;
  imageUrl: string | null;
};

/** Resposta de `/api/lastfm/album-search`. */
export type AlbumSearchResponse = {
  query: string;
  results: AlbumSearchItem[];
};
