// Dos dados do loader às cenas do Beatback v20: cores das capas e da foto (amostradas no
// navegador), o StoryData e as músicas que o "tocando agora" pode pedir.

import type { BeatbackData } from "@/lib/beatback/loader";
import { pressingNumber } from "@/lib/beatback/player";
import { storyDataFrom, type StoryData } from "@/lib/beatback/story-data";
import { loadImage } from "@/lib/canvas/image";
import { thumbUrl } from "@/lib/grid/layout";
import { rgbToHex } from "@/lib/recap/palettes";
import { sampleCoverRgb } from "@/lib/vinyl-color";
import { nowPlayingText, type NowPlayingTrack } from "../usePreviewAudio";

/** Cor (hex) de uma imagem, ou null. */
async function colorOf(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  const img = await loadImage(thumbUrl(url), 8000);
  const rgb = img ? sampleCoverRgb(img) : null;
  return rgb ? rgbToHex(rgb) : null;
}

/** Monta o StoryData: cores das 9 capas mais ouvidas, da música do ano e da foto do artista do ano. */
export async function storyFromLoaded(loaded: BeatbackData): Promise<StoryData> {
  const covers = loaded.topAlbums
    .slice(0, 9)
    .map((a) => a.imageUrl)
    .filter((x): x is string => Boolean(x));
  const artist1 = loaded.topArtists[0];
  const [coverColors, track, artist] = await Promise.all([
    Promise.all(covers.map(colorOf)).then((c) => c.filter((x): x is string => Boolean(x))),
    colorOf(loaded.topTracks[0]?.imageUrl ?? loaded.moments?.trackCover),
    colorOf((artist1 && loaded.moments?.artistPhotos[artist1.name]) ?? artist1?.imageUrl),
  ]);
  return storyDataFrom(loaded, {
    pressing: pressingNumber(loaded.user.username),
    coverColors,
    colors: { track, artist },
  });
}

/** As músicas das cenas, pelo texto do "tocando agora" (para buscar a prévia quando a cena pede). */
export function knownTracks(d: StoryData): Map<string, NowPlayingTrack> {
  const s = d.soundtrack;
  const fixed = [s.firstPlay, s.loop, s.top1, s.artistTrack, s.albumTrack, s.hidden].filter((t): t is NowPlayingTrack => Boolean(t));
  const list: NowPlayingTrack[] = [
    ...d.tracks,
    ...(d.firstPlay ? [d.firstPlay.track] : []),
    ...(d.loop ? [d.loop.track] : []),
    ...(d.hidden ? [d.hidden.track] : []),
    ...fixed,
    ...s.variety,
  ];
  return new Map(list.map((t) => [nowPlayingText(t), { title: t.title, artist: t.artist }]));
}
