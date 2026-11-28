import { hexToRgb } from "@/lib/recap/palettes";
import { artistThemeFrom, trackThemeFrom } from "@/lib/beatback/scene-color";
import type { StoryData } from "@/lib/beatback/story-data";
import { SCENE_THEMES } from "@/lib/beatback/story-themes";
import { availableScenes } from "@/lib/beatback/story-data";
import { STORY_ROUTE, type StorySceneKey } from "@/lib/beatback/story-route";
import type { PlayerScene } from "../player/BeatbackPlayer";
import {
  AgulhaScene,
  CultScene,
  GenerosScene,
  LoopScene,
  PassaporteScene,
  PilhaScene,
  PrimeiraScene,
  TotalScene,
  VirarScene,
} from "./SideA";
import { EscondidaScene, FimScene } from "./BackCover";
import { ArtistaScene, CoresScene, EscalacaoScene, EstanteScene, MusicaScene, PalpiteScene, TopScene } from "./SideB";

const trackText = (t: { title: string; artist: string }) => `${t.title} · ${t.artist}`;

/**
 * As cenas da história da pessoa, na ordem do roteiro e já sem as puladas (seção 4).
 * `placeholder` desenha as cenas que ainda não foram portadas (lado B e contracapa, etapas 5 e 6).
 */
export function buildStoryScenes(
  d: StoryData,
  placeholder: (id: StorySceneKey) => PlayerScene["render"],
): PlayerScene[] {
  const ids = availableScenes(d);
  const count = ids.filter((id) => id !== "escondida").length;
  const np = (i: number) => d.nowPlaying[i % Math.max(1, d.nowPlaying.length)] ?? null;
  const track = (i: number) => (d.tracks[i] ? trackText(d.tracks[i]) : np(i));
  /** Uma música do artista (do top), para o "tocando agora" das cenas de artista. */
  const byArtist = (name: string | undefined) => {
    const t = d.tracks.find((x) => x.artist === name);
    return t ? trackText(t) : null;
  };
  /** Mantém a última música quando o tempo não tem uma própria. */
  const carry = (list: (string | null)[]) => {
    let last = list.find(Boolean) ?? null;
    return list.map((x) => (last = x ?? last));
  };
  const trackTheme = trackThemeFrom(d.colors.track ? hexToRgb(d.colors.track) : null, SCENE_THEMES.track);
  const artistTheme = artistThemeFrom(d.colors.artist ? hexToRgb(d.colors.artist) : null, SCENE_THEMES.artist);
  const album1 = d.albums[0];

  return ids.map((id) => {
    const step = STORY_ROUTE.find((s) => s.id === id)!;
    const base = { id: step.id, side: step.side, theme: step.theme, dur: step.dur };
    switch (id) {
      case "agulha":
        return { ...base, spin: 0, np: [null], render: (beat) => <AgulhaScene beat={beat} d={d} trackCount={count} /> };
      case "primeira":
        return { ...base, np: [d.firstPlay ? trackText(d.firstPlay.track) : np(0)], render: (beat) => <PrimeiraScene beat={beat} d={d} /> };
      case "total":
        return { ...base, np: [np(1)], render: (beat) => <TotalScene beat={beat} d={d} /> };
      case "pilha":
        return { ...base, np: [np(1)], render: (beat) => <PilhaScene beat={beat} d={d} /> };
      case "loop":
        return { ...base, np: [d.loop ? trackText(d.loop.track) : np(0)], render: (beat) => <LoopScene beat={beat} d={d} /> };
      case "passaporte":
        return { ...base, np: [np(2)], render: (beat) => <PassaporteScene beat={beat} d={d} /> };
      case "generos":
        return { ...base, np: [np(3)], render: (beat) => <GenerosScene beat={beat} d={d} /> };
      case "cult":
        return { ...base, np: [null, np(4)], render: (beat) => <CultScene beat={beat} d={d} /> };
      case "virar":
        return { ...base, np: [np(4), null], render: (beat) => <VirarScene beat={beat} d={d} /> };
      case "top":
        return {
          ...base,
          np: [track(4), track(4), track(3), track(2), track(1), track(0)],
          render: (beat) => <TopScene beat={beat} d={d} />,
        };
      case "musica":
        return {
          ...base,
          themeOverride: trackTheme,
          np: [track(0)],
          render: (beat) => <MusicaScene beat={beat} d={d} theme={trackTheme} />,
        };
      case "palpite":
        return { ...base, np: [null], render: (beat) => <PalpiteScene beat={beat} d={d} /> };
      case "artista":
        return {
          ...base,
          themeOverride: artistTheme,
          np: [byArtist(d.artists[0]?.name) ?? track(0)],
          render: (beat) => <ArtistaScene beat={beat} d={d} theme={artistTheme} />,
        };
      case "escalacao": {
        const a = d.artists.map((x) => byArtist(x.name));
        return {
          ...base,
          np: carry([a[0], a[4], a[3], a[2], a[1], a[0]].map((x) => x ?? null)),
          exitCover: album1 ? { bg: d.coverColors[0] ?? "#2a6fb0", image: album1.image } : undefined,
          render: (beat) => <EscalacaoScene beat={beat} d={d} />,
        };
      }
      case "estante":
        return { ...base, np: [track(1)], render: (beat) => <EstanteScene beat={beat} d={d} /> };
      case "cores":
        return { ...base, np: [track(0)], render: (beat) => <CoresScene beat={beat} d={d} /> };
      case "fim":
        return { ...base, np: [track(0), track(0), null], render: (beat) => <FimScene beat={beat} d={d} /> };
      case "escondida":
        return {
          ...base,
          spin: 0,
          np: [null, null, d.hidden ? trackText(d.hidden.track) : null],
          render: (beat) => <EscondidaScene beat={beat} d={d} />,
        };
      default:
        return { ...base, render: placeholder(id) };
    }
  });
}
