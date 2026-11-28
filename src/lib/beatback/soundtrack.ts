// Trilha sonora do Beatback: uma música por capítulo (várias cenas), e não uma por tempo.
// Regras do dono (28/11/2026):
// - a abertura toca o primeiro play do ano;
// - "minhas músicas" e "a música do seu ano" tocam a nº 1;
// - o artista do ano e o line-up tocam uma música dele;
// - a estante (álbuns) e as cores tocam uma música do álbum nº 1;
// - o resto varia entre as mais ouvidas do ano, sorteadas a cada visita, sem repetir artista.
// Cada capítulo cabe na prévia de 30 s, e as trocas são em crossfade longo.

import type { StorySceneKey } from "./story-route";

export type SoundTrack = { title: string; artist: string };

const key = (t: SoundTrack) => `${t.title.trim().toLowerCase()}|${t.artist.trim().toLowerCase()}`;
const artistOf = (t: SoundTrack) => t.artist.trim().toLowerCase();

/** Nome do álbum sem edição, remaster ou deluxe entre parênteses/colchetes, para comparar. */
export function albumKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*[([].*?[)\]]\s*/g, " ")
    .replace(/\s+-\s+.*(edition|remaster|deluxe|version).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Embaralha sem mexer na lista original (Fisher–Yates). */
export function shuffled<T>(list: readonly T[], rand: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Músicas variadas para os capítulos livres: sorteadas entre as mais ouvidas, sem as que já
 * têm capítulo próprio, sem os artistas evitados (o nº 1, para não entregar o palpite) e com
 * um artista diferente por música enquanto der.
 */
export function pickVariety(
  pool: readonly SoundTrack[],
  opts: { exclude: readonly (SoundTrack | null | undefined)[]; avoidArtists: readonly string[]; count: number; rand?: () => number },
): SoundTrack[] {
  const used = new Set(opts.exclude.filter((t): t is SoundTrack => Boolean(t)).map(key));
  const avoid = new Set(opts.avoidArtists.map((a) => a.trim().toLowerCase()));
  const free = shuffled(
    pool.filter((t) => !used.has(key(t)) && !avoid.has(artistOf(t))),
    opts.rand,
  );
  const out: SoundTrack[] = [];
  // Artistas que já têm capítulo ficam para o fim, como os repetidos.
  const artists = new Set(opts.exclude.filter((t): t is SoundTrack => Boolean(t)).map(artistOf));
  for (const t of free) {
    if (out.length >= opts.count) break;
    if (artists.has(artistOf(t))) continue;
    artists.add(artistOf(t));
    out.push(t);
  }
  // Pouca variedade de artistas: completa com as que sobraram.
  for (const t of free) {
    if (out.length >= opts.count) break;
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

export type SoundtrackInput = {
  firstPlay: SoundTrack | null;
  loop: SoundTrack | null;
  top1: SoundTrack | null;
  artistTrack: SoundTrack | null;
  albumTrack: SoundTrack | null;
  hidden: SoundTrack | null;
  variety: readonly SoundTrack[];
};

/** A música da abertura: o primeiro play do ano (sem ele, a primeira variada). */
export function openingTrack(s: SoundtrackInput): SoundTrack | null {
  return s.firstPlay ?? s.variety[0] ?? s.top1;
}

/**
 * A música de cada cena (a mesma em todos os tempos dela). Cenas vizinhas do mesmo capítulo
 * recebem a mesma música, então o áudio não troca entre elas.
 */
export function soundtrackFor(ids: readonly StorySceneKey[], s: SoundtrackInput): Partial<Record<StorySceneKey, SoundTrack | null>> {
  // Sem primeiro play, a abertura usa a primeira variada (a mesma de openingTrack).
  let v = s.firstPlay ? 0 : 1;
  const free = () => s.variety[v++] ?? s.top1;
  const has = (id: StorySceneKey) => ids.includes(id);

  const opening = openingTrack(s);
  const pilha = free();
  const loop = has("loop") ? s.loop : null;
  const passaporte = loop ?? pilha;
  const generos = free();
  const palpite = free();
  const artist = s.artistTrack ?? s.top1;
  const album = s.albumTrack ?? free();
  const fim = free();

  return {
    agulha: opening,
    primeira: opening,
    total: opening,
    pilha,
    loop: loop ?? pilha,
    passaporte,
    generos,
    cult: generos,
    virar: generos,
    top: s.top1,
    musica: s.top1,
    palpite,
    artista: artist,
    escalacao: artist,
    estante: album,
    cores: album,
    fim,
    escondida: s.hidden ?? fim,
  };
}
