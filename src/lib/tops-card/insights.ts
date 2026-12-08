// Funções puras para os insights editoriais dos cards da aba Tops.

/**
 * Calcula que porcentagem das reproduções de um artista veio do disco nº 01.
 * Retorna null se não houver dados suficientes.
 */
export function albumSharePercent(albumPlays: number, artistPlays: number): number | null {
  if (albumPlays <= 0 || artistPlays <= 0) return null;
  const pct = Math.min(100, Math.round((albumPlays / artistPlays) * 100));
  return pct >= 1 ? pct : null;
}
