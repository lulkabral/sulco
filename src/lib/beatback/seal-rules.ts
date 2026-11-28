// Regras dos 13 selos (PLANO-BEATBACK.md, seção 9): o selo da pessoa é o primeiro da lista cuja
// regra vale; se nenhuma valer, onívoro. Função pura. Old school e antenado precisam do ano de
// lançamento das músicas, que ainda não buscamos (decisão do dono, 28/11/2026): ficam de fora.

import { genreKey } from "@/lib/genres";
import type { CountryCode } from "./countries";
import type { SealId } from "./seals";

export type SealInput = {
  totalPlays: number;
  /** Até o top 15 de artistas, com plays e ouvintes no Last.fm (quando se sabe). */
  artists: { name: string; plays: number; rank: number; listeners: number | null }[];
  /** Países com plays (todos com país detectado) e quantos países no total. */
  countries: { code: CountryCode; weight: number }[];
  totalCountries: number;
  /** Soma dos plays com país conhecido (quando `countries` é só o top). */
  countryWeightTotal?: number;
  /** Gêneros com peso (todos os calculados). */
  genres: { name: string; weight: number }[];
  /** Maior repetição de uma música num dia. */
  loopTimes: number | null;
  /** Madrugada (0h–5h) estimada numa amostra. */
  night: { pct: number; sample: number } | null;
  nightMinSample: number;
  /** Média de músicas por dia no ano. */
  perDay: number;
  /** Ano médio de lançamento e parte lançada no próprio ano (ainda não buscados). */
  releaseYear?: number | null;
  newReleasesPct?: number | null;
  year: number;
};

export type SealChoice = { id: SealId; args: string[] };

const SMALL_ARTIST = 100_000;
const SPANISH: ReadonlySet<CountryCode> = new Set(["ES", "AR", "CO", "MX", "CL", "PE", "UY", "VE", "CU", "PR"]);
const LATIN = new Set(["reggaeton", "latin pop", "latin", "cumbia", "salsa", "bachata", "urbano latino", "latin urban", "merengue"]);
const ELECTRONIC = new Set(["house", "techno", "edm", "dance", "dnb", "drum and bass", "drum n bass"]);

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function genreShare(genres: SealInput["genres"], keys: ReadonlySet<string>): number {
  const total = genres.reduce((s, g) => s + g.weight, 0);
  const part = genres.filter((g) => keys.has(genreKey(g.name))).reduce((s, g) => s + g.weight, 0);
  return pct(part, total);
}

/** Escolhe o selo da pessoa. */
export function chooseSeal(i: SealInput): SealChoice {
  const countryTotal = i.countryWeightTotal ?? i.countries.reduce((s, c) => s + c.weight, 0);
  const br = pct(i.countries.find((c) => c.code === "BR")?.weight ?? 0, countryTotal);
  const top1 = i.artists.find((a) => a.rank === 1) ?? i.artists[0];
  const genreTotal = i.genres.reduce((s, g) => s + g.weight, 0);

  // 1 · cult: um artista do top 5 tem menos de 10 mil ouvintes.
  const rare = i.artists
    .filter((a) => a.rank <= 5 && a.listeners != null && a.listeners < 10_000)
    .sort((a, b) => (a.listeners ?? 0) - (b.listeners ?? 0))[0];
  if (rare) return { id: "cult", args: [String(rare.listeners)] };

  // 2 · underground: mais da metade dos plays (do top com ouvintes conhecidos) é de artistas pequenos.
  const known = i.artists.filter((a) => a.listeners != null);
  const knownPlays = known.reduce((s, a) => s + a.plays, 0);
  const small = pct(known.filter((a) => (a.listeners ?? 0) < SMALL_ARTIST).reduce((s, a) => s + a.plays, 0), knownPlays);
  if (known.length >= 3 && small > 50) return { id: "underground", args: [String(small)] };

  // 3 · ufanista: mais de 60% de artistas brasileiros.
  if (countryTotal > 0 && br > 60) return { id: "ufanista", args: [String(br)] };

  // 4 · gringo: menos de 10% brasileiro e 10 ou mais países.
  if (countryTotal > 0 && br < 10 && i.totalCountries >= 10) return { id: "gringo", args: [String(i.totalCountries)] };

  // 5 · hispânico: mais de 30% em gêneros latinos ou de países de língua espanhola.
  const latin = Math.max(
    genreShare(i.genres, LATIN),
    pct(i.countries.filter((c) => SPANISH.has(c.code)).reduce((s, c) => s + c.weight, 0), countryTotal),
  );
  if (latin > 30) return { id: "hispanico", args: [String(latin)] };

  // 6 · clubber: mais de 35% em house, techno, edm, dance ou dnb.
  const club = genreShare(i.genres, ELECTRONIC);
  if (club > 35) return { id: "clubber", args: [String(club)] };

  // 7 · old school e 8 · antenado: só com o ano de lançamento (ainda não buscado).
  if (i.releaseYear != null && i.year - i.releaseYear > 20) return { id: "oldschool", args: [String(i.releaseYear)] };
  if (i.newReleasesPct != null && i.newReleasesPct > 50) return { id: "antenado", args: [String(i.newReleasesPct)] };

  // 9 · monogâmico: o nº 1 passa de 20% do ano.
  const share1 = top1 ? pct(top1.plays, i.totalPlays) : 0;
  if (top1 && share1 > 20) return { id: "monogamico", args: [String(share1), top1.name] };

  // 10 · onívoro: nenhum gênero passa de 20%.
  const maxGenre = Math.max(0, ...i.genres.map((g) => pct(g.weight, genreTotal)));
  if (i.genres.length > 0 && maxGenre <= 20) return { id: "onivoro", args: [String(i.genres.length)] };

  // 11 · disco riscado: o loop passa de 20 vezes num dia.
  if (i.loopTimes != null && i.loopTimes > 20) return { id: "riscado", args: [String(i.loopTimes)] };

  // 12 · corujão: mais de 40% dos plays entre 0h e 5h (só com amostra grande).
  if (i.night && i.night.sample >= i.nightMinSample && i.night.pct > 40) return { id: "corujao", args: [String(i.night.pct)] };

  // 13 · maratonista: média acima de 100 músicas por dia.
  if (i.perDay > 100) return { id: "maratonista", args: [String(Math.round(i.perDay))] };

  return { id: "onivoro", args: [String(Math.max(1, i.genres.length))] };
}
