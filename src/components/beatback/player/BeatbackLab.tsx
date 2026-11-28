"use client";

import type { CSSProperties } from "react";
import { pressingNumber } from "@/lib/beatback/player";
import { STORY_ROUTE } from "@/lib/beatback/story-route";
import { BB, SCENE_THEMES } from "@/lib/beatback/story-themes";
import { beatClass, BeatbackPlayer, type PlayerScene } from "./BeatbackPlayer";

/**
 * Bancada de testes do player (só em desenvolvimento, /beatback/lab): o roteiro inteiro com
 * cenas de cor lisa, para conferir moldura, topo, tempos e as transições. Cada cena tem um disco
 * girando (o alvo `data-tr` das transições) e, onde o plano pede, o objeto que atravessa
 * (`data-share`). Não há texto de produto aqui.
 */

/** Cenas cujo alvo é o disco inteiro (match cut e mergulho); nas outras, é o rótulo. */
const WHOLE_DISC = new Set(["primeira", "total"]);
/** Objeto compartilhado: quem sai (`from`) e quem recebe (`to`). */
const SHARE: Record<string, { key: string; to?: boolean; round?: boolean }> = {
  top: { key: "k1" },
  musica: { key: "k1", to: true },
  palpite: { key: "art", round: true },
  artista: { key: "art", to: true, round: true },
};

function LabDisc({ id, vin, lab }: { id: string; vin: string; lab: string }) {
  const whole = WHOLE_DISC.has(id);
  return (
    <div
      className="spin"
      data-tr={whole ? "" : undefined}
      style={{
        position: "absolute",
        left: "22cqw",
        top: "58cqh",
        width: "56cqw",
        aspectRatio: "1",
        borderRadius: "50%",
        background: `repeating-radial-gradient(circle, ${vin} 0 1.4cqw, color-mix(in srgb, ${vin} 80%, #000) 1.4cqw 1.7cqw)`,
      }}
    >
      <span
        data-tr={whole ? undefined : ""}
        style={{
          position: "absolute",
          inset: "33%",
          borderRadius: "50%",
          background: `conic-gradient(${lab} 0 75%, ${BB.preto} 0)`,
        }}
      />
    </div>
  );
}

function LabShare({ id }: { id: string }) {
  const s = SHARE[id];
  if (!s) return null;
  const size = s.to ? "34cqw" : "18cqw";
  const item: CSSProperties = {
    display: "block",
    width: size,
    aspectRatio: "1",
    borderRadius: s.round ? "50%" : "1.4cqw",
    background: `linear-gradient(135deg, ${BB.turquesa} 0 50%, ${BB.rosa} 50%)`,
  };
  const pos: CSSProperties = { position: "absolute", right: "7cqw", top: s.to ? "22cqh" : "44cqh" };
  return s.to ? (
    <div data-host style={pos}>
      <span data-share={s.key} style={item} />
    </div>
  ) : (
    <span data-share={s.key} style={{ ...item, ...pos }} />
  );
}

const SCENES: PlayerScene[] = STORY_ROUTE.map((step) => {
  const th = SCENE_THEMES[step.theme];
  return {
    ...step,
    np: [step.id],
    spin: step.id === "agulha" ? 0.4 : 1,
    exitCover: step.id === "escalacao" ? { bg: "#2a6fb0", accent: "#e8c23a", mark: "Am" } : undefined,
    render: (beat: number) => (
      <>
        <div className="abs" style={{ top: "22cqh" }}>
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
                {k + 1}/{step.dur.length} · {d == null ? "toque" : d}
              </span>
            </span>
          ))}
        </div>
        <LabShare id={step.id} />
        <LabDisc id={step.id} vin={th.vin} lab={th.acc} />
      </>
    ),
  };
});

export function BeatbackLab() {
  return <BeatbackPlayer scenes={SCENES} pressing={pressingNumber("lab")} debugHook />;
}
