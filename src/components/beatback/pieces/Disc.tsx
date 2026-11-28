import type { CSSProperties, ReactNode } from "react";
import { BB } from "@/lib/beatback/story-themes";

/** Onde a transição de saída mira (o player procura `[data-tr]` na cena velha). */
export type TransitionTarget = "label" | "disc" | "hole";
const tr = (want: TransitionTarget, target?: TransitionTarget) => (target === want ? "" : undefined);

/** 14 sulcos finos entre o rótulo e a borda. */
const GROOVES = Array.from({ length: 14 }, (_, i) => 40 + i * 4.1);

type DiscProps = {
  /** Cor do vinil e do rótulo. */
  vinyl: string;
  label: string;
  /** Raio do rótulo, de 0 a 100 (padrão 34). */
  labelR?: number;
  /** O que vai no rótulo (texto com `DiscText`, foto...). */
  children?: ReactNode;
  target?: TransitionTarget;
  /** Gira com o relógio do player (padrão: sim). */
  spin?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** O disco do Beatback: vinil, sulcos, borda, rótulo e furo, num SVG de -100 a 100. */
export function Disc({ vinyl, label, labelR = 34, children, target, spin = true, className = "", style }: DiscProps) {
  return (
    <svg
      className={`disc${spin ? " spin" : ""} ${className}`.trim()}
      viewBox="-100 -100 200 200"
      aria-hidden="true"
      data-tr={tr("disc", target)}
      style={style}
    >
      <circle r="99" fill={vinyl} />
      <g fill="none" stroke="rgba(0,0,0,.2)" strokeWidth=".7">
        {GROOVES.map((r) => (
          <circle key={r} r={r.toFixed(1)} />
        ))}
      </g>
      <circle r="97" fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="2.5" />
      <circle className="lab" r={labelR} fill={label} data-tr={tr("label", target)} />
      {children}
      <circle className="hole" r="2.6" fill={BB.preto} data-tr={tr("hole", target)} />
    </svg>
  );
}

/** Texto no rótulo de um `Disc` (DM Sans 800, centrado). */
export function DiscText({ children, size, fill, dy }: { children: ReactNode; size: number; fill: string; dy: number }) {
  return (
    <text y={dy} textAnchor="middle" fontFamily="var(--bb-sans)" fontWeight="800" fontSize={size} letterSpacing="-1" fill={fill}>
      {children}
    </text>
  );
}

/** Braço do toca-discos: levantado, `down` (na agulha) ou `lift` (subindo de novo). */
export function Arm({ down, lift, className = "", style }: { down?: boolean; lift?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <div className={`arm${down ? " down" : ""}${lift ? " lift" : ""} ${className}`.trim()} style={style}>
      <svg viewBox="0 0 44 124" aria-hidden="true">
        <circle cx="31" cy="10" r="8" fill="currentColor" />
        <path d="M31 10 L16 100" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <rect x="9" y="98" width="12" height="18" rx="2" fill="currentColor" transform="rotate(10 15 107)" />
      </svg>
    </div>
  );
}

const ring = (n: number, r: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Number((r * Math.cos(a)).toFixed(2)), Number((r * Math.sin(a)).toFixed(2))] as const;
  });

type HaloProps = {
  /** `pontos` (estroboscópio) ou `ecos` (anéis). */
  kind: "pontos" | "ecos";
  /** Largura em % do disco (o disco tem raio ~ 100/size). */
  size: number;
  on: boolean;
  /** Fração da rotação dos discos (giro devagar, 0,06 a 0,35). */
  k?: number;
  /** pontos: cores das duas fileiras e raios; ecos: cor, destaque e raios. */
  c1: string;
  c2?: string;
  radii?: readonly number[];
};

/**
 * Halo: o grafismo em volta do próprio disco, concêntrico, que gira junto e entra em ondas depois
 * do disco, sem encostar nele. Vai dentro do elemento do disco (posição relativa).
 */
export function Halo({ kind, size, on, k = 0.2, c1, c2, radii }: HaloProps) {
  let body: ReactNode;
  if (kind === "pontos") {
    const [r1, r2] = radii ?? [76, 88];
    body = (
      <>
        <g className="hr">
          {ring(40, r1).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.6" fill={c1} />
          ))}
        </g>
        <g className="hr" style={{ transitionDelay: ".18s" }}>
          {ring(56, r2).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.7" fill={c2 ?? c1} />
          ))}
        </g>
      </>
    );
  } else {
    const rs = radii ?? [74, 81, 88, 95];
    body = rs.map((r, i) => {
      const accent = i === 1 && c2;
      return (
        <g key={r} className="hr" style={{ transitionDelay: `${i * 0.12}s` }}>
          <circle
            r={r}
            fill="none"
            stroke={accent ? c2 : c1}
            strokeWidth={accent ? 2.2 : 1.1}
            strokeDasharray={accent ? `${(r * 4.6).toFixed(0)} ${(r * 1.7).toFixed(0)}` : undefined}
          />
        </g>
      );
    });
  }
  return (
    <svg className={`halo${on ? " on" : ""}`} style={{ width: `${size}%` }} viewBox="-100 -100 200 200" aria-hidden="true">
      <g data-k={k} style={{ transformBox: "view-box", transformOrigin: "0px 0px" }}>
        {body}
      </g>
    </svg>
  );
}
