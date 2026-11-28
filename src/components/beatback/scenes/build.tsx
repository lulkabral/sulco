import type { StoryData } from "@/lib/beatback/story-data";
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
      default:
        return { ...base, render: placeholder(id) };
    }
  });
}
