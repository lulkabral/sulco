"use client";

import { useEffect, useId, useRef, type CSSProperties } from "react";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { sealLabelSvg, sealNumber, sealStyle, type SealId } from "@/lib/beatback/seals";
import { drawPressedVinyl, type PressedVinylRecipe } from "@/lib/beatback/vinyl-splatter";
import type { TransitionTarget } from "./Disc";

/** Lado do bitmap do vinil: desenhado uma vez e só copiado com drawImage nos outros lugares. */
const BITMAP_PX = 1200;
const bitmaps = new Map<string, HTMLCanvasElement>();

function drawVinylCanvas(recipe: PressedVinylRecipe, px: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const ctx = cv.getContext("2d");
  if (ctx) drawPressedVinyl(ctx, px / 2, px / 2, px / 2 - 1, recipe);
  return cv;
}

/**
 * O vinil prensado em 1200 px, desenhado uma vez por receita (seção 8 do plano).
 * Com `px` diferente (pôster em 2x), desenha na hora nesse tamanho, sem guardar.
 */
export function vinylBitmap(recipe: PressedVinylRecipe, px = BITMAP_PX): HTMLCanvasElement {
  if (px !== BITMAP_PX) return drawVinylCanvas(recipe, px);
  const key = JSON.stringify(recipe);
  let cv = bitmaps.get(key);
  if (!cv) {
    cv = drawVinylCanvas(recipe, BITMAP_PX);
    bitmaps.set(key, cv);
  }
  return cv;
}

/** Desenha o vinil num momento livre, antes de a cena precisar dele. */
export function warmVinyl(recipe: PressedVinylRecipe) {
  const run = () => vinylBitmap(recipe);
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 2000 });
  else setTimeout(run, 1);
}

type SealLabelProps = {
  seal: SealId;
  /** O dado do selo, já formatado ("4.312 ouvintes"). */
  data: string;
  className?: string;
  style?: CSSProperties;
  target?: boolean;
};

/** O selo da pessoa como rótulo de papel (SVG): catálogo, ícone, furo, nome e dado em arco. */
export function SealLabel({ seal, data, className = "", style, target }: SealLabelProps) {
  const { b } = useBeatbackI18n();
  const uid = useId();
  const name = b.seals.names[seal];
  const svg = sealLabelSvg(
    sealStyle(seal),
    {
      name,
      data,
      catalog: b.seals.catalog(String(sealNumber(seal)).padStart(2, "0")),
      aria: b.seals.aria(name, data),
    },
    `s${uid}`,
  );
  return (
    <div
      className={className}
      style={style}
      data-tr={target ? "" : undefined}
      // O SVG é montado por sealLabelSvg, que escapa todo texto (o dado pode ter nome de artista).
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

type PressedVinylProps = {
  recipe: PressedVinylRecipe;
  seal: SealId;
  sealData: string;
  /** Onde a transição de saída mira: o rótulo (o selo) ou o furo. */
  target?: Extract<TransitionTarget, "label" | "hole">;
  /** Gira com o relógio do player (padrão: sim; no pôster, não). */
  spin?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** O vinil da pessoa com o selo no rótulo; o conjunto gira junto (vinylWithSeal no protótipo). */
export function PressedVinyl({ recipe, seal, sealData, target, spin = true, className = "", style }: PressedVinylProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const paint = () => {
      const w = cv.clientWidth;
      if (!w) return;
      // Até 3x (iPhone): o bitmap tem 1200 px, então o vinil sai nítido também no print.
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const px = Math.round(w * dpr);
      if (cv.width === px) return;
      cv.width = cv.height = px;
      cv.getContext("2d")?.drawImage(vinylBitmap(recipe), 0, 0, px, px);
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(cv);
    return () => ro.disconnect();
  }, [recipe]);

  return (
    <div className={`vwrap${spin ? " spin" : ""} ${className}`.trim()} style={style}>
      <canvas ref={ref} className="vinyl" aria-hidden="true" />
      <SealLabel seal={seal} data={sealData} className="vlabel" target={target === "label"} />
      <span className="vhole" data-tr={target === "hole" ? "" : undefined} />
    </div>
  );
}
