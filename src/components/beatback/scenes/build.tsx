import { hexToRgb } from "@/lib/recap/palettes";
import { artistThemeFrom, trackThemeFrom } from "@/lib/beatback/scene-color";
import type { StoryData } from "@/lib/beatback/story-data";
import { SCENE_THEMES } from "@/lib/beatback/story-themes";
import { availableScenes } from "@/lib/beatback/story-data";
import { soundtrackFor } from "@/lib/beatback/soundtrack";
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
  // Uma música por capítulo (soundtrack.ts): o "tocando agora" não troca a cada tempo.
  const music = soundtrackFor(ids, d.soundtrack);
  const song = (id: StorySceneKey) => {
    const t = music[id];
    return t ? trackText(t) : null;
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
        return { ...base, np: [song("primeira")], render: (beat) => <PrimeiraScene beat={beat} d={d} /> };
      case "total":
        return { ...base, np: [song("total")], render: (beat) => <TotalScene beat={beat} d={d} /> };
      case "pilha":
        return { ...base, np: [song("pilha")], render: (beat) => <PilhaScene beat={beat} d={d} /> };
      case "loop":
        return { ...base, np: [song("loop")], render: (beat) => <LoopScene beat={beat} d={d} /> };
      case "passaporte":
        return { ...base, np: [song("passaporte")], render: (beat) => <PassaporteScene beat={beat} d={d} /> };
      case "generos":
        return { ...base, np: [song("generos")], render: (beat) => <GenerosScene beat={beat} d={d} /> };
      case "cult":
        return { ...base, np: [song("cult")], render: (beat) => <CultScene beat={beat} d={d} /> };
      case "virar":
        return { ...base, np: [song("virar")], render: (beat) => <VirarScene beat={beat} d={d} /> };
      case "top":
        return {
          ...base,
          np: [song("top")],
          render: (beat) => <TopScene beat={beat} d={d} />,
        };
      case "musica":
        return {
          ...base,
          themeOverride: trackTheme,
          np: [song("musica")],
          render: (beat) => <MusicaScene beat={beat} d={d} theme={trackTheme} />,
        };
      case "palpite":
        return { ...base, np: [song("palpite")], render: (beat) => <PalpiteScene beat={beat} d={d} /> };
      case "artista":
        return {
          ...base,
          themeOverride: artistTheme,
          np: [song("artista")],
          render: (beat) => <ArtistaScene beat={beat} d={d} theme={artistTheme} />,
        };
      case "escalacao": {
        return {
          ...base,
          np: [song("escalacao")],
          exitCover: album1 ? { bg: d.coverColors[0] ?? "#2a6fb0", image: album1.image } : undefined,
          render: (beat) => <EscalacaoScene beat={beat} d={d} />,
        };
      }
      case "estante":
        return { ...base, np: [song("estante")], render: (beat) => <EstanteScene beat={beat} d={d} /> };
      case "cores":
        return { ...base, np: [song("cores")], render: (beat) => <CoresScene beat={beat} d={d} /> };
      case "fim":
        return { ...base, np: [song("fim")], render: (beat) => <FimScene beat={beat} d={d} /> };
      case "escondida":
        return {
          ...base,
          spin: 0,
          np: [song("fim"), song("fim"), song("escondida")],
          render: (beat) => <EscondidaScene beat={beat} d={d} />,
        };
      default:
        return { ...base, render: placeholder(id) };
    }
  });
}
