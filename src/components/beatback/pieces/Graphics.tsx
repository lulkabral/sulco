"use client";

import { useId, useState, type CSSProperties, type ReactNode, type SVGProps } from "react";
import { sharpImage } from "@/lib/beatback/sharp-image";

/**
 * Grupo que gira com o relógio do player numa fração `k` da rotação dos discos
 * (`gsp` no protótipo): devagar, e para quando a tela está segurada.
 */
export function SpinGroup({ k, cx = 0, cy = 0, children }: { k: number; cx?: number; cy?: number; children: ReactNode }) {
  return (
    <g data-k={k} style={{ transformBox: "view-box", transformOrigin: `${cx}px ${cy}px` }}>
      {children}
    </g>
  );
}

type CornerProps = {
  /** Centro em cqw (x) e cqh (y), e largura em cqw: o mesmo lugar em relação ao texto em qualquer tela. */
  cx: number;
  cy: number;
  w: number;
  on: boolean;
  /** Fração da rotação (padrão 0,15). */
  k?: number;
  children: ReactNode;
};

/**
 * Peça de canto (`P` no protótipo): sulcos grossos, rótulo com texto em arco, matriz ou pontos.
 * Mora num quadrado de -100 a 100 e entra rolando da borda mais próxima (translate + rotate).
 */
export function Corner({ cx, cy, w, on, k = 0.15, children }: CornerProps) {
  const right = cx >= 50;
  const style = {
    "--dx": right ? "70%" : "-70%",
    "--dr": right ? "150deg" : "-150deg",
    left: `${cx - w / 2}cqw`,
    top: `calc(${cy}cqh - ${w / 2}cqw)`,
    width: `${w}cqw`,
    height: `${w}cqw`,
  } as CSSProperties;
  return (
    <svg className={`gf g2${on ? " on" : ""}`} style={style} viewBox="-100 -100 200 200" aria-hidden="true">
      <SpinGroup k={k}>{children}</SpinGroup>
    </svg>
  );
}

/** Sulcos grossos: o disco visto de perto, com intervalo entre faixas e, opcional, o rótulo. */
export function CornerGrooves({
  c,
  s,
  lab,
  lr = 36,
  w = 4.2,
  st = 9.5,
  gap = 4,
  hole,
}: {
  c: string;
  s: string;
  lab?: string;
  lr?: number;
  w?: number;
  st?: number;
  gap?: number;
  hole?: string;
}) {
  const rings: number[] = [];
  let n = 0;
  for (let r = 95; r > lr + 4; r -= st) {
    n++;
    if (n !== gap) rings.push(r);
  }
  return (
    <>
      <circle r="100" fill={c} />
      {rings.map((r) => (
        <circle key={r} r={r} fill="none" stroke={s} strokeWidth={w} />
      ))}
      {lab && (
        <>
          <circle r={lr} fill={lab} />
          <circle r="4" fill={hole ?? s} />
        </>
      )}
    </>
  );
}

/** Estroboscópio: fileiras de pontos grandes da borda do prato ([raio, quantos, tamanho, cor]). */
export function CornerDots({ rows }: { rows: readonly (readonly [number, number, number, string])[] }) {
  return (
    <>
      {rows.flatMap(([r, n, d, c], j) =>
        Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          return <circle key={`${j}-${i}`} cx={(r * Math.cos(a)).toFixed(2)} cy={(r * Math.sin(a)).toFixed(2)} r={d} fill={c} />;
        }),
      )}
    </>
  );
}

/** Matriz gravada: o número de prensagem em volta do rótulo. */
export function CornerMatrix({ c, text }: { c: string; text: string }) {
  const id = useId();
  return (
    <>
      <defs>
        <path id={id} d="M0 0 m-84 0 a84 84 0 1 1 168 0 a84 84 0 1 1 -168 0" />
      </defs>
      <circle r="97" fill="none" stroke={c} strokeWidth="1.4" />
      <circle r="72" fill="none" stroke={c} strokeWidth="1.4" />
      <text fontFamily="var(--bb-mono)" fontSize="10.5" letterSpacing="1.6" fill={c}>
        <textPath href={`#${id}`}>{text}</textPath>
      </text>
    </>
  );
}

/** Rótulo com texto em arco e uma palavra grande no meio ("A", "nº1"). */
export function CornerLabel({ c, ink, hole, big, text }: { c: string; ink: string; hole: string; big: string; text: string }) {
  const id = useId();
  return (
    <>
      <defs>
        <path id={id} d="M0 0 m-76 0 a76 76 0 1 1 152 0 a76 76 0 1 1 -152 0" />
      </defs>
      <circle r="100" fill={c} />
      <circle r="92" fill="none" stroke={ink} strokeWidth="1.4" />
      <circle r="62" fill="none" stroke={ink} strokeWidth="1.4" />
      <text fontFamily="var(--bb-mono)" fontSize="11" letterSpacing="1.8" fill={ink}>
        <textPath href={`#${id}`}>{text}</textPath>
      </text>
      <text y="9" textAnchor="middle" fontFamily="var(--bb-sans)" fontWeight="800" fontSize="30" letterSpacing="-2" fill={ink}>
        {big}
      </text>
      <circle r="5" fill={hole} cy="-30" />
    </>
  );
}

/** Camada de grafismo que ocupa a cena (viewBox 90 × 160, cortado para preencher). */
export function GfLayer({ on, style, viewBox = "0 0 90 160", children }: { on: boolean; style?: CSSProperties; viewBox?: string; children: ReactNode }) {
  return (
    <svg className={`gf${on ? " on" : ""}`} style={style} viewBox={viewBox} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {children}
    </svg>
  );
}

type SceneBgProps =
  | { kind: "disco"; on: boolean; gx?: string; gy?: string }
  | { kind: "brilho"; on: boolean }
  | { kind: "bloco"; on: boolean; color: string; style: CSSProperties }
  | { kind: "aura"; on: boolean; colors: readonly string[]; spots?: readonly AuraSpot[] };

/** Uma mancha da aura: centro (x, y em %), tamanho (em cqw) e opacidade. */
export type AuraSpot = readonly [x: number, y: number, size: number, opacity: number];

/** Manchas padrão: espalhadas pela tela, maiores nas bordas, sem cobrir o meio do texto. */
const AURA_SPOTS: readonly AuraSpot[] = [
  [8, 12, 95, 0.55],
  [92, 30, 85, 0.45],
  [18, 70, 110, 0.5],
  [88, 88, 100, 0.55],
  [55, 104, 90, 0.4],
  [62, -6, 70, 0.35],
];

/**
 * Fundos (uma camada atrás de tudo): disco gigante tom sobre tom, brilho do vinil (faixas de luz
 * duras a 112°, param na pausa), bloco de capa na lateral e aura (manchas de cor suaves que
 * flutuam devagar, para as cenas escuras não ficarem só pretas). A cor da capa vem do tema da cena.
 */
export function SceneBg(props: SceneBgProps) {
  const on = props.on ? " on" : "";
  if (props.kind === "disco") {
    const style = { "--gx": props.gx, "--gy": props.gy } as CSSProperties;
    return <div className={`bgx disco${on}`} style={style} aria-hidden="true" />;
  }
  if (props.kind === "brilho") {
    return (
      <div className={`bgx brilho${on}`} aria-hidden="true">
        <i />
      </div>
    );
  }
  if (props.kind === "aura") {
    const spots = props.spots ?? AURA_SPOTS;
    const colors = props.colors.length ? props.colors : ["#7A5CFA"];
    return (
      <div className={`bgx aura${on}`} aria-hidden="true">
        {spots.map(([x, y, size, o], i) => (
          <i
            key={i}
            style={
              {
                "--c": colors[i % colors.length],
                left: `${x}%`,
                top: `${y}%`,
                width: `${size}cqw`,
                opacity: o,
                animationDelay: `${-i * 2.3}s`,
                animationDuration: `${13 + (i % 3) * 3}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    );
  }
  return <div className={`bgx bloco${on}`} style={{ background: props.color, ...props.style }} aria-hidden="true" />;
}

/**
 * `<image>` de SVG que pede a versão maior da capa/foto (print nítido) e, se ela falhar,
 * volta para o tamanho de origem.
 */
export function SharpSvgImage({ href, ...rest }: { href: string } & Omit<SVGProps<SVGImageElement>, "href" | "onError">) {
  const [failed, setFailed] = useState<string | null>(null);
  const big = sharpImage(href);
  const src = big !== href && failed !== href ? big : href;
  return <image key={src} {...rest} href={src} onError={src !== href ? () => setFailed(href) : undefined} />;
}

type DuotoneProps = {
  /** Foto (Deezer). Sem ela, a silhueta desenhada do protótipo. */
  image: string | null;
  /** Fundo enquanto a foto carrega e cores da silhueta (sem foto). */
  dark: string;
  light: string;
  /** Círculo de cor no canto da silhueta (sem foto). */
  accent?: string;
  /** Recorte: `xMidYMid slice` (padrão) ou `xMidYMax slice` (retrato). */
  align?: "mid" | "max";
  className?: string;
  style?: CSSProperties;
};

/**
 * Foto do artista (seção 5, artista e escalação), em cores naturais. O fundo `dark` aparece
 * enquanto a foto carrega; sem foto, entra a silhueta nas cores da cena.
 */
export function DuotonePhoto({ image, dark, light, accent, align = "mid", className, style }: DuotoneProps) {
  const aspect = align === "max" ? "xMidYMax slice" : "xMidYMid slice";
  return (
    <svg className={className} style={style} viewBox="0 0 100 100" preserveAspectRatio={aspect} aria-hidden="true">
      {image ? (
        <>
          <rect width="100" height="100" fill={dark} />
          <SharpSvgImage href={image} width="100" height="100" preserveAspectRatio={aspect} />
        </>
      ) : (
        <>
          <rect width="100" height="100" fill={dark} />
          <circle cx="50" cy="40" r="17" fill={light} opacity=".85" />
          <path d="M14 104c2-22 17-36 36-36s34 14 36 36z" fill={light} opacity=".85" />
          {accent && <circle cx="80" cy="22" r="26" fill={accent} opacity=".55" />}
        </>
      )}
    </svg>
  );
}
