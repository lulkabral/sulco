// Cálculos puros das estatísticas criativas do Beatback 2026.
// Nenhuma chamada de rede nem texto fixo de língua aqui: devolve números e chaves tipadas
// para os Stories, o Canvas 2D e os dicionários em src/i18n/.

import { rgbToHex, rgbToHsl, type Rgb } from "@/lib/recap/palettes";
import type { QuarterId } from "./dates";

export type ArtistCount = {
  name: string;
  playcount: number;
};

export type AlbumCount = {
  name: string;
  artist: string;
  playcount: number;
};

/** Chave normalizada para comparar artistas entre 2025, 2026, trimestres e B2B. */
export function artistKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

// ---------- 1. Pilha Física de Vinis ----------

/** Duração padrão de um LP (42 min), espessura com capa (3 mm) e peso audiófilo (180 g). */
const LP_MINUTES = 42;
const LP_HEIGHT_CM = 0.3;
const LP_WEIGHT_KG = 0.18;

export type StackHeightTier = "desk" | "guitar" | "person" | "fridge" | "ceiling";

export type VinylStack = {
  minutes: number;
  hours: number;
  days: number;
  lps: number;
  heightCm: number;
  heightMeters: number;
  weightKg: number;
  tier: StackHeightTier;
};

/** Traduz minutos ouvidos no ano em uma pilha física de LPs (altura em cm/m e peso em kg). */
export function computeVinylStack(minutes: number): VinylStack {
  const safeMinutes = Math.max(0, Math.round(minutes));
  const lps = safeMinutes > 0 ? Math.max(1, Math.round(safeMinutes / LP_MINUTES)) : 0;
  const heightCm = Math.round(lps * LP_HEIGHT_CM);
  const heightMeters = Number((heightCm / 100).toFixed(2));
  const weightKg = Number((lps * LP_WEIGHT_KG).toFixed(1));
  const hours = Math.round(safeMinutes / 60);
  const days = Number((safeMinutes / 1440).toFixed(1));

  let tier: StackHeightTier = "desk";
  if (heightCm >= 240) tier = "ceiling";
  else if (heightCm >= 185) tier = "fridge";
  else if (heightCm >= 100) tier = "person";
  else if (heightCm >= 30) tier = "guitar";

  return { minutes: safeMinutes, hours, days, lps, heightCm, heightMeters, weightKg, tier };
}

// ---------- 2. A Prensagem: Álbum do Ano + Clima Cromático + Cores do Splatter ----------

/**
 * Estima quantas vezes a pessoa ouviu o álbum inteiro de ponta a ponta.
 * Só devolve número se o álbum tiver ao menos 4 faixas conhecidas e 2+ audições completas.
 */
export function computeFullAlbumListens(albumPlays: number, trackCount: number | null): number | null {
  if (!trackCount || trackCount < 4 || albumPlays <= 0) return null;
  const full = Math.round(albumPlays / trackCount);
  return full >= 2 ? full : null;
}

export type ColorMood = "nocturnal" | "solar" | "vivid" | "soft" | "monochrome";

export type YearPaletteProfile = {
  mood: ColorMood;
  /** Cores em hex (até 5) prontas para pintar o Vinil Splatter / Marmorizado do ano. */
  swatches: string[];
};

/**
 * Analisa as cores das capas mais ouvidas do ano para classificar o clima visual
 * e selecionar uma paleta coesa (até 5 cores distintas) para o vinil splatter único.
 */
export function classifyColorMood(rgbs: Rgb[]): YearPaletteProfile {
  if (rgbs.length === 0) {
    return { mood: "nocturnal", swatches: ["#E8A13A", "#B83E16", "#3D84FF"] };
  }

  const hsls = rgbs.map(rgbToHsl);
  const avgS = hsls.reduce((acc, c) => acc + c.s, 0) / hsls.length;
  const avgL = hsls.reduce((acc, c) => acc + c.l, 0) / hsls.length;
  const warmCount = hsls.filter((c) => c.s > 0.22 && (c.h <= 65 || c.h >= 325)).length;

  let mood: ColorMood = "vivid";
  if (avgS < 0.16) mood = "monochrome";
  else if (avgL < 0.36) mood = "nocturnal";
  else if (warmCount >= Math.ceil(hsls.length * 0.5) && avgL >= 0.42) mood = "solar";
  else if (avgL > 0.62 && avgS < 0.5) mood = "soft";

  // Garante cores visualmente distintas para o vinil splatter (evita 5 tons quase iguais).
  const swatches: string[] = [];
  const chosenHsl: { h: number; s: number; l: number }[] = [];
  for (let i = 0; i < rgbs.length && swatches.length < 5; i++) {
    const c = hsls[i];
    const tooClose = chosenHsl.some((prev) => {
      const dh = Math.min(Math.abs(prev.h - c.h), 360 - Math.abs(prev.h - c.h));
      return dh < 24 && Math.abs(prev.l - c.l) < 0.16;
    });
    if (tooClose && rgbs.length - i > 3 - swatches.length) continue;
    chosenHsl.push(c);
    swatches.push(rgbToHex(rgbs[i]));
  }

  return {
    mood,
    swatches: swatches.length > 0 ? swatches : [rgbToHex(rgbs[0])],
  };
}

// ---------- 3. Discos Proporcionais da Obsessão ----------

export type ObsessionDisc = {
  rank: number;
  name: string;
  playcount: number;
  /** Fração do total de scrobbles do ano (0..1). */
  share: number;
  /** Raio visual relativo ao #1 (0.46..1.0) para manter todos legíveis sem esconder a diferença. */
  scale: number;
};

export type ObsessionBreakdown = {
  discs: ObsessionDisc[];
  /** Fração do ano somando o Top 5 (0..1). */
  top5Share: number;
  /** "1 em cada X músicas" foi do artista #1 (null se #1 for menor que 3%). */
  oneInEvery: number | null;
};

export function computeObsessions(artists: ArtistCount[], totalPlays: number): ObsessionBreakdown {
  const top5 = artists.slice(0, 5);
  const safeTotal = Math.max(totalPlays, top5.reduce((s, a) => s + a.playcount, 0), 1);
  const maxPlays = Math.max(top5[0]?.playcount ?? 1, 1);

  const discs: ObsessionDisc[] = top5.map((a, i) => {
    const ratio = a.playcount / maxPlays;
    // Raiz quadrada deixa a área (e não só o raio) representar proporcionalmente os plays.
    const scale = Number((0.46 + 0.54 * Math.sqrt(clamp(ratio, 0, 1))).toFixed(3));
    return {
      rank: i + 1,
      name: a.name,
      playcount: a.playcount,
      share: a.playcount / safeTotal,
      scale,
    };
  });

  const top5Share = top5.reduce((s, a) => s + a.playcount, 0) / safeTotal;
  const top1Share = discs[0]?.share ?? 0;
  const oneInEvery = top1Share >= 0.03 ? Math.max(1, Math.round(1 / top1Share)) : null;

  return { discs, top5Share, oneInEvery };
}

// ---------- 4. As 4 Faixas do Ano (Q1–Q4) ----------

export type QuarterInput = {
  id: QuarterId;
  totalPlays: number;
  topArtist: ArtistCount | null;
  topAlbum: AlbumCount | null;
};

export type QuarterSummary = QuarterInput & {
  /** Fração relativa ao trimestre mais intenso (0..1), usada na espessura do sulco. */
  intensity: number;
  isPeak: boolean;
};

export type YearTrajectory = "steady" | "shifted" | "varied";

export type QuartersBreakdown = {
  quarters: QuarterSummary[];
  peak: QuarterId | null;
  trajectory: YearTrajectory;
};

export function computeQuarters(inputs: QuarterInput[]): QuartersBreakdown {
  const maxPlays = Math.max(...inputs.map((q) => q.totalPlays), 0);
  let peak: QuarterId | null = null;
  for (const q of inputs) {
    if (q.totalPlays > 0 && (peak === null || q.totalPlays === maxPlays)) {
      if (peak === null && q.totalPlays === maxPlays) peak = q.id;
    }
  }

  const quarters: QuarterSummary[] = inputs.map((q) => ({
    ...q,
    intensity: maxPlays > 0 ? Number((q.totalPlays / maxPlays).toFixed(3)) : 0,
    isPeak: peak !== null && q.id === peak,
  }));

  const leaders = quarters
    .filter((q) => q.totalPlays > 0 && q.topArtist)
    .map((q) => artistKey(q.topArtist!.name));

  let trajectory: YearTrajectory = "varied";
  if (leaders.length >= 2) {
    const counts = new Map<string, number>();
    for (const k of leaders) counts.set(k, (counts.get(k) ?? 0) + 1);
    const maxWins = Math.max(...counts.values());
    if (maxWins >= 3 || (leaders.length === 2 && maxWins === 2)) {
      trajectory = "steady";
    } else if (leaders[0] !== leaders[leaders.length - 1]) {
      trajectory = "shifted";
    }
  }

  return { quarters, peak, trajectory };
}

// ---------- 5. Duelo 2025 → 2026 ----------

export type CrownStatus =
  | { type: "loyal"; artist: string; plays2025: number; plays2026: number }
  | { type: "handoff"; fromArtist: string; toArtist: string; plays2025: number; plays2026: number };

export type BreakoutArtist = {
  name: string;
  rank2026: number;
  plays2026: number;
  /** null = 0 plays em 2025 (estreia absoluta); número = posição que ocupava em 2025. */
  rank2025: number | null;
};

export type MovedOnArtist = {
  name: string;
  rank2025: number;
  plays2025: number;
  rank2026: number | null;
  plays2026: number;
};

export type YearDuel = {
  total2025: number;
  total2026: number;
  /** Variação percentual inteira de scrobbles (ex.: +42 ou -18). */
  deltaPct: number;
  crown: CrownStatus;
  /** Artista inédito no Top 25 de 2026 (0 plays em 2025) ou, sem inédito, a maior escalada. */
  breakout: BreakoutArtist | null;
  /** Artista do Top 5 de 2025 que mais perdeu espaço em 2026 (null se manteve fiel a todos). */
  movedOn: MovedOnArtist | null;
  /** Porcentagem dos Top 20 de 2026 que não apareciam no Top 200 de 2025 (0..100). */
  newArtistsPct: number;
};

export function computeYearDuel(
  artists2026: ArtistCount[],
  total2026: number,
  artists2025: ArtistCount[],
  total2025: number,
): YearDuel | null {
  if (total2025 <= 0 || artists2025.length === 0 || artists2026.length === 0) return null;

  const map2025 = new Map<string, { rank: number; playcount: number; name: string }>();
  artists2025.forEach((a, i) => map2025.set(artistKey(a.name), { rank: i + 1, playcount: a.playcount, name: a.name }));

  const map2026 = new Map<string, { rank: number; playcount: number; name: string }>();
  artists2026.forEach((a, i) => map2026.set(artistKey(a.name), { rank: i + 1, playcount: a.playcount, name: a.name }));

  const deltaPct = Math.round(((total2026 - total2025) / total2025) * 100);

  const top25 = artists2025[0];
  const top26 = artists2026[0];
  const crown: CrownStatus =
    artistKey(top25.name) === artistKey(top26.name)
      ? { type: "loyal", artist: top26.name, plays2025: top25.playcount, plays2026: top26.playcount }
      : {
          type: "handoff",
          fromArtist: top25.name,
          toArtist: top26.name,
          plays2025: top25.playcount,
          plays2026: top26.playcount,
        };

  // Estreia absoluta: artista mais alto no Top 25 de 2026 ausente em 2025.
  let breakout: BreakoutArtist | null = null;
  for (let i = 0; i < Math.min(25, artists2026.length); i++) {
    const a = artists2026[i];
    if (!map2025.has(artistKey(a.name))) {
      breakout = { name: a.name, rank2026: i + 1, plays2026: a.playcount, rank2025: null };
      break;
    }
  }
  // Sem estreia absoluta: pega a maior subida de posição no Top 20 de 2026.
  if (!breakout) {
    let bestJump = 2;
    for (let i = 0; i < Math.min(20, artists2026.length); i++) {
      const a = artists2026[i];
      const prev = map2025.get(artistKey(a.name));
      if (!prev) continue;
      const jump = prev.rank - (i + 1);
      if (jump > bestJump) {
        bestJump = jump;
        breakout = { name: a.name, rank2026: i + 1, plays2026: a.playcount, rank2025: prev.rank };
      }
    }
  }

  // "Superou": artista do Top 5 de 2025 que sumiu ou caiu drasticamente em 2026.
  let movedOn: MovedOnArtist | null = null;
  let worstScore = 0;
  for (let i = 0; i < Math.min(5, artists2025.length); i++) {
    const a25 = artists2025[i];
    const cur = map2026.get(artistKey(a25.name));
    const plays2026 = cur?.playcount ?? 0;
    const rank2026 = cur?.rank ?? null;
    const droppedHard =
      rank2026 === null || (rank2026 - (i + 1) >= 10 && plays2026 <= a25.playcount * 0.45);
    if (!droppedHard) continue;
    const dropScore = a25.playcount - plays2026;
    if (dropScore > worstScore) {
      worstScore = dropScore;
      movedOn = {
        name: a25.name,
        rank2025: i + 1,
        plays2025: a25.playcount,
        rank2026,
        plays2026,
      };
    }
  }

  const top20 = artists2026.slice(0, 20);
  const brandNewCount = top20.filter((a) => !map2025.has(artistKey(a.name))).length;
  const newArtistsPct = top20.length > 0 ? Math.round((brandNewCount / top20.length) * 100) : 0;

  return { total2025, total2026, deltaPct, crown, breakout, movedOn, newArtistsPct };
}

// ---------- 6. Prateleira da Loja (Mainstream vs. Garimpo + Achado da Caixa) ----------

export type ShelfZone = "window" | "center" | "collectors" | "crate";

export type ArtistWithListeners = ArtistCount & {
  rank: number;
  listeners: number | null;
};

export type RecordShelf = {
  /** 0 (muito underground) a 100 (muito mainstream). */
  mainstreamPct: number;
  /** Complemento: 100 - mainstreamPct. */
  undergroundPct: number;
  zone: ShelfZone;
  /** Artista do Top 15 com menos ouvintes globais no Last.fm. */
  hiddenGem: { name: string; rank: number; playcount: number; listeners: number };
  /** Artista do Top 15 com mais ouvintes globais no Last.fm. */
  globalGiant: { name: string; rank: number; playcount: number; listeners: number };
};

/**
 * Calcula Mainstream vs. Garimpo em escala log10 (para um megahit não distorcer sozinho)
 * ponderado pelos plays do usuário, e aponta o "Achado da Caixa" (joia escondida).
 */
export function computeRecordShelf(artists: ArtistWithListeners[]): RecordShelf | null {
  const valid = artists.filter((a): a is ArtistWithListeners & { listeners: number } => (a.listeners ?? 0) > 0);
  if (valid.length < 3) return null;

  let weightedSum = 0;
  let totalWeight = 0;
  for (const a of valid) {
    const score01 = clamp((Math.log10(a.listeners) - 3.6) / 3.2, 0, 1);
    const w = Math.max(a.playcount, 1);
    weightedSum += score01 * w;
    totalWeight += w;
  }

  const mainstreamPct = Math.round((weightedSum / totalWeight) * 100);
  const undergroundPct = 100 - mainstreamPct;

  let zone: ShelfZone = "crate";
  if (mainstreamPct >= 75) zone = "window";
  else if (mainstreamPct >= 52) zone = "center";
  else if (mainstreamPct >= 30) zone = "collectors";

  const byListeners = [...valid].sort((a, b) => a.listeners - b.listeners);
  const gem = byListeners[0];
  const giant = byListeners[byListeners.length - 1];

  return {
    mainstreamPct,
    undergroundPct,
    zone,
    hiddenGem: { name: gem.name, rank: gem.rank, playcount: gem.playcount, listeners: gem.listeners },
    globalGiant: { name: giant.name, rank: giant.rank, playcount: giant.playcount, listeners: giant.listeners },
  };
}

// ---------- 7. Equalizador Hi-Fi + Selo / Arquétipo de Ouvinte ----------

export type ListenerArchetype =
  | "superfan"
  | "crate_digger"
  | "album_devotee"
  | "chameleon"
  | "repeat_dj"
  | "collector";

export type EqualizerProfile = {
  /** 0..100 para cada uma das 4 barras do equalizador Hi-Fi. */
  bars: {
    obsession: number;
    digging: number;
    albumFocus: number;
    discovery: number;
  };
  archetype: ListenerArchetype;
};

export function computeEqualizerAndArchetype(input: {
  totalPlays: number;
  uniqueArtists: number;
  top1Share: number;
  top5Share: number;
  top5AlbumPlays: number;
  top5TrackPlays: number;
  undergroundPct: number | null;
  newArtistsPct: number | null;
  trajectory: YearTrajectory;
  loyalCrown: boolean;
}): EqualizerProfile {
  const safeTotal = Math.max(input.totalPlays, 1);
  const obsession = clamp(Math.round((input.top5Share / 0.55) * 100), 8, 100);

  // Garimpo: vem da prateleira (ouvintes globais); sem ela, estima pela diversidade de artistas.
  const diversityFallback = clamp(Math.round((input.uniqueArtists / Math.sqrt(safeTotal * 12)) * 65), 15, 95);
  const digging = input.undergroundPct ?? diversityFallback;

  // Álbum vs. Single: compara quanto o Top 5 álbuns pesa sobre o Top 5 músicas.
  const ratio = input.top5TrackPlays > 0 ? input.top5AlbumPlays / input.top5TrackPlays : 2;
  // ~1.0 = só ouve singles isolados; ~3.0+ = ouve álbuns inteiros de ponta a ponta.
  const albumFocus = clamp(Math.round(((ratio - 0.8) / 2.6) * 100), 10, 100);

  // Novidade: % de estreias vs. 2025 ou variedade de artistas únicos para contas novas.
  const varietyScore = clamp(Math.round((input.uniqueArtists / Math.max(safeTotal / 18, 1)) * 50), 15, 95);
  const discovery = input.newArtistsPct !== null ? clamp(input.newArtistsPct, 8, 100) : varietyScore;

  // Regra determinística para o Selo Colecionável da Loja de Discos.
  let archetype: ListenerArchetype = "collector";
  if (input.top1Share >= 0.16 || obsession >= 82) {
    archetype = "superfan";
  } else if (digging >= 62 && discovery >= 45) {
    archetype = "crate_digger";
  } else if (albumFocus >= 70) {
    archetype = "album_devotee";
  } else if (input.trajectory === "shifted" && discovery >= 45) {
    archetype = "chameleon";
  } else if (albumFocus <= 36) {
    archetype = "repeat_dj";
  } else if (input.loyalCrown) {
    archetype = "collector";
  } else if (digging >= 55) {
    archetype = "crate_digger";
  }

  return {
    bars: { obsession, digging, albumFocus, discovery },
    archetype,
  };
}
