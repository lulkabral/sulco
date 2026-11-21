// Cálculo puro do "Set B2B 2026": compara o 2026 de dois amigos no Last.fm.
// Devolve % de sintonia, nível da dupla, artistas em comum e "Troca de vinil" (indicação mútua).

import { artistKey, type ArtistCount } from "./stats";

export type B2BTier = "soulmates" | "same_crate" | "neighbors" | "opposites";

export type SharedArtist = {
  name: string;
  playsA: number;
  playsB: number;
};

export type B2BResult = {
  /** Sintonia de 0 a 100%. */
  score: number;
  tier: B2BTier;
  /** Quantos artistas apareceram no Top 200 de ambos em 2026. */
  sharedCount: number;
  /** Top 5 artistas em comum, ordenados pela força conjunta. */
  shared: SharedArtist[];
  /** Troca de vinil: o #1 mais alto de A que B nunca ouviu em 2026 (e vice-versa). */
  swap: {
    fromAtoB: ArtistCount | null;
    fromBtoA: ArtistCount | null;
  };
};

/**
 * Compara o histórico de artistas de 2026 de duas contas.
 * Usa similaridade por raiz quadrada das fatias (similaridade de Bhattacharyya/cosseno suavizado):
 * evita que um único artista em comum infle artificialmente a nota e valoriza sobreposição ampla.
 */
export function computeB2B(
  artistsA: ArtistCount[],
  totalA: number,
  artistsB: ArtistCount[],
  totalB: number,
): B2BResult {
  const safeTotalA = Math.max(totalA, artistsA.reduce((s, a) => s + a.playcount, 0), 1);
  const safeTotalB = Math.max(totalB, artistsB.reduce((s, b) => s + b.playcount, 0), 1);

  const mapA = new Map<string, ArtistCount>();
  for (const a of artistsA) mapA.set(artistKey(a.name), a);

  const mapB = new Map<string, ArtistCount>();
  for (const b of artistsB) mapB.set(artistKey(b.name), b);

  // Vetor normalizado com amortecimento sqrt para equilibrar top 1 e resto do top 200.
  let normA = 0;
  for (const a of mapA.values()) normA += a.playcount / safeTotalA;
  let normB = 0;
  for (const b of mapB.values()) normB += b.playcount / safeTotalB;

  let dot = 0;
  const sharedAll: (SharedArtist & { weight: number })[] = [];

  for (const [key, a] of mapA) {
    const b = mapB.get(key);
    if (!b) continue;
    const shareA = a.playcount / safeTotalA;
    const shareB = b.playcount / safeTotalB;
    const w = Math.sqrt(shareA * shareB);
    dot += w;
    sharedAll.push({
      name: a.playcount >= b.playcount ? a.name : b.name,
      playsA: a.playcount,
      playsB: b.playcount,
      weight: w,
    });
  }

  // Coeficiente de Bhattacharyya (0..1) calibrado suavemente para uma leitura intuitiva (0..99%).
  const rawSim = normA > 0 && normB > 0 ? dot / Math.sqrt(normA * normB) : 0;
  // Curva leve: 0.45 de sobreposição já parece muito compatível na vida real (~70%).
  const calibrated = Math.min(1, Math.pow(Math.max(0, rawSim), 0.72));
  const score = sharedAll.length === 0 ? 0 : Math.min(99, Math.max(5, Math.round(calibrated * 100)));

  let tier: B2BTier = "opposites";
  if (score >= 78) tier = "soulmates";
  else if (score >= 52) tier = "same_crate";
  else if (score >= 28) tier = "neighbors";

  sharedAll.sort((x, y) => y.weight - x.weight);
  const shared: SharedArtist[] = sharedAll.slice(0, 5).map(({ name, playsA, playsB }) => ({
    name,
    playsA,
    playsB,
  }));

  const fromAtoB = artistsA.find((a) => !mapB.has(artistKey(a.name))) ?? null;
  const fromBtoA = artistsB.find((b) => !mapA.has(artistKey(b.name))) ?? null;

  return {
    score,
    tier,
    sharedCount: sharedAll.length,
    shared,
    swap: { fromAtoB, fromBtoA },
  };
}
