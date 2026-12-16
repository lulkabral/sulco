// Quanto do que a pessoa ouviu de um artista foi um álbum dele (barra do álbum no Clássico).
// Pura, com teste.

import type { RecapListItem } from "./draw";

/**
 * Fração (0–1) e porcentagem inteira dos plays do artista que foram deste álbum.
 * null quando o artista não está na lista ou os números não batem (álbum com mais plays
 * que o artista, o que acontece quando o Last.fm grava o artista com outro nome).
 */
export function albumShareOfArtist(
  album: RecapListItem,
  artists: RecapListItem[],
): { fraction: number; pct: number } | null {
  if (!album.artist || album.playcount <= 0) return null;
  const key = album.artist.toLocaleLowerCase("pt-BR");
  const artist = artists.find((a) => a.name.toLocaleLowerCase("pt-BR") === key);
  if (!artist || artist.playcount <= 0 || album.playcount > artist.playcount) return null;
  const fraction = album.playcount / artist.playcount;
  return { fraction, pct: Math.max(1, Math.round(fraction * 100)) };
}
