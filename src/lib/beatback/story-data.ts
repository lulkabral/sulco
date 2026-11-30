// Dados das cenas do Beatback v20: o que cada cena mostra, já calculado e sem o resto do loader.
// `storyDataFrom` monta a partir do que o loader já entrega; os dados novos (primeiro scrobble,
// loop do dia, auge da música, primeira vez com o artista, faixa escondida) entram na etapa 7.
// Regra de ouro (seção 11): se um dado faltar, a cena é pulada. Nunca um número inventado.

import type { CountryCode } from "./countries";
import type { BeatbackData } from "./loader";
import type { SealId } from "./seals";
import { chooseSeal } from "./seal-rules";
import { STORY_ROUTE, type StorySceneKey } from "./story-route";
import { NIGHT_MIN_SAMPLE } from "./year-moments";
import { pickVariety, type SoundTrack, type SoundtrackInput } from "./soundtrack";

export type StoryTrack = { title: string; artist: string; image?: string | null };

export type StoryData = {
  /** Só para a saudação da primeira tela. Nunca vai para o que vira imagem. */
  username: string;
  /** Número de prensagem (0001–9999), no lugar do @ em tudo que vira imagem. */
  pressing: string;
  /** Primeiro scrobble do ano: quando (segundos UNIX), a música e quantas vezes voltou nela. */
  firstPlay: { at: number; track: StoryTrack; replays: number } | null;
  total: { plays: number; minutes: number };
  /** Maior repetição de uma música num dia (dia em segundos UNIX, meio-dia local). */
  loop: { day: number; track: StoryTrack; times: number } | null;
  passport: {
    /** Quantos países no ano (todos, não só os 6 do carimbo). */
    total: number;
    /** Até 6 países, a casa primeiro; `pct` é a parte dos plays do top 15 (com e sem país). */
    countries: { code: CountryCode; pct: number; topArtist: string }[];
    /** O país de casa (o pino "VOCÊ"). */
    home: CountryCode;
    homePct: number;
    /** O de menos plays entre os 6, fora a casa. */
    surprise: CountryCode | null;
  } | null;
  /** Até 5 gêneros, com a parte de cada um no ano (%). */
  genres: { name: string; pct: number }[];
  /** O artista mais raro do top e quantos ouvintes ele tem no Last.fm. */
  cult: { artist: string; listeners: number; image: string | null } | null;
  /** O selo da pessoa e os valores do dado em arco (o texto sai do dicionário). */
  seal: { id: SealId; args: string[] };
  /** Cores das capas do ano (hex), para a pilha e o vinil. */
  coverColors: string[];
  /** "Música · Artista" das prévias, na ordem do top. */
  nowPlaying: string[];
  /** Top 5 músicas (a nº 1 é a música do ano). */
  tracks: (StoryTrack & { plays: number })[];
  /** Dia com mais plays da música do ano (etapa 7). */
  trackPeak: { day: number; plays: number } | null;
  /** Top 5 artistas, com a foto do Deezer. */
  artists: { name: string; plays: number; image: string | null }[];
  /** Primeira vez com o artista nº 1, em segundos UNIX (etapa 7). */
  artistSince: number | null;
  /** Top 5 álbuns. */
  albums: { name: string; artist: string; image: string | null }[];
  /** Cor (hex) tirada da capa da música do ano e da foto do artista do ano, para o fundo. */
  colors: { track: string | null; artist: string | null };
  /** Faixa escondida: a mais tocada de 2025 que não tocou nenhuma vez em 2026 (etapa 7). */
  hidden: { track: StoryTrack } | null;
  /** As músicas da trilha (soundtrack.ts): as dos capítulos fixos e as variadas, sorteadas na carga. */
  soundtrack: SoundtrackInput;
};

/** Quantas músicas variadas a trilha sorteia (sobra para quando falta primeiro play ou álbum). */
const VARIETY_COUNT = 6;

/** As músicas da trilha: as fixas pelos dados e as variadas sorteadas entre as mais ouvidas. */
function soundtrackInput(story: Omit<StoryData, "soundtrack">, data: BeatbackData, rand?: () => number): SoundtrackInput {
  const pool = data.soundtrackPool ?? [];
  const plain = (t: StoryTrack | undefined | null): SoundTrack | null => (t ? { title: t.title, artist: t.artist } : null);
  const artist1 = story.artists[0]?.name ?? null;
  const top1 = plain(story.tracks[0]);
  const artistTrack = artist1 ? (pool.find((t) => t.artist === artist1) ?? null) : null;
  const fixed = {
    firstPlay: plain(story.firstPlay?.track),
    loop: plain(story.loop?.track),
    top1,
    artistTrack,
    albumTrack: data.albumTrack ?? null,
    hidden: plain(story.hidden?.track),
  };
  const variety = pickVariety(pool, {
    exclude: Object.values(fixed),
    avoidArtists: artist1 ? [artist1] : [],
    count: VARIETY_COUNT,
    rand,
  });
  return { ...fixed, variety };
}

/** Plays de quem é daqui: o passaporte é de um site brasileiro, a casa é o Brasil. */
export const HOME_COUNTRY: CountryCode = "BR";

/** Seção 4: quando cada cena é pulada. Devolve só os ids que entram, na ordem do roteiro. */
export function availableScenes(d: StoryData): StorySceneKey[] {
  const skip: Partial<Record<StorySceneKey, boolean>> = {
    primeira: !d.firstPlay,
    loop: !d.loop || d.loop.times < 5,
    passaporte: !d.passport || d.passport.total < 3,
    generos: d.genres.length < 3,
    cult: !d.cult,
    top: d.tracks.length < 5,
    musica: d.tracks.length < 1,
    palpite: d.artists.length < 3,
    artista: d.artists.length < 1,
    escalacao: d.artists.length < 5,
    estante: d.albums.length < 5,
    escondida: !d.hidden,
  };
  return STORY_ROUTE.map((s) => s.id).filter((id) => !skip[id]);
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** O selo pelas regras da seção 9 (seal-rules.ts), com os dados que o loader tem. */
function sealFor(data: BeatbackData): StoryData["seal"] {
  const m = data.moments;
  // Base dos selos de país (ufanista, gringo, hispânico): todos os plays do top 15, não só os de
  // artistas com país detectado. As tags dão país para só 20–35% desses plays; com a base menor,
  // um único artista espanhol virava "30% hispânico" (luaulp, 30/11/2026).
  const topPlays = data.artistListeners.reduce((s, a) => s + a.plays, 0);
  return chooseSeal({
    totalPlays: data.totals.plays,
    artists: data.artistListeners,
    countries: data.passport.countries,
    totalCountries: data.passport.totalCountries,
    countryWeightTotal: Math.max(topPlays, data.passport.allWeight ?? 0, data.passport.totalWeight ?? 0),
    genres: (data.genres ?? []).map((g) => ({ name: g.name, weight: g.weight })),
    loopTimes: m?.loop?.times ?? null,
    night: m?.night ?? null,
    nightMinSample: NIGHT_MIN_SAMPLE,
    perDay: m?.perDay ?? 0,
    year: data.year,
  });
}

/** Monta os dados das cenas a partir do loader atual (o que ainda não existe fica null). */
export function storyDataFrom(
  data: BeatbackData,
  extra: { pressing: string; coverColors: string[]; colors?: StoryData["colors"]; rand?: () => number },
): StoryData {
  const passport = data.passport;
  // Base: todos os plays do top 15 (com e sem país), a mesma dos selos. Só dos detectados, um único
  // artista virava "40% é daqui" (luaulp, 30/11/2026).
  const base = Math.max(
    passport.allWeight ?? 0,
    data.artistListeners.reduce((s, a) => s + a.plays, 0),
    passport.totalWeight ?? passport.countries.reduce((s, c) => s + c.weight, 0),
  );
  const homeEntry = passport.countries.find((c) => c.code === HOME_COUNTRY);
  const others = passport.countries.filter((c) => c.code !== HOME_COUNTRY).slice(0, homeEntry ? 5 : 6);
  const shown = [...(homeEntry ? [homeEntry] : []), ...others];

  const genreSum = (data.genres ?? []).reduce((s, g) => s + g.weight, 0);
  const genres = (data.genres ?? []).slice(0, 5).map((g) => ({ name: g.name, pct: pct(g.weight, genreSum) }));

  const m = data.moments;
  const gem = data.recordShelf?.hiddenGem ?? null;
  const gemImage = gem ? (data.topArtists.find((a) => a.name === gem.name)?.imageUrl ?? null) : null;

  const staticUrl = (u?: string | null): string | null => (u && !/\.gif(?:$|\?)/i.test(u) ? u : null);
  const albumCoverByArtist = new Map<string, string>();
  for (const al of data.topAlbums) {
    const key = al.artist.toLowerCase();
    const img = staticUrl(al.imageUrl);
    if (img && !albumCoverByArtist.has(key)) albumCoverByArtist.set(key, img);
  }
  const artistImg = (artist: string): string | null =>
    albumCoverByArtist.get(artist.toLowerCase()) ??
    (m ? staticUrl(m.artistPhotos[artist]) : null) ??
    staticUrl(data.topArtists.find((a) => a.name.toLowerCase() === artist.toLowerCase())?.imageUrl) ??
    null;

  const resolvedTracks = data.topTracks.slice(0, 5).map((t, i) => ({
    title: t.name,
    artist: t.artist,
    plays: t.playcount,
    image:
      staticUrl(t.imageUrl) ??
      staticUrl(m?.trackCovers?.[i]) ??
      (i === 0 ? staticUrl(m?.trackCover) : null) ??
      albumCoverByArtist.get(t.artist.toLowerCase()) ??
      t.imageUrl ??
      m?.trackCovers?.[i] ??
      null,
  }));
  const trackCoverOf = (title: string, artist: string): string | null => {
    const tLow = title.toLowerCase();
    const aLow = artist.toLowerCase();
    return (
      staticUrl(resolvedTracks.find((tr) => tr.title.toLowerCase() === tLow && tr.artist.toLowerCase() === aLow)?.image) ??
      artistImg(artist)
    );
  };

  const story: Omit<StoryData, "soundtrack"> = {
    username: data.user.username,
    pressing: extra.pressing,
    firstPlay: m?.firstPlay
      ? {
          at: m.firstPlay.at,
          track: {
            title: m.firstPlay.title,
            artist: m.firstPlay.artist,
            image: staticUrl(m.firstPlay.image) ?? trackCoverOf(m.firstPlay.title, m.firstPlay.artist) ?? m.firstPlay.image,
          },
          // Sem certeza de quantas vezes, 0: a frase das repetições não aparece.
          replays: m.firstPlay.replays ?? 0,
        }
      : null,
    total: { plays: data.totals.plays, minutes: data.minutes },
    loop: m?.loop
      ? {
          day: m.loop.day,
          track: {
            title: m.loop.title,
            artist: m.loop.artist,
            image: staticUrl(m.loop.image) ?? trackCoverOf(m.loop.title, m.loop.artist) ?? m.loop.image,
          },
          times: m.loop.times,
        }
      : null,
    passport:
      shown.length > 0
        ? {
            total: passport.totalCountries,
            countries: shown.map((c) => ({ code: c.code, pct: Math.max(1, pct(c.weight, base)), topArtist: c.topArtist })),
            home: HOME_COUNTRY,
            homePct: homeEntry ? Math.max(1, pct(homeEntry.weight, base)) : 0,
            surprise: others.length ? others[others.length - 1].code : null,
          }
        : null,
    genres,
    cult: gem ? { artist: gem.name, listeners: gem.listeners, image: gemImage } : null,
    seal: sealFor(data),
    coverColors: extra.coverColors,
    nowPlaying: data.previews.map((p) => `${p.title} · ${p.artist}`),
    tracks: resolvedTracks,
    trackPeak: m?.trackPeak ?? null,
    // Foto do artista: a do Deezer (busca de artista); sem ela, nenhuma (capa de álbum não é foto).
    artists: data.topArtists.slice(0, 5).map((a) => ({ name: a.name, plays: a.playcount, image: m ? (m.artistPhotos[a.name] ?? null) : a.imageUrl })),
    artistSince: m?.artistSince ?? null,
    albums: data.topAlbums.slice(0, 5).map((a) => ({ name: a.name, artist: a.artist, image: a.imageUrl ?? artistImg(a.artist) })),
    colors: extra.colors ?? { track: null, artist: null },
    hidden: m?.hidden
      ? { track: { title: m.hidden.title, artist: m.hidden.artist, image: m.hidden.image ?? artistImg(m.hidden.artist) } }
      : null,
  };
  return { ...story, soundtrack: soundtrackInput(story, data, extra.rand) };
}
