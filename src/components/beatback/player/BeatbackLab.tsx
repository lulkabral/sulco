"use client";

import { pressingNumber } from "@/lib/beatback/player";
import { STORY_ROUTE } from "@/lib/beatback/story-route";
import { beatClass, BeatbackPlayer, type PlayerScene } from "./BeatbackPlayer";

/**
 * Bancada de testes do player (só em desenvolvimento, /beatback/lab): o roteiro inteiro com
 * cenas vazias, para conferir moldura, topo, barras por lado, temas e navegação por tempos.
 * Cada tempo revela uma linha; não há texto de produto aqui.
 */
const SCENES: PlayerScene[] = STORY_ROUTE.map((step) => ({
  ...step,
  np: [step.id],
  render: (beat) => (
    <div className="abs" style={{ top: "24cqh" }}>
      <p className={beatClass(beat, 0, "mono f")}>{step.theme}</p>
      <span className={beatClass(beat, 0, "tl l")}>
        <span>
          {step.id}
          <span className="acc">.</span>
        </span>
      </span>
      {step.dur.map((d, k) => (
        <span key={k} className={beatClass(beat, k, "tl")}>
          <span style={{ transitionDelay: "120ms" }}>
            {k + 1}/{step.dur.length} · {d == null ? "⏸" : `${d}`}
          </span>
        </span>
      ))}
    </div>
  ),
}));

export function BeatbackLab() {
  return <BeatbackPlayer scenes={SCENES} pressing={pressingNumber("lab")} />;
}
