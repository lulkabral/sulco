// Cálculos puros das estatísticas criativas do Beatback 2026.
// Nenhuma chamada de rede nem texto fixo de língua aqui: devolve números e chaves tipadas
// para os Stories, o Canvas 2D e os dicionários em src/i18n/.

export type ArtistCount = {
  name: string;
  playcount: number;
};

export type AlbumCount = {
  name: string;
  artist: string;
  playcount: number;
};

/** Chave normalizada para comparar nomes de artistas. */
export function artistKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

// ---------- Álbum do ano ----------

/**
 * Estima quantas vezes a pessoa ouviu o álbum inteiro de ponta a ponta.
 * Só devolve número se o álbum tiver ao menos 4 faixas conhecidas e 2+ audições completas.
 */
export function computeFullAlbumListens(albumPlays: number, trackCount: number | null): number | null {
  if (!trackCount || trackCount < 4 || albumPlays <= 0) return null;
  const full = Math.round(albumPlays / trackCount);
  return full >= 2 ? full : null;
}

// ---------- Prateleira da Loja (Mainstream vs. Garimpo + Achado da Caixa) ----------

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
