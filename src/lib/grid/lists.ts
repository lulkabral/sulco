import { artistPictures, type CoverLookup } from "@/lib/artist-image";
import { GRID_MAX_ITEMS } from "./layout";

/** Um quadrado da grade: álbum (capa já conhecida ou null) ou artista (`lookup` diz onde achar a foto). */
export type GridItem = {
  name: string;
  /** Artista do álbum; vazio quando o item é o próprio artista. */
  artist: string;
  playcount: number;
  imageUrl: string | null;
  lookup?: CoverLookup;
};

type Album = { name: string; artist: string; playcount: number; imageUrl: string | null };

/** Os álbuns e os artistas que a aba Grade recebe, cortados no tamanho da maior grade. */
export function gridLists(
  albums: Album[],
  artists: { name: string; playcount: number }[],
  tracks: { name: string; artist: string; imageUrl?: string | null }[],
): { albums: GridItem[]; artists: GridItem[] } {
  const topArtists = artists.slice(0, GRID_MAX_ITEMS);
  const pictures = artistPictures(topArtists, albums, tracks);
  return {
    albums: albums.slice(0, GRID_MAX_ITEMS).map((a) => ({
      name: a.name,
      artist: a.artist,
      playcount: a.playcount,
      imageUrl: a.imageUrl,
    })),
    artists: topArtists.map((a, i) => ({
      name: a.name,
      artist: "",
      playcount: a.playcount,
      imageUrl: pictures[i].image,
      lookup: pictures[i].lookup,
    })),
  };
}
