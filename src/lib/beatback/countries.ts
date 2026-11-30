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
  /** Soma dos plays de todos os artistas com país detectado. */
  totalWeight?: number;
  /** Soma dos plays de todos os artistas olhados, com ou sem país (base dos percentuais). */
  allWeight?: number;
};

/** Normaliza a tag sem acentos e sem hífen para bater na tabela de países (ex.: "forró" -> "forro"). */
function countryTagKey(value: string): string {
  return genreKey(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// ---------- país pela biografia (bio.summary do artist.getInfo, que já buscamos para os ouvintes) ----------
// As tags só dão país para 20–35% dos plays (ex.: Madonna tem "american" com força 4). A primeira frase
// da biografia em inglês quase sempre diz: "is an American singer", "are a Scottish duo", "from Vantaa, Finland".

/** Gentílicos e nomes de país em inglês (minúsculas, sem acento) -> código. */
const BIO_WORDS: [string, CountryCode][] = [
  ["american", "US"], ["united states", "US"], ["usa", "US"], ["floridian", "US"], ["californian", "US"], ["texan", "US"],
  ["british", "GB"], ["english", "GB"], ["scottish", "GB"], ["welsh", "GB"], ["england", "GB"],
  ["scotland", "GB"], ["wales", "GB"], ["united kingdom", "GB"], ["uk", "GB"],
  ["brazilian", "BR"], ["brazil", "BR"],
  ["spanish", "ES"], ["spain", "ES"], ["catalan", "ES"],
  ["argentine", "AR"], ["argentinian", "AR"], ["argentina", "AR"],
  ["south korean", "KR"], ["korean", "KR"], ["south korea", "KR"], ["korea", "KR"],
  ["japanese", "JP"], ["japan", "JP"],
  ["french", "FR"], ["france", "FR"],
  ["swedish", "SE"], ["sweden", "SE"],
  ["canadian", "CA"], ["canada", "CA"],
  ["australian", "AU"], ["australia", "AU"],
  ["colombian", "CO"], ["colombia", "CO"],
  ["mexican", "MX"], ["mexico", "MX"],
  ["portuguese", "PT"], ["portugal", "PT"],
  ["german", "DE"], ["germany", "DE"],
  ["italian", "IT"], ["italy", "IT"],
  ["irish", "IE"], ["ireland", "IE"],
  ["puerto rican", "PR"], ["puerto rico", "PR"],
  ["belgian", "BE"], ["belgium", "BE"],
  ["chilean", "CL"], ["chile", "CL"],
  ["peruvian", "PE"], ["peru", "PE"],
  ["uruguayan", "UY"], ["uruguay", "UY"],
  ["venezuelan", "VE"], ["venezuela", "VE"],
  ["cuban", "CU"], ["cuba", "CU"],
  ["icelandic", "IS"], ["iceland", "IS"],
  ["dutch", "NL"], ["netherlands", "NL"],
  ["norwegian", "NO"], ["norway", "NO"],
  ["finnish", "FI"], ["finland", "FI"],
  ["danish", "DK"], ["denmark", "DK"],
  ["nigerian", "NG"], ["nigeria", "NG"],
  ["south african", "ZA"], ["south africa", "ZA"],
  ["jamaican", "JM"], ["jamaica", "JM"],
  ["greek", "GR"], ["greece", "GR"],
  ["polish", "PL"], ["poland", "PL"],
  ["russian", "RU"], ["russia", "RU"],
  ["ukrainian", "UA"], ["ukraine", "UA"],
  ["taiwanese", "TW"], ["taiwan", "TW"],
  ["chinese", "CN"], ["china", "CN"],
  ["new zealand", "NZ"],
  ["turkish", "TR"], ["turkey", "TR"],
  ["indian", "IN"], ["india", "IN"],
];
const BIO_MAP = new Map(BIO_WORDS);
// Mais longos primeiro: "south korean" antes de "korean", "puerto rican" antes de "rican".
const BIO_RE = new RegExp(
  `(?<![a-z])(${[...BIO_MAP.keys()].sort((x, y) => y.length - x.length).join("|")})(?![a-z])`,
  "g",
);
/** Expressões que contêm um gentílico mas não são o país do artista. */
const BIO_NOISE = /\b(latin american|native american|african american|north american|south american|central american|anglo american)\b/g;
/** O artista "é/foi um(a) ...": a frase que diz de onde ele é. */
const BIO_CLAUSE = /\b(?:is|are|was|were)\s+(?:an?|the|one of the)\s+([^.;]{0,200})/;

const plainText = (value: string) =>
  value
    .replace(/<[^>]*>/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/**
 * País do artista pela primeira frase da biografia do Last.fm, ou null.
 * Só olha a frase "X is a(n) ..." (o nome do artista é tirado, para "Boards of Canada" não virar Canadá);
 * na frase, vale o primeiro gentílico ou nome de país. Sem essa frase, não arrisca.
 */
export function countryFromBio(summary: string | null | undefined, artistName: string): CountryCode | null {
  if (!summary) return null;
  const name = plainText(artistName).trim();
  let text = plainText(summary).slice(0, 600);
  if (name) text = text.split(name).join(" ");
  const clause = BIO_CLAUSE.exec(text)?.[1];
  if (!clause) return null;
  BIO_RE.lastIndex = 0;
  const match = BIO_RE.exec(clause.replace(BIO_NOISE, " "));
  return match ? (BIO_MAP.get(match[1]) ?? null) : null;
}

const KNOWN_CODES: ReadonlySet<string> = new Set([...Object.values(TAG_TO_COUNTRY), ...BIO_MAP.values()]);

/** O código é um dos países do passaporte? (o país da biografia chega como texto pela rota) */
export function isCountryCode(code: string): code is CountryCode {
  return KNOWN_CODES.has(code);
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
  artists: { name: string; playcount: number; tags: ArtistTag[]; bioCountry?: CountryCode | null }[],
  limit = 6,
): MusicalPassport {
  const buckets = new Map<CountryCode, { weight: number; artistCount: number; topArtist: string; topPlays: number }>();

  for (const artist of artists) {
    if (artist.playcount <= 0) continue;
    // Tag forte primeiro (é o que a comunidade marcou); sem ela, a biografia.
    const code = detectArtistCountry(artist.name, artist.tags) ?? artist.bioCountry ?? null;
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
    allWeight: artists.reduce((sum, a) => sum + Math.max(0, a.playcount), 0),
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

