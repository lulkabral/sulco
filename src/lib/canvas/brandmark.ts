// Logo "sulco" desenhado direto no canvas (para assinar as imagens geradas).
// Mesmo desenho de brand/logo-2026-11/ (src/lib/brand-symbol.ts): o logo completo
// (lockup-currentcolor.svg), com o "s" do mesmo tamanho e
// na mesma linha de base de "ulco". Desenhar os contornos em vez de carregar o arquivo deixa
// o logo nítido em qualquer tamanho e não depende de download nem da fonte.

import { LOCKUP, LOCKUP_SVG, SYMBOL_AMBER, SYMBOL_DARK, SYMBOL_MINI_BELOW_PX } from "@/lib/brand-symbol";

/** Largura total do logo (disco + "ulco") para um "ulco" de `fontPx`. */
export function wordmarkWidth(_ctx: CanvasRenderingContext2D, fontPx: number): number {
  return (LOCKUP_SVG.width * fontPx) / LOCKUP_SVG.em;
}

/**
 * Logo completo (lockup) com o "ulco" do tamanho `fontPx` e a linha de base em `baseline`:
 * disco de 0,936em com a base 0,209em abaixo da linha de base (linha das descendentes), o "s"
 * do mesmo tamanho e na mesma linha de "ulco". `x` é a borda esquerda; "ulco" sai em `inkColor`.
 * Devolve a largura usada.
 */
export function drawWordmark(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseline: number,
  fontPx: number,
  _font: string,
  inkColor: string,
  /** Cores do disco e do "s" (padrão: âmbar e escuro, as da marca). */
  colors?: { disc: string; mark: string },
): number {
  const L = LOCKUP_SVG;
  const k = fontPx / L.em;
  // A caixa do desenho vai do topo do disco à base dele (a linha das descendentes).
  const top = baseline + fontPx * LOCKUP.belowBaseline - L.height * k;
  const realDisc = L.disc.r * 2 * k * ctx.getTransform().a;
  ctx.save();
  ctx.translate(x, top);
  ctx.scale(k, k);

  const disc = colors?.disc ?? SYMBOL_AMBER;
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(L.disc.cx, L.disc.cy, L.disc.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors?.mark ?? SYMBOL_DARK;
  ctx.fill(new Path2D(L.sPath));

  if (realDisc >= SYMBOL_MINI_BELOW_PX) {
    ctx.beginPath();
    ctx.arc(L.disc.cx, L.disc.cy, L.ringRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(L.disc.cx, L.disc.cy, L.holeRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = inkColor;
  ctx.fill(new Path2D(L.ulcoPath));
  ctx.restore();
  return L.width * k;
}
