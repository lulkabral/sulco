// Passaporte Musical: reaproveita as tags de país/nacionalidade que já chegam em artist.getTopTags
// (e que o cálculo de gêneros descarta) para montar os carimbos de importados do ano sem chamada extra.

import { genreKey } from "@/lib/genres";
import type { ArtistTag } from "@/lib/lastfm/types";

export type CountryCode =
  | "BR"
  | "US"
  | "GB"
  | "ES"
  | "AR"
  | "KR"
  | "JP"
  | "FR"
  | "SE"
  | "CA"
  | "AU"
  | "CO"
  | "MX"
  | "PT"
  | "DE"
  | "IT"
  | "IE"
  | "PR"
  | "BE"
  | "CL"
  | "PE"
  | "UY"
  | "VE"
  | "CU"
  | "IS"
  | "NL"
  | "NO"
  | "FI"
  | "DK"
  | "NG"
  | "ZA"
  | "JM"
  | "GR"
  | "PL"
  | "RU"
  | "UA"
  | "TW"
  | "CN"
  | "NZ"
  | "TR"
  | "IN";

/** Mapeamento de tag normalizada (genreKey) -> código ISO do país. */
const TAG_TO_COUNTRY: Record<string, CountryCode> = {
  // Brasil
  brazil: "BR",
  brasil: "BR",
  brazilian: "BR",
  brasileiro: "BR",
  brasileira: "BR",
  "brazilian pop": "BR",
  "pop brasileiro": "BR",
  "pop nacional": "BR",
  "musica brasileira": "BR",
  mpb: "BR",
  "nova mpb": "BR",
  "mpb moderna": "BR",
  "bossa nova": "BR",
  samba: "BR",
  "samba rock": "BR",
  choro: "BR",
  axe: "BR",
  tropicalia: "BR",
  manguebeat: "BR",
  maracatu: "BR",
  frevo: "BR",
  carimbo: "BR",
  sertanejo: "BR",
  "sertanejo universitario": "BR",
  pagode: "BR",
  pagodao: "BR",
  forro: "BR",
  piseiro: "BR",
  pisadinha: "BR",
  arrocha: "BR",
  brega: "BR",
  "brega funk": "BR",
  lambada: "BR",
  "funk carioca": "BR",
  "funk brasileiro": "BR",
  "brazilian funk": "BR",
  "funk ostentacao": "BR",
  "funk paulista": "BR",
  "funk melody": "BR",
  "baile funk": "BR",
  "pagode baiano": "BR",
  tecnobrega: "BR",
  "rap nacional": "BR",
  "rap brasileiro": "BR",
  "hip hop brasileiro": "BR",
  "brazilian hip hop": "BR",
  "trap nacional": "BR",
  "trap brasileiro": "BR",
  "rock brasileiro": "BR",
  "rock nacional": "BR",
  "brazilian rock": "BR",
  "indie brasileiro": "BR",
  "indie nacional": "BR",
  "brazilian indie": "BR",
  "rio de janeiro": "BR",
  "sao paulo": "BR",
  bahia: "BR",
  pernambuco: "BR",
  "minas gerais": "BR",
  recife: "BR",
  salvador: "BR",
  "belo horizonte": "BR",
  curitiba: "BR",
  "porto alegre": "BR",
  fortaleza: "BR",
  belem: "BR",
  goiania: "BR",
  brasilia: "BR",
  florianopolis: "BR",
  // EUA
  usa: "US",
  us: "US",
  american: "US",
  "united states": "US",
  california: "US",
  texas: "US",
  florida: "US",
  "new york": "US",
  nyc: "US",
  "los angeles": "US",
  chicago: "US",
  atlanta: "US",
  detroit: "US",
  seattle: "US",
  miami: "US",
  // Reino Unido
  uk: "GB",
  british: "GB",
  england: "GB",
  english: "GB",
  scottish: "GB",
  scotland: "GB",
  welsh: "GB",
  "united kingdom": "GB",
  london: "GB",
  manchester: "GB",
  // Espanha
  spain: "ES",
  spanish: "ES",
  flamenco: "ES",
  // Argentina
  argentina: "AR",
  argentinian: "AR",
  argentine: "AR",
  // Coreia do Sul
  korea: "KR",
  "south korea": "KR",
  korean: "KR",
  "k pop": "KR",
  seoul: "KR",
  // Japão
  japan: "JP",
  japanese: "JP",
  "j pop": "JP",
  "j rock": "JP",
  tokyo: "JP",
  // França
  france: "FR",
  french: "FR",
  // Suécia
  sweden: "SE",
  swedish: "SE",
  // Canadá
  canada: "CA",
  canadian: "CA",
  toronto: "CA",
  montreal: "CA",
  // Austrália
  australia: "AU",
  australian: "AU",
  // Colômbia
  colombia: "CO",
  colombian: "CO",
  // México
  mexico: "MX",
  mexican: "MX",
  // Portugal
  portugal: "PT",
  portuguese: "PT",
  fado: "PT",
  // Alemanha
  germany: "DE",
  german: "DE",
  // Itália
  italy: "IT",
  italian: "IT",
  // Irlanda
  ireland: "IE",
  irish: "IE",
  // Porto Rico
  "puerto rico": "PR",
  "puerto rican": "PR",
  // Bélgica
  belgium: "BE",
  belgian: "BE",
  // América Latina extra
  chile: "CL",
  chilean: "CL",
  peru: "PE",
  peruvian: "PE",
  uruguay: "UY",
  uruguayan: "UY",
  venezuela: "VE",
  venezuelan: "VE",
  cuba: "CU",
  cuban: "CU",
  // Nórdicos / Europa
  iceland: "IS",
  icelandic: "IS",
  netherlands: "NL",
  dutch: "NL",
  norway: "NO",
  norwegian: "NO",
  finland: "FI",
  finnish: "FI",
  denmark: "DK",
  danish: "DK",
  greece: "GR",
  greek: "GR",
  poland: "PL",
  polish: "PL",
  russia: "RU",
  russian: "RU",
  ukraine: "UA",
  ukrainian: "UA",
  // África / Caribe / Ásia / Oceania
  nigeria: "NG",
  nigerian: "NG",
  "south africa": "ZA",
  jamaica: "JM",
  jamaican: "JM",
  taiwan: "TW",
  taiwanese: "TW",
  china: "CN",
  chinese: "CN",
  "new zealand": "NZ",
  turkey: "TR",
  turkish: "TR",
  india: "IN",
  indian: "IN",
};

/** Mesmas exceções conhecidas de artistas homônimos no Last.fm (ex.: Marina Sena ≠ Grécia). */
const IGNORED_COUNTRY_BY_ARTIST: Record<string, CountryCode[]> = {
  "marina sena": ["GR"],
};

/** Força mínima da tag (0–100) para considerar que o artista pertence àquele país. */
const MIN_TAG_COUNT = 15;

export type PassportCountry = {
  code: CountryCode;
  weight: number;
  artistCount: number;
  topArtist: string;
};

export type MusicalPassport = {
  countries: PassportCountry[];
  totalCountries: number;
  /** Soma dos plays de todos os artistas com país detectado (base dos percentuais). */
  totalWeight?: number;
};

/** Normaliza a tag sem acentos e sem hífen para bater na tabela de países (ex.: "forró" -> "forro"). */
function countryTagKey(value: string): string {
  return genreKey(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Descobre o país mais provável de um artista a partir das suas tags do Last.fm, ou null. */
export function detectArtistCountry(artistName: string, tags: ArtistTag[]): CountryCode | null {
  const ignored = new Set(IGNORED_COUNTRY_BY_ARTIST[countryTagKey(artistName)] ?? []);
  // Soma força por país caso venham duas tags do mesmo lugar (ex.: "brazilian" + "mpb").
  const scores = new Map<CountryCode, number>();

  for (const tag of tags) {
    if (tag.count < MIN_TAG_COUNT) continue;
    const code = TAG_TO_COUNTRY[countryTagKey(tag.name)];
    if (!code || ignored.has(code)) continue;
    scores.set(code, (scores.get(code) ?? 0) + tag.count);
  }

  let best: { code: CountryCode; score: number } | null = null;
  for (const [code, score] of scores) {
    if (!best || score > best.score) best = { code, score };
  }
  return best?.code ?? null;
}

/**
 * Monta o Passaporte Musical a partir dos artistas mais ouvidos e suas tags já carregadas.
 * Cada artista contribui para no máximo 1 país (o mais forte nas tags), evitando duplicação.
 */
export function computePassport(
  artists: { name: string; playcount: number; tags: ArtistTag[] }[],
  limit = 6,
): MusicalPassport {
  const buckets = new Map<CountryCode, { weight: number; artistCount: number; topArtist: string; topPlays: number }>();

  for (const artist of artists) {
    if (artist.playcount <= 0) continue;
    const code = detectArtistCountry(artist.name, artist.tags);
    if (!code) continue;
    const cur = buckets.get(code);
    if (!cur) {
      buckets.set(code, {
        weight: artist.playcount,
        artistCount: 1,
        topArtist: artist.name,
        topPlays: artist.playcount,
      });
    } else {
      cur.weight += artist.playcount;
      cur.artistCount += 1;
      if (artist.playcount > cur.topPlays) {
        cur.topArtist = artist.name;
        cur.topPlays = artist.playcount;
      }
    }
  }

  const all: PassportCountry[] = [...buckets.entries()]
    .map(([code, b]) => ({
      code,
      weight: b.weight,
      artistCount: b.artistCount,
      topArtist: b.topArtist,
    }))
    .sort((a, b) => b.weight - a.weight || b.artistCount - a.artistCount);

  return {
    countries: all.slice(0, limit),
    totalCountries: all.length,
    totalWeight: all.reduce((sum, c) => sum + c.weight, 0),
  };
}

/** Nome localizado do país via Intl.DisplayNames, com fallback seguro para o código ISO. */
export function countryName(code: CountryCode, intlLocale: string): string {
  try {
    const dn = new Intl.DisplayNames([intlLocale], { type: "region" });
    return dn.of(code) ?? code;
  } catch {
    return code;
  }
}

